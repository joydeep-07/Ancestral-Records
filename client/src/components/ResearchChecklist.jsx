import { useRef, useState } from 'react';
import { Plus, Trash2, Check, Edit3, X } from 'lucide-react';
import { EmptyChecklistState } from './EmptyState.jsx';

const CATEGORIES = [
  { id: 'family_oral_history', label: 'Oral History' },
  { id: 'archive_research', label: 'Archive Research' },
  { id: 'other', label: 'Other' },
];

export default function ResearchChecklist({
  items,
  onCreate,
  onUpdate,
  onDelete,
}) {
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
    CATEGORIES.find((c) => c.id === cat)?.label || 'Other';

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-7 space-y-6 animate-fade-slide">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold text-[#f3f3f3] tracking-tight">
            Research Checklist
          </h1>
          <p className="text-xs text-[#8f8f8f] mt-1">
            Shared tasks for family oral history interviews, records, and archive visits.
          </p>
        </div>
        {items.length > 0 && (
          <div className="text-[11px] font-medium text-[#6ee7b7] bg-[#6ee7b7]/10 border border-[#6ee7b7]/20 px-3 py-1.5 rounded-full self-start sm:self-auto tabular-nums">
            {completedCount} of {items.length} completed
          </div>
        )}
      </div>

      {/* Add Form */}
      <form
        onSubmit={handleAdd}
        className="mindmap-card p-3.5 flex flex-col sm:flex-row gap-2.5"
      >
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
          {CATEGORIES.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </select>
        <button
          type="submit"
          disabled={busy || !title.trim()}
          className="mindmap-btn-primary inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-medium cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4 text-[#f5c147]" /> Add Task
        </button>
      </form>

      {/* Filter Pills */}
      {items.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          {[{ id: 'all', label: 'All Tasks' }, ...CATEGORIES].map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setFilterCat(cat.id)}
              className={`px-3 py-1.5 rounded-lg text-[11px] font-medium transition cursor-pointer border ${
                filterCat === cat.id
                  ? 'bg-white/[0.12] border-white/[0.15] text-[#f5f5f5]'
                  : 'bg-[#181818] border-white/[0.07] text-[#8c8c8c] hover:text-[#e0e0e0]'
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
            <div className="mindmap-card text-center py-8 text-xs text-[#7f7f7f]">
              No tasks in this category yet.
            </div>
          ) : (
            visible.map((item) => {
              const isEditing = editingId === item._id;
              return (
                <div
                  key={item._id}
                  className={`mindmap-card p-4 transition flex items-start gap-3 ${
                    item.completed ? 'opacity-60' : 'hover:border-white/[0.14]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onUpdate(item._id, { completed: !item.completed })}
                    aria-label={item.completed ? 'Mark incomplete' : 'Mark complete'}
                    className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition cursor-pointer ${
                      item.completed
                        ? 'bg-[#6ee7b7]/20 border-[#6ee7b7]/50 text-[#6ee7b7]'
                        : 'border-white/20 hover:border-[#f5c147]/60 bg-[#141414]'
                    }`}
                  >
                    {item.completed && <Check className="w-3.5 h-3.5" />}
                  </button>

                  {isEditing ? (
                    <div className="flex-1 flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        className="mindmap-input flex-1 px-3 py-1.5 text-sm"
                        autoFocus
                      />
                      <select
                        value={editCat}
                        onChange={(e) => setEditCat(e.target.value)}
                        className="mindmap-input px-2.5 py-1.5 text-xs"
                      >
                        {CATEGORIES.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => saveEdit(item._id)}
                          className="mindmap-btn-primary px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="p-1.5 rounded-lg text-[#8c8c8c] hover:bg-white/[0.08] cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="flex-1 min-w-0">
                        <p
                          className={`text-[13.5px] font-medium break-words ${
                            item.completed ? 'line-through text-[#7f7f7f]' : 'text-[#ececec]'
                          }`}
                        >
                          {item.title}
                        </p>
                        <span className="inline-block mt-1.5 px-2 py-0.5 rounded-full text-[9.5px] font-semibold uppercase tracking-wider bg-white/[0.06] border border-white/[0.08] text-[#f0a36b]">
                          {getCategoryLabel(item.category)}
                        </span>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => startEdit(item)}
                          title="Edit task"
                          className="w-8 h-8 rounded-lg hover:bg-white/[0.08] text-[#8c8c8c] hover:text-white flex items-center justify-center transition cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDelete(item._id)}
                          title="Delete task"
                          className="w-8 h-8 rounded-lg hover:bg-red-500/10 text-[#8c8c8c] hover:text-red-300 flex items-center justify-center transition cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
