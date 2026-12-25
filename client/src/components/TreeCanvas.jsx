import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import Lenis from 'lenis';
import {
  Search,
  ZoomIn,
  ZoomOut,
  LocateFixed,
  CheckCircle2,
  Clock,
  Mail,
  X,
} from 'lucide-react';
import {
  buildTreeLayout,
  CARD_WIDTH,
  CARD_HEIGHT,
  GOOGLE_COLORS,
} from '../lib/treeLayout.js';
import { getBranch, getRelationship } from '../lib/relationships.js';
import { EmptyTreeState } from './EmptyState.jsx';

const BRANCH_OPTIONS = [
  { id: 'all', label: 'All' },
  { id: 'paternal', label: 'Paternal' },
  { id: 'maternal', label: 'Maternal' },
];

export default function TreeCanvas({
  people,
  subjectId,
  selectedId,
  onSelectPerson,
  onQuickAdd,
}) {
  const viewportRef = useRef(null);
  const contentRef = useRef(null);
  const stageRef = useRef(null);
  const lenisRef = useRef(null);
  const didAutoCenterRef = useRef(false);

  const [scale, setScale] = useState(0.95);
  const [dragging, setDragging] = useState(false);
  const dragStartRef = useRef({ x: 0, y: 0, scrollLeft: 0, scrollTop: 0 });
  const [branch, setBranch] = useState('all');
  const [query, setQuery] = useState('');
  const [hoveredId, setHoveredId] = useState(null);
  const [focusedCluster, setFocusedCluster] = useState(null); // { ids: Set<string>, label: string }
  const lastTapRef = useRef({ time: 0, x: 0, y: 0 });
  const zoomTweenRef = useRef(null);

  const peopleMap = useMemo(
    () => new Map(people.map((p) => [String(p._id), p])),
    [people]
  );

  const layout = useMemo(
    () => buildTreeLayout(people, subjectId),
    [people, subjectId]
  );

  // Structural signature so GSAP entrance runs when tree structure changes, not on hover/filter
  const layoutSignature = useMemo(() => {
    const ids = people.map((p) => `${p._id}:${(p.parentIds || []).length}:${(p.spouseIds || []).length}`).join(',');
    return `${subjectId || ''}|${ids}`;
  }, [people, subjectId]);

  const branchById = useMemo(() => {
    const out = new Map();
    for (const p of people) {
      out.set(String(p._id), getBranch(subjectId, p._id, peopleMap));
    }
    return out;
  }, [people, subjectId, peopleMap]);

  const relationshipById = useMemo(() => {
    const out = new Map();
    for (const p of people) {
      out.set(String(p._id), getRelationship(subjectId, p._id, peopleMap));
    }
    return out;
  }, [people, subjectId, peopleMap]);

  // Fast map from personId -> primary Google color of their incoming/outgoing branch
  const cardAccentById = useMemo(() => {
    const out = new Map();
    for (const edge of layout.edges) {
      if (edge.type === 'parent' && edge.toId && !out.has(edge.toId)) {
        out.set(edge.toId, edge.color);
      }
    }
    for (const edge of layout.edges) {
      if (edge.type === 'spouse') {
        if (!out.has(edge.fromId)) out.set(edge.fromId, edge.color);
        if (!out.has(edge.toId)) out.set(edge.toId, edge.color);
      }
    }
    return out;
  }, [layout.edges]);

  const normalizedQuery = query.trim().toLowerCase();

  const matchesFilter = useCallback(
    (personId) => {
      const p = peopleMap.get(personId);
      if (!p) return false;
      if (branch !== 'all') {
        const b = branchById.get(personId);
        if (b !== branch && b !== 'self' && b !== 'descendant' && b !== 'spouse') {
          return false;
        }
      }
      if (normalizedQuery) {
        const rel = (relationshipById.get(personId) || '').toLowerCase();
        const hay = `${p.fullName} ${p.ancestralVillage || ''} ${p.birthPlace || ''} ${p.gotra || ''} ${rel}`.toLowerCase();
        return hay.includes(normalizedQuery);
      }
      return true;
    },
    [peopleMap, branch, branchById, normalizedQuery, relationshipById]
  );

  // Compute 1-hop family cluster around a canvas point so all local connections stay crystal-clear
  const buildLocalCluster = useCallback(
    (canvasX, canvasY) => {
      if (layout.nodes.length === 0) return null;

      // Find cards near the tapped coordinate (within 260px radius), or fallback to nearest card
      const distanceToCard = (n) => {
        const nx = Math.max(n.x, Math.min(canvasX, n.x + CARD_WIDTH));
        const ny = Math.max(n.y, Math.min(canvasY, n.y + CARD_HEIGHT));
        return Math.hypot(canvasX - nx, canvasY - ny);
      };

      const ranked = layout.nodes
        .map((n) => ({ node: n, dist: distanceToCard(n) }))
        .sort((a, b) => a.dist - b.dist);

      const seeds = ranked.filter((r) => r.dist <= 220).slice(0, 3);
      if (seeds.length === 0 && ranked[0]) {
        seeds.push(ranked[0]);
      }

      const ids = new Set(seeds.map((s) => s.node.id));
      const seedIds = new Set(ids);

      // Expand 1 hop along parents, spouses, and children for complete connection clarity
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

  // Smooth synchronized GSAP zoom + scroll so tapped point stays dead-center without drift
  const animateZoomToPoint = useCallback((nextScale, canvasX, canvasY) => {
    const vp = viewportRef.current;
    const stage = stageRef.current;
    const content = contentRef.current;
    if (!vp) return;

    zoomTweenRef.current?.kill();

    const targetScrollLeft = Math.max(0, canvasX * nextScale - vp.clientWidth / 2);
    const targetScrollTop = Math.max(0, canvasY * nextScale - vp.clientHeight / 2);

    // Pre-size scaled content container so scroll bounds allow centering immediately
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
      duration: 0.56,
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
      duration: 0.56,
      ease: 'power3.out',
      overwrite: true,
    });
  }, [layout.width, layout.height, scale]);

  const resetFocusView = useCallback(() => {
    setFocusedCluster(null);
    const vp = viewportRef.current;
    if (!vp || layout.nodes.length === 0) return;
    const targetNode =
      layout.nodes.find((n) => n.id === String(subjectId)) || layout.nodes[0];
    const baseScale =
      people.length <= 3 ? 1 : vp.clientWidth < 640 ? 0.72 : 0.92;
    animateZoomToPoint(baseScale, targetNode.x + CARD_WIDTH / 2, targetNode.y + CARD_HEIGHT / 2);
  }, [layout.nodes, people.length, subjectId, animateZoomToPoint]);

  // Double-tap / double-click zoom into any tapped area and spotlight its connections
  const handleDoubleTapAtClient = useCallback(
    (clientX, clientY) => {
      const vp = viewportRef.current;
      if (!vp || layout.nodes.length === 0) return;

      const rect = vp.getBoundingClientRect();
      const canvasX = (clientX - rect.left + vp.scrollLeft) / scale;
      const canvasY = (clientY - rect.top + vp.scrollTop) / scale;

      // Toggle back out cleanly if already deeply zoomed & focused
      if (focusedCluster && scale >= 1.32) {
        resetFocusView();
        return;
      }

      const cluster = buildLocalCluster(canvasX, canvasY);
      const nextScale = Math.min(1.65, Math.max(1.36, Number((scale * 1.42).toFixed(2))));
      setFocusedCluster(cluster);
      animateZoomToPoint(nextScale, canvasX, canvasY);
    },
    [layout.nodes.length, scale, focusedCluster, buildLocalCluster, animateZoomToPoint, resetFocusView]
  );

  // Clean up any active zoom tween on unmount
  useEffect(() => () => zoomTweenRef.current?.kill(), []);

  // Escape key clears focused spotlight view
  useEffect(() => {
    if (!focusedCluster) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') resetFocusView();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [focusedCluster, resetFocusView]);

  // Smoothly initialize Lenis on the scrollable tree viewport
  useEffect(() => {
    const wrapper = viewportRef.current;
    const content = contentRef.current;
    if (!wrapper || !content || people.length === 0) return undefined;

    const lenis = new Lenis({
      wrapper,
      content,
      duration: 1.05,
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

  // Smoothly center on the logged-in user's node ("You") using GSAP
  const centerOnSubject = useCallback(
    (animate = true) => {
      const vp = viewportRef.current;
      if (!vp || layout.nodes.length === 0) return;

      const targetNode =
        layout.nodes.find((n) => n.id === String(subjectId)) || layout.nodes[0];
      if (!targetNode) return;

      const nextScale =
        people.length <= 3 ? 1 : vp.clientWidth < 640 ? 0.72 : 0.92;
      const targetX = Math.max(
        0,
        (targetNode.x + CARD_WIDTH / 2) * nextScale - vp.clientWidth / 2
      );
      const targetY = Math.max(
        0,
        (targetNode.y + CARD_HEIGHT / 2) * nextScale - vp.clientHeight / 2
      );

      setScale(nextScale);
      if (animate) {
        gsap.to(vp, {
          scrollLeft: targetX,
          scrollTop: targetY,
          duration: 0.65,
          ease: 'power3.out',
          overwrite: true,
        });
      } else {
        vp.scrollLeft = targetX;
        vp.scrollTop = targetY;
      }
    },
    [layout.nodes, people.length, subjectId]
  );

  // Auto-center once on first render with nodes (and reset if subject changes)
  useEffect(() => {
    didAutoCenterRef.current = false;
  }, [subjectId]);

  useEffect(() => {
    if (layout.nodes.length > 0 && !didAutoCenterRef.current) {
      didAutoCenterRef.current = true;
      const id = requestAnimationFrame(() => centerOnSubject(false));
      return () => cancelAnimationFrame(id);
    }
    return undefined;
  }, [layout.nodes.length, centerOnSubject]);

  // Lightweight GSAP entrance animations for cards, curved Bézier paths, and junction dots
  useEffect(() => {
    if (!stageRef.current || layout.nodes.length === 0) return undefined;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return undefined;

    const ctx = gsap.context(() => {
      // 1. Subtle staggered card entrances
      gsap.fromTo(
        '[data-anim="card"]',
        { opacity: 0, y: 16, scale: 0.96 },
        {
          opacity: 1,
          y: 0,
          scale: 1,
          duration: 0.48,
          ease: 'power2.out',
          stagger: { amount: 0.34, from: 'center' },
          clearProps: 'transform',
        }
      );

      // 2. Curved parent-child Bézier paths draw-in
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
          duration: 0.72,
          delay: 0.08,
          stagger: 0.018,
          ease: 'power2.out',
          clearProps: 'strokeDasharray,strokeDashoffset',
        });
      }

      // 3. Soft fade for spouse connectors & halos so dashes stay crisp
      gsap.fromTo(
        '[data-anim="bezier-soft"]',
        { opacity: 0 },
        {
          opacity: 1,
          duration: 0.55,
          delay: 0.2,
          ease: 'power1.out',
        }
      );

      // 4. Junction dots subtle pop-in
      gsap.fromTo(
        '[data-anim="junction"]',
        { opacity: 0, scale: 0.3, transformOrigin: 'center center' },
        {
          opacity: 1,
          scale: 1,
          duration: 0.38,
          delay: 0.28,
          stagger: { amount: 0.2 },
          ease: 'back.out(1.7)',
        }
      );
    }, stageRef);

    return () => ctx.revert();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layoutSignature]);

  // Drag-to-pan synced directly with scrollLeft / scrollTop
  const handlePointerDown = (e) => {
    if (e.target.closest('[data-node-card="true"]')) return;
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

  // Reliable double-tap detector for mobile/tablet touchscreens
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

  // Ctrl/Cmd + wheel zooms smoothly; Shift + wheel or horizontal trackpad scrolls smoothly horizontally
  const handleWheel = (e) => {
    const vp = viewportRef.current;
    if (!vp) return;
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.09 : 0.91;
      setScale((prev) => Math.min(1.85, Math.max(0.4, Number((prev * factor).toFixed(2)))));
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
    setScale((prev) => Math.min(1.85, Math.max(0.4, Number((prev + delta).toFixed(2)))));
  };

  if (people.length === 0) {
    return (
      <div className="p-4 sm:p-8 archival-canvas-bg min-h-[calc(100vh-4rem)] flex items-center justify-center">
        <EmptyTreeState
          hasOnlySelf={false}
          onAddFirst={() => onQuickAdd({ mode: 'new' })}
        />
      </div>
    );
  }

  const matchedCount = layout.nodes.filter((n) => matchesFilter(n.id)).length;
  const scaledWidth = Math.ceil(layout.width * scale);
  const scaledHeight = Math.ceil(layout.height * scale);

  return (
    <div className="flex flex-col h-[calc(100vh-4.1rem)] md:h-[calc(100vh-4.05rem)] archival-canvas-bg relative overflow-hidden">
      {/* Toolbar */}
      <div className="z-20 px-4 sm:px-6 pt-3 pb-2 flex flex-wrap items-center justify-between gap-2.5 pointer-events-none">
        <div className="flex flex-wrap items-center gap-2 pointer-events-auto">
          {/* Search */}
          <div className="relative bg-white/95 backdrop-blur rounded-xl border border-[#d8cdbc] shadow-xs">
            <Search className="w-3.5 h-3.5 text-[#4285F4] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search name, village, relation…"
              className="pl-8 pr-7 py-2 text-xs bg-transparent text-[#1f2933] focus:outline-none w-52 sm:w-60"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-[#5c6670] hover:text-[#1f2933] cursor-pointer"
                aria-label="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Branch Filters */}
          <div className="inline-flex items-center bg-white/95 backdrop-blur rounded-xl border border-[#d8cdbc] p-0.5 shadow-xs">
            {BRANCH_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setBranch(opt.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                  branch === opt.id
                    ? 'bg-[#1f4037] text-[#faf7f2]'
                    : 'text-[#5c6670] hover:text-[#1f4037]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {(query || branch !== 'all') && (
            <span className="text-[11px] font-medium px-2.5 py-1 rounded-full bg-[#f6efe4] text-[#9a6b2f] border border-[#e6ddd0]">
              {matchedCount} of {people.length} shown
            </span>
          )}
        </div>

        {/* Zoom Controls */}
        <div className="flex items-center gap-1 bg-white/95 backdrop-blur rounded-xl border border-[#d8cdbc] p-1 shadow-xs pointer-events-auto">
          <button
            type="button"
            onClick={() => adjustZoom(-0.12)}
            title="Zoom out"
            className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-[#f2ece1] text-[#1f4037] cursor-pointer"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <span className="text-[11px] font-medium text-[#5c6670] w-10 text-center tabular-nums">
            {Math.round(scale * 100)}%
          </span>
          <button
            type="button"
            onClick={() => adjustZoom(0.12)}
            title="Zoom in"
            className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-[#f2ece1] text-[#1f4037] cursor-pointer"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <div className="w-px h-4 bg-[#e6ddd0] mx-0.5" />
          <button
            type="button"
            onClick={() => {
              setFocusedCluster(null);
              centerOnSubject(true);
            }}
            title="Center on You"
            className="inline-flex items-center gap-1 px-2 h-7 rounded-lg hover:bg-[#e9f0ed] text-[#1f4037] text-[11px] font-medium cursor-pointer"
          >
            <LocateFixed className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Center</span>
          </button>
        </div>
      </div>

      {/* Active Area Focus Banner */}
      {focusedCluster && (
        <div className="z-20 absolute top-16 left-1/2 -translate-x-1/2 flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#1f4037] text-[#faf7f2] shadow-lg border border-[#4285F4]/40 text-xs">
          <span className="w-2 h-2 rounded-full bg-[#4285F4] animate-pulse" />
          <span className="max-w-[200px] sm:max-w-xs truncate">
            Focused: <strong>{focusedCluster.label}</strong> ({focusedCluster.ids.size} connected)
          </span>
          <button
            type="button"
            onClick={resetFocusView}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/15 hover:bg-white/25 text-[11px] font-medium cursor-pointer"
          >
            <X className="w-3 h-3" /> Reset
          </button>
        </div>
      )}

      {/* Scrollable Bidirectional Viewport (Lenis + native overflow + drag-pan + double-tap zoom) */}
      <div
        ref={viewportRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerUp}
        onDoubleClick={handleDoubleClick}
        onTouchEnd={handleTouchEnd}
        onWheel={handleWheel}
        style={{ touchAction: 'pan-x pan-y' }}
        className={`flex-1 relative overflow-auto select-none ${
          dragging ? 'cursor-grabbing' : 'cursor-grab'
        }`}
      >
        {/* Scaled wrapper keeps native scrollbars matched to exact zoomed canvas dimensions */}
        <div
          ref={contentRef}
          style={{
            width: `${scaledWidth}px`,
            height: `${scaledHeight}px`,
            minWidth: '100%',
            minHeight: '100%',
            position: 'relative',
          }}
        >
          <div
            ref={stageRef}
            style={{
              transform: `scale(${scale})`,
              transformOrigin: '0 0',
              width: `${layout.width}px`,
              height: `${layout.height}px`,
              transition: 'transform 180ms cubic-bezier(0.22, 1, 0.36, 1)',
            }}
            className="relative"
          >
            {/* Generation row badges */}
            {layout.genLabels.map((gl) => (
              <div
                key={gl.gen}
                style={{ top: gl.y - 13, left: 18 }}
                className="absolute pointer-events-none px-2.5 py-1 rounded-full bg-white/90 border border-[#e6ddd0] shadow-xs text-[10px] font-semibold uppercase tracking-wider text-[#5c6670] backdrop-blur-xs"
              >
                {gl.label}
              </div>
            ))}

            {/* Curved Google-colored SVG Bézier connectors */}
            <svg
              width={layout.width}
              height={layout.height}
              className="absolute inset-0 pointer-events-none overflow-visible"
            >
              {/* Layer 1: Slim parchment halo backing so overlapping intersections remain crisp */}
              <g data-anim="bezier-soft">
                {layout.edges.map((edge) => {
                  const inFocus =
                    !focusedCluster ||
                    edge.branchIds?.some((bid) => focusedCluster.ids.has(bid));
                  const isConnectedHover =
                    hoveredId && edge.branchIds?.includes(hoveredId);
                  const emphasized = Boolean(isConnectedHover || (focusedCluster && inFocus));
                  return (
                    <path
                      key={`halo-${edge.id}`}
                      d={edge.d}
                      fill="none"
                      stroke="#faf7f2"
                      strokeWidth={emphasized ? 5.2 : 3.8}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      opacity={
                        focusedCluster && !inFocus
                          ? 0.1
                          : hoveredId && !isConnectedHover
                            ? 0.25
                            : 0.94
                      }
                    />
                  );
                })}
              </g>

              {/* Layer 2: Parent-child sleek thin curved Google-colored paths */}
              <g>
                {layout.edges
                  .filter((e) => e.type === 'parent')
                  .map((edge) => {
                    const isFilterMatch =
                      matchesFilter(edge.fromId) || matchesFilter(edge.toId);
                    const inFocus =
                      !focusedCluster ||
                      edge.branchIds?.some((bid) => focusedCluster.ids.has(bid));
                    const isStrictFocusEdge =
                      focusedCluster &&
                      (focusedCluster.ids.has(edge.fromId) || focusedCluster.ids.has(edge.toId));
                    const isConnectedHover =
                      hoveredId && edge.branchIds?.includes(hoveredId);
                    const dimmedByHover = Boolean(hoveredId && !isConnectedHover);
                    const dimmedByFocus = Boolean(focusedCluster && !inFocus);
                    const isYellow = edge.color === GOOGLE_COLORS.yellow;

                    return (
                      <path
                        key={edge.id}
                        data-anim="bezier-solid"
                        d={edge.d}
                        fill="none"
                        stroke={isFilterMatch ? edge.color : '#d8cdbc'}
                        strokeWidth={
                          isConnectedHover || isStrictFocusEdge
                            ? 2.25
                            : isYellow
                              ? 1.6
                              : 1.4
                        }
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        opacity={
                          !isFilterMatch
                            ? 0.2
                            : dimmedByFocus
                              ? 0.12
                              : dimmedByHover
                                ? 0.22
                                : isStrictFocusEdge
                                  ? 1
                                  : 0.92
                        }
                        style={{ transition: 'opacity 220ms ease, stroke-width 200ms ease' }}
                      />
                    );
                  })}
              </g>

              {/* Layer 3: Spouse slim curved dashed bridges */}
              <g data-anim="bezier-soft">
                {layout.edges
                  .filter((e) => e.type === 'spouse')
                  .map((edge) => {
                    const isFilterMatch =
                      matchesFilter(edge.fromId) || matchesFilter(edge.toId);
                    const inFocus =
                      !focusedCluster ||
                      (focusedCluster.ids.has(edge.fromId) &&
                        focusedCluster.ids.has(edge.toId)) ||
                      edge.branchIds?.some((bid) => focusedCluster.ids.has(bid));
                    const isConnectedHover =
                      hoveredId && edge.branchIds?.includes(hoveredId);
                    const dimmedByHover = Boolean(hoveredId && !isConnectedHover);
                    const dimmedByFocus = Boolean(focusedCluster && !inFocus);

                    return (
                      <path
                        key={edge.id}
                        d={edge.d}
                        fill="none"
                        stroke={isFilterMatch ? edge.color : '#d8cdbc'}
                        strokeWidth={
                          isConnectedHover || (focusedCluster && inFocus) ? 2.1 : 1.35
                        }
                        strokeDasharray="4.5 3.5"
                        strokeLinecap="round"
                        opacity={
                          !isFilterMatch
                            ? 0.2
                            : dimmedByFocus
                              ? 0.12
                              : dimmedByHover
                                ? 0.2
                                : 0.95
                        }
                        style={{ transition: 'opacity 220ms ease, stroke-width 200ms ease' }}
                      />
                    );
                  })}
              </g>

              {/* Layer 4: Delicate branch hubs, spouse midpoints, and child arrival dots */}
              <g>
                {layout.junctions.map((j) => {
                  const inFocus =
                    !focusedCluster ||
                    j.branchIds?.some((bid) => focusedCluster.ids.has(bid));
                  const isConnectedHover =
                    hoveredId && j.branchIds?.includes(hoveredId);
                  const dimmed = Boolean(
                    (hoveredId && !isConnectedHover) || (focusedCluster && !inFocus)
                  );
                  const r = j.kind === 'spouse' ? 3.2 : j.kind === 'hub' ? 2.9 : 2.4;

                  return (
                    <circle
                      key={j.id}
                      data-anim="junction"
                      cx={j.x}
                      cy={j.y}
                      r={isConnectedHover || (focusedCluster && inFocus) ? r + 0.9 : r}
                      fill={j.kind === 'spouse' ? '#ffffff' : j.color}
                      stroke={j.kind === 'spouse' ? j.color : '#faf7f2'}
                      strokeWidth={j.kind === 'spouse' ? 1.6 : 1.2}
                      opacity={dimmed ? 0.12 : 1}
                      style={{ transition: 'opacity 220ms ease, r 180ms ease' }}
                    />
                  );
                })}
              </g>
            </svg>

            {/* Profile Cards */}
            {layout.nodes.map(({ person, id, x, y }) => {
              const isSelf = id === String(subjectId);
              const isSelected = id === String(selectedId);
              const isPending =
                person.status === 'pending' ||
                person.fullName.toLowerCase().includes('unknown');
              const isMatch = matchesFilter(id);
              const inFocus = !focusedCluster || focusedCluster.ids.has(id);
              const isHovered = hoveredId === id;
              const relationship = relationshipById.get(id) || 'Relative';
              const years = [person.birthDate, person.deathDate]
                .filter(Boolean)
                .join(' – ');
              const branchAccent =
                cardAccentById.get(id) || (isSelf ? GOOGLE_COLORS.blue : '#9a6b2f');

              return (
                <button
                  key={id}
                  type="button"
                  data-node-card="true"
                  data-anim="card"
                  onMouseEnter={() => setHoveredId(id)}
                  onMouseLeave={() => setHoveredId((curr) => (curr === id ? null : curr))}
                  onFocus={() => setHoveredId(id)}
                  onBlur={() => setHoveredId((curr) => (curr === id ? null : curr))}
                  onClick={() => onSelectPerson(person)}
                  style={{
                    left: x,
                    top: y,
                    width: CARD_WIDTH,
                    height: CARD_HEIGHT,
                  }}
                  className={`absolute text-left rounded-2xl p-3.5 overflow-hidden transition-all duration-200 cursor-pointer flex flex-col justify-between bg-white tree-card-elevated ${
                    isSelf
                      ? 'border-[2.5px] border-[#1f4037] ring-4 ring-[#4285F4]/20'
                      : isSelected
                        ? 'border-2 border-[#4285F4] ring-2 ring-[#4285F4]/15'
                        : isHovered
                          ? 'border-[1.5px] border-[#1f4037] -translate-y-0.5'
                          : isPending
                            ? 'border-[1.5px] border-dashed border-[#9a6b2f]/70 hover:border-[#1f4037]'
                            : 'border border-[#dfd6c7] hover:border-[#1f4037]'
                  } ${!isMatch ? 'opacity-20' : focusedCluster && !inFocus ? 'opacity-15' : 'opacity-100'}`}
                >
                  {/* Subtle top Google-color branch stripe */}
                  <span
                    aria-hidden="true"
                    style={{
                      backgroundColor: isSelf ? undefined : branchAccent,
                      backgroundImage: isSelf
                        ? 'linear-gradient(90deg, #4285F4 0% 25%, #EA4335 25% 50%, #FBBC05 50% 75%, #34A853 75% 100%)'
                        : undefined,
                    }}
                    className="absolute top-0 left-0 right-0 h-[3.5px]"
                  />

                  {/* Top row: relationship + status icons */}
                  <div className="flex items-center justify-between gap-1.5 pt-0.5">
                    {isSelf ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#1f4037] text-[#faf7f2] text-[10px] font-semibold uppercase tracking-wider">
                        You
                      </span>
                    ) : (
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-[#9a6b2f] truncate">
                        {relationship}
                      </span>
                    )}

                    <div className="flex items-center gap-1 shrink-0">
                      {person.hasLinkedEmail && (
                        <Mail
                          className={`w-3.5 h-3.5 ${
                            person.inviteStatus === 'joined'
                              ? 'text-[#34A853]'
                              : 'text-[#FBBC05]'
                          }`}
                          title={
                            person.inviteStatus === 'joined'
                              ? 'Joined archive'
                              : 'Email invited (pending)'
                          }
                        />
                      )}
                      {isPending ? (
                        <Clock
                          className="w-3.5 h-3.5 text-[#EA4335]"
                          title="Pending verification"
                        />
                      ) : (
                        <CheckCircle2
                          className="w-3.5 h-3.5 text-[#34A853]"
                          title="Verified"
                        />
                      )}
                    </div>
                  </div>

                  {/* Middle: Name */}
                  <div className="min-w-0 my-0.5">
                    <div className="font-display text-[19px] font-semibold text-[#1f2933] leading-tight truncate">
                      {person.fullName}
                    </div>
                    {person.maidenName && (
                      <div className="text-[11px] text-[#5c6670] truncate">
                        née {person.maidenName}
                      </div>
                    )}
                  </div>

                  {/* Bottom metadata */}
                  <div className="flex items-center justify-between text-[11px] text-[#5c6670] gap-2">
                    <span className="truncate">{years || 'Dates unknown'}</span>
                    {person.ancestralVillage && (
                      <span className="truncate max-w-[98px] text-right font-medium text-[#1f4037]/80">
                        {person.ancestralVillage}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Helpful nudge when user only has their own profile */}
        {people.length === 1 && (
          <div className="fixed bottom-14 left-1/2 -translate-x-1/2 w-[92%] max-w-lg z-20">
            <EmptyTreeState
              hasOnlySelf
              onAddParent={() => onQuickAdd({ mode: 'parent', target: people[0] })}
              onAddSpouse={() => onQuickAdd({ mode: 'spouse', target: people[0] })}
              onAddChild={() => onQuickAdd({ mode: 'child', target: people[0] })}
            />
          </div>
        )}
      </div>

      {/* Subtle legend with Google four-color branch key */}
      <div className="hidden sm:flex items-center flex-wrap gap-x-4 gap-y-1 px-5 py-2 bg-[#faf7f2]/95 border-t border-[#e6ddd0] text-[11px] text-[#5c6670]">
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-flex items-center gap-0.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#4285F4]" />
            <span className="w-2.5 h-2.5 rounded-full bg-[#EA4335]" />
            <span className="w-2.5 h-2.5 rounded-full bg-[#FBBC05]" />
            <span className="w-2.5 h-2.5 rounded-full bg-[#34A853]" />
          </span>
          Family Branches
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-5 border-t-2 border-dashed border-[#4285F4] inline-block" /> Spouse
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded border-2 border-[#1f4037] inline-block" /> You
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded border border-dashed border-[#9a6b2f] inline-block" /> Pending
        </span>
        <span className="ml-auto">
          Double-tap any area to zoom &amp; focus connections · Scroll or drag to navigate · Ctrl+Scroll to zoom
        </span>
      </div>
    </div>
  );
}
