import { memo } from "react";
import { Trash2, Check, Edit3, X } from "lucide-react";

function ChecklistItemRow({
  item,
  isEditing,
  editTitle,
  setEditTitle,
  onToggleComplete,
  onStartEdit,
  onSaveEdit,
  onCancelEdit,
  onDelete,
}) {
  const handleKeyDown = (e) => {
    if (e.key === "Enter" && editTitle.trim()) {
      onSaveEdit(item._id);
    } else if (e.key === "Escape") {
      onCancelEdit();
    }
  };

  return (
    <div
      className={`group mindmap-card px-4 py-3 transition-all duration-150 flex items-center gap-3 ${
        item.completed
          ? "opacity-60 bg-[var(--bg-subtle,transparent)]"
          : "hover:border-[var(--border-primary)]"
      }`}
    >
      <button
        type="button"
        onClick={() => onToggleComplete(item)}
        aria-label={item.completed ? "Mark incomplete" : "Mark complete"}
        className={`w-5 h-5 rounded-xs border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
          item.completed
            ? "bg-[var(--accent-verified-bg)] border-[var(--accent-verified-border)] text-[var(--accent-verified)]"
            : "border-[var(--border-strong)] hover:border-[var(--accent-amber)] bg-[var(--input-bg)]"
        }`}
      >
        {item.completed && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
      </button>

      {isEditing ? (
        <div className="flex-1 flex flex-col sm:flex-row sm:items-center gap-2">
          <input
            type="text"
            value={editTitle}
            onChange={(e) => setEditTitle(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Task title..."
            className="mindmap-input flex-1 px-3 py-1.5 text-sm leading-snug"
            autoFocus
          />
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => onSaveEdit(item._id)}
              disabled={!editTitle.trim()}
              className="mindmap-btn-primary px-3 py-1.5 rounded-sm text-xs font-medium cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Save
            </button>
            <button
              type="button"
              onClick={onCancelEdit}
              aria-label="Cancel editing"
              title="Cancel (Esc)"
              className="w-7 h-7 flex items-center justify-center rounded-sm text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      ) : (
        <>
          <div
            className="flex-1 min-w-0 cursor-pointer select-none"
            onClick={() => onToggleComplete(item)}
            onDoubleClick={() => onStartEdit(item)}
          >
            <p
              className={`text-[13.5px] leading-snug font-medium break-words transition-colors ${
                item.completed
                  ? "line-through text-[var(--text-muted)]"
                  : "text-[var(--text-primary)]"
              }`}
            >
              {item.title}
            </p>
          </div>

          <div className="flex items-center gap-0.5 shrink-0 sm:opacity-0 sm:group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
            <button
              type="button"
              onClick={() => onStartEdit(item)}
              aria-label="Edit task"
              title="Edit task"
              className="w-7 h-7 rounded-sm hover:bg-[var(--bg-hover)] text-[var(--text-muted)] hover:text-[var(--text-primary)] flex items-center justify-center transition cursor-pointer"
            >
              <Edit3 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onDelete(item._id)}
              aria-label="Delete task"
              title="Delete task"
              className="w-7 h-7 rounded-sm hover:bg-[var(--accent-danger-bg)] text-[var(--text-muted)] hover:text-[var(--accent-danger)] flex items-center justify-center transition cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </>
      )}
    </div>
  );
}

export default memo(ChecklistItemRow);
