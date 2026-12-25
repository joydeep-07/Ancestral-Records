import { useEffect, useRef } from 'react';
import { SOCKET_EVENTS } from '../constants/socketEvents.js';
import {
  connectSocket,
  disconnectSocket,
  markEventSeen,
} from '../services/socketClient.js';

/**
 * Maintains a single authenticated Socket.IO connection for the workspace,
 * deduplicates events, reconciles missed updates on reconnect, and cleans up
 * all listeners cleanly to prevent leaks.
 */
export function useRealtimeSync({
  enabled,
  upsertPeople,
  removePerson,
  upsertChecklist,
  removeChecklist,
  loadWorkspaceData,
  onPersonDeleted,
  onUserUpdated,
}) {
  const callbacksRef = useRef({
    upsertPeople,
    removePerson,
    upsertChecklist,
    removeChecklist,
    loadWorkspaceData,
    onPersonDeleted,
    onUserUpdated,
  });

  useEffect(() => {
    callbacksRef.current = {
      upsertPeople,
      removePerson,
      upsertChecklist,
      removeChecklist,
      loadWorkspaceData,
      onPersonDeleted,
      onUserUpdated,
    };
  }, [
    upsertPeople,
    removePerson,
    upsertChecklist,
    removeChecklist,
    loadWorkspaceData,
    onPersonDeleted,
    onUserUpdated,
  ]);

  const hadConnectedRef = useRef(false);

  useEffect(() => {
    if (!enabled) {
      hadConnectedRef.current = false;
      disconnectSocket();
      return undefined;
    }

    const socket = connectSocket();

    const handleConnect = () => {
      if (hadConnectedRef.current) {
        // Reconcile any missed mutations after a temporary disconnect
        callbacksRef.current.loadWorkspaceData?.({ silent: true });
      }
      hadConnectedRef.current = true;
    };

    const handleDisconnect = (reason) => {
      if (reason === 'io server disconnect') {
        socket.connect();
      }
    };

    const handleConnectError = (err) => {
      if (import.meta.env.DEV) {
        console.warn('[Socket] Connection error:', err?.message || err);
      }
    };

    const handlePeopleUpsert = (payload) => {
      if (!markEventSeen(payload?.eventId)) return;
      if (Array.isArray(payload?.people) && payload.people.length > 0) {
        callbacksRef.current.upsertPeople?.(payload.people);
      }
    };

    const handlePeopleDelete = (payload) => {
      if (!markEventSeen(payload?.eventId)) return;
      if (!payload?.deletedId) return;
      callbacksRef.current.removePerson?.(payload.deletedId, payload.updatedPeople || []);
      callbacksRef.current.onPersonDeleted?.(payload.deletedId);
    };

    const handleChecklistUpsert = (payload) => {
      if (!markEventSeen(payload?.eventId)) return;
      if (payload?.checklist) {
        callbacksRef.current.upsertChecklist?.(payload.checklist);
      }
    };

    const handleChecklistDelete = (payload) => {
      if (!markEventSeen(payload?.eventId)) return;
      if (payload?.deletedId) {
        callbacksRef.current.removeChecklist?.(payload.deletedId);
      }
    };

    const handleWorkspaceSync = (payload) => {
      if (!markEventSeen(payload?.eventId)) return;
      callbacksRef.current.loadWorkspaceData?.({ silent: true });
    };

    const handleUserUpdated = (payload) => {
      if (!markEventSeen(payload?.eventId)) return;
      if (payload?.user) {
        callbacksRef.current.onUserUpdated?.(payload.user);
      }
    };

    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    socket.on('connect_error', handleConnectError);
    socket.on(SOCKET_EVENTS.PEOPLE_UPSERT, handlePeopleUpsert);
    socket.on(SOCKET_EVENTS.PEOPLE_DELETE, handlePeopleDelete);
    socket.on(SOCKET_EVENTS.CHECKLIST_CREATED, handleChecklistUpsert);
    socket.on(SOCKET_EVENTS.CHECKLIST_UPDATED, handleChecklistUpsert);
    socket.on(SOCKET_EVENTS.CHECKLIST_DELETED, handleChecklistDelete);
    socket.on(SOCKET_EVENTS.WORKSPACE_SYNC, handleWorkspaceSync);
    socket.on(SOCKET_EVENTS.USER_UPDATED, handleUserUpdated);

    return () => {
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
      socket.off('connect_error', handleConnectError);
      socket.off(SOCKET_EVENTS.PEOPLE_UPSERT, handlePeopleUpsert);
      socket.off(SOCKET_EVENTS.PEOPLE_DELETE, handlePeopleDelete);
      socket.off(SOCKET_EVENTS.CHECKLIST_CREATED, handleChecklistUpsert);
      socket.off(SOCKET_EVENTS.CHECKLIST_UPDATED, handleChecklistUpsert);
      socket.off(SOCKET_EVENTS.CHECKLIST_DELETED, handleChecklistDelete);
      socket.off(SOCKET_EVENTS.WORKSPACE_SYNC, handleWorkspaceSync);
      socket.off(SOCKET_EVENTS.USER_UPDATED, handleUserUpdated);
    };
  }, [enabled]);
}
