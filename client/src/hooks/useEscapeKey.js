import { useEffect } from 'react';

export function useEscapeKey(active, onEscape, condition) {
  useEffect(() => {
    if (!active) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && (!condition || condition())) {
        onEscape?.();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [active, onEscape, condition]);
}
