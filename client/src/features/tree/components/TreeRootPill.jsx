import { ChevronLeft, Info, RotateCcw } from 'lucide-react';

export default function TreeRootPill({
  activeRootPerson,
  prevGenerationPerson,
  nodeCount,
  onSetRoot,
  onSelectPerson,
}) {
  return (
    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-sm bg-[var(--bg-glass)] backdrop-blur-md border border-[var(--border-primary)] text-[11px] text-[var(--text-body)] animate-fade-slide">
      <button
        type="button"
        disabled={!prevGenerationPerson}
        onClick={() =>
          prevGenerationPerson && onSetRoot?.(String(prevGenerationPerson._id))
        }
        title={
          prevGenerationPerson
            ? `Previous generation: ${prevGenerationPerson.fullName}`
            : 'No earlier generation recorded'
        }
        aria-label={
          prevGenerationPerson
            ? `Navigate to previous generation: ${prevGenerationPerson.fullName}`
            : 'No earlier generation recorded'
        }
        className="w-5 h-5 rounded-xs inline-flex items-center justify-center border border-[var(--border-primary)] bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:bg-[var(--bg-hover-strong)] hover:border-[var(--accent-amber)] disabled:opacity-35 disabled:cursor-not-allowed disabled:hover:bg-[var(--bg-subtle)] disabled:hover:border-[var(--border-primary)] transition cursor-pointer shrink-0"
      >
        <ChevronLeft className="w-3.5 h-3.5" />
      </button>
      <span
        className="w-1.5 h-1.5 rounded-full shrink-0"
        style={{ background: 'var(--accent-gradient)' }}
      />
      <span className="text-[var(--text-muted)]">Root:</span>
      <span className="font-semibold text-[var(--text-primary)] max-w-[150px] truncate">
        {activeRootPerson.fullName}
      </span>
      <span className="text-[var(--text-subtle)]">({nodeCount})</span>
      <div className="w-px h-3.5 bg-[var(--border-primary)] mx-0.5" />
      <button
        type="button"
        onClick={() => onSelectPerson(activeRootPerson)}
        title="View profile details"
        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-xs hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] hover:text-[var(--accent-amber)] transition cursor-pointer"
      >
        <Info className="w-3 h-3" />
        <span className="hidden sm:inline">Details</span>
      </button>
      <button
        type="button"
        onClick={() => onSetRoot?.(null)}
        title="Return to full family tree"
        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-xs bg-[var(--bg-subtle)] hover:bg-[var(--bg-hover-strong)] text-[var(--text-primary)] transition cursor-pointer"
      >
        <RotateCcw className="w-2.5 h-2.5" />
        <span>Full Tree</span>
      </button>
    </div>
  );
}
