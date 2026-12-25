export function InfoRow({ icon: Icon, label, value }) {
  if (!value) return null;
  return (
    <div className="flex items-start gap-2.5 text-xs">
      <Icon className="w-3.5 h-3.5 text-[var(--accent-coral)] mt-0.5 shrink-0" />
      <div className="min-w-0">
        <div className="text-[10.5px] text-[var(--text-muted)]">{label}</div>
        <div className="text-[var(--text-primary)] break-words mt-0.5">{value}</div>
      </div>
    </div>
  );
}

export function ConnectionList({ label, list, onSelect }) {
  return (
    <div>
      <div className="text-[10.5px] text-[var(--text-muted)] mb-1.5">{label}</div>
      {list.length === 0 ? (
        <div className="text-xs text-[var(--text-subtle)] italic">None recorded</div>
      ) : (
        <div className="flex flex-wrap gap-1.5">
          {list.map((p) => (
            <button
              key={p._id}
              type="button"
              onClick={() => onSelect(p)}
              className="px-2.5 py-1 rounded-sm bg-[var(--input-bg)] hover:bg-[var(--bg-hover)] border border-[var(--border-primary)] hover:border-[var(--border-strong)] text-xs font-medium text-[var(--text-body)] hover:text-[var(--text-primary)] transition cursor-pointer"
            >
              {p.fullName}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
