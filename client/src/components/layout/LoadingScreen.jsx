import { TreePine } from 'lucide-react';

export default function LoadingScreen() {
  return (
    <div className="min-h-screen mindmap-canvas-bg flex flex-col items-center justify-center gap-3 text-[var(--text-primary)]">
      <div className="w-12 h-12 rounded-sm mindmap-root-pill text-[var(--accent-amber)] flex items-center justify-center animate-pulse">
        <TreePine className="w-6 h-6" />
      </div>
      <div className="text-[11px] font-medium tracking-wider uppercase text-[var(--text-muted)]">
        Opening Family Map…
      </div>
    </div>
  );
}
