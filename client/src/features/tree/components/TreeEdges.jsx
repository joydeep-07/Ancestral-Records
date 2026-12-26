import { memo } from 'react';
import { motion } from 'framer-motion';

const EDGE_REFLOW_SPRING = {
  type: 'spring',
  stiffness: 440,
  damping: 34,
  mass: 0.7,
};

function computeEdgePath(edge, unitOffsetsY) {
  if (!unitOffsetsY || edge.sx == null || edge.sy == null || edge.tx == null || edge.ty == null) {
    return edge.d;
  }
  const fromOffset = unitOffsetsY.get(edge.fromUnitId) || 0;
  const toOffset = unitOffsetsY.get(edge.toUnitId) || 0;
  if (fromOffset === 0 && toOffset === 0) return edge.d;

  const sy = edge.sy + fromOffset;
  const ty = edge.ty + toOffset;

  if (edge.type === 'parent') {
    const dx = Math.max(24, edge.tx - edge.sx);
    return `M ${edge.sx} ${sy} C ${edge.sx + dx * 0.5} ${sy}, ${edge.tx - dx * 0.5} ${ty}, ${edge.tx} ${ty}`;
  }

  const midX = (edge.sx + edge.tx) / 2;
  return `M ${edge.sx} ${sy} C ${midX} ${sy}, ${midX} ${ty}, ${edge.tx} ${ty}`;
}

function TreeEdges({
  width,
  height,
  edges,
  unitMap,
  hasActiveFilter,
  highlightedLineage,
  focusedCluster,
  hoveredId,
  matchesFilter,
  unitMatchesFilterDeep,
  unitOffsetsY = null,
  isReordering = false,
  draggedSubtreeIds = null,
}) {
  return (
    <svg
      width={width}
      height={height}
      className="absolute inset-0 pointer-events-none overflow-visible"
    >
      <g>
        {edges
          .filter((e) => e.type === 'parent')
          .map((edge) => {
            const fromUnit = unitMap.get(edge.fromUnitId);
            const toUnit = unitMap.get(edge.toUnitId);
            const filterMatch =
              !hasActiveFilter ||
              (fromUnit && toUnit && unitMatchesFilterDeep(toUnit));

            const inHoverLineage =
              !highlightedLineage || highlightedLineage.edgeIds.has(edge.id);

            const inFocus =
              !focusedCluster ||
              edge.branchIds?.some((bid) => focusedCluster.ids.has(bid));

            const isHighlighted = Boolean(
              (highlightedLineage && highlightedLineage.edgeIds.has(edge.id)) ||
                (focusedCluster &&
                  (edge.fromIds.some((id) => focusedCluster.ids.has(id)) ||
                    edge.toIds.some((id) => focusedCluster.ids.has(id))))
            );

            let opacity = 0.56;
            if (!filterMatch) opacity = 0.08;
            else if (focusedCluster && !inFocus) opacity = 0.08;
            else if (highlightedLineage && !inHoverLineage) opacity = 0.1;
            else if (isHighlighted) opacity = 0.96;

            const pathD = computeEdgePath(edge, unitOffsetsY);
            const isDraggedEdge = Boolean(
              draggedSubtreeIds &&
                (draggedSubtreeIds.has(edge.toUnitId) ||
                  draggedSubtreeIds.has(edge.fromUnitId))
            );
            const pathTransition = isDraggedEdge
              ? { duration: 0 }
              : isReordering
                ? EDGE_REFLOW_SPRING
                : { duration: 0 };

            return (
              <motion.path
                key={edge.id}
                data-anim="bezier-solid"
                initial={false}
                animate={{ d: pathD }}
                transition={{ d: pathTransition }}
                fill="none"
                stroke={
                  isHighlighted ? 'var(--curve-stroke-active)' : 'var(--curve-stroke)'
                }
                strokeWidth={isHighlighted ? 1.45 : 1.05}
                strokeLinecap="round"
                opacity={opacity}
                style={{
                  transition:
                    'opacity 220ms ease, stroke-width 180ms ease, stroke 180ms ease',
                }}
              />
            );
          })}
      </g>

      <g data-anim="bezier-soft">
        {edges
          .filter((e) => e.type === 'spouse')
          .map((edge) => {
            const isFilterMatch =
              !hasActiveFilter ||
              edge.branchIds?.some((id) => matchesFilter(id));
            const isHoveredEdge = Boolean(
              hoveredId && edge.branchIds?.includes(hoveredId)
            );
            const inFocus =
              !focusedCluster ||
              edge.branchIds?.some((id) => focusedCluster.ids.has(id));

            const pathD = computeEdgePath(edge, unitOffsetsY);
            const isDraggedEdge = Boolean(
              draggedSubtreeIds &&
                (draggedSubtreeIds.has(edge.toUnitId) ||
                  draggedSubtreeIds.has(edge.fromUnitId))
            );
            const pathTransition = isDraggedEdge
              ? { duration: 0 }
              : isReordering
                ? EDGE_REFLOW_SPRING
                : { duration: 0 };

            return (
              <motion.path
                key={edge.id}
                initial={false}
                animate={{ d: pathD }}
                transition={{ d: pathTransition }}
                fill="none"
                stroke={
                  isHoveredEdge ? 'var(--curve-spouse-active)' : 'var(--curve-spouse)'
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
                  transition: 'opacity 220ms ease, stroke 180ms ease',
                }}
              />
            );
          })}
      </g>
    </svg>
  );
}

export default memo(TreeEdges);
