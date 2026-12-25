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
      <div className="absolute inset-0 bg-[#1f2933]/40 backdrop-blur-[1px]" onClick={onClose} />
      <div className="relative z-10 w-full max-w-lg bg-white rounded-2xl border border-[#e6ddd0] shadow-2xl overflow-hidden">
        <div className="px-6 py-4 bg-[#faf7f2] border-b border-[#e6ddd0] flex items-center justify-between">
          <h2 className="font-display text-2xl font-semibold text-[#1f4037]">
            {isAdmin ? 'Archive Data & Roles' : 'Backup Archive'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg hover:bg-[#e6ddd0]/50 flex items-center justify-center text-[#5c6670] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {isAdmin && (
          <div className="flex border-b border-[#e6ddd0] px-6 bg-[#faf7f2]/50">
            <button
              type="button"
              onClick={() => setTab('data')}
              className={`px-3 py-2.5 text-xs font-medium border-b-2 transition cursor-pointer ${
                tab === 'data'
                  ? 'border-[#1f4037] text-[#1f4037]'
                  : 'border-transparent text-[#5c6670]'
              }`}
            >
              Export / Import JSON
            </button>
            <button
              type="button"
              onClick={() => setTab('users')}
              className={`inline-flex items-center gap-1.5 px-3 py-2.5 text-xs font-medium border-b-2 transition cursor-pointer ${
                tab === 'users'
                  ? 'border-[#1f4037] text-[#1f4037]'
                  : 'border-transparent text-[#5c6670]'
              }`}
            >
              <Users className="w-3.5 h-3.5" /> Members &amp; Roles
            </button>
          </div>
        )}

        <div className="p-6 space-y-4 max-h-[70vh] overflow-y-auto">
          {tab === 'data' ? (
            <>
              <div className="bg-[#faf7f2] rounded-xl border border-[#e6ddd0] p-4 space-y-2.5">
                <div className="text-sm font-semibold text-[#1f2933]">Export JSON Backup</div>
                <p className="text-xs text-[#5c6670]">
                  Download a complete backup of all family nodes, relationships, and research checklist items.
                </p>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleExport}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#1f4037] hover:bg-[#2d5a4e] text-[#faf7f2] text-xs font-medium cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" /> Download Backup (.json)
                </button>
              </div>

              <div className="bg-[#faf7f2] rounded-xl border border-[#e6ddd0] p-4 space-y-3">
                <div className="text-sm font-semibold text-[#1f2933]">Restore / Import JSON</div>
                <p className="text-xs text-[#5c6670]">
                  Upload a previously exported backup file. Parent and spouse edges are automatically remapped.
                </p>
                {isAdmin && (
                  <label className="flex items-center gap-2 text-xs text-[#334155] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={replaceExisting}
                      onChange={(e) => setReplaceExisting(e.target.checked)}
                      className="accent-[#1f4037]"
                    />
                    Replace existing tree and checklist before importing
                  </label>
                )}
                <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white hover:bg-[#f2ece1] text-[#1f4037] border border-[#d8cdbc] text-xs font-medium cursor-pointer">
                  <Upload className="w-3.5 h-3.5 text-[#9a6b2f]" />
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
                <p className="text-xs text-[#5c6670] text-center py-6">No registered users found.</p>
              ) : (
                users.map((u) => (
                  <div
                    key={u._id}
                    className="flex items-center justify-between gap-3 p-3 rounded-xl border border-[#e6ddd0] bg-[#faf7f2]/50"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-[#1f2933] truncate flex items-center gap-1.5">
                        {u.role === 'admin' && <Shield className="w-3.5 h-3.5 text-[#9a6b2f]" />}
                        {u.email}
                      </div>
                      <div className="text-[11px] text-[#5c6670] truncate">
                        {u.personName ? `Linked to ${u.personName}` : 'Unlinked'}
                      </div>
                    </div>
                    <select
                      value={u.role}
                      onChange={(e) => handleRoleChange(u._id, e.target.value)}
                      className="px-2.5 py-1.5 rounded-lg border border-[#d8cdbc] bg-white text-xs font-medium text-[#1f4037]"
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
            <div className="text-xs text-[#1f4037] bg-[#e9f0ed] border border-[#1f4037]/20 rounded-xl px-3.5 py-2.5">
              {message}
            </div>
          )}
          {error && (
            <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl px-3.5 py-2.5">
              {error}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
