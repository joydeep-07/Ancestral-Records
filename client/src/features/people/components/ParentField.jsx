export default function ParentField({
  label,
  listId,
  value,
  selectedId,
  options,
  placeholder,
  onTextChange,
  onSelectChange,
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label className="block text-[10.5px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          {label}
        </label>
        {selectedId ? (
          <span className="text-[9.5px] font-medium text-[var(--accent-verified)] bg-[var(--accent-verified-bg)] px-1.5 py-0.5 rounded-xs">
            Linked
          </span>
        ) : value.trim() ? (
          <span className="text-[9.5px] font-medium text-[var(--accent-pending)] bg-[var(--accent-pending-bg)] px-1.5 py-0.5 rounded-xs">
            New node
          </span>
        ) : null}
      </div>

      <input
        type="text"
        list={listId}
        value={value}
        onChange={(e) => onTextChange(e.target.value)}
        placeholder={placeholder}
        className="mindmap-input w-full px-3.5 py-2 text-sm"
      />

      {options.length > 0 && (
        <>
          <datalist id={listId}>
            {options.map((p) => (
              <option key={p._id} value={p.fullName} />
            ))}
          </datalist>
          <select
            value={selectedId}
            onChange={(e) => onSelectChange(e.target.value)}
            aria-label={`Select existing ${label}`}
            className="mindmap-input w-full px-3 py-1.5 text-xs text-[var(--text-secondary)]"
          >
            <option value="">Or pick an existing record…</option>
            {options.map((p) => (
              <option key={p._id} value={String(p._id)}>
                {p.fullName}
              </option>
            ))}
          </select>
        </>
      )}
    </div>
  );
}
