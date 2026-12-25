import { Plus, Users } from 'lucide-react';

export default function TreeEmptyState({ onAddFirst }) {
  return (
    <div className="p-4 sm:p-8 mindmap-canvas-bg min-h-[calc(100vh-3.5rem)] md:min-h-screen flex items-center justify-center">
      <div className="mindmap-card p-10 max-w-md mx-auto text-center animate-fade-slide">
        <div className="w-12 h-12 rounded-sm bg-[var(--bg-subtle)] text-[var(--accent-amber)] flex items-center justify-center mx-auto mb-4 border border-[var(--border-primary)]">
          <Users className="w-6 h-6" />
        </div>
        <h2 className="text-xl font-semibold text-[var(--text-primary)] tracking-tight">
          No Family Records Yet
        </h2>
        <p className="text-xs text-[var(--text-secondary)] mt-2 leading-relaxed">
          Your family map begins empty. Add your first family member, then connect parents, spouses, and children.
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
    </div>
  );
}
