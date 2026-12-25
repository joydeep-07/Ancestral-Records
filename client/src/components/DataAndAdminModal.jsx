import { useEffect, useState } from 'react';
import { X, Download, Upload, Shield, Users } from 'lucide-react';
import { api } from '../lib/api.js';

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
      const data = await api.getUsers();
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
      const data = await api.exportJson();
      const blob = new Blob([JSON.stringify(data, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `family-tree-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setMessage(`Exported ${data.people?.length || 0} people and ${data.checklists?.length || 0} checklist items.`);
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
      const result = await api.importJson({ ...parsed, replaceExisting });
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
      await api.updateUserRole(userId, nextRole);
      setMessage('User role updated.');
      await loadUsers();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-[var(--bg-backdrop)] backdrop-blur-[2px]" onClick={onClose} />
      <div className="relative z-10 w-full max-w-lg bg-[var(--bg-secondary)] rounded-sm border border-[var(--border-primary)] shadow-[var(--shadow-floating)] overflow-hidden animate-fade-slide">
        <div className="px-6 py-4 bg-[var(--bg-surface)] border-b border-[var(--border-secondary)] flex items-center justify-between">
          <h2 className="text-lg font-semibold tracking-tight text-[var(--text-primary)]">
            {isAdmin ? 'Archive Data & Roles' : 'Backup Archive'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-sm hover:bg-[var(--bg-hover)] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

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
            <>
              <div className="mindmap-card p-4 space-y-2.5">
                <div className="text-sm font-medium text-[var(--text-primary)]">Export JSON Backup</div>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                  Download a complete backup of all family nodes, relationships, and research checklist items.
                </p>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleExport}
                  className="mindmap-btn-primary inline-flex items-center gap-2 px-4 py-2 rounded-sm text-xs font-medium cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-[var(--accent-amber)]" /> Download Backup (.json)
                </button>
              </div>

              <div className="mindmap-card p-4 space-y-3">
                <div className="text-sm font-medium text-[var(--text-primary)]">Restore / Import JSON</div>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                  Upload a previously exported backup file. Parent and spouse edges are automatically remapped.
                </p>
                {isAdmin && (
                  <label className="flex items-center gap-2 text-xs text-[var(--text-body)] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={replaceExisting}
                      onChange={(e) => setReplaceExisting(e.target.checked)}
                      className="accent-[var(--accent-amber)]"
                    />
                    Replace existing tree and checklist before importing
                  </label>
                )}
                <label className="inline-flex items-center gap-2 px-4 py-2 rounded-sm bg-[var(--input-bg)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] border border-[var(--border-primary)] text-xs font-medium cursor-pointer transition">
                  <Upload className="w-3.5 h-3.5 text-[var(--accent-coral)]" />
                  <span>Choose JSON File</span>
                  <input
                    type="file"
                    accept="application/json,.json"
                    onChange={handleFileImport}
                    disabled={busy}
                    className="hidden"
                  />
                </label>
              </div>
            </>
          ) : (
            <div className="space-y-2.5">
              {users.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)] text-center py-6">No registered users found.</p>
              ) : (
                users.map((u) => (
                  <div
                    key={u._id}
                    className="flex items-center justify-between gap-3 p-3 rounded-sm border border-[var(--border-secondary)] bg-[var(--bg-surface)]"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-[var(--text-primary)] truncate flex items-center gap-1.5">
                        {u.role === 'admin' && <Shield className="w-3.5 h-3.5 text-[var(--accent-amber)]" />}
                        {u.email}
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)] truncate mt-0.5">
                        {u.personName ? `Linked to ${u.personName}` : 'Unlinked'}
                      </div>
                    </div>
                    <select
                      value={u.role}
                      onChange={(e) => handleRoleChange(u._id, e.target.value)}
                      className="mindmap-input px-2.5 py-1.5 text-xs font-medium cursor-pointer"
                    >
                      <option value="admin">Admin</option>
                      <option value="member">Member</option>
                    </select>
                  </div>
                ))
              )}
            </div>
          )}

          {message && (
            <div className="text-xs text-[var(--accent-verified)] bg-[var(--accent-verified-bg)] border border-[var(--accent-verified-border)] rounded-sm px-3.5 py-2.5">
              {message}
            </div>
          )}
          {error && (
            <div className="text-xs text-[var(--accent-danger)] bg-[var(--accent-danger-bg)] border border-[var(--accent-danger-border)] rounded-sm px-3.5 py-2.5">
              {error}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
