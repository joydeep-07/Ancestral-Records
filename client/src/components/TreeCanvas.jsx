import { useEffect, useMemo, useRef, useState } from 'react';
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
import { buildTreeLayout, CARD_WIDTH, CARD_HEIGHT } from '../lib/treeLayout.js';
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
  const [scale, setScale] = useState(0.95);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const dragStartRef = useRef({ x: 0, y: 0, panX: 0, panY: 0 });
  const [branch, setBranch] = useState('all');
  const [query, setQuery] = useState('');

  const peopleMap = useMemo(
    () => new Map(people.map((p) => [String(p._id), p])),
    [people]
  );

  const layout = useMemo(
    () => buildTreeLayout(people, subjectId),
    [people, subjectId]
  );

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

  const normalizedQuery = query.trim().toLowerCase();

  const matchesFilter = (personId) => {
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
  };

  const centerOnSubject = () => {
    const vp = viewportRef.current;
    if (!vp) return;
    const rect = vp.getBoundingClientRect();
    const targetNode =
      layout.nodes.find((n) => n.id === String(subjectId)) || layout.nodes[0];
    if (!targetNode) return;
    const nextScale = people.length <= 3 ? 1 : 0.92;
    const centerX = targetNode.x + CARD_WIDTH / 2;
    const centerY = targetNode.y + CARD_HEIGHT / 2;
    setScale(nextScale);
    setPan({
      x: rect.width / 2 - centerX * nextScale,
      y: rect.height / 2 - centerY * nextScale,
    });
  };

  // Auto-center on initial load or when the tree goes from 0 -> N
  useEffect(() => {
    if (layout.nodes.length > 0) {
      const id = requestAnimationFrame(centerOnSubject);
      return () => cancelAnimationFrame(id);
    }
    return undefined;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layout.nodes.length, subjectId]);

  const handlePointerDown = (e) => {
    if (e.target.closest('[data-node-card="true"]')) return;
    setDragging(true);
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      panX: pan.x,
      panY: pan.y,
    };
  };

  const handlePointerMove = (e) => {
    if (!dragging) return;
    setPan({
      x: dragStartRef.current.panX + (e.clientX - dragStartRef.current.x),
      y: dragStartRef.current.panY + (e.clientY - dragStartRef.current.y),
    });
  };

  const handlePointerUp = () => setDragging(false);

  const handleWheel = (e) => {
    if (e.ctrlKey || e.metaKey || Math.abs(e.deltaY) > 0) {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.08 : 0.92;
      setScale((prev) => Math.min(2, Math.max(0.35, Number((prev * factor).toFixed(2)))));
    }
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

  return (
    <div className="flex flex-col h-[calc(100vh-4.1rem)] md:h-[calc(100vh-4.05rem)] archival-canvas-bg relative overflow-hidden">
      {/* Toolbar */}
      <div className="z-20 px-4 sm:px-6 pt-3 pb-2 flex flex-wrap items-center justify-between gap-2.5 pointer-events-none">
        <div className="flex flex-wrap items-center gap-2 pointer-events-auto">
          {/* Search */}
          <div className="relative bg-white/95 backdrop-blur rounded-xl border border-[#d8cdbc] shadow-xs">
            <Search className="w-3.5 h-3.5 text-[#9a6b2f] absolute left-3 top-1/2 -translate-y-1/2" />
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
            onClick={() => setScale((s) => Math.max(0.35, Number((s - 0.12).toFixed(2))))}
            title="Zoom out"
            className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-[#f2ece1] text-[#1f4037] cursor-pointer"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <span className="text-[11px] font-medium text-[#5c6670] w-10 text-center">
            {Math.round(scale * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setScale((s) => Math.min(2, Number((s + 0.12).toFixed(2))))}
            title="Zoom in"
            className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-[#f2ece1] text-[#1f4037] cursor-pointer"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <div className="w-px h-4 bg-[#e6ddd0] mx-0.5" />
          <button
            type="button"
            onClick={centerOnSubject}
            title="Center on You"
            className="inline-flex items-center gap-1 px-2 h-7 rounded-lg hover:bg-[#e9f0ed] text-[#1f4037] text-[11px] font-medium cursor-pointer"
          >
            <LocateFixed className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Center</span>
          </button>
        </div>
      </div>

      {/* Canvas Viewport */}
      <div
        ref={viewportRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerUp}
        onWheel={handleWheel}
        className={`flex-1 relative overflow-hidden select-none touch-none ${
          dragging ? 'cursor-grabbing' : 'cursor-grab'
        }`}
      >
        <div
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${scale})`,
            transformOrigin: '0 0',
            width: `${layout.width}px`,
            height: `${layout.height}px`,
          }}
          className="relative"
        >
          {/* Generation row indicators */}
          {layout.genLabels.map((gl) => (
            <div
              key={gl.gen}
              style={{ top: gl.y - 12, left: 16 }}
              className="absolute pointer-events-none px-2.5 py-1 rounded-full bg-[#f2ece1]/90 border border-[#e6ddd0] text-[10px] font-semibold uppercase tracking-wider text-[#9a6b2f]"
            >
              {gl.label}
            </div>
          ))}

          {/* SVG relationship lines */}
          <svg
            width={layout.width}
            height={layout.height}
            className="absolute inset-0 pointer-events-none"
          >
            {layout.edges.map((edge) => {
              const highlighted = matchesFilter(edge.fromId) || matchesFilter(edge.toId);
              if (edge.type === 'spouse') {
                return (
                  <path
                    key={edge.id}
                    d={edge.d}
                    fill="none"
                    stroke={highlighted ? '#9a6b2f' : '#d8cdbc'}
                    strokeWidth={highlighted ? 2.25 : 1.5}
                    strokeDasharray="5 4"
                    opacity={highlighted ? 0.95 : 0.3}
                  />
                );
              }
              return (
                <path
                  key={edge.id}
                  d={edge.d}
                  fill="none"
                  stroke={highlighted ? '#1f4037' : '#d8cdbc'}
                  strokeWidth={highlighted ? 2 : 1.25}
                  strokeLinejoin="round"
                  opacity={highlighted ? 0.55 : 0.2}
                />
              );
            })}
          </svg>

          {/* Person cards */}
          {layout.nodes.map(({ person, id, x, y }) => {
            const isSelf = id === String(subjectId);
            const isSelected = id === String(selectedId);
            const isPending = person.status === 'pending' || person.fullName.toLowerCase().includes('unknown');
            const isMatch = matchesFilter(id);
            const relationship = relationshipById.get(id) || 'Relative';
            const years = [person.birthDate, person.deathDate].filter(Boolean).join(' – ');

            return (
              <button
                key={id}
                type="button"
                data-node-card="true"
                onClick={() => onSelectPerson(person)}
                style={{
                  left: x,
                  top: y,
                  width: CARD_WIDTH,
                  height: CARD_HEIGHT,
                }}
                className={`absolute text-left rounded-2xl p-3.5 transition-all cursor-pointer flex flex-col justify-between bg-white ${
                  isSelf
                    ? 'border-[2.5px] border-[#1f4037] ring-4 ring-[#9a6b2f]/20 shadow-md'
                    : isSelected
                      ? 'border-2 border-[#9a6b2f] shadow-md'
                      : isPending
                        ? 'border-[1.5px] border-dashed border-[#9a6b2f]/70 hover:border-[#1f4037] shadow-xs'
                        : 'border border-[#dcd2c3] hover:border-[#1f4037] shadow-xs hover:shadow-md'
                } ${isMatch ? 'opacity-100' : 'opacity-20'}`}
              >
                {/* Top row: relationship + status */}
                <div className="flex items-center justify-between gap-1.5">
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
                          person.inviteStatus === 'joined' ? 'text-[#1f4037]' : 'text-[#9a6b2f]'
                        }`}
                        title={
                          person.inviteStatus === 'joined'
                            ? 'Joined archive'
                            : 'Email invited (pending)'
                        }
                      />
                    )}
                    {isPending ? (
                      <Clock className="w-3.5 h-3.5 text-[#9a6b2f]" title="Pending verification" />
                    ) : (
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#1f4037]" title="Verified" />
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
                    <span className="truncate max-w-[95px] text-right font-medium text-[#1f4037]/80">
                      {person.ancestralVillage}
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        {/* Helpful nudge when user only has their own profile */}
        {people.length === 1 && (
          <div className="absolute bottom-5 left-1/2 -translate-x-1/2 w-[92%] max-w-lg z-20">
            <EmptyTreeState
              hasOnlySelf
              onAddParent={() => onQuickAdd({ mode: 'parent', target: people[0] })}
              onAddSpouse={() => onQuickAdd({ mode: 'spouse', target: people[0] })}
              onAddChild={() => onQuickAdd({ mode: 'child', target: people[0] })}
            />
          </div>
        )}
      </div>

      {/* Subtle legend */}
      <div className="hidden sm:flex items-center gap-4 px-5 py-2 bg-[#faf7f2]/95 border-t border-[#e6ddd0] text-[11px] text-[#5c6670]">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded border-2 border-[#1f4037] inline-block" /> You
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded border border-dashed border-[#9a6b2f] inline-block" /> Pending / Unknown
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-5 border-t-2 border-dashed border-[#9a6b2f] inline-block" /> Spouse
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-5 border-t-2 border-[#1f4037]/60 inline-block" /> Parent → Child
        </span>
        <span className="ml-auto">Drag to pan · Scroll to zoom · Click any card for details</span>
      </div>
    </div>
  );
}
