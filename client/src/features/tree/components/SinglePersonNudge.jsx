import { Plus } from 'lucide-react';

export default function SinglePersonNudge({ person, onQuickAdd }) {
  return (
    <div className="absolute bottom-14 left-1/2 -translate-x-1/2 w-[92%] max-w-lg z-20">
      <div className="mindmap-card p-5 text-center shadow-[var(--shadow-floating)]">
        <p className="text-sm font-semibold text-[var(--text-primary)]">
          Your family map starts here
        </p>
        <p className="text-[11.5px] text-[var(--text-secondary)] mt-1">
          Add parents, a spouse, or children to watch branches fan outward.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-2 mt-3.5">
          <button
            type="button"
            onClick={() => onQuickAdd({ mode: 'parent', target: person })}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm bg-[var(--bg-active)] hover:bg-[var(--bg-hover-strong)] text-[var(--text-primary)] text-[11.5px] font-medium transition cursor-pointer"
          >
            <Plus className="w-3 h-3 text-[var(--accent-amber)]" /> Add Parents
          </button>
          <button
            type="button"
            onClick={() => onQuickAdd({ mode: 'spouse', target: person })}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm bg-[var(--bg-subtle)] hover:bg-[var(--bg-hover)] border border-[var(--border-primary)] text-[var(--text-body)] text-[11.5px] font-medium transition cursor-pointer"
          >
            <Plus className="w-3 h-3 text-[var(--accent-coral)]" /> Add Spouse
          </button>
          <button
            type="button"
            onClick={() => onQuickAdd({ mode: 'child', target: person })}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm bg-[var(--bg-subtle)] hover:bg-[var(--bg-hover)] border border-[var(--border-primary)] text-[var(--text-body)] text-[11.5px] font-medium transition cursor-pointer"
          >
            <Plus className="w-3 h-3 text-[var(--accent-magenta)]" /> Add Child
          </button>
        </div>
      </div>
    </div>
  );
}
