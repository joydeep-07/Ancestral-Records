import { useSyncExternalStore } from 'react';

export const PANEL_TRANSITION_MS = 300;
export const PANEL_EASING_BEZIER = [0.22, 1, 0.36, 1];
export const DESKTOP_MEDIA_QUERY = '(min-width: 768px)';

// Shared panel geometry (single source of truth for CSS classes and tree auto-fit calculations)
export const LEFT_PANEL_COLLAPSED_PX = 64;
export const LEFT_PANEL_EXPANDED_PX = 252;
export const RIGHT_PANEL_MAX_PX = 448;
export const RIGHT_PANEL_VIEWPORT_RATIO = 0.48;

export const LEFT_PANEL_COLLAPSED_WIDTH_CLASS = 'w-16';
export const LEFT_PANEL_EXPANDED_WIDTH_CLASS = 'w-[252px]';
export const RIGHT_PANEL_OPEN_WIDTH_CLASS = 'w-[min(448px,48vw)]';

export function getRightPanelOpenWidthPx(viewportWidth) {
  return Math.min(RIGHT_PANEL_MAX_PX, viewportWidth * RIGHT_PANEL_VIEWPORT_RATIO);
}

/**
 * Evaluates cubic-bezier(x1, y1, x2, y2) at normalized time x ∈ [0, 1]
 * so JS-driven canvas transitions match CSS panel transitions identically.
 */
export function evaluateCubicBezier(x, [x1, y1, x2, y2] = PANEL_EASING_BEZIER) {
  if (x <= 0) return 0;
  if (x >= 1) return 1;

  const cx = 3 * x1;
  const bx = 3 * (x2 - x1) - cx;
  const ax = 1 - cx - bx;

  const cy = 3 * y1;
  const by = 3 * (y2 - y1) - cy;
  const ay = 1 - cy - by;

  const sampleX = (t) => ((ax * t + bx) * t + cx) * t;
  const sampleY = (t) => ((ay * t + by) * t + cy) * t;
  const sampleDerivX = (t) => (3 * ax * t + 2 * bx) * t + cx;

  // Newton-Raphson with bounded bisection fallback
  let t = x;
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 8; i += 1) {
    const err = sampleX(t) - x;
    if (Math.abs(err) < 1e-6) return sampleY(t);
    if (err < 0) lo = t;
    else hi = t;
    const dx = sampleDerivX(t);
    const next = Math.abs(dx) > 1e-6 ? t - err / dx : (lo + hi) / 2;
    t = next > lo && next < hi ? next : (lo + hi) / 2;
  }
  return sampleY(t);
}

// Shared literal Tailwind class strings so both sidebars share identical timing and easing
export const PANEL_WIDTH_TRANSITION =
  'transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none will-change-[width]';

export const PANEL_TRANSFORM_TRANSITION =
  'transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none will-change-transform';

export const PANEL_OPACITY_TRANSITION =
  'transition-opacity duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none';

function subscribeDesktopQuery(callback) {
  const mql = window.matchMedia(DESKTOP_MEDIA_QUERY);
  mql.addEventListener('change', callback);
  return () => mql.removeEventListener('change', callback);
}

function getIsDesktopSnapshot() {
  return typeof window !== 'undefined' ? window.matchMedia(DESKTOP_MEDIA_QUERY).matches : true;
}

export function useIsDesktop() {
  return useSyncExternalStore(subscribeDesktopQuery, getIsDesktopSnapshot, () => true);
}

/**
 * Desktop/tablet docked flex-sibling panel that smoothly contracts/expands the main workspace.
 */
export function DockedSidePanel({
  side = 'left',
  open,
  widthClassName,
  ariaLabel,
  className = '',
  children,
}) {
  const isHidden = side === 'right' && !open;

  return (
    <aside
      aria-label={ariaLabel}
      aria-hidden={isHidden || undefined}
      inert={isHidden || undefined}
      className={`hidden md:block shrink-0 sticky top-0 h-screen overflow-hidden ${PANEL_WIDTH_TRANSITION} ${widthClassName} ${className}`}
    >
      {children}
    </aside>
  );
}

/**
 * Mobile slide-over overlay drawer sharing the same timing and easing as docked panels.
 */
export function MobileSideDrawer({
  side = 'left',
  open,
  onClose,
  ariaLabel,
  panelClassName = 'w-[min(82vw,272px)]',
  children,
}) {
  const anchorClass = side === 'right' ? 'right-0' : 'left-0';
  const hiddenTransform = side === 'right' ? 'translate-x-full' : '-translate-x-full';

  return (
    <div
      className={`md:hidden fixed inset-0 z-50 ${PANEL_OPACITY_TRANSITION} ${
        open ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
      }`}
      aria-hidden={!open}
      inert={!open || undefined}
    >
      <div
        className="absolute inset-0 bg-[var(--bg-backdrop)] backdrop-blur-[2px]"
        onClick={onClose}
      />
      <aside
        aria-label={ariaLabel}
        className={`absolute top-0 bottom-0 ${anchorClass} z-10 h-full shadow-[var(--shadow-floating)] ${PANEL_TRANSFORM_TRANSITION} ${panelClassName} ${
          open ? 'translate-x-0' : hiddenTransform
        }`}
      >
        {children}
      </aside>
    </div>
  );
}
