import { useCallback, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import Lenis from 'lenis';
import { useEscapeKey } from '../../../hooks/useEscapeKey.js';

export function useTreeViewport({ people, peopleMap, subjectId, layout, onSetRoot }) {
  const viewportRef = useRef(null);
  const contentRef = useRef(null);
  const stageRef = useRef(null);
  const lenisRef = useRef(null);
  const didAutoFitRef = useRef(false);
  const prevRootRef = useRef(null);
  const dragStartRef = useRef({ x: 0, y: 0, scrollLeft: 0, scrollTop: 0 });
  const lastTapRef = useRef({ time: 0, x: 0, y: 0 });
  const zoomTweenRef = useRef(null);

  const [scale, setScale] = useState(0.95);
  const [dragging, setDragging] = useState(false);
  const [focusedCluster, setFocusedCluster] = useState(null);

  const buildLocalCluster = useCallback(
    (canvasX, canvasY) => {
      if (layout.nodes.length === 0) return null;

      const distanceToNode = (n) => {
        const nx = Math.max(n.x, Math.min(canvasX, n.x + n.width));
        const ny = Math.max(n.y, Math.min(canvasY, n.y + n.height));
        return Math.hypot(canvasX - nx, canvasY - ny);
      };

      const ranked = layout.nodes
        .map((n) => ({ node: n, dist: distanceToNode(n) }))
        .sort((a, b) => a.dist - b.dist);

      const seeds = ranked.filter((r) => r.dist <= 180).slice(0, 2);
      if (seeds.length === 0 && ranked[0]) seeds.push(ranked[0]);

      const ids = new Set(seeds.map((s) => s.node.id));
      const seedIds = new Set(ids);

      for (const p of people) {
        const pid = String(p._id);
        const parents = (p.parentIds || []).map(String);
        const spouses = (p.spouseIds || []).map(String);

        if (seedIds.has(pid)) {
          parents.forEach((x) => ids.add(x));
          spouses.forEach((x) => ids.add(x));
        }
        if (parents.some((parId) => seedIds.has(parId))) {
          ids.add(pid);
          spouses.forEach((x) => ids.add(x));
        }
        if (spouses.some((spId) => seedIds.has(spId))) {
          ids.add(pid);
        }
      }

      const anchor = seeds[0]?.node?.person?.fullName || 'Selected Area';
      return { ids, label: anchor };
    },
    [layout.nodes, people]
  );

  const animateZoomToPoint = useCallback(
    (nextScale, canvasX, canvasY) => {
      const vp = viewportRef.current;
      const stage = stageRef.current;
      const content = contentRef.current;
      if (!vp) return;

      zoomTweenRef.current?.kill();

      const targetScrollLeft = Math.max(0, canvasX * nextScale - vp.clientWidth / 2);
      const targetScrollTop = Math.max(0, canvasY * nextScale - vp.clientHeight / 2);

      if (content) {
        content.style.width = `${Math.ceil(layout.width * nextScale)}px`;
        content.style.height = `${Math.ceil(layout.height * nextScale)}px`;
      }
      if (stage) {
        stage.style.transition = 'none';
      }

      const proxy = { s: scale };
      zoomTweenRef.current = gsap.to(proxy, {
        s: nextScale,
        duration: 0.52,
        ease: 'power3.out',
        onUpdate: () => {
          if (stage) stage.style.transform = `scale(${proxy.s})`;
        },
        onComplete: () => {
          setScale(nextScale);
          if (stage) {
            stage.style.transition = 'transform 180ms cubic-bezier(0.22, 1, 0.36, 1)';
          }
        },
      });

      gsap.to(vp, {
        scrollLeft: targetScrollLeft,
        scrollTop: targetScrollTop,
        duration: 0.52,
        ease: 'power3.out',
        overwrite: true,
      });
    },
    [layout.width, layout.height, scale]
  );

  const fitWholeTree = useCallback(
    (animate = true) => {
      const vp = viewportRef.current;
      if (!vp || layout.units.length === 0) return;

      const availW = Math.max(320, vp.clientWidth - 48);
      const availH = Math.max(240, vp.clientHeight - 48);
      const fitScale = Math.min(availW / layout.width, availH / layout.height);
      const nextScale = Number(Math.max(0.45, Math.min(1.06, fitScale)).toFixed(2));

      const targetX = Math.max(0, (layout.width * nextScale - vp.clientWidth) / 2);
      const targetY = Math.max(0, (layout.height * nextScale - vp.clientHeight) / 2);

      setFocusedCluster(null);
      setScale(nextScale);

      if (animate) {
        gsap.to(vp, {
          scrollLeft: targetX,
          scrollTop: targetY,
          duration: 0.55,
          ease: 'power3.out',
          overwrite: true,
        });
      } else {
        vp.scrollLeft = targetX;
        vp.scrollTop = targetY;
      }
    },
    [layout.units.length, layout.width, layout.height]
  );

  const centerOnSubject = useCallback(
    (animate = true) => {
      const vp = viewportRef.current;
      if (!vp || layout.nodes.length === 0) return;

      const targetNode = layout.nodes.find((n) => n.id === String(subjectId));
      if (!targetNode) {
        // If "You" is not in the currently displayed subtree, focus directly on You
        if (subjectId && peopleMap.has(String(subjectId)) && onSetRoot) {
          onSetRoot(String(subjectId));
          return;
        }
        fitWholeTree(animate);
        return;
      }

      const nextScale = vp.clientWidth < 640 ? 0.85 : 1;
      setFocusedCluster(null);
      if (animate) {
        animateZoomToPoint(nextScale, targetNode.centerX, targetNode.centerY);
      } else {
        setScale(nextScale);
        vp.scrollLeft = Math.max(0, targetNode.centerX * nextScale - vp.clientWidth / 2);
        vp.scrollTop = Math.max(0, targetNode.centerY * nextScale - vp.clientHeight / 2);
      }
    },
    [layout.nodes, subjectId, peopleMap, onSetRoot, fitWholeTree, animateZoomToPoint]
  );

  const resetFocusView = useCallback(() => {
    setFocusedCluster(null);
    fitWholeTree(true);
  }, [fitWholeTree]);

  const handleDoubleTapAtClient = useCallback(
    (clientX, clientY) => {
      const vp = viewportRef.current;
      if (!vp || layout.nodes.length === 0) return;

      const rect = vp.getBoundingClientRect();
      const canvasX = (clientX - rect.left + vp.scrollLeft) / scale;
      const canvasY = (clientY - rect.top + vp.scrollTop) / scale;

      if (focusedCluster && scale >= 1.32) {
        resetFocusView();
        return;
      }

      const cluster = buildLocalCluster(canvasX, canvasY);
      const nextScale = Math.min(1.8, Math.max(1.38, Number((scale * 1.45).toFixed(2))));
      setFocusedCluster(cluster);
      animateZoomToPoint(nextScale, canvasX, canvasY);
    },
    [
      layout.nodes.length,
      scale,
      focusedCluster,
      buildLocalCluster,
      animateZoomToPoint,
      resetFocusView,
    ]
  );

  useEffect(() => () => zoomTweenRef.current?.kill(), []);
  useEscapeKey(Boolean(focusedCluster), resetFocusView);

  // Smooth scrolling via Lenis
  useEffect(() => {
    const wrapper = viewportRef.current;
    const content = contentRef.current;
    if (!wrapper || !content || people.length === 0) return undefined;

    const lenis = new Lenis({
      wrapper,
      content,
      duration: 1.0,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      orientation: 'vertical',
      gestureOrientation: 'both',
      smoothWheel: true,
      wheelMultiplier: 0.95,
      touchMultiplier: 1.15,
    });
    lenisRef.current = lenis;

    let rafId = 0;
    const raf = (time) => {
      lenis.raf(time);
      rafId = requestAnimationFrame(raf);
    };
    rafId = requestAnimationFrame(raf);

    return () => {
      cancelAnimationFrame(rafId);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, [people.length]);

  useEffect(() => {
    didAutoFitRef.current = false;
  }, [subjectId]);

  useEffect(() => {
    if (layout.units.length > 0 && !didAutoFitRef.current) {
      didAutoFitRef.current = true;
      prevRootRef.current = layout.activeRootId;
      const id = requestAnimationFrame(() => fitWholeTree(false));
      return () => cancelAnimationFrame(id);
    }
    return undefined;
  }, [layout.units.length, layout.activeRootId, fitWholeTree]);

  // Smoothly auto-fit whenever the active root node changes
  useEffect(() => {
    if (!didAutoFitRef.current) return undefined;
    if (prevRootRef.current === layout.activeRootId) return undefined;
    prevRootRef.current = layout.activeRootId;
    const id = requestAnimationFrame(() => fitWholeTree(true));
    return () => cancelAnimationFrame(id);
  }, [layout.activeRootId, fitWholeTree]);

  const handlePointerDown = (e) => {
    if (e.target.closest('[data-node-btn="true"]')) return;
    const vp = viewportRef.current;
    if (!vp) return;
    setDragging(true);
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      scrollLeft: vp.scrollLeft,
      scrollTop: vp.scrollTop,
    };
  };

  const handlePointerMove = (e) => {
    if (!dragging || !viewportRef.current) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    viewportRef.current.scrollLeft = dragStartRef.current.scrollLeft - dx;
    viewportRef.current.scrollTop = dragStartRef.current.scrollTop - dy;
  };

  const handlePointerUp = () => setDragging(false);

  const handleDoubleClick = (e) => {
    e.preventDefault();
    handleDoubleTapAtClient(e.clientX, e.clientY);
  };

  const handleTouchEnd = (e) => {
    if (e.changedTouches.length !== 1) return;
    const touch = e.changedTouches[0];
    const now = Date.now();
    const dt = now - lastTapRef.current.time;
    const dist = Math.hypot(
      touch.clientX - lastTapRef.current.x,
      touch.clientY - lastTapRef.current.y
    );

    if (dt > 0 && dt < 320 && dist < 34) {
      e.preventDefault();
      lastTapRef.current = { time: 0, x: 0, y: 0 };
      handleDoubleTapAtClient(touch.clientX, touch.clientY);
    } else {
      lastTapRef.current = { time: now, x: touch.clientX, y: touch.clientY };
    }
  };

  const handleWheel = (e) => {
    const vp = viewportRef.current;
    if (!vp) return;
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.09 : 0.91;
      setScale((prev) => Math.min(2.0, Math.max(0.4, Number((prev * factor).toFixed(2)))));
    } else if (e.shiftKey && Math.abs(e.deltaY) > 0) {
      e.preventDefault();
      gsap.to(vp, {
        scrollLeft: vp.scrollLeft + e.deltaY * 1.4,
        duration: 0.28,
        ease: 'power2.out',
        overwrite: 'auto',
      });
    } else if (Math.abs(e.deltaX) > 0) {
      vp.scrollLeft += e.deltaX;
    }
  };

  const adjustZoom = (delta) => {
    setScale((prev) => Math.min(2.0, Math.max(0.4, Number((prev + delta).toFixed(2)))));
  };

  return {
    viewportRef,
    contentRef,
    stageRef,
    scale,
    dragging,
    focusedCluster,
    setFocusedCluster,
    fitWholeTree,
    centerOnSubject,
    resetFocusView,
    adjustZoom,
    handlePointerDown,
    handlePointerMove,
    handlePointerUp,
    handleDoubleClick,
    handleTouchEnd,
    handleWheel,
  };
}
