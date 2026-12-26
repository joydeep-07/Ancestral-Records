import { memo } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { formatLifespan, isPendingPerson } from '../../../utils/index.js';

const POSITION_SPRING = {
  type: 'spring',
  stiffness: 420,
  damping: 32,
  mass: 0.7,
};

const SCALE_SPRING = {
  type: 'spring',
  stiffness: 450,
  damping: 30,
};

const CONTENT_EASE = [0.22, 1, 0.36, 1];

function TreeNodeTooltip({
  node,
  subjectId,
  activeRootId,
  relationshipById,
}) {
  const prefersReducedMotion = useReducedMotion();

  const p = node?.person;
  const isSelf = node ? node.id === String(subjectId) : false;
  const isCurrentRoot = node ? activeRootId === node.id : false;
  const rel = node ? (isSelf ? 'You' : relationshipById.get(node.id) || 'Relative') : '';
  const years = p ? formatLifespan(p) : '';
  const isPending = p ? isPendingPerson(p) : false;
  const showBelow = node ? node.y < 84 : false;
  const anchorY = node ? (showBelow ? node.y + node.height + 10 : node.y - 10) : 0;
  const enterOffsetY = prefersReducedMotion ? 0 : showBelow ? -6 : 6;

  return (
    <AnimatePresence>
      {node && p && (
        <motion.div
          key="tree-node-tooltip"
          style={{ left: 0, top: 0 }}
          initial={{
            x: node.centerX,
            y: anchorY + enterOffsetY,
            opacity: 0,
            scale: prefersReducedMotion ? 1 : 0.94,
          }}
          animate={{
            x: node.centerX,
            y: anchorY,
            opacity: 1,
            scale: 1,
          }}
          exit={{
            opacity: 0,
            scale: prefersReducedMotion ? 1 : 0.95,
            transition: { duration: 0.14, ease: 'easeIn' },
          }}
          transition={
            prefersReducedMotion
              ? { duration: 0.12 }
              : {
                  x: POSITION_SPRING,
                  y: POSITION_SPRING,
                  scale: SCALE_SPRING,
                  opacity: { duration: 0.18, ease: 'easeOut' },
                }
          }
          className="absolute z-30 pointer-events-none will-change-transform"
        >
          <div
            style={{
              transform: showBelow ? 'translate(-50%, 0%)' : 'translate(-50%, -100%)',
              transition: prefersReducedMotion
                ? 'none'
                : 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)',
            }}
            className="px-3 py-1.5 rounded-sm bg-[var(--bg-elevated)] border border-[var(--border-primary)] shadow-[var(--shadow-floating)] backdrop-blur-md whitespace-nowrap"
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={node.id}
                initial={{ opacity: 0, y: prefersReducedMotion ? 0 : 3 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: prefersReducedMotion ? 0 : -3 }}
                transition={{ duration: prefersReducedMotion ? 0.08 : 0.14, ease: CONTENT_EASE }}
                className="flex items-center gap-2"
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
                  {isCurrentRoot ? 'Click for details' : 'Click to make root'}
                </span>
              </motion.div>
            </AnimatePresence>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export default memo(TreeNodeTooltip);
