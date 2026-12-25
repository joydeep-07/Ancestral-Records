import { memo } from 'react';
import { formatLifespan, isPendingPerson } from '../../../utils/index.js';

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
  setHoveredId,
  onNodeClick,
}) {
  const inHoverLineage = !highlightedLineage || highlightedLineage.unitIds.has(unit.id);
  const filterOk = !hasActiveFilter || unitMatchesFilter(unit);
  const focusOk =
    !focusedCluster ||
    unit.isVirtual ||
    unit.members.some((mid) => focusedCluster.ids.has(mid));

  let unitOpacity = unit.isContext ? 0.76 : 1;
  if (!filterOk) unitOpacity = 0.18;
  else if (focusedCluster && !focusOk) unitOpacity = 0.14;
  else if (highlightedLineage && !inHoverLineage) unitOpacity = 0.18;
  else if (highlightedLineage && inHoverLineage) unitOpacity = 1;

  if (unit.isVirtual) {
    return (
      <div
        data-anim="node"
        style={{
          left: unit.x,
          top: unit.y,
          width: unit.width,
          height: unit.height,
          opacity: unitOpacity,
          boxShadow: 'var(--shadow-root-glow)',
          transition: 'opacity 220ms ease',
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
      data-anim="node"
      style={{
        left: unit.x,
        top: unit.y,
        width: unit.width,
        height: unit.height,
        opacity: unitOpacity,
        boxShadow: isRootPill ? 'var(--shadow-root-glow)' : undefined,
        transition: 'opacity 220ms ease',
      }}
      className={`absolute flex items-center ${
        isRootPill ? 'mindmap-root-pill' : isSelfPill ? 'mindmap-self-pill' : ''
      }`}
    >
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
              onMouseEnter={() => setHoveredId(ml.id)}
              onMouseLeave={() => setHoveredId((curr) => (curr === ml.id ? null : curr))}
              onFocus={() => setHoveredId(ml.id)}
              onBlur={() => setHoveredId((curr) => (curr === ml.id ? null : curr))}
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
  );
}

export default memo(TreeNodeUnit);
