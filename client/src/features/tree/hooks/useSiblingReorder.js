import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BRANCH_GAP_Y,
  LEAF_GAP_Y,
  TOP_BRANCH_GAP_Y,
} from '../utils/layoutConstants.js';

function gapBetweenSiblings(prevUnit, currUnit, parentDepth) {
  if (parentDepth === 0 && (prevUnit.children.length > 0 || currUnit.children.length > 0)) {
    return TOP_BRANCH_GAP_Y;
  }
  if (prevUnit.children.length > 0 || currUnit.children.length > 0) {
    return BRANCH_GAP_Y;
  }
  return LEAF_GAP_Y;
}

function getSiblingGroupId(unit) {
  if (!unit?.parentUnitId || !unit?.siblingGroupKey) return null;
  return `${unit.parentUnitId}::${unit.siblingGroupKey}`;
}

function collectSubtreeIds(unit, targetSet) {
  targetSet.add(unit.id);
  for (const child of unit.children || []) {
    collectSubtreeIds(child, targetSet);
  }
}

function propagateOffset(unit, offsetY, targetMap) {
  if (!offsetY) return;
  targetMap.set(unit.id, offsetY);
  for (const child of unit.children || []) {
    propagateOffset(child, offsetY, targetMap);
  }
}

function computeOrderForCenter(draggedCenterY, draggedId, startOrder, unitById) {
  const others = startOrder.filter((id) => id !== draggedId);
  let insertIdx = 0;
  for (const otherId of others) {
    const other = unitById.get(otherId);
    if (other && other.centerY < draggedCenterY) {
      insertIdx += 1;
    }
  }
  const next = others.slice();
  next.splice(insertIdx, 0, draggedId);
  return next;
}

function computeUnitOffsets({
  order,
  draggedId,
  draggedDeltaY,
  groupTopY,
  parentDepth,
  unitById,
}) {
  const offsets = new Map();

  let cursorY = groupTopY;
  for (let i = 0; i < order.length; i += 1) {
    const unit = unitById.get(order[i]);
    if (!unit) continue;
    if (i > 0) {
      const prevUnit = unitById.get(order[i - 1]);
      if (prevUnit) {
        cursorY += gapBetweenSiblings(prevUnit, unit, parentDepth);
      }
    }

    if (unit.id === draggedId) {
      propagateOffset(unit, draggedDeltaY, offsets);
    } else {
      const shiftY = cursorY - unit.subtreeTop;
      propagateOffset(unit, shiftY, offsets);
    }

    cursorY += unit.subtreeHeight;
  }

  return offsets;
}

function areArraysEqual(a, b) {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

export function useSiblingReorder({
  layout,
  scale,
  peopleMap,
  onCommitOrder,
  onHoverClear,
}) {
  const [dragState, setDragState] = useState(null);
  const sessionRef = useRef(null);
  const scaleRef = useRef(scale);
  const onCommitOrderRef = useRef(onCommitOrder);

  scaleRef.current = scale;
  onCommitOrderRef.current = onCommitOrder;

  const unitById = useMemo(() => {
    const map = new Map();
    for (const u of layout.units) {
      map.set(u.id, u);
    }
    return map;
  }, [layout.units]);

  const siblingGroups = useMemo(() => {
    const groups = new Map();
    for (const u of layout.units) {
      const groupId = getSiblingGroupId(u);
      if (!groupId) continue;
      if (!groups.has(groupId)) groups.set(groupId, []);
      groups.get(groupId).push(u);
    }
    for (const list of groups.values()) {
      list.sort((a, b) => a.centerY - b.centerY);
    }
    return groups;
  }, [layout.units]);

  const reorderableUnitIds = useMemo(() => {
    const set = new Set();
    for (const list of siblingGroups.values()) {
      if (list.length >= 2) {
        for (const u of list) set.add(u.id);
      }
    }
    return set;
  }, [siblingGroups]);

  const cleanupWindowListeners = useCallback(() => {
    const session = sessionRef.current;
    if (!session) return;
    window.removeEventListener('pointermove', session.onMove);
    window.removeEventListener('pointerup', session.onUp);
    window.removeEventListener('pointercancel', session.onUp);
    document.body.style.cursor = session.prevCursor || '';
    sessionRef.current = null;
  }, []);

  useEffect(() => cleanupWindowListeners, [cleanupWindowListeners]);

  const handleReorderPointerDown = useCallback(
    (e, unit) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;

      const groupId = getSiblingGroupId(unit);
      const group = groupId ? siblingGroups.get(groupId) : null;
      if (!group || group.length < 2) return;

      e.stopPropagation();
      e.preventDefault();
      onHoverClear?.();
      cleanupWindowListeners();

      const startOrder = group.map((s) => s.id);
      const first = group[0];
      const last = group[group.length - 1];
      const groupTopY = Math.min(...group.map((s) => s.subtreeTop));
      const minDeltaY = Math.min(0, first.y - unit.y);
      const maxDeltaY = Math.max(0, last.y + last.height - (unit.y + unit.height));
      const parentUnit = unitById.get(unit.parentUnitId);
      const parentDepth = parentUnit?.depth ?? 0;
      const startScale = scaleRef.current || 1;
      const prevCursor = document.body.style.cursor;
      const siblingIds = new Set(startOrder);
      const draggedSubtreeIds = new Set();
      collectSubtreeIds(unit, draggedSubtreeIds);

      document.body.style.cursor = 'grabbing';

      const initialOffsets = new Map();
      const session = {
        unitId: unit.id,
        unit,
        siblingIds,
        draggedSubtreeIds,
        startOrder,
        previewOrder: startOrder,
        groupTopY,
        minDeltaY,
        maxDeltaY,
        parentDepth,
        startClientY: e.clientY,
        startScale,
        prevCursor,
        onMove: null,
        onUp: null,
      };

      const onMove = (moveEvent) => {
        const active = sessionRef.current;
        if (!active) return;
        const rawDeltaY = (moveEvent.clientY - active.startClientY) / active.startScale;
        const deltaY = Math.max(active.minDeltaY, Math.min(active.maxDeltaY, rawDeltaY));
        const draggedCenterY = active.unit.centerY + deltaY;
        const nextOrder = computeOrderForCenter(
          draggedCenterY,
          active.unitId,
          active.startOrder,
          unitById
        );
        active.previewOrder = nextOrder;

        const offsets = computeUnitOffsets({
          order: nextOrder,
          draggedId: active.unitId,
          draggedDeltaY: deltaY,
          groupTopY: active.groupTopY,
          parentDepth: active.parentDepth,
          unitById,
        });

        setDragState({
          draggedUnitId: active.unitId,
          draggedSubtreeIds: active.draggedSubtreeIds,
          siblingIds: active.siblingIds,
          previewOrder: nextOrder,
          offsets,
        });
      };

      const onUp = () => {
        const active = sessionRef.current;
        cleanupWindowListeners();
        setDragState(null);

        if (!active || areArraysEqual(active.startOrder, active.previewOrder)) {
          return;
        }

        const nextUpdates = active.previewOrder
          .map((uid, idx) => {
            const u = unitById.get(uid);
            const personId = u?.primaryId;
            return personId ? { id: String(personId), sort_order: idx } : null;
          })
          .filter(Boolean);

        const prevUpdates = active.startOrder
          .map((uid, idx) => {
            const u = unitById.get(uid);
            const personId = u?.primaryId;
            const existing = personId ? peopleMap.get(String(personId)) : null;
            const existingOrder = Number.isFinite(Number(existing?.sort_order))
              ? Number(existing.sort_order)
              : idx;
            return personId ? { id: String(personId), sort_order: existingOrder } : null;
          })
          .filter(Boolean);

        if (nextUpdates.length >= 2) {
          onCommitOrderRef.current?.(nextUpdates, prevUpdates);
        }
      };

      session.onMove = onMove;
      session.onUp = onUp;
      sessionRef.current = session;

      setDragState({
        draggedUnitId: unit.id,
        draggedSubtreeIds,
        siblingIds,
        previewOrder: startOrder,
        offsets: initialOffsets,
      });

      window.addEventListener('pointermove', onMove, { passive: true });
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onUp);
    },
    [siblingGroups, unitById, peopleMap, onHoverClear, cleanupWindowListeners]
  );

  return {
    reorderableUnitIds,
    isReordering: Boolean(dragState),
    draggedUnitId: dragState?.draggedUnitId || null,
    draggedSubtreeIds: dragState?.draggedSubtreeIds || null,
    dragSiblingIds: dragState?.siblingIds || null,
    unitOffsetsY: dragState?.offsets || null,
    handleReorderPointerDown,
  };
}
