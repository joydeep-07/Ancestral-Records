import { memo } from 'react';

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

            return (
              <path
                key={edge.id}
                data-anim="bezier-solid"
                d={edge.d}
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

            return (
              <path
                key={edge.id}
                d={edge.d}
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
