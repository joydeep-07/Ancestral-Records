import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import Lenis from 'lenis';
import {
  Search,
  ZoomIn,
  ZoomOut,
  LocateFixed,
  Maximize2,
  X,
  Plus,
  Users,
  ChevronLeft,
  RotateCcw,
  Info,
} from 'lucide-react';
import { buildTreeLayout } from '../lib/treeLayout.js';
import { getBranch, getRelationship } from '../lib/relationships.js';

const BRANCH_OPTIONS = [
  { id: 'all', label: 'All' },
  { id: 'paternal', label: 'Paternal' },
  { id: 'maternal', label: 'Maternal' },
];

export default function TreeCanvas({
  people,
  subjectId,
  selectedId,
  rootPersonId,
  onSetRoot,
  onSelectPerson,
  onQuickAdd,
}) {
  const viewportRef = useRef(null);
  const contentRef = useRef(null);
  const stageRef = useRef(null);
  const lenisRef = useRef(null);
  const didAutoFitRef = useRef(false);
  const prevRootRef = useRef(null);

  const [scale, setScale] = useState(0.95);
  const [dragging, setDragging] = useState(false);
  const dragStartRef = useRef({ x: 0, y: 0, scrollLeft: 0, scrollTop: 0 });
  const [branch, setBranch] = useState('all');
  const [query, setQuery] = useState('');
  const [hoveredId, setHoveredId] = useState(null);
  const [focusedCluster, setFocusedCluster] = useState(null);
  const lastTapRef = useRef({ time: 0, x: 0, y: 0 });
  const zoomTweenRef = useRef(null);

  const peopleMap = useMemo(
    () => new Map(people.map((p) => [String(p._id), p])),
    [people]
  );

  const layout = useMemo(
    () => buildTreeLayout(people, subjectId, rootPersonId),
    [people, subjectId, rootPersonId]
  );

  const activeRootPerson = layout.activeRootId
    ? peopleMap.get(layout.activeRootId) || null
    : null;

  const prevGenerationPerson = layout.prevGenerationPersonId
    ? peopleMap.get(layout.prevGenerationPersonId) || null
    : null;

  // Structural signature so GSAP transition runs on root switch or structural change
  const layoutSignature = useMemo(() => {
    const ids = people
      .map((p) => `${p._id}:${(p.parentIds || []).length}:${(p.spouseIds || []).length}`)
      .join(',');
    return `${subjectId || ''}|root:${layout.activeRootId || 'full'}|${ids}`;
  }, [people, subjectId, layout.activeRootId]);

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

  const unitMap = useMemo(() => {
    const out = new Map();
    for (const u of layout.units) {
      out.set(u.id, u);
    }
    return out;
  }, [layout.units]);

  // Full ancestor-to-descendant lineage highlight on hover
  const highlightedLineage = useMemo(() => {
    if (!hoveredId) return null;
    const startUnit = layout.unitByMember?.get(hoveredId);
    if (!startUnit) return null;

    const unitIds = new Set([startUnit.id]);
    const edgeIds = new Set();

    let curr = startUnit;
    while (curr && curr.parentUnitId) {
      const parent = unitMap.get(curr.parentUnitId);
      if (!parent) break;
      unitIds.add(parent.id);
      edgeIds.add(`edge-${parent.id}-${curr.id}`);
      curr = parent;
    }

    const stack = [startUnit];
    while (stack.length > 0) {
      const u = stack.pop();
      for (const child of u.children || []) {
        unitIds.add(child.id);
        edgeIds.add(`edge-${u.id}-${child.id}`);
        stack.push(child);
      }
    }

    return { unitIds, edgeIds };
  }, [hoveredId, layout.unitByMember, unitMap]);

  const normalizedQuery = query.trim().toLowerCase();

  const matchesFilter = useCallback(
    (personId) => {
      const p = peopleMap.get(personId);
      if (!p) return false;
      if (branch !== 'all' && !layout.activeRootId) {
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
    [peopleMap, branch, layout.activeRootId, branchById, normalizedQuery, relationshipById]
  );

  const unitMatchesFilterDeep = useCallback(
    (unit) => {
      if (!unit.isVirtual && unit.members.some((mid) => matchesFilter(mid))) return true;
      return (unit.children || []).some((c) => unitMatchesFilterDeep(c));
    },
    [matchesFilter]
  );

  const unitMatchesFilter = useCallback(
    (unit) => {
      if (unit.isVirtual) {
        return !normalizedQuery && branch === 'all'
          ? true
          : unit.children.some((c) => unitMatchesFilterDeep(c));
      }
      return unit.members.some((mid) => matchesFilter(mid));
    },
    [branch, normalizedQuery, matchesFilter, unitMatchesFilterDeep]
  );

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

  const handleNodeClick = useCallback(
    (person) => {
      const pid = String(person._id);
      setHoveredId(null);
      setFocusedCluster(null);

      // Clicking the active root opens their profile drawer; clicking anyone else re-roots smoothly
      if (layout.activeRootId === pid || !onSetRoot) {
        onSelectPerson(person);
      } else {
        onSetRoot(pid);
      }
    },
    [layout.activeRootId, onSetRoot, onSelectPerson]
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
    [layout.nodes.length, scale, focusedCluster, buildLocalCluster, animateZoomToPoint, resetFocusView]
  );

  useEffect(() => () => zoomTweenRef.current?.kill(), []);

  useEffect(() => {
    if (!focusedCluster) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') resetFocusView();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [focusedCluster, resetFocusView]);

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

  // Sleek left-to-right GSAP draw-in transition on load and root switches
  useEffect(() => {
    if (!stageRef.current || layout.units.length === 0) return undefined;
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

  if (people.length === 0) {
    return (
      <div className="p-4 sm:p-8 mindmap-canvas-bg min-h-[calc(100vh-3.5rem)] md:min-h-screen flex items-center justify-center">
        <div className="mindmap-card p-10 max-w-md mx-auto text-center animate-fade-slide">
          <div className="w-12 h-12 rounded-sm bg-[var(--bg-subtle)] text-[var(--accent-amber)] flex items-center justify-center mx-auto mb-4 border border-[var(--border-primary)]">
            <Users className="w-6 h-6" />
          </div>
          <h2 className="text-xl font-semibold text-[var(--text-primary)] tracking-tight">
            No Family Records Yet
          </h2>
          <p className="text-xs text-[var(--text-secondary)] mt-2 leading-relaxed">
            Your family map begins empty. Add your first family member, then connect parents, spouses, and children.
          </p>
          <button
            type="button"
            onClick={() => onQuickAdd({ mode: 'new' })}
            className="mt-5 mindmap-root-pill inline-flex items-center gap-2 px-5 py-2.5 text-[var(--text-primary)] text-xs font-medium hover:bg-[var(--pill-hover-bg)] transition cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 text-[var(--accent-amber)]" />
            Add First Person
          </button>
        </div>
      </div>
    );
  }

  const matchedCount = layout.nodes.filter((n) => matchesFilter(n.id)).length;
  const scaledWidth = Math.ceil(layout.width * scale);
  const scaledHeight = Math.ceil(layout.height * scale);
  const hasActiveFilter = Boolean(normalizedQuery || (branch !== 'all' && !layout.activeRootId));
  const hoveredNode = hoveredId ? layout.nodes.find((n) => n.id === hoveredId) || null : null;

  return (
    <div className="flex flex-col h-[calc(100vh-3.5rem)] md:h-screen mindmap-canvas-bg relative overflow-hidden">
      {/* Minimalist floating toolbar */}
      <div className="z-20 px-5 sm:px-7 pt-4 pb-2 flex flex-wrap items-center justify-between gap-3 pointer-events-none">
        <div className="flex flex-wrap items-center gap-2.5 pointer-events-auto">
          {/* Search */}
          <div className="relative bg-[var(--bg-glass)] backdrop-blur-md rounded-sm border border-[var(--border-primary)] focus-within:border-[var(--input-focus-border)] transition">
            <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search name, village, relation…"
              className="pl-8 pr-7 py-1.5 text-[11.5px] bg-transparent text-[var(--text-primary)] placeholder-[var(--input-placeholder)] focus:outline-none w-48 sm:w-56"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                aria-label="Clear search"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>

          {/* Branch Filters (in full-tree mode) */}
          {!layout.activeRootId && (
            <div className="inline-flex items-center bg-[var(--bg-glass)] backdrop-blur-md rounded-sm border border-[var(--border-primary)] p-0.5">
              {BRANCH_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setBranch(opt.id)}
                  className={`px-2.5 py-1 rounded-xs text-[11px] font-medium transition cursor-pointer ${
                    branch === opt.id
                      ? "bg-[var(--bg-active)] text-[var(--text-primary)]"
                      : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}

          {/* Active Root Navigation Pill with Chevron Left Previous-Generation Button */}
          {activeRootPerson && (
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-sm bg-[var(--bg-glass)] backdrop-blur-md border border-[var(--border-primary)] text-[11px] text-[var(--text-body)] animate-fade-slide">
              <button
                type="button"
                disabled={!prevGenerationPerson}
                onClick={() =>
                  prevGenerationPerson &&
                  onSetRoot?.(String(prevGenerationPerson._id))
                }
                title={
                  prevGenerationPerson
                    ? `Previous generation: ${prevGenerationPerson.fullName}`
                    : "No earlier generation recorded"
                }
                aria-label={
                  prevGenerationPerson
                    ? `Navigate to previous generation: ${prevGenerationPerson.fullName}`
                    : "No earlier generation recorded"
                }
                className="w-5 h-5 rounded-xs inline-flex items-center justify-center border border-[var(--border-primary)] bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:bg-[var(--bg-hover-strong)] hover:border-[var(--accent-amber)] disabled:opacity-35 disabled:cursor-not-allowed disabled:hover:bg-[var(--bg-subtle)] disabled:hover:border-[var(--border-primary)] transition cursor-pointer shrink-0"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <span
                className="w-1.5 h-1.5 rounded-full shrink-0"
                style={{ background: "var(--accent-gradient)" }}
              />
              <span className="text-[var(--text-muted)]">Root:</span>
              <span className="font-semibold text-[var(--text-primary)] max-w-[150px] truncate">
                {activeRootPerson.fullName}
              </span>
              <span className="text-[var(--text-subtle)]">
                ({layout.nodes.length})
              </span>
              <div className="w-px h-3.5 bg-[var(--border-primary)] mx-0.5" />
              <button
                type="button"
                onClick={() => onSelectPerson(activeRootPerson)}
                title="View profile details"
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-xs hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] hover:text-[var(--accent-amber)] transition cursor-pointer"
              >
                <Info className="w-3 h-3" />
                <span className="hidden sm:inline">Details</span>
              </button>
              <button
                type="button"
                onClick={() => onSetRoot?.(null)}
                title="Return to full family tree"
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-xs bg-[var(--bg-subtle)] hover:bg-[var(--bg-hover-strong)] text-[var(--text-primary)] transition cursor-pointer"
              >
                <RotateCcw className="w-2.5 h-2.5" />
                <span>Full Tree</span>
              </button>
            </div>
          )}

          {hasActiveFilter && (
            <span className="text-[11px] font-medium px-2.5 py-1 rounded-xs bg-[var(--accent-pending-bg)] text-[var(--accent-pending)] border border-[var(--accent-pending-border)]">
              {matchedCount} of {layout.nodes.length} shown
            </span>
          )}
        </div>

        {/* Zoom & Fit Controls */}
        <div className="flex items-center gap-0.5 bg-[var(--bg-glass)] backdrop-blur-md rounded-sm border border-[var(--border-primary)] p-0.5 pointer-events-auto">
          <button
            type="button"
            onClick={() => adjustZoom(-0.12)}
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
            onClick={() => adjustZoom(0.12)}
            title="Zoom in"
            className="w-7 h-7 flex items-center justify-center rounded-xs hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer transition"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <div className="w-px h-4 bg-[var(--border-primary)] mx-0.5" />
          <button
            type="button"
            onClick={() => fitWholeTree(true)}
            title="Fit full map"
            className="inline-flex items-center gap-1 px-2 h-7 rounded-xs hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] text-[11px] font-medium cursor-pointer transition"
          >
            <Maximize2 className="w-3 h-3" />
            <span className="hidden sm:inline">Fit</span>
          </button>
          <button
            type="button"
            onClick={() => centerOnSubject(true)}
            title="Center on You"
            className="inline-flex items-center gap-1 px-2 h-7 rounded-xs hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] text-[11px] font-medium cursor-pointer transition"
          >
            <LocateFixed className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">You</span>
          </button>
        </div>
      </div>

      {/* Active Area Focus Banner */}
      {focusedCluster && (
        <div className="z-20 absolute top-16 left-1/2 -translate-x-1/2 flex items-center gap-2 px-3.5 py-1.5 rounded-xs bg-[var(--bg-elevated)] backdrop-blur text-[var(--text-primary)] shadow-[var(--shadow-floating)] border border-[var(--border-strong)] text-[11.5px]">
          <span
            className="w-2 h-2 rounded-full animate-pulse"
            style={{ background: "var(--accent-gradient)" }}
          />
          <span className="max-w-[200px] sm:max-w-xs truncate">
            Focused: <strong>{focusedCluster.label}</strong> (
            {focusedCluster.ids.size} connected)
          </span>
          <button
            type="button"
            onClick={resetFocusView}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-xs bg-[var(--bg-hover)] hover:bg-[var(--bg-hover-strong)] text-[11px] font-medium cursor-pointer transition"
          >
            <X className="w-3 h-3" /> Reset
          </button>
        </div>
      )}

      {/* Bidirectional Obsidian Canvas */}
      <div
        ref={viewportRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerUp}
        onDoubleClick={handleDoubleClick}
        onTouchEnd={handleTouchEnd}
        onWheel={handleWheel}
        style={{ touchAction: "pan-x pan-y" }}
        className={`flex-1 relative overflow-auto select-none mindmap-scroll ${
          dragging ? "cursor-grabbing" : "cursor-grab"
        }`}
      >
        <div
          ref={contentRef}
          style={{
            width: `${scaledWidth}px`,
            height: `${scaledHeight}px`,
            minWidth: "100%",
            minHeight: "100%",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            position: "relative",
          }}
        >
          <div
            ref={stageRef}
            style={{
              transform: `scale(${scale})`,
              transformOrigin: "center center",
              width: `${layout.width}px`,
              height: `${layout.height}px`,
              flexShrink: 0,
              transition: "transform 180ms cubic-bezier(0.22, 1, 0.36, 1)",
            }}
            className="relative"
          >
            {/* Delicate hairline SVG cubic Bézier connectors */}
            <svg
              width={layout.width}
              height={layout.height}
              className="absolute inset-0 pointer-events-none overflow-visible"
            >
              <g>
                {layout.edges
                  .filter((e) => e.type === "parent")
                  .map((edge) => {
                    const fromUnit = unitMap.get(edge.fromUnitId);
                    const toUnit = unitMap.get(edge.toUnitId);
                    const filterMatch =
                      !hasActiveFilter ||
                      (fromUnit && toUnit && unitMatchesFilterDeep(toUnit));

                    const inHoverLineage =
                      !highlightedLineage ||
                      highlightedLineage.edgeIds.has(edge.id);

                    const inFocus =
                      !focusedCluster ||
                      edge.branchIds?.some((bid) =>
                        focusedCluster.ids.has(bid),
                      );

                    const isHighlighted = Boolean(
                      (highlightedLineage &&
                        highlightedLineage.edgeIds.has(edge.id)) ||
                      (focusedCluster &&
                        (edge.fromIds.some((id) =>
                          focusedCluster.ids.has(id),
                        ) ||
                          edge.toIds.some((id) => focusedCluster.ids.has(id)))),
                    );

                    let opacity = 0.56;
                    if (!filterMatch) opacity = 0.08;
                    else if (focusedCluster && !inFocus) opacity = 0.08;
                    else if (highlightedLineage && !inHoverLineage)
                      opacity = 0.1;
                    else if (isHighlighted) opacity = 0.96;

                    return (
                      <path
                        key={edge.id}
                        data-anim="bezier-solid"
                        d={edge.d}
                        fill="none"
                        stroke={
                          isHighlighted
                            ? "var(--curve-stroke-active)"
                            : "var(--curve-stroke)"
                        }
                        strokeWidth={isHighlighted ? 1.45 : 1.05}
                        strokeLinecap="round"
                        opacity={opacity}
                        style={{
                          transition:
                            "opacity 220ms ease, stroke-width 180ms ease, stroke 180ms ease",
                        }}
                      />
                    );
                  })}
              </g>

              <g data-anim="bezier-soft">
                {layout.edges
                  .filter((e) => e.type === "spouse")
                  .map((edge) => {
                    const isFilterMatch =
                      !hasActiveFilter ||
                      edge.branchIds?.some((id) => matchesFilter(id));
                    const isHoveredEdge = Boolean(
                      hoveredId && edge.branchIds?.includes(hoveredId),
                    );
                    const inFocus =
                      !focusedCluster ||
                      edge.branchIds?.some((id) => focusedCluster.ids.has(id));

                    return (
                      <path
                        key={edge.id}
                        d={edge.d}
                        fill="none"
                        stroke={
                          isHoveredEdge
                            ? "var(--curve-spouse-active)"
                            : "var(--curve-spouse)"
                        }
                        strokeWidth={isHoveredEdge ? 1.4 : 1.0}
                        strokeDasharray="3 4"
                        strokeLinecap="round"
                        opacity={
                          !isFilterMatch || (focusedCluster && !inFocus)
                            ? 0.08
                            : hoveredId && !isHoveredEdge
                              ? 0.12
                              : isHoveredEdge
                                ? 0.92
                                : 0.48
                        }
                        style={{
                          transition: "opacity 220ms ease, stroke 180ms ease",
                        }}
                      />
                    );
                  })}
              </g>
            </svg>

            {/* Minimalist Nodes */}
            {layout.units.map((unit) => {
              const inHoverLineage =
                !highlightedLineage || highlightedLineage.unitIds.has(unit.id);
              const filterOk = !hasActiveFilter || unitMatchesFilter(unit);
              const focusOk =
                !focusedCluster ||
                unit.isVirtual ||
                unit.members.some((mid) => focusedCluster.ids.has(mid));

              let unitOpacity = unit.isContext ? 0.76 : 1;
              if (!filterOk) unitOpacity = 0.18;
              else if (focusedCluster && !focusOk) unitOpacity = 0.14;
              else if (highlightedLineage && !inHoverLineage)
                unitOpacity = 0.18;
              else if (highlightedLineage && inHoverLineage) unitOpacity = 1;

              if (unit.isVirtual) {
                return (
                  <div
                    key={unit.id}
                    data-anim="node"
                    style={{
                      left: unit.x,
                      top: unit.y,
                      width: unit.width,
                      height: unit.height,
                      opacity: unitOpacity,
                      boxShadow: "var(--shadow-root-glow)",
                      transition: "opacity 220ms ease",
                    }}
                    className="absolute mindmap-root-pill flex items-center justify-center"
                  >
                    <span className="text-[15px] font-semibold tracking-tight text-[var(--text-primary)] whitespace-nowrap select-none">
                      {unit.label}
                    </span>
                  </div>
                );
              }

              const isRootPill = unit.isRoot;
              const isSelfPill = !isRootPill && unit.hasSelf;

              return (
                <div
                  key={unit.id}
                  data-anim="node"
                  style={{
                    left: unit.x,
                    top: unit.y,
                    width: unit.width,
                    height: unit.height,
                    opacity: unitOpacity,
                    boxShadow: isRootPill
                      ? "var(--shadow-root-glow)"
                      : undefined,
                    transition: "opacity 220ms ease",
                  }}
                  className={`absolute flex items-center ${
                    isRootPill
                      ? "mindmap-root-pill"
                      : isSelfPill
                        ? "mindmap-self-pill"
                        : ""
                  }`}
                >
                  {unit.memberLayouts.map((ml, idx) => {
                    const p = ml.person;
                    const isSelf = ml.id === String(subjectId);
                    const isSelected = ml.id === String(selectedId);
                    const isActiveRootMember = layout.activeRootId === ml.id;
                    const isHovered = hoveredId === ml.id;
                    const isPending =
                      p.status === "pending" ||
                      (p.fullName || "").toLowerCase().includes("unknown");
                    const rel = relationshipById.get(ml.id) || "Relative";
                    const years = [p.birthDate, p.deathDate]
                      .filter(Boolean)
                      .join(" – ");
                    const sep = unit.separators[idx];

                    return (
                      <div key={ml.id} className="contents">
                        <button
                          type="button"
                          data-node-btn="true"
                          onMouseEnter={() => setHoveredId(ml.id)}
                          onMouseLeave={() =>
                            setHoveredId((curr) =>
                              curr === ml.id ? null : curr,
                            )
                          }
                          onFocus={() => setHoveredId(ml.id)}
                          onBlur={() =>
                            setHoveredId((curr) =>
                              curr === ml.id ? null : curr,
                            )
                          }
                          onClick={() => handleNodeClick(p)}
                          style={{
                            position: "absolute",
                            left: ml.offsetX,
                            top: 0,
                            height: unit.height,
                            width: ml.width,
                          }}
                          title={`${p.fullName} · ${isSelf ? "You" : rel}${years ? ` (${years})` : ""}`}
                          className={`flex items-center justify-center whitespace-nowrap cursor-pointer bg-transparent border-0 p-0 focus:outline-none transition-colors duration-150 ${
                            isRootPill
                              ? "text-[15px] font-semibold tracking-tight"
                              : "text-[13px] font-medium tracking-[0.005em]"
                          } ${
                            isSelected || (isActiveRootMember && isHovered)
                              ? "text-[var(--accent-amber)]"
                              : isHovered
                                ? "text-[var(--text-strong)]"
                                : isRootPill
                                  ? "text-[var(--text-primary)] hover:text-[var(--text-strong)]"
                                  : isPending
                                    ? "text-[var(--node-text-pending)] italic hover:text-[var(--text-primary)]"
                                    : isSelf
                                      ? "text-[var(--text-primary)] hover:text-[var(--text-strong)]"
                                      : "text-[var(--node-text)] hover:text-[var(--text-strong)]"
                          }`}
                        >
                          <span
                            className={
                              isSelected
                                ? "underline decoration-[var(--accent-amber)]/70 underline-offset-4"
                                : ""
                            }
                          >
                            {p.fullName}
                          </span>
                        </button>

                        {sep && (
                          <span
                            aria-hidden="true"
                            style={{
                              position: "absolute",
                              left: sep.offsetX,
                              top: 0,
                              height: unit.height,
                              width: sep.width,
                            }}
                            className="flex items-center justify-center text-[11.5px] font-normal text-[var(--node-sep)] pointer-events-none select-none"
                          >
                            {sep.text}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              );
            })}

            {/* Minimal floating tooltip on hover */}
            {hoveredNode &&
              (() => {
                const p = hoveredNode.person;
                const isSelf = hoveredNode.id === String(subjectId);
                const isCurrentRoot = layout.activeRootId === hoveredNode.id;
                const rel = isSelf
                  ? "You"
                  : relationshipById.get(hoveredNode.id) || "Relative";
                const years = [p.birthDate, p.deathDate]
                  .filter(Boolean)
                  .join(" – ");
                const isPending =
                  p.status === "pending" ||
                  (p.fullName || "").toLowerCase().includes("unknown");
                const showBelow = hoveredNode.y < 84;

                return (
                  <div
                    style={{
                      left: hoveredNode.centerX,
                      top: showBelow
                        ? hoveredNode.y + hoveredNode.height + 10
                        : hoveredNode.y - 10,
                      transform: showBelow
                        ? "translate(-50%, 0)"
                        : "translate(-50%, -100%)",
                    }}
                    className="absolute z-30 pointer-events-none px-3 py-1.5 rounded-sm bg-[var(--bg-elevated)] border border-[var(--border-primary)] shadow-[var(--shadow-floating)] backdrop-blur-md whitespace-nowrap flex items-center gap-2"
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                        isPending
                          ? "bg-[var(--accent-pending)]"
                          : "bg-[var(--accent-verified)]"
                      }`}
                    />
                    <span className="text-[11px] font-medium text-[var(--text-primary)]">
                      {rel}
                    </span>
                    {years && (
                      <>
                        <span className="text-[var(--text-subtle)]">·</span>
                        <span className="text-[11px] text-[var(--text-muted)] tabular-nums">
                          {years}
                        </span>
                      </>
                    )}
                    {p.ancestralVillage && (
                      <>
                        <span className="text-[var(--text-subtle)]">·</span>
                        <span className="text-[11px] text-[var(--text-secondary)]">
                          {p.ancestralVillage}
                        </span>
                      </>
                    )}
                    <span className="text-[var(--text-subtle)]">·</span>
                    <span className="text-[10px] text-[var(--accent-amber)]">
                      {isCurrentRoot
                        ? "Click for details"
                        : "Click to make root"}
                    </span>
                  </div>
                );
              })()}
          </div>
        </div>

        {/* Single-person nudge */}
        {people.length === 1 && (
          <div className="fixed bottom-14 left-1/2 -translate-x-1/2 w-[92%] max-w-lg z-20">
            <div className="mindmap-card p-5 text-center shadow-[var(--shadow-floating)]">
              <p className="text-sm font-semibold text-[var(--text-primary)]">
                Your family map starts here
              </p>
              <p className="text-[11.5px] text-[var(--text-secondary)] mt-1">
                Add parents, a spouse, or children to watch branches fan
                outward.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2 mt-3.5">
                <button
                  type="button"
                  onClick={() =>
                    onQuickAdd({ mode: "parent", target: people[0] })
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm bg-[var(--bg-active)] hover:bg-[var(--bg-hover-strong)] text-[var(--text-primary)] text-[11.5px] font-medium transition cursor-pointer"
                >
                  <Plus className="w-3 h-3 text-[var(--accent-amber)]" /> Add
                  Parents
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onQuickAdd({ mode: "spouse", target: people[0] })
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm bg-[var(--bg-subtle)] hover:bg-[var(--bg-hover)] border border-[var(--border-primary)] text-[var(--text-body)] text-[11.5px] font-medium transition cursor-pointer"
                >
                  <Plus className="w-3 h-3 text-[var(--accent-coral)]" /> Add
                  Spouse
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onQuickAdd({ mode: "child", target: people[0] })
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm bg-[var(--bg-subtle)] hover:bg-[var(--bg-hover)] border border-[var(--border-primary)] text-[var(--text-body)] text-[11.5px] font-medium transition cursor-pointer"
                >
                  <Plus className="w-3 h-3 text-[var(--accent-magenta)]" /> Add
                  Child
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Minimalist Theme-Aware Legend Bar */}
      <div className="hidden sm:flex items-center flex-wrap gap-x-5 gap-y-1 px-6 py-2 bg-[var(--bg-primary)] text-[10.5px] text-[var(--text-muted)]">
        <span className="inline-flex items-center gap-1.5">
          <span
            className="w-4 h-2.5 rounded-xs inline-block"
            style={{ background: "var(--accent-gradient)", padding: "1px" }}
          >
            <span className="block w-full h-full bg-[var(--bg-primary)] rounded-xs" />
          </span>
          Root / You
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            className="w-3 border-t inline-block"
            style={{ borderColor: "var(--curve-stroke)" }}
          />{" "}
          Bloodline
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="text-[var(--node-sep)] font-medium">&amp;</span>{" "}
          Couple
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="italic text-[var(--node-text-pending)]">Name</span>{" "}
          Pending
        </span>
        <span className="ml-auto text-[9px] text-[var(--text-subtle)]">
          Click any name to make root · Click active root for details · Hover to
          trace · Double-tap to focus
        </span>
      </div>
    </div>
  );
}
