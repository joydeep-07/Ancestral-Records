import crypto from 'node:crypto';
import { Server } from 'socket.io';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { AUTH_COOKIE_NAME, verifySessionToken } from '../utils/auth.js';
import { serializePersonForUser } from '../utils/privacy.js';
import { SOCKET_EVENTS, SOCKET_ROOMS } from './events.js';

let io = null;

function parseCookies(header = '') {
  const cookies = {};
  if (!header || typeof header !== 'string') return cookies;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        cookies[key] = decodeURIComponent(val);
      } catch {
        cookies[key] = val;
      }
    }
  }
  return cookies;
}

function isOriginAllowed(origin) {
  if (!origin) return true;
  if (origin === env.clientUrl) return true;
  if (!env.isProd && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) {
    return true;
  }
  return false;
}

function withMeta(payload) {
  return {
    eventId: crypto.randomUUID(),
    timestamp: Date.now(),
    ...payload,
  };
}

export function initSocket(httpServer) {
  io = new Server(httpServer, {
    cors: {
      origin: (origin, callback) => {
        if (isOriginAllowed(origin)) return callback(null, true);
        return callback(new Error('Not allowed by CORS'));
      },
      credentials: true,
    },
    transports: ['websocket', 'polling'],
    pingInterval: 25000,
    pingTimeout: 20000,
  });

  io.use(async (socket, next) => {
    try {
      const cookies = parseCookies(socket.handshake.headers?.cookie);
      const token = cookies[AUTH_COOKIE_NAME] || socket.handshake.auth?.token || null;
      if (!token) {
        return next(new Error('Authentication required.'));
      }

      const payload = verifySessionToken(token);
      const user = await User.findById(payload.sub)
        .select('_id email role personId')
        .lean();

      if (!user) {
        return next(new Error('Account not found.'));
      }

      socket.data.user = {
        _id: String(user._id),
        email: user.email,
        role: user.role,
        personId: user.personId ? String(user.personId) : null,
      };
      return next();
    } catch {
      return next(new Error('Invalid or expired session.'));
    }
  });

  io.on('connection', (socket) => {
    const user = socket.data.user;
    socket.join(SOCKET_ROOMS.WORKSPACE);
    socket.join(SOCKET_ROOMS.user(user._id));
    if (user.role === 'admin') {
      socket.join(SOCKET_ROOMS.ADMINS);
    }

    socket.on('error', (err) => {
      console.warn(`[Socket] Error on ${socket.id}:`, err?.message || err);
    });
  });

  return io;
}

export function getIO() {
  return io;
}

export async function closeSocket() {
  if (!io) return;
  const current = io;
  io = null;
  await new Promise((resolve) => current.close(resolve));
}

function getWorkspaceSockets() {
  if (!io) return [];
  const room = io.sockets.adapter.rooms.get(SOCKET_ROOMS.WORKSPACE);
  if (!room || room.size === 0) return [];
  const sockets = [];
  for (const id of room) {
    const socket = io.sockets.sockets.get(id);
    if (socket?.data?.user) sockets.push(socket);
  }
  return sockets;
}

/**
 * Emit person creates/updates to every connected user with per-user email privacy masking.
 */
export function emitPeopleUpsert(personDocs) {
  if (!io || !Array.isArray(personDocs) || personDocs.length === 0) return;
  const rawDocs = personDocs
    .filter(Boolean)
    .map((doc) => (doc.toObject ? doc.toObject() : doc));
  if (rawDocs.length === 0) return;

  const eventId = crypto.randomUUID();
  const timestamp = Date.now();

  for (const socket of getWorkspaceSockets()) {
    const serialized = rawDocs.map((doc) => serializePersonForUser(doc, socket.data.user));
    socket.emit(SOCKET_EVENTS.PEOPLE_UPSERT, {
      eventId,
      timestamp,
      people: serialized,
    });
  }
}

/**
 * Emit person deletion along with any neighbor records whose graph edges were cleaned up.
 */
export function emitPersonDeleted(deletedId, updatedDocs = []) {
  if (!io || !deletedId) return;
  const rawUpdated = (updatedDocs || [])
    .filter(Boolean)
    .map((doc) => (doc.toObject ? doc.toObject() : doc));

  const eventId = crypto.randomUUID();
  const timestamp = Date.now();
  const idStr = String(deletedId);

  for (const socket of getWorkspaceSockets()) {
    socket.emit(SOCKET_EVENTS.PEOPLE_DELETE, {
      eventId,
      timestamp,
      deletedId: idStr,
      updatedPeople: rawUpdated.map((doc) => serializePersonForUser(doc, socket.data.user)),
    });
  }
}

export function emitChecklistEvent(eventName, payload) {
  if (!io) return;
  io.to(SOCKET_ROOMS.WORKSPACE).emit(eventName, withMeta(payload));
}

export function emitWorkspaceSync(reason = 'refresh') {
  if (!io) return;
  io.to(SOCKET_ROOMS.WORKSPACE).emit(
    SOCKET_EVENTS.WORKSPACE_SYNC,
    withMeta({ reason })
  );
}

/**
 * Update live socket user metadata & room membership when a user's role or personId changes,
 * and notify both the affected user and all connected admins.
 */
export function emitUserUpdated(userSummary, rawUpdates = {}) {
  if (!io || !userSummary?._id) return;
  const userId = String(userSummary._id);
  const userRoom = io.sockets.adapter.rooms.get(SOCKET_ROOMS.user(userId));

  if (userRoom) {
    for (const id of userRoom) {
      const socket = io.sockets.sockets.get(id);
      if (!socket?.data?.user) continue;
      if (rawUpdates.role !== undefined) {
        socket.data.user.role = rawUpdates.role;
        if (rawUpdates.role === 'admin') {
          socket.join(SOCKET_ROOMS.ADMINS);
        } else {
          socket.leave(SOCKET_ROOMS.ADMINS);
        }
      }
      if (rawUpdates.personId !== undefined) {
        socket.data.user.personId = rawUpdates.personId ? String(rawUpdates.personId) : null;
      }
    }
  }

  const envelope = withMeta({ user: userSummary });
  io.to(SOCKET_ROOMS.ADMINS).emit(SOCKET_EVENTS.USER_UPDATED, envelope);
  io.to(SOCKET_ROOMS.user(userId)).emit(SOCKET_EVENTS.USER_UPDATED, envelope);
}
