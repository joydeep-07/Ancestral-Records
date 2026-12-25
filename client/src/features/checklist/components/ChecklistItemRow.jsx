import { Trash2, Check, Edit3, X } from 'lucide-react';
import { CHECKLIST_CATEGORIES } from '../../../constants/index.js';

export default function ChecklistItemRow({
  item,
  isEditing,
  editTitle,
  editCat,
  setEditTitle,
  setEditCat,
  categoryLabel,
  onToggleComplete,
  onStartEdit,
  onSaveEdit,
  onCancelEdit,
  onDelete,
}) {
  return (
    <div
      className={`mindmap-card p-4 transition flex items-start gap-3 ${
        item.completed ? 'opacity-60' : 'hover:border-[var(--border-primary)]'
      }`}
    >
      <button
        type="button"
        onClick={() => onToggleComplete(item)}
        aria-label={item.completed ? 'Mark incomplete' : 'Mark complete'}
        className={`mt-0.5 w-5 h-5 rounded-xs border flex items-center justify-center shrink-0 transition cursor-pointer ${
          item.completed
            ? 'bg-[var(--accent-verified-bg)] border-[var(--accent-verified-border)] text-[var(--accent-verified)]'
            : 'border-[var(--border-strong)] hover:border-[var(--accent-amber)] bg-[var(--input-bg)]'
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
            {CHECKLIST_CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onSaveEdit(item._id)}
              className="mindmap-btn-primary px-3 py-1.5 rounded-sm text-xs font-medium cursor-pointer"
            >
              Save
            </button>
            <button
              type="button"
              onClick={onCancelEdit}
              className="p-1.5 rounded-sm text-[var(--text-muted)] hover:bg-[var(--bg-hover)] cursor-pointer"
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
                item.completed
                  ? 'line-through text-[var(--text-muted)]'
                  : 'text-[var(--text-primary)]'
              }`}
            >
              {item.title}
            </p>
            <span className="inline-block mt-1.5 px-2 py-0.5 rounded-xs text-[9.5px] font-semibold uppercase tracking-wider bg-[var(--bg-subtle)] border border-[var(--border-secondary)] text-[var(--accent-relation)]">
              {categoryLabel}
            </span>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => onStartEdit(item)}
              title="Edit task"
              className="w-8 h-8 rounded-sm hover:bg-[var(--bg-hover)] text-[var(--text-muted)] hover:text-[var(--text-primary)] flex items-center justify-center transition cursor-pointer"
            >
              <Edit3 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onDelete(item._id)}
              title="Delete task"
              className="w-8 h-8 rounded-sm hover:bg-[var(--accent-danger-bg)] text-[var(--text-muted)] hover:text-[var(--accent-danger)] flex items-center justify-center transition cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </>
      )}
    </div>
  );
}
