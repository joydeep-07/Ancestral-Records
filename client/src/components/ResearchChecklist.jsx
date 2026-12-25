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
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#1f4037]">
            Research Checklist
          </h1>
          <p className="text-xs sm:text-sm text-[#5c6670] mt-1">
            Shared tasks for family oral history interviews, records, and archive visits.
          </p>
        </div>
        {items.length > 0 && (
          <div className="text-xs font-medium text-[#1f4037] bg-[#e9f0ed] px-3 py-1.5 rounded-full self-start sm:self-auto">
            {completedCount} of {items.length} completed
          </div>
        )}
      </div>

      {/* Add Form */}
      <form
        onSubmit={handleAdd}
        className="bg-white rounded-2xl border border-[#e6ddd0] shadow-xs p-4 flex flex-col sm:flex-row gap-2.5"
      >
        <input
          ref={inputRef}
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Add a research task (e.g. Ask elder about ancestral village records)…"
          className="flex-1 px-3.5 py-2.5 rounded-xl border border-[#d8cdbc] bg-[#faf7f2]/50 text-sm focus:outline-none focus:ring-2 focus:ring-[#1f4037]/25 focus:border-[#1f4037]"
        />
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="px-3 py-2.5 rounded-xl border border-[#d8cdbc] bg-[#faf7f2]/50 text-xs font-medium text-[#1f2933] focus:outline-none"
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
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#1f4037] hover:bg-[#2d5a4e] disabled:opacity-50 text-[#faf7f2] text-xs font-medium cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" /> Add Task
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
              className={`px-3 py-1.5 rounded-xl text-xs font-medium transition cursor-pointer ${
                filterCat === cat.id
                  ? 'bg-[#1f4037] text-[#faf7f2]'
                  : 'bg-white border border-[#e6ddd0] text-[#5c6670] hover:text-[#1f4037]'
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
        <div className="space-y-2.5">
          {visible.length === 0 ? (
            <div className="text-center py-8 text-xs text-[#5c6670] bg-white rounded-2xl border border-[#e6ddd0]">
              No tasks in this category yet.
            </div>
          ) : (
            visible.map((item) => {
              const isEditing = editingId === item._id;
              return (
                <div
                  key={item._id}
                  className={`bg-white rounded-2xl border p-4 transition flex items-start gap-3 ${
                    item.completed ? 'border-[#e6ddd0] opacity-75' : 'border-[#d8cdbc] shadow-xs'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onUpdate(item._id, { completed: !item.completed })}
                    aria-label={item.completed ? 'Mark incomplete' : 'Mark complete'}
                    className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition cursor-pointer ${
                      item.completed
                        ? 'bg-[#1f4037] border-[#1f4037] text-[#faf7f2]'
                        : 'border-[#c7b89f] hover:border-[#1f4037] bg-[#faf7f2]'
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
                        className="flex-1 px-3 py-1.5 rounded-lg border border-[#1f4037] text-sm focus:outline-none"
                        autoFocus
                      />
                      <select
                        value={editCat}
                        onChange={(e) => setEditCat(e.target.value)}
                        className="px-2.5 py-1.5 rounded-lg border border-[#d8cdbc] text-xs bg-white"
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
                          className="px-3 py-1.5 rounded-lg bg-[#1f4037] text-[#faf7f2] text-xs font-medium cursor-pointer"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="p-1.5 rounded-lg text-[#5c6670] hover:bg-[#f2ece1] cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="flex-1 min-w-0">
                        <p
                          className={`text-sm font-medium break-words ${
                            item.completed ? 'line-through text-[#5c6670]' : 'text-[#1f2933]'
                          }`}
                        >
                          {item.title}
                        </p>
                        <span className="inline-block mt-1 px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider bg-[#f6efe4] text-[#9a6b2f]">
                          {getCategoryLabel(item.category)}
                        </span>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => startEdit(item)}
                          title="Edit task"
                          className="w-8 h-8 rounded-lg hover:bg-[#f2ece1] text-[#5c6670] hover:text-[#1f4037] flex items-center justify-center cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDelete(item._id)}
                          title="Delete task"
                          className="w-8 h-8 rounded-lg hover:bg-red-50 text-[#5c6670] hover:text-red-700 flex items-center justify-center cursor-pointer"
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
