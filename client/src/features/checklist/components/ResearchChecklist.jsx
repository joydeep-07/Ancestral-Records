import { useCallback, useMemo, useRef, useState } from 'react';
import { Plus } from 'lucide-react';
import { EmptyChecklistState } from '../../../components/common/EmptyState.jsx';
import Loading from '../../../components/common/Loading.jsx';
import ChecklistItemRow from './ChecklistItemRow.jsx';

export default function ResearchChecklist({ items, onCreate, onUpdate, onDelete }) {
  const inputRef = useRef(null);
  const [title, setTitle] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editTitle, setEditTitle] = useState('');
  const [busy, setBusy] = useState(false);

  const completedCount = useMemo(
    () => items.filter((i) => i.completed).length,
    [items]
  );

  async function handleAdd(e) {
    e.preventDefault();
    if (!title.trim()) return;
    setBusy(true);
    try {
      await onCreate({ title: title.trim() });
      setTitle('');
    } finally {
      setBusy(false);
    }
  }

  const startEdit = useCallback((item) => {
    setEditingId(item._id);
    setEditTitle(item.title);
  }, []);

  const saveEdit = useCallback(
    async (id) => {
      if (!editTitle.trim()) return;
      await onUpdate(id, { title: editTitle.trim() });
      setEditingId(null);
    },
    [editTitle, onUpdate]
  );

  const cancelEdit = useCallback(() => setEditingId(null), []);

  const handleToggleComplete = useCallback(
    (item) => onUpdate(item._id, { completed: !item.completed }),
    [onUpdate]
  );

  return (
    <div className="max-w-8xl mx-auto px-4 sm:px-6 py-7 space-y-6 animate-fade-slide">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold text-[var(--text-primary)] tracking-tight">
            Research Checklist
          </h1>
          <p className="text-xs text-[var(--text-secondary)] mt-1">
            Shared tasks for family oral history interviews, records, and archive visits.
          </p>
        </div>
        {items.length > 0 && (
          <div className="text-[11px] font-medium text-[var(--accent-verified)] bg-[var(--accent-verified-bg)] border border-[var(--accent-verified-border)] px-3 py-1.5 rounded-xs self-start sm:self-auto tabular-nums">
            {completedCount} of {items.length} completed
          </div>
        )}
      </div>

      {/* Add Form */}
      <form onSubmit={handleAdd} className="mindmap-card p-3.5 flex flex-col sm:flex-row gap-2.5">
        <input
          ref={inputRef}
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Add a research task (e.g. Ask elder about ancestral village records)…"
          className="mindmap-input flex-1 px-3.5 py-2.5 text-xs sm:text-sm"
        />
        <button
          type="submit"
          disabled={busy || !title.trim()}
          className="mindmap-btn-primary inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-sm text-xs font-medium cursor-pointer shrink-0"
        >
          {busy ? (
            <Loading variant="button" label="Adding…" />
          ) : (
            <>
              <Plus className="w-4 h-4 text-[var(--accent-amber)]" /> Add Task
            </>
          )}
        </button>
      </form>

      {/* List */}
      {items.length === 0 ? (
        <EmptyChecklistState onFocusInput={() => inputRef.current?.focus()} />
      ) : (
        <div className="space-y-2">
          {items.map((item) => (
            <ChecklistItemRow
              key={item._id}
              item={item}
              isEditing={editingId === item._id}
              editTitle={editTitle}
              setEditTitle={setEditTitle}
              onToggleComplete={handleToggleComplete}
              onStartEdit={startEdit}
              onSaveEdit={saveEdit}
              onCancelEdit={cancelEdit}
              onDelete={onDelete}
            />
          ))}
        </div>
      )}
    </div>
  );
}
