import { createPortal } from 'react-dom';

const SPINNER_SIZES = {
  xs: 'w-3 h-3 border-[1.5px]',
  sm: 'w-3.5 h-3.5 border-[1.75px]',
  md: 'w-5 h-5 border-2',
  lg: 'w-7 h-7 border-2',
};

function Spinner({ size = 'sm', className = '' }) {
  const sizeClass = SPINNER_SIZES[size] || SPINNER_SIZES.sm;
  return (
    <span
      aria-hidden="true"
      className={`inline-block rounded-full border-[var(--border-strong)] border-t-[var(--accent-amber)] animate-spin motion-reduce:animate-none shrink-0 ${sizeClass} ${className}`}
    />
  );
}

function renderInViewport(node) {
  if (typeof document !== 'undefined') {
    return createPortal(node, document.body);
  }
  return node;
}

/**
 * Centralized theme-aware loading indicator supporting fullscreen, section,
 * inline, and button contexts across both dark and light themes.
 * Screen-level variants (fullscreen, section, inline) are always centered
 * in the viewport via a portal so transformed ancestors cannot offset them.
 */
export default function Loading({
  variant = 'inline',
  size,
  label,
  className = '',
}) {
  if (variant === 'button') {
    return (
      <span
        role="status"
        aria-live="polite"
        className={`inline-flex items-center justify-center gap-1.5 ${className}`}
      >
        <Spinner size={size || 'xs'} />
        {label ? <span>{label}</span> : <span className="sr-only">Loading…</span>}
      </span>
    );
  }

  const isOverlay = variant === 'inline';
  const defaultLabel =
    variant === 'fullscreen' ? 'Opening Family Map…' : 'Loading…';
  const text = label ?? defaultLabel;

  return renderInViewport(
    <div
      role="status"
      aria-live="polite"
      className={`fixed inset-0 z-[70] ${
        isOverlay ? 'bg-black/10 backdrop-blur-[3px]' : 'mindmap-canvas-bg'
      } flex flex-col items-center justify-center gap-2.5 text-[var(--text-muted)] ${className}`}
    >
      <Spinner size={size || 'lg'} />
      {text ? (
        <span className="text-[11px] font-medium tracking-wider uppercase">
          {text}
        </span>
      ) : (
        <span className="sr-only">Loading…</span>
      )}
    </div>
  );
}
