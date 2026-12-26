import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import Lenis from 'lenis';
import { useEscapeKey } from '../../../hooks/useEscapeKey.js';
import {
  DESKTOP_MEDIA_QUERY,
  LEFT_PANEL_COLLAPSED_PX,
  LEFT_PANEL_EXPANDED_PX,
  PANEL_TRANSITION_MS,
  evaluateCubicBezier,
  getRightPanelOpenWidthPx,
} from '../../../components/layout/SidePanel.jsx';

const MIN_SCALE = 0.2;
const MAX_SCALE = 2.0;
const MAX_FIT_SCALE = 1.06;
const DEFAULT_FULL_TREE_SCALE = 0.5;
const STAGE_ZOOM_TRANSITION = 'transform 180ms cubic-bezier(0.22, 1, 0.36, 1)';

function computeCenteredTransform(layoutWidth, layoutHeight, viewportWidth, viewportHeight, scale) {
  return {
    scale,
    scrollLeft: Math.max(0, (layoutWidth * scale - viewportWidth) / 2),
    scrollTop: Math.max(0, (layoutHeight * scale - viewportHeight) / 2),
  };
}

function computeFitTransform(layoutWidth, layoutHeight, viewportWidth, viewportHeight) {
  const padX = Math.min(48, Math.max(24, viewportWidth * 0.08));
  const padY = Math.min(96, Math.max(48, viewportHeight * 0.1));
  const availW = Math.max(120, viewportWidth - padX);
  const availH = Math.max(120, viewportHeight - padY);
  const fitScale = Math.min(availW / layoutWidth, availH / layoutHeight);
  const scale = Number(Math.max(MIN_SCALE, Math.min(MAX_FIT_SCALE, fitScale)).toFixed(2));
  return computeCenteredTransform(layoutWidth, layoutHeight, viewportWidth, viewportHeight, scale);
}

function computeDefaultTransform(
  layoutWidth,
  layoutHeight,
  viewportWidth,
  viewportHeight,
  isFullTree
) {
  if (isFullTree) {
    return computeCenteredTransform(
      layoutWidth,
      layoutHeight,
      viewportWidth,
      viewportHeight,
      DEFAULT_FULL_TREE_SCALE
    );
  }
  return computeFitTransform(layoutWidth, layoutHeight, viewportWidth, viewportHeight);
}

export function useTreeViewport({
  people,
  peopleMap,
  subjectId,
  layout,
  onSetRoot,
  leftSidebarOpen = false,
  rightSidebarOpen = false,
}) {
  const viewportRef = useRef(null);
  const contentRef = useRef(null);
  const stageRef = useRef(null);
  const lenisRef = useRef(null);
  const didAutoFitRef = useRef(false);
  const prevRootRef = useRef(null);
  const prevPanelsRef = useRef({ left: leftSidebarOpen, right: rightSidebarOpen });
  const dragStartRef = useRef({ x: 0, y: 0, scrollLeft: 0, scrollTop: 0 });
  const lastTapRef = useRef({ time: 0, x: 0, y: 0 });
  const zoomTweenRef = useRef(null);
  const panelFitRafRef = useRef(null);
  const initialScale = layout.activeRootId ? 0.95 : DEFAULT_FULL_TREE_SCALE;
  const currentScaleRef = useRef(initialScale);

  const [scale, setScale] = useState(initialScale);
  const [dragging, setDragging] = useState(false);
  const [focusedCluster, setFocusedCluster] = useState(null);

  useEffect(() => {
    if (!panelFitRafRef.current && !zoomTweenRef.current) {
      currentScaleRef.current = scale;
    }
  }, [scale]);

  const cancelPanelFit = useCallback((syncState = true) => {
    if (panelFitRafRef.current === null) return;
    cancelAnimationFrame(panelFitRafRef.current);
    panelFitRafRef.current = null;
    if (stageRef.current) {
      stageRef.current.style.transition = STAGE_ZOOM_TRANSITION;
    }
    lenisRef.current?.start();
    if (syncState) {
      setScale(Number(Math.max(MIN_SCALE, Math.min(MAX_SCALE, currentScaleRef.current)).toFixed(2)));
    }
  }, []);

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

      cancelPanelFit(false);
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

      const proxy = { s: currentScaleRef.current };
      zoomTweenRef.current = gsap.to(proxy, {
        s: nextScale,
        duration: 0.52,
        ease: 'power3.out',
        onUpdate: () => {
          currentScaleRef.current = proxy.s;
          if (stage) stage.style.transform = `scale(${proxy.s})`;
        },
        onComplete: () => {
          zoomTweenRef.current = null;
          currentScaleRef.current = nextScale;
          setScale(nextScale);
          if (stage) {
            stage.style.transition = STAGE_ZOOM_TRANSITION;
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
    [layout.width, layout.height, cancelPanelFit]
  );

  const applyTreeView = useCallback(
    (animate = true, useDefaultFullScale = false) => {
      const vp = viewportRef.current;
      if (!vp || layout.units.length === 0) return;

      cancelPanelFit(false);
      zoomTweenRef.current?.kill();
      zoomTweenRef.current = null;

      const {
        scale: nextScale,
        scrollLeft: targetX,
        scrollTop: targetY,
      } = useDefaultFullScale
        ? computeDefaultTransform(
            layout.width,
            layout.height,
            vp.clientWidth,
            vp.clientHeight,
            !layout.activeRootId
          )
        : computeFitTransform(layout.width, layout.height, vp.clientWidth, vp.clientHeight);

      currentScaleRef.current = nextScale;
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
    [layout.units.length, layout.width, layout.height, layout.activeRootId, cancelPanelFit]
  );

  const fitWholeTree = useCallback(
    (animate = true) => applyTreeView(animate, false),
    [applyTreeView]
  );

  const resetToDefaultView = useCallback(
    (animate = true) => applyTreeView(animate, true),
    [applyTreeView]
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
    resetToDefaultView(true);
  }, [resetToDefaultView]);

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

  useEffect(
    () => () => {
      zoomTweenRef.current?.kill();
      if (panelFitRafRef.current !== null) {
        cancelAnimationFrame(panelFitRafRef.current);
        panelFitRafRef.current = null;
      }
    },
    []
  );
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
      const id = requestAnimationFrame(() => resetToDefaultView(false));
      return () => cancelAnimationFrame(id);
    }
    return undefined;
  }, [layout.units.length, layout.activeRootId, resetToDefaultView]);

  // Smoothly auto-fit (or default to 50% for the full tree) whenever the active root node changes
  useEffect(() => {
    if (!didAutoFitRef.current) return undefined;
    if (prevRootRef.current === layout.activeRootId) return undefined;
    prevRootRef.current = layout.activeRootId;
    // If a sidebar transition already scheduled a target-width fit for this same render, let it drive
    if (panelFitRafRef.current !== null) return undefined;
    const id = requestAnimationFrame(() => resetToDefaultView(true));
    return () => cancelAnimationFrame(id);
  }, [layout.activeRootId, resetToDefaultView]);

  // Smoothly refit and re-center the entire tree in lockstep with left/right sidebar transitions
  useLayoutEffect(() => {
    const prev = prevPanelsRef.current;
    if (prev.left === leftSidebarOpen && prev.right === rightSidebarOpen) {
      return undefined;
    }
    prevPanelsRef.current = { left: leftSidebarOpen, right: rightSidebarOpen };

    if (!didAutoFitRef.current || layout.units.length === 0) return undefined;
    const vp = viewportRef.current;
    const content = contentRef.current;
    const stage = stageRef.current;
    if (!vp || !content || !stage) return undefined;

    // Mobile sidebars are fixed overlay drawers and do not alter available canvas width
    if (typeof window !== 'undefined' && !window.matchMedia(DESKTOP_MEDIA_QUERY).matches) {
      return undefined;
    }

    cancelPanelFit(false);
    zoomTweenRef.current?.kill();
    zoomTweenRef.current = null;
    gsap.killTweensOf(vp);

    const shell = vp.closest('[data-workspace-shell]');
    const shellWidth = shell ? shell.getBoundingClientRect().width : window.innerWidth;
    const targetLeft = leftSidebarOpen ? LEFT_PANEL_EXPANDED_PX : LEFT_PANEL_COLLAPSED_PX;
    const targetRight = rightSidebarOpen ? getRightPanelOpenWidthPx(window.innerWidth) : 0;
    const targetViewportWidth = Math.max(160, shellWidth - targetLeft - targetRight);
    const targetViewportHeight = vp.clientHeight;

    const {
      scale: targetScale,
      scrollLeft: targetScrollLeft,
      scrollTop: targetScrollTop,
    } = computeDefaultTransform(
      layout.width,
      layout.height,
      targetViewportWidth,
      targetViewportHeight,
      !layout.activeRootId
    );

    setFocusedCluster((curr) => (curr ? null : curr));

    const startScale = currentScaleRef.current;
    const startScrollLeft = vp.scrollLeft;
    const startScrollTop = vp.scrollTop;

    const needsScaleChange = Math.abs(targetScale - startScale) > 0.005;
    const needsScrollChange =
      Math.abs(targetScrollLeft - startScrollLeft) > 1 ||
      Math.abs(targetScrollTop - startScrollTop) > 1;

    if (!needsScaleChange && !needsScrollChange) {
      return undefined;
    }

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      currentScaleRef.current = targetScale;
      content.style.width = `${Math.ceil(layout.width * targetScale)}px`;
      content.style.height = `${Math.ceil(layout.height * targetScale)}px`;
      stage.style.transform = `scale(${targetScale})`;
      vp.scrollLeft = targetScrollLeft;
      vp.scrollTop = targetScrollTop;
      setScale(targetScale);
      lenisRef.current?.resize();
      return undefined;
    }

    stage.style.transition = 'none';
    lenisRef.current?.stop();
    const startTime = performance.now();

    const tick = (now) => {
      const t = Math.min(1, (now - startTime) / PANEL_TRANSITION_MS);
      const p = evaluateCubicBezier(t);
      const s = startScale + (targetScale - startScale) * p;

      currentScaleRef.current = s;
      content.style.width = `${Math.ceil(layout.width * s)}px`;
      content.style.height = `${Math.ceil(layout.height * s)}px`;
      stage.style.transform = `scale(${s})`;
      vp.scrollLeft = startScrollLeft + (targetScrollLeft - startScrollLeft) * p;
      vp.scrollTop = startScrollTop + (targetScrollTop - startScrollTop) * p;

      if (t < 1) {
        panelFitRafRef.current = requestAnimationFrame(tick);
      } else {
        panelFitRafRef.current = null;
        currentScaleRef.current = targetScale;
        content.style.width = `${Math.ceil(layout.width * targetScale)}px`;
        content.style.height = `${Math.ceil(layout.height * targetScale)}px`;
        stage.style.transform = `scale(${targetScale})`;
        vp.scrollLeft = targetScrollLeft;
        vp.scrollTop = targetScrollTop;
        stage.style.transition = STAGE_ZOOM_TRANSITION;
        lenisRef.current?.start();
        lenisRef.current?.resize();
        setScale(targetScale);
      }
    };

    panelFitRafRef.current = requestAnimationFrame(tick);
    return undefined;
  }, [
    leftSidebarOpen,
    rightSidebarOpen,
    layout.width,
    layout.height,
    layout.units.length,
    layout.activeRootId,
    cancelPanelFit,
  ]);

  const handlePointerDown = (e) => {
    if (e.target.closest('[data-node-btn="true"]')) return;
    const vp = viewportRef.current;
    if (!vp) return;
    cancelPanelFit(true);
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
      cancelPanelFit(false);
      const factor = e.deltaY < 0 ? 1.09 : 0.91;
      const next = Math.min(MAX_SCALE, Math.max(MIN_SCALE, Number((currentScaleRef.current * factor).toFixed(2))));
      currentScaleRef.current = next;
      setScale(next);
    } else if (e.shiftKey && Math.abs(e.deltaY) > 0) {
      e.preventDefault();
      cancelPanelFit(true);
      gsap.to(vp, {
        scrollLeft: vp.scrollLeft + e.deltaY * 1.4,
        duration: 0.28,
        ease: 'power2.out',
        overwrite: 'auto',
      });
    } else if (Math.abs(e.deltaX) > 0) {
      cancelPanelFit(true);
      vp.scrollLeft += e.deltaX;
    }
  };

  const adjustZoom = (delta) => {
    cancelPanelFit(false);
    const next = Math.min(MAX_SCALE, Math.max(MIN_SCALE, Number((currentScaleRef.current + delta).toFixed(2))));
    currentScaleRef.current = next;
    setScale(next);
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
