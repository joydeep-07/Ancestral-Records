import { useRef, useState } from 'react';
import { Plus } from 'lucide-react';
import { CHECKLIST_CATEGORIES } from '../../../constants/index.js';
import { EmptyChecklistState } from '../../../components/common/EmptyState.jsx';
import ChecklistItemRow from './ChecklistItemRow.jsx';

export default function ResearchChecklist({ items, onCreate, onUpdate, onDelete }) {
  const inputRef = useRef(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('family_oral_history');
  const [filterCat, setFilterCat] = useState('all');
  const [editingId, setEditingId] = useState(null);
  const [editTitle, setEditTitle] = useState('');
  const [editCat, setEditCat] = useState('family_oral_history');
  const [busy, setBusy] = useState(false);

  const visible = items.filter((i) => filterCat === 'all' || i.category === filterCat);
  const completedCount = items.filter((i) => i.completed).length;

  async function handleAdd(e) {
    e.preventDefault();
    if (!title.trim()) return;
    setBusy(true);
    try {
      await onCreate({ title: title.trim(), category });
      setTitle('');
    } finally {
      setBusy(false);
    }
  }

  function startEdit(item) {
    setEditingId(item._id);
    setEditTitle(item.title);
    setEditCat(item.category);
  }

  async function saveEdit(id) {
    if (!editTitle.trim()) return;
    await onUpdate(id, { title: editTitle.trim(), category: editCat });
    setEditingId(null);
  }

  const getCategoryLabel = (cat) =>
    CHECKLIST_CATEGORIES.find((c) => c.id === cat)?.label || 'Other';

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-7 space-y-6 animate-fade-slide">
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
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="mindmap-input px-3 py-2.5 text-xs font-medium cursor-pointer"
        >
          {CHECKLIST_CATEGORIES.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </select>
        <button
          type="submit"
          disabled={busy || !title.trim()}
          className="mindmap-btn-primary inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-sm text-xs font-medium cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4 text-[var(--accent-amber)]" /> Add Task
        </button>
      </form>

      {/* Filter Pills */}
      {items.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          {[{ id: 'all', label: 'All Tasks' }, ...CHECKLIST_CATEGORIES].map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setFilterCat(cat.id)}
              className={`px-3 py-1.5 rounded-sm text-[11px] font-medium transition cursor-pointer border ${
                filterCat === cat.id
                  ? 'bg-[var(--bg-active)] border-[var(--border-primary)] text-[var(--text-primary)]'
                  : 'bg-[var(--bg-surface)] border-[var(--border-secondary)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      )}

      {/* List */}
      {items.length === 0 ? (
        <EmptyChecklistState onFocusInput={() => inputRef.current?.focus()} />
      ) : (
        <div className="space-y-2">
          {visible.length === 0 ? (
            <div className="mindmap-card text-center py-8 text-xs text-[var(--text-muted)]">
              No tasks in this category yet.
            </div>
          ) : (
            visible.map((item) => (
              <ChecklistItemRow
                key={item._id}
                item={item}
                isEditing={editingId === item._id}
                editTitle={editTitle}
                editCat={editCat}
                setEditTitle={setEditTitle}
                setEditCat={setEditCat}
                categoryLabel={getCategoryLabel(item.category)}
                onToggleComplete={(i) => onUpdate(i._id, { completed: !i.completed })}
                onStartEdit={startEdit}
                onSaveEdit={saveEdit}
                onCancelEdit={() => setEditingId(null)}
                onDelete={onDelete}
              />
            ))
          )}
        </div>
      )}
    </div>
  );
}
