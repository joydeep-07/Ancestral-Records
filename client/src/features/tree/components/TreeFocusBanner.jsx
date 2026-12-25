import { X } from 'lucide-react';

export default function TreeFocusBanner({ focusedCluster, onReset }) {
  if (!focusedCluster) return null;

  return (
    <div className="z-20 absolute top-16 left-1/2 -translate-x-1/2 flex items-center gap-2 px-3.5 py-1.5 rounded-xs bg-[var(--bg-elevated)] backdrop-blur text-[var(--text-primary)] shadow-[var(--shadow-floating)] border border-[var(--border-strong)] text-[11.5px]">
      <span
        className="w-2 h-2 rounded-full animate-pulse"
        style={{ background: 'var(--accent-gradient)' }}
      />
      <span className="max-w-[200px] sm:max-w-xs truncate">
        Focused: <strong>{focusedCluster.label}</strong> ({focusedCluster.ids.size} connected)
      </span>
      <button
        type="button"
        onClick={onReset}
        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-xs bg-[var(--bg-hover)] hover:bg-[var(--bg-hover-strong)] text-[11px] font-medium cursor-pointer transition"
      >
        <X className="w-3 h-3" /> Reset
      </button>
    </div>
  );
}
