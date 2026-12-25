import { useEffect } from 'react';
import gsap from 'gsap';

/**
 * Sleek left-to-right GSAP draw-in transition on load and root switches.
 */
export function useTreeAnimations({ stageRef, unitsLength, layoutSignature }) {
  useEffect(() => {
    if (!stageRef.current || unitsLength === 0) return undefined;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return undefined;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        '[data-anim="node"]',
        { opacity: 0, x: -10 },
        {
          opacity: 1,
          x: 0,
          duration: 0.42,
          ease: 'power2.out',
          stagger: { amount: 0.24, from: 'start' },
          clearProps: 'transform',
        }
      );

      const solidPaths = gsap.utils.toArray('[data-anim="bezier-solid"]');
      solidPaths.forEach((pathEl) => {
        if (typeof pathEl.getTotalLength !== 'function') return;
        const len = pathEl.getTotalLength();
        if (!len || !Number.isFinite(len)) return;
        gsap.set(pathEl, { strokeDasharray: len, strokeDashoffset: len });
      });
      if (solidPaths.length > 0) {
        gsap.to(solidPaths, {
          strokeDashoffset: 0,
          duration: 0.62,
          delay: 0.05,
          stagger: 0.01,
          ease: 'power2.out',
          clearProps: 'strokeDasharray,strokeDashoffset',
        });
      }

      gsap.fromTo(
        '[data-anim="bezier-soft"]',
        { opacity: 0 },
        {
          opacity: 1,
          duration: 0.48,
          delay: 0.16,
          ease: 'power1.out',
        }
      );
    }, stageRef);

    return () => ctx.revert();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layoutSignature]);
}
