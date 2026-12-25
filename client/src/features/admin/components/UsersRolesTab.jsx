import { Shield } from 'lucide-react';
import Loading from '../../../components/common/Loading.jsx';

export default function UsersRolesTab({ users, loading = false, updatingUserId = null, onRoleChange }) {
  if (loading && users.length === 0) {
    return <Loading variant="inline" label="Loading members…" />;
  }

  return (
    <div className="space-y-2.5">
      {users.length === 0 ? (
        <p className="text-xs text-[var(--text-muted)] text-center py-6">
          No registered users found.
        </p>
      ) : (
        users.map((u) => {
          const isUpdating = updatingUserId === u._id;
          return (
            <div
              key={u._id}
              className="flex items-center justify-between gap-3 p-3 rounded-sm border border-[var(--border-secondary)] bg-[var(--bg-surface)]"
            >
              <div className="min-w-0">
                <div className="text-sm font-medium text-[var(--text-primary)] truncate flex items-center gap-1.5">
                  {u.role === 'admin' && (
                    <Shield className="w-3.5 h-3.5 text-[var(--accent-amber)]" />
                  )}
                  {u.email}
                </div>
                <div className="text-[11px] text-[var(--text-muted)] truncate mt-0.5">
                  {u.personName ? `Linked to ${u.personName}` : 'Unlinked'}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {isUpdating && <Loading variant="button" size="xs" />}
                <select
                  value={u.role}
                  disabled={isUpdating}
                  onChange={(e) => onRoleChange(u._id, e.target.value)}
                  className="mindmap-input px-2.5 py-1.5 text-xs font-medium cursor-pointer disabled:opacity-60"
                >
                  <option value="admin">Admin</option>
                  <option value="member">Member</option>
                </select>
              </div>
            </div>
          );
        })
      )}
    </div>
  );
}
