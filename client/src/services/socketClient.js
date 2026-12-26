import { io } from 'socket.io-client';
import { SOCKET_URL, getAuthToken } from './apiClient.js';

const MAX_SEEN_EVENTS = 250;
const seenEventIds = new Set();
const seenEventOrder = [];

let socketInstance = null;

/**
 * Deduplicate incoming real-time events by eventId using a bounded ring set.
 * Returns true if the event is new, false if it was already processed.
 */
export function markEventSeen(eventId) {
  if (!eventId) return true;
  if (seenEventIds.has(eventId)) return false;

  seenEventIds.add(eventId);
  seenEventOrder.push(eventId);
  if (seenEventOrder.length > MAX_SEEN_EVENTS) {
    const oldest = seenEventOrder.shift();
    seenEventIds.delete(oldest);
  }
  return true;
}

export function clearSeenEvents() {
  seenEventIds.clear();
  seenEventOrder.length = 0;
}

export function getSocket() {
  if (!socketInstance) {
    socketInstance = io(SOCKET_URL, {
      withCredentials: true,
      auth: (cb) => {
        const token = getAuthToken();
        cb(token ? { token } : {});
      },
      autoConnect: false,
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 10000,
      timeout: 10000,
    });
  }
  return socketInstance;
}

export function connectSocket() {
  const socket = getSocket();
  if (!socket.connected) {
    socket.connect();
  }
  return socket;
}

export function disconnectSocket() {
  clearSeenEvents();
  if (socketInstance) {
    socketInstance.disconnect();
  }
}

export function isSocketConnected() {
  return Boolean(socketInstance?.connected);
}
