import { LocateFixed, Maximize2, ZoomIn, ZoomOut } from 'lucide-react';

export default function TreeZoomControls({ scale, onAdjustZoom, onFit, onCenterSubject }) {
  return (
    <div className="flex items-center gap-0.5 bg-[var(--bg-glass)] backdrop-blur-md rounded-sm border border-[var(--border-primary)] p-0.5 pointer-events-auto">
      <button
        type="button"
        onClick={() => onAdjustZoom(-0.12)}
        title="Zoom out"
        className="w-7 h-7 flex items-center justify-center rounded-xs hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer transition"
      >
        <ZoomOut className="w-3.5 h-3.5" />
      </button>
      <span className="text-[11px] font-medium text-[var(--text-muted)] w-10 text-center tabular-nums">
        {Math.round(scale * 100)}%
      </span>
      <button
        type="button"
        onClick={() => onAdjustZoom(0.12)}
        title="Zoom in"
        className="w-7 h-7 flex items-center justify-center rounded-xs hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer transition"
      >
        <ZoomIn className="w-3.5 h-3.5" />
      </button>
      <div className="w-px h-4 bg-[var(--border-primary)] mx-0.5" />
      <button
        type="button"
        onClick={() => onFit(true)}
        title="Fit full map"
        className="inline-flex items-center gap-1 px-2 h-7 rounded-xs hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] text-[11px] font-medium cursor-pointer transition"
      >
        <Maximize2 className="w-3 h-3" />
        <span className="hidden sm:inline">Fit</span>
      </button>
      <button
        type="button"
        onClick={() => onCenterSubject(true)}
        title="Center on You"
        className="inline-flex items-center gap-1 px-2 h-7 rounded-xs hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] text-[11px] font-medium cursor-pointer transition"
      >
        <LocateFixed className="w-3.5 h-3.5" />
        <span className="hidden sm:inline">You</span>
      </button>
    </div>
  );
}
