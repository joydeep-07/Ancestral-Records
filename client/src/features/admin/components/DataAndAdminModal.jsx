import { useEffect, useState } from 'react';
import { Users } from 'lucide-react';
import { dataService, userService } from '../../../services/index.js';
import { Modal } from '../../../components/ui/Modal.jsx';
import AlertBanner from '../../../components/common/AlertBanner.jsx';
import DataBackupTab from './DataBackupTab.jsx';
import UsersRolesTab from './UsersRolesTab.jsx';

export default function DataAndAdminModal({ open, user, onClose, onImported }) {
  const [tab, setTab] = useState('data');
  const [busy, setBusy] = useState(false);
  const [replaceExisting, setReplaceExisting] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [users, setUsers] = useState([]);

  const isAdmin = user?.role === 'admin';

  useEffect(() => {
    if (!open) return;
    setMessage('');
    setError('');
    if (isAdmin && tab === 'users') {
      loadUsers();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, tab, isAdmin]);

  if (!open) return null;

  async function loadUsers() {
    try {
      const data = await userService.getUsers();
      setUsers(data.users || []);
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleExport() {
    setBusy(true);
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
      setBusy(false);
    }
  }

  async function handleFileImport(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const result = await dataService.importJson({ ...parsed, replaceExisting });
      setMessage(
        `Imported ${result.importedPeople} people and ${result.importedChecklists} checklist items.`
      );
      await onImported();
    } catch (err) {
      setError(err.message || 'Invalid JSON backup file.');
    } finally {
      setBusy(false);
      e.target.value = '';
    }
  }

  async function handleRoleChange(userId, nextRole) {
    setError('');
    setMessage('');
    try {
      await userService.updateUserRole(userId, nextRole);
      setMessage('User role updated.');
      await loadUsers();
    } catch (err) {
      setError(err.message);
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
            busy={busy}
            replaceExisting={replaceExisting}
            onReplaceChange={setReplaceExisting}
            onExport={handleExport}
            onFileImport={handleFileImport}
          />
        ) : (
          <UsersRolesTab users={users} onRoleChange={handleRoleChange} />
        )}

        <AlertBanner variant="success">{message}</AlertBanner>
        <AlertBanner variant="error">{error}</AlertBanner>
      </div>
    </Modal>
  );
}
