import { memo } from 'react';
import { motion } from 'framer-motion';
import { GripVertical } from 'lucide-react';
import { formatLifespan, isPendingPerson } from '../../../utils/index.js';

const REFLOW_SPRING = {
  type: 'spring',
  stiffness: 440,
  damping: 34,
  mass: 0.7,
};

function TreeNodeUnit({
  unit,
  subjectId,
  selectedId,
  activeRootId,
  hoveredId,
  highlightedLineage,
  hasActiveFilter,
  focusedCluster,
  relationshipById,
  unitMatchesFilter,
  canReorder = false,
  isReordering = false,
  isDragging = false,
  isInDraggedSubtree = false,
  dragOffsetY = 0,
  onReorderPointerDown,
  onNodeHoverStart,
  onNodeHoverEnd,
  onNodeClick,
}) {
  const inHoverLineage = !highlightedLineage || highlightedLineage.unitIds.has(unit.id);
  const filterOk = !hasActiveFilter || unitMatchesFilter(unit);
  const focusOk =
    !focusedCluster ||
    unit.members.some((mid) => focusedCluster.ids.has(mid));

  let unitOpacity = unit.isContext ? 0.76 : 1;
  if (!filterOk) unitOpacity = 0.18;
  else if (focusedCluster && !focusOk) unitOpacity = 0.14;
  else if (highlightedLineage && !inHoverLineage) unitOpacity = 0.18;
  else if (highlightedLineage && inHoverLineage) unitOpacity = 1;
  if (isDragging) unitOpacity = 1;

  const isRootPill = unit.isRoot;
  const isSelfPill = !isRootPill && unit.hasSelf;

  const yTransition =
    isDragging || isInDraggedSubtree
      ? { duration: 0 }
      : isReordering
        ? REFLOW_SPRING
        : { duration: 0 };

  return (
    <motion.div
      style={{
        left: unit.x,
        top: unit.y,
        width: unit.width,
        height: unit.height,
        opacity: unitOpacity,
        zIndex: isDragging ? 40 : undefined,
        boxShadow: isDragging
          ? 'var(--shadow-floating)'
          : isRootPill
            ? 'var(--shadow-root-glow)'
            : undefined,
        transition: 'opacity 220ms ease, box-shadow 160ms ease',
      }}
      animate={{
        y: dragOffsetY,
        scale: isDragging ? 1.04 : 1,
      }}
      transition={{
        y: yTransition,
        scale: { type: 'spring', stiffness: 450, damping: 28 },
      }}
      className={`group absolute rounded-sm ${
        isDragging
          ? 'bg-[var(--bg-elevated)] ring-1 ring-[var(--border-strong)]'
          : ''
      }`}
    >
      <div
        data-anim="node"
        className={`relative w-full h-full flex items-center ${
          isRootPill ? 'mindmap-root-pill' : isSelfPill ? 'mindmap-self-pill' : ''
        }`}
      >
        {/* Invisible hover bridge so moving from the name to the grip handle keeps hover active */}
        <div
          aria-hidden="true"
          style={{ left: -22, width: 24, top: -2, bottom: -2 }}
          className="absolute"
        />

        {/* Grip handle immediately before every node name; revealed smoothly on hover */}
        <button
          type="button"
          data-drag-handle="true"
          tabIndex={-1}
          disabled={!canReorder}
          aria-label={canReorder ? 'Drag to reorder sibling' : undefined}
          title={canReorder ? 'Drag vertically to reorder' : undefined}
          onPointerDown={canReorder ? (e) => onReorderPointerDown?.(e, unit) : undefined}
          onClick={(e) => e.stopPropagation()}
          style={{
            left: isRootPill || isSelfPill ? -19 : -17,
            top: '50%',
            transform: 'translateY(-50%)',
            touchAction: canReorder ? 'none' : undefined,
          }}
          className={`absolute z-10 w-4 h-5 flex items-center justify-center rounded-xs border-0 p-0 bg-[var(--bg-primary)]/90 transition-opacity duration-150 ${
            isDragging
              ? 'opacity-100 text-[var(--accent-amber)] cursor-grabbing'
              : canReorder
                ? 'opacity-0 group-hover:opacity-100 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-grab active:cursor-grabbing'
                : 'opacity-0 group-hover:opacity-25 text-[var(--text-subtle)] cursor-default pointer-events-none'
          }`}
        >
          <GripVertical className="w-3 h-3" />
        </button>

        {unit.memberLayouts.map((ml, idx) => {
          const p = ml.person;
          const isSelf = ml.id === String(subjectId);
          const isSelected = ml.id === String(selectedId);
          const isActiveRootMember = activeRootId === ml.id;
          const isHovered = hoveredId === ml.id;
          const isPending = isPendingPerson(p);
          const rel = relationshipById.get(ml.id) || 'Relative';
          const years = formatLifespan(p);
          const sep = unit.separators[idx];

          return (
            <div key={ml.id} className="contents">
              <button
                type="button"
                data-node-btn="true"
                onMouseEnter={() => {
                  if (!isReordering) onNodeHoverStart(ml.id);
                }}
                onMouseLeave={() => {
                  if (!isReordering) onNodeHoverEnd(ml.id);
                }}
                onFocus={() => {
                  if (!isReordering) onNodeHoverStart(ml.id);
                }}
                onBlur={() => {
                  if (!isReordering) onNodeHoverEnd(ml.id);
                }}
                onClick={() => onNodeClick(p)}
                style={{
                  position: 'absolute',
                  left: ml.offsetX,
                  top: 0,
                  height: unit.height,
                  width: ml.width,
                }}
                title={`${p.fullName} · ${isSelf ? 'You' : rel}${years ? ` (${years})` : ''}`}
                className={`flex items-center justify-center whitespace-nowrap cursor-pointer bg-transparent border-0 p-0 focus:outline-none transition-colors duration-150 ${
                  isRootPill
                    ? 'text-[15px] font-semibold tracking-tight'
                    : 'text-[13px] font-medium tracking-[0.005em]'
                } ${
                  isSelected || (isActiveRootMember && isHovered)
                    ? 'text-[var(--accent-amber)]'
                    : isHovered
                      ? 'text-[var(--text-strong)]'
                      : isRootPill
                        ? 'text-[var(--text-primary)] hover:text-[var(--text-strong)]'
                        : isPending
                          ? 'text-[var(--node-text-pending)] italic hover:text-[var(--text-primary)]'
                          : isSelf
                            ? 'text-[var(--text-primary)] hover:text-[var(--text-strong)]'
                            : 'text-[var(--node-text)] hover:text-[var(--text-strong)]'
                }`}
              >
                <span
                  className={
                    isSelected
                      ? 'underline decoration-[var(--accent-amber)]/70 underline-offset-4'
                      : ''
                  }
                >
                  {p.fullName}
                </span>
              </button>

              {sep && (
                <span
                  aria-hidden="true"
                  style={{
                    position: 'absolute',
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
    </motion.div>
  );
}

export default memo(TreeNodeUnit);
