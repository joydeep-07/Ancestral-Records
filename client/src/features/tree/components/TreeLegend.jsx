export default function TreeLegend() {
  return (
    <div className="hidden sm:flex items-center flex-wrap gap-x-5 gap-y-1 px-6 py-2 bg-[var(--bg-primary)] text-[10.5px] text-[var(--text-muted)]">
      <span className="inline-flex items-center gap-1.5">
        <span
          className="w-4 h-2.5 rounded-xs inline-block"
          style={{ background: 'var(--accent-gradient)', padding: '1px' }}
        >
          <span className="block w-full h-full bg-[var(--bg-primary)] rounded-xs" />
        </span>
        Root / You
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span
          className="w-3 border-t inline-block"
          style={{ borderColor: 'var(--curve-stroke)' }}
        />{' '}
        Bloodline
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span className="text-[var(--node-sep)] font-medium">&amp;</span> Couple
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span className="italic text-[var(--node-text-pending)]">Name</span> Pending
      </span>
      <span className="ml-auto text-[9px] text-[var(--text-subtle)]">
        Click any name to make root · Click active root for details · Hover to trace · Double-tap to focus
      </span>
    </div>
  );
}
