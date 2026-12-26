import { Users, ClipboardList, Plus } from 'lucide-react';

export function EmptyTreeState({ hasOnlySelf, onAddParent, onAddSpouse, onAddChild, onAddFirst }) {
  if (hasOnlySelf) {
    return (
      <div className="mindmap-card border-dashed border-[var(--border-dashed)] p-6 max-w-lg mx-auto text-center animate-fade-slide">
        <p className="font-display text-lg font-semibold text-[var(--text-primary)] tracking-tight">
          Your Family Map Starts Here
        </p>
        <p className="text-xs text-[var(--text-secondary)] mt-1.5 leading-relaxed">
          Your profile is anchored above. Add your parents, spouse, or children to begin building your multi-generational archive.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-2 mt-4">
          <button
            type="button"
            onClick={onAddParent}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-sm bg-[var(--bg-active)] hover:bg-[var(--bg-hover-strong)] text-[var(--text-primary)] text-xs font-medium transition cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 text-[var(--accent-amber)]" />
            Add Parents
          </button>
          <button
            type="button"
            onClick={onAddSpouse}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-sm bg-[var(--bg-subtle)] hover:bg-[var(--bg-hover)] text-[var(--text-body)] border border-[var(--border-primary)] text-xs font-medium transition cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 text-[var(--accent-coral)]" />
            Add Spouse
          </button>
          <button
            type="button"
            onClick={onAddChild}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-sm bg-[var(--bg-subtle)] hover:bg-[var(--bg-hover)] text-[var(--text-body)] border border-[var(--border-primary)] text-xs font-medium transition cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 text-[var(--accent-magenta)]" />
            Add Child
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mindmap-card border-dashed border-[var(--border-dashed)] p-10 max-w-md mx-auto text-center my-12 animate-fade-slide">
      <div className="w-12 h-12 rounded-sm bg-[var(--bg-subtle)] border border-[var(--border-primary)] text-[var(--accent-amber)] flex items-center justify-center mx-auto mb-4">
        <Users className="w-6 h-6" />
      </div>
      <h2 className="text-xl font-semibold text-[var(--text-primary)] tracking-tight">
        No Family Records Yet
      </h2>
      <p className="text-xs text-[var(--text-secondary)] mt-2 leading-relaxed">
        This archive begins completely empty. Start by adding your first family member, then link parents, spouses, and children.
      </p>
      <button
        type="button"
        onClick={onAddFirst}
        className="mt-5 mindmap-root-pill inline-flex items-center gap-2 px-5 py-2.5 text-[var(--text-primary)] text-xs font-medium hover:bg-[var(--pill-hover-bg)] transition cursor-pointer"
      >
        <Plus className="w-3.5 h-3.5 text-[var(--accent-amber)]" />
        Add First Person
      </button>
    </div>
  );
}

export function EmptyChecklistState({ onFocusInput }) {
  return (
    <div className="mindmap-card border-dashed border-[var(--border-dashed)] p-10 text-center animate-fade-slide">
      <div className="w-12 h-12 rounded-sm bg-[var(--bg-subtle)] border border-[var(--border-primary)] text-[var(--accent-amber)] flex items-center justify-center mx-auto mb-3">
        <ClipboardList className="w-6 h-6" />
      </div>
      <h3 className="text-xl font-semibold text-[var(--text-primary)] tracking-tight">
        Your Research Ledger Is Empty
      </h3>
      <p className="text-xs text-[var(--text-secondary)] mt-1.5 max-w-sm mx-auto leading-relaxed">
        Track elders to interview, parish or temple registers to visit, and documents to verify across your family.
      </p>
      {onFocusInput && (
        <button
          type="button"
          onClick={onFocusInput}
          className="mt-4 mindmap-btn-primary inline-flex items-center gap-1.5 px-4 py-2 rounded-sm text-xs font-medium cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5 text-[var(--accent-amber)]" />
          Add First Research Task
        </button>
      )}
    </div>
  );
}
