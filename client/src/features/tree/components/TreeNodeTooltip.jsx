import { memo } from 'react';
import { formatLifespan, isPendingPerson } from '../../../utils/index.js';

function TreeNodeTooltip({
  node,
  subjectId,
  activeRootId,
  relationshipById,
}) {
  if (!node) return null;

  const p = node.person;
  const isSelf = node.id === String(subjectId);
  const isCurrentRoot = activeRootId === node.id;
  const rel = isSelf ? 'You' : relationshipById.get(node.id) || 'Relative';
  const years = formatLifespan(p);
  const isPending = isPendingPerson(p);
  const showBelow = node.y < 84;

  return (
    <div
      style={{
        left: node.centerX,
        top: showBelow ? node.y + node.height + 10 : node.y - 10,
        transform: showBelow ? 'translate(-50%, 0)' : 'translate(-50%, -100%)',
      }}
      className="absolute z-30 pointer-events-none px-3 py-1.5 rounded-sm bg-[var(--bg-elevated)] border border-[var(--border-primary)] shadow-[var(--shadow-floating)] backdrop-blur-md whitespace-nowrap flex items-center gap-2"
    >
      <span
        className={`w-1.5 h-1.5 rounded-full shrink-0 ${
          isPending ? 'bg-[var(--accent-pending)]' : 'bg-[var(--accent-verified)]'
        }`}
      />
      <span className="text-[11px] font-medium text-[var(--text-primary)]">{rel}</span>
      {years && (
        <>
          <span className="text-[var(--text-subtle)]">·</span>
          <span className="text-[11px] text-[var(--text-muted)] tabular-nums">{years}</span>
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
        {isCurrentRoot ? 'Click for details' : 'Click to make root'}
      </span>
    </div>
  );
}

export default memo(TreeNodeTooltip);
