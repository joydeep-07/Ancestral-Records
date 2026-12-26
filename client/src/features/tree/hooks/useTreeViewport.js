import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import Lenis from 'lenis';
import { useEscapeKey } from '../../../hooks/useEscapeKey.js';
import { findDefaultRootPersonId } from '../utils/rootSelection.js';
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
const DEFAULT_MOBILE_SCALE = 0.5;
const MOBILE_PHONE_MEDIA_QUERY = '(max-width: 639px)';
const STAGE_ZOOM_TRANSITION = 'transform 180ms cubic-bezier(0.22, 1, 0.36, 1)';
const TAP_SLOP_PX = 6;

function isMobilePhoneViewport() {
  return typeof window !== 'undefined' && Boolean(window.matchMedia?.(MOBILE_PHONE_MEDIA_QUERY).matches);
}

function clampScale(value) {
  return Math.max(MIN_SCALE, Math.min(MAX_SCALE, value));
}

function getAnchorFromViewportPoint(vp, layoutWidth, layoutHeight, scale, vpX, vpY) {
  const contentW = Math.max(vp.clientWidth, layoutWidth * scale);
  const contentH = Math.max(vp.clientHeight, layoutHeight * scale);
  return {
    dx: (vp.scrollLeft + vpX - contentW / 2) / scale,
    dy: (vp.scrollTop + vpY - contentH / 2) / scale,
  };
}

function getScrollForAnchor(vp, layoutWidth, layoutHeight, scale, vpX, vpY, anchor) {
  const contentW = Math.max(vp.clientWidth, layoutWidth * scale);
  const contentH = Math.max(vp.clientHeight, layoutHeight * scale);
  return {
    scrollLeft: Math.max(0, contentW / 2 + anchor.dx * scale - vpX),
    scrollTop: Math.max(0, contentH / 2 + anchor.dy * scale - vpY),
  };
}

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
  const isMobile = isMobilePhoneViewport();
  if (isFullTree || isMobile) {
    return computeCenteredTransform(
      layoutWidth,
      layoutHeight,
      viewportWidth,
      viewportHeight,
      isMobile ? DEFAULT_MOBILE_SCALE : DEFAULT_FULL_TREE_SCALE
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
  const pinchRafRef = useRef(null);
  const pendingPinchRef = useRef(null);
  const wheelTransitionTimerRef = useRef(null);
  const gestureRef = useRef({ mode: 'none', moved: false });
  const suppressTapRef = useRef(false);
  const layoutSizeRef = useRef({ width: layout.width, height: layout.height });
  const handleDoubleTapRef = useRef(null);
  const initialScale = isMobilePhoneViewport()
    ? DEFAULT_MOBILE_SCALE
    : layout.activeRootId
      ? 0.95
      : DEFAULT_FULL_TREE_SCALE;
  const currentScaleRef = useRef(initialScale);

  layoutSizeRef.current = { width: layout.width, height: layout.height };

  const [scale, setScale] = useState(initialScale);
  const [dragging, setDragging] = useState(false);
  const [focusedCluster, setFocusedCluster] = useState(null);

  useEffect(() => {
    if (
      !panelFitRafRef.current &&
      !zoomTweenRef.current &&
      gestureRef.current.mode !== 'pinch' &&
      wheelTransitionTimerRef.current === null
    ) {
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
      if (layout.nodes.length === 0) return;

      const grandfatherRootId = findDefaultRootPersonId(people, subjectId);
      setFocusedCluster(null);

      if (grandfatherRootId && onSetRoot && layout.activeRootId !== String(grandfatherRootId)) {
        onSetRoot(String(grandfatherRootId));
        return;
      }

      fitWholeTree(animate);
    },
    [layout.nodes.length, layout.activeRootId, people, subjectId, onSetRoot, fitWholeTree]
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
      const vpX = clientX - rect.left;
      const vpY = clientY - rect.top;
      const activeScale = currentScaleRef.current;
      const anchor = getAnchorFromViewportPoint(vp, layout.width, layout.height, activeScale, vpX, vpY);
      const canvasX = layout.width / 2 + anchor.dx;
      const canvasY = layout.height / 2 + anchor.dy;

      if (focusedCluster && activeScale >= 1.32) {
        resetFocusView();
        return;
      }

      const cluster = buildLocalCluster(canvasX, canvasY);
      const nextScale = Math.min(1.8, Math.max(1.38, Number((activeScale * 1.45).toFixed(2))));
      setFocusedCluster(cluster);
      animateZoomToPoint(nextScale, canvasX, canvasY);
    },
    [
      layout.nodes.length,
      layout.width,
      layout.height,
      focusedCluster,
      buildLocalCluster,
      animateZoomToPoint,
      resetFocusView,
    ]
  );

  handleDoubleTapRef.current = handleDoubleTapAtClient;

  useEffect(
    () => () => {
      zoomTweenRef.current?.kill();
      if (panelFitRafRef.current !== null) {
        cancelAnimationFrame(panelFitRafRef.current);
        panelFitRafRef.current = null;
      }
      if (pinchRafRef.current !== null) {
        cancelAnimationFrame(pinchRafRef.current);
        pinchRafRef.current = null;
      }
      if (wheelTransitionTimerRef.current !== null) {
        clearTimeout(wheelTransitionTimerRef.current);
        wheelTransitionTimerRef.current = null;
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

  // Native non-passive touch (pinch-to-zoom + 1-finger pan), wheel (trackpad pinch), and Safari gesture handlers
  useEffect(() => {
    const vp = viewportRef.current;
    if (!vp || people.length === 0) return undefined;

    const applyScaleLive = (nextScale, vpX, vpY, anchor) => {
      const stage = stageRef.current;
      const content = contentRef.current;
      const { width, height } = layoutSizeRef.current;
      const { scrollLeft, scrollTop } = getScrollForAnchor(
        vp,
        width,
        height,
        nextScale,
        vpX,
        vpY,
        anchor
      );

      currentScaleRef.current = nextScale;
      if (content) {
        content.style.width = `${Math.ceil(width * nextScale)}px`;
        content.style.height = `${Math.ceil(height * nextScale)}px`;
      }
      if (stage) {
        stage.style.transition = 'none';
        stage.style.transform = `scale(${nextScale})`;
      }
      vp.scrollLeft = scrollLeft;
      vp.scrollTop = scrollTop;
    };

    const flushPendingPinch = () => {
      if (pinchRafRef.current !== null) {
        cancelAnimationFrame(pinchRafRef.current);
        pinchRafRef.current = null;
      }
      const pending = pendingPinchRef.current;
      if (!pending) return;
      pendingPinchRef.current = null;
      applyScaleLive(pending.scale, pending.midX, pending.midY, pending.anchor);
    };

    const getClampedViewportPoint = (clientX, clientY) => {
      const rect = vp.getBoundingClientRect();
      return {
        x: Math.max(0, Math.min(rect.width, clientX - rect.left)),
        y: Math.max(0, Math.min(rect.height, clientY - rect.top)),
      };
    };

    const isInsideDialog = (target) =>
      target instanceof Element && Boolean(target.closest('[role="dialog"]'));

    const startPinch = (touches) => {
      const t1 = touches[0];
      const t2 = touches[1];
      const startDist = Math.max(1, Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY));
      const mid = getClampedViewportPoint(
        (t1.clientX + t2.clientX) / 2,
        (t1.clientY + t2.clientY) / 2
      );
      const startScale = currentScaleRef.current;
      const { width, height } = layoutSizeRef.current;
      const anchor = getAnchorFromViewportPoint(vp, width, height, startScale, mid.x, mid.y);

      cancelPanelFit(false);
      zoomTweenRef.current?.kill();
      zoomTweenRef.current = null;
      gsap.killTweensOf(vp);
      lenisRef.current?.stop();
      setDragging(false);

      if (stageRef.current) {
        stageRef.current.style.transition = 'none';
      }

      gestureRef.current = {
        mode: 'pinch',
        startDist,
        startScale,
        anchor,
        moved: true,
      };
      suppressTapRef.current = true;
    };

    const finishPinch = (remainingTouches, remainingInViewport) => {
      flushPendingPinch();
      const finalScale = Number(clampScale(currentScaleRef.current).toFixed(2));
      currentScaleRef.current = finalScale;

      if (stageRef.current) {
        stageRef.current.style.transform = `scale(${finalScale})`;
        stageRef.current.style.transition = STAGE_ZOOM_TRANSITION;
      }
      if (contentRef.current) {
        const { width, height } = layoutSizeRef.current;
        contentRef.current.style.width = `${Math.ceil(width * finalScale)}px`;
        contentRef.current.style.height = `${Math.ceil(height * finalScale)}px`;
      }
      setScale(finalScale);

      if (remainingTouches.length === 1 && remainingInViewport) {
        const touch = remainingTouches[0];
        gestureRef.current = {
          mode: 'pan',
          startX: touch.clientX,
          startY: touch.clientY,
          startScrollLeft: vp.scrollLeft,
          startScrollTop: vp.scrollTop,
          moved: true,
        };
        suppressTapRef.current = true;
      } else {
        gestureRef.current = { mode: 'none', moved: false };
        lenisRef.current?.start();
        lenisRef.current?.resize();
      }
    };

    // Document-level capture handlers prevent whole-website zoom everywhere and redirect pinch to TreeCanvas
    const onDocumentTouchStart = (e) => {
      if (e.touches.length >= 2) {
        e.preventDefault();
        if (!isInsideDialog(e.target)) {
          startPinch(e.touches);
        }
      }
    };

    const onDocumentTouchMove = (e) => {
      if (e.touches.length >= 2) {
        e.preventDefault();
        if (isInsideDialog(e.target)) return;
        if (gestureRef.current.mode !== 'pinch') {
          startPinch(e.touches);
          return;
        }
        const t1 = e.touches[0];
        const t2 = e.touches[1];
        const dist = Math.max(1, Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY));
        const mid = getClampedViewportPoint(
          (t1.clientX + t2.clientX) / 2,
          (t1.clientY + t2.clientY) / 2
        );
        const g = gestureRef.current;
        const nextScale = clampScale(g.startScale * (dist / g.startDist));

        pendingPinchRef.current = { scale: nextScale, midX: mid.x, midY: mid.y, anchor: g.anchor };
        if (pinchRafRef.current === null) {
          pinchRafRef.current = requestAnimationFrame(() => {
            pinchRafRef.current = null;
            const pending = pendingPinchRef.current;
            if (!pending) return;
            pendingPinchRef.current = null;
            applyScaleLive(pending.scale, pending.midX, pending.midY, pending.anchor);
          });
        }
      }
    };

    const onDocumentTouchEnd = (e) => {
      if (gestureRef.current.mode === 'pinch' && e.touches.length < 2) {
        const remainingInViewport =
          e.touches.length === 1 && vp.contains(e.touches[0].target);
        finishPinch(e.touches, remainingInViewport);
      }
      if (e.touches.length === 0) {
        suppressTapRef.current = false;
      }
    };

    const onDocumentWheel = (e) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        if (isInsideDialog(e.target)) return;

        cancelPanelFit(false);
        zoomTweenRef.current?.kill();
        zoomTweenRef.current = null;

        const multiplier = e.deltaMode === 1 ? 16 : 1;
        const clampedDelta = Math.max(-40, Math.min(40, e.deltaY * multiplier));
        const factor = Math.exp(-clampedDelta * 0.0028);
        const prevScale = currentScaleRef.current;
        const nextScale = Number(clampScale(prevScale * factor).toFixed(3));
        const pt = getClampedViewportPoint(e.clientX, e.clientY);
        const { width, height } = layoutSizeRef.current;
        const anchor = getAnchorFromViewportPoint(vp, width, height, prevScale, pt.x, pt.y);

        applyScaleLive(nextScale, pt.x, pt.y, anchor);
        setScale(nextScale);

        if (wheelTransitionTimerRef.current !== null) {
          clearTimeout(wheelTransitionTimerRef.current);
        }
        wheelTransitionTimerRef.current = setTimeout(() => {
          wheelTransitionTimerRef.current = null;
          const settledScale = Number(clampScale(currentScaleRef.current).toFixed(2));
          currentScaleRef.current = settledScale;
          setScale(settledScale);
          if (stageRef.current && gestureRef.current.mode !== 'pinch') {
            stageRef.current.style.transition = STAGE_ZOOM_TRANSITION;
          }
          lenisRef.current?.resize();
        }, 140);
      }
    };

    const onGestureBlock = (e) => {
      e.preventDefault();
    };

    // Viewport-scoped single-finger pan, double-tap, and horizontal wheel scrolling
    const onTouchStart = (e) => {
      if (e.target instanceof Element && e.target.closest('[data-drag-handle="true"]')) {
        return;
      }
      if (e.touches.length === 1 && gestureRef.current.mode !== 'pinch') {
        const touch = e.touches[0];
        gestureRef.current = {
          mode: 'pan',
          startX: touch.clientX,
          startY: touch.clientY,
          startScrollLeft: vp.scrollLeft,
          startScrollTop: vp.scrollTop,
          moved: false,
        };
      }
    };

    const onTouchMove = (e) => {
      if (e.touches.length === 1 && gestureRef.current.mode === 'pan') {
        const touch = e.touches[0];
        const g = gestureRef.current;
        const dx = touch.clientX - g.startX;
        const dy = touch.clientY - g.startY;

        if (!g.moved && Math.hypot(dx, dy) > TAP_SLOP_PX) {
          g.moved = true;
          suppressTapRef.current = true;
          cancelPanelFit(true);
          zoomTweenRef.current?.kill();
          zoomTweenRef.current = null;
          gsap.killTweensOf(vp);
          lenisRef.current?.stop();
        }

        if (g.moved) {
          e.preventDefault();
          vp.scrollLeft = g.startScrollLeft - dx;
          vp.scrollTop = g.startScrollTop - dy;
        }
      }
    };

    const onTouchEnd = (e) => {
      if (gestureRef.current.mode === 'pinch' || e.touches.length > 0) return;

      const wasMoved = gestureRef.current.mode === 'pan' && gestureRef.current.moved;
      gestureRef.current = { mode: 'none', moved: false };

      if (wasMoved) {
        lenisRef.current?.start();
        lenisRef.current?.resize();
      } else if (!suppressTapRef.current && e.type === 'touchend' && e.changedTouches.length === 1) {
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
          handleDoubleTapRef.current?.(touch.clientX, touch.clientY);
        } else {
          lastTapRef.current = { time: now, x: touch.clientX, y: touch.clientY };
        }
      }
    };

    const onWheel = (e) => {
      if (e.ctrlKey || e.metaKey) return;
      if (e.shiftKey && Math.abs(e.deltaY) > 0) {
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

    document.addEventListener('touchstart', onDocumentTouchStart, { passive: false, capture: true });
    document.addEventListener('touchmove', onDocumentTouchMove, { passive: false, capture: true });
    document.addEventListener('touchend', onDocumentTouchEnd, { passive: false, capture: true });
    document.addEventListener('touchcancel', onDocumentTouchEnd, { passive: false, capture: true });
    document.addEventListener('wheel', onDocumentWheel, { passive: false, capture: true });
    document.addEventListener('gesturestart', onGestureBlock, { passive: false, capture: true });
    document.addEventListener('gesturechange', onGestureBlock, { passive: false, capture: true });
    document.addEventListener('gestureend', onGestureBlock, { passive: false, capture: true });

    vp.addEventListener('touchstart', onTouchStart, { passive: false });
    vp.addEventListener('touchmove', onTouchMove, { passive: false });
    vp.addEventListener('touchend', onTouchEnd, { passive: false });
    vp.addEventListener('touchcancel', onTouchEnd, { passive: false });
    vp.addEventListener('wheel', onWheel, { passive: false });

    return () => {
      document.removeEventListener('touchstart', onDocumentTouchStart, true);
      document.removeEventListener('touchmove', onDocumentTouchMove, true);
      document.removeEventListener('touchend', onDocumentTouchEnd, true);
      document.removeEventListener('touchcancel', onDocumentTouchEnd, true);
      document.removeEventListener('wheel', onDocumentWheel, true);
      document.removeEventListener('gesturestart', onGestureBlock, true);
      document.removeEventListener('gesturechange', onGestureBlock, true);
      document.removeEventListener('gestureend', onGestureBlock, true);

      vp.removeEventListener('touchstart', onTouchStart);
      vp.removeEventListener('touchmove', onTouchMove);
      vp.removeEventListener('touchend', onTouchEnd);
      vp.removeEventListener('touchcancel', onTouchEnd);
      vp.removeEventListener('wheel', onWheel);
      if (pinchRafRef.current !== null) {
        cancelAnimationFrame(pinchRafRef.current);
        pinchRafRef.current = null;
      }
      pendingPinchRef.current = null;
      if (wheelTransitionTimerRef.current !== null) {
        clearTimeout(wheelTransitionTimerRef.current);
        wheelTransitionTimerRef.current = null;
      }
    };
  }, [people.length, cancelPanelFit]);

  const handlePointerDown = (e) => {
    if (e.pointerType === 'touch') return;
    if (
      e.target.closest('[data-node-btn="true"]') ||
      e.target.closest('[data-drag-handle="true"]')
    ) {
      return;
    }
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
    if (e.pointerType === 'touch' || !dragging || !viewportRef.current) return;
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

  const adjustZoom = (delta) => {
    cancelPanelFit(false);
    const next = Number(clampScale(currentScaleRef.current + delta).toFixed(2));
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
  };
}
