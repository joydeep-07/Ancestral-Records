import { useCallback, useEffect, useState } from 'react';
import { Users } from 'lucide-react';
import { SOCKET_EVENTS } from '../../../constants/socketEvents.js';
import {
  dataService,
  getSocket,
  isSocketConnected,
  userService,
} from '../../../services/index.js';
import { Modal } from '../../../components/ui/Modal.jsx';
import AlertBanner from '../../../components/common/AlertBanner.jsx';
import DataBackupTab from './DataBackupTab.jsx';
import UsersRolesTab from './UsersRolesTab.jsx';

export default function DataAndAdminModal({ open, user, onClose, onImported }) {
  const [tab, setTab] = useState('data');
  const [busyAction, setBusyAction] = useState(null);
  const [replaceExisting, setReplaceExisting] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [users, setUsers] = useState([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [updatingUserId, setUpdatingUserId] = useState(null);

  const isAdmin = user?.role === 'admin';

  const loadUsers = useCallback(async () => {
    setUsersLoading(true);
    try {
      const data = await userService.getUsers();
      setUsers(data.users || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setUsersLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    setMessage('');
    setError('');
    if (isAdmin && tab === 'users') {
      loadUsers();
    }
  }, [open, tab, isAdmin, loadUsers]);

  // Keep Users & Roles list synchronized in real time for connected admins
  useEffect(() => {
    if (!open || !isAdmin) return undefined;
    const socket = getSocket();

    const handleUserUpdated = (payload) => {
      const updated = payload?.user;
      if (!updated?._id) return;
      const idStr = String(updated._id);
      setUsers((prev) => {
        const idx = prev.findIndex((u) => String(u._id) === idStr);
        if (idx === -1) return [...prev, updated];
        const next = prev.slice();
        next[idx] = { ...prev[idx], ...updated };
        return next;
      });
    };

    socket.on(SOCKET_EVENTS.USER_UPDATED, handleUserUpdated);
    return () => {
      socket.off(SOCKET_EVENTS.USER_UPDATED, handleUserUpdated);
    };
  }, [open, isAdmin]);

  if (!open) return null;

  async function handleExport() {
    setBusyAction('export');
    setError('');
    setMessage('');
    try {
      const data = await dataService.exportJson();
      const blob = new Blob([JSON.stringify(data, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `family-tree-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setMessage(
        `Exported ${data.people?.length || 0} people and ${data.checklists?.length || 0} checklist items.`
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyAction(null);
    }
  }

  async function handleFileImport(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusyAction('import');
    setError('');
    setMessage('');
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const result = await dataService.importJson({ ...parsed, replaceExisting });
      setMessage(
        `Imported ${result.importedPeople} people and ${result.importedChecklists} checklist items.`
      );
      if (!isSocketConnected()) {
        await onImported();
      }
    } catch (err) {
      setError(err.message || 'Invalid JSON backup file.');
    } finally {
      setBusyAction(null);
      e.target.value = '';
    }
  }

  async function handleRoleChange(userId, nextRole) {
    setError('');
    setMessage('');
    setUpdatingUserId(userId);
    try {
      const res = await userService.updateUserRole(userId, nextRole);
      if (res?.user) {
        setUsers((prev) =>
          prev.map((u) => (String(u._id) === String(userId) ? { ...u, role: res.user.role } : u))
        );
      }
      setMessage('User role updated.');
    } catch (err) {
      setError(err.message);
    } finally {
      setUpdatingUserId(null);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      maxWidthClass="max-w-lg"
      title={isAdmin ? 'Archive Data & Roles' : 'Backup Archive'}
    >
      {isAdmin && (
        <div className="flex border-b border-[var(--border-secondary)] px-6 bg-[var(--bg-inset)]">
          <button
            type="button"
            onClick={() => setTab('data')}
            className={`px-3 py-2.5 text-xs font-medium border-b-2 transition cursor-pointer ${
              tab === 'data'
                ? 'border-[var(--accent-amber)] text-[var(--text-primary)]'
                : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-body)]'
            }`}
          >
            Export / Import JSON
          </button>
          <button
            type="button"
            onClick={() => setTab('users')}
            className={`inline-flex items-center gap-1.5 px-3 py-2.5 text-xs font-medium border-b-2 transition cursor-pointer ${
              tab === 'users'
                ? 'border-[var(--accent-amber)] text-[var(--text-primary)]'
                : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-body)]'
            }`}
          >
            <Users className="w-3.5 h-3.5" /> Members &amp; Roles
          </button>
        </div>
      )}

      <div className="p-6 space-y-4 max-h-[70vh] overflow-y-auto">
        {tab === 'data' ? (
          <DataBackupTab
            isAdmin={isAdmin}
            busyAction={busyAction}
            replaceExisting={replaceExisting}
            onReplaceChange={setReplaceExisting}
            onExport={handleExport}
            onFileImport={handleFileImport}
          />
        ) : (
          <UsersRolesTab
            users={users}
            loading={usersLoading}
            updatingUserId={updatingUserId}
            onRoleChange={handleRoleChange}
          />
        )}

        <AlertBanner variant="success">{message}</AlertBanner>
        <AlertBanner variant="error">{error}</AlertBanner>
      </div>
    </Modal>
  );
}
