import { useCallback, useMemo } from 'react';
import { getBranch, getRelationship } from '../../../utils/index.js';

export function useTreeFiltering({
  people,
  peopleMap,
  subjectId,
  layout,
  branch,
  query,
  hoveredId,
}) {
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

  const hasActiveFilter = Boolean(normalizedQuery || (branch !== 'all' && !layout.activeRootId));
  const matchedCount = layout.nodes.filter((n) => matchesFilter(n.id)).length;

  return {
    relationshipById,
    unitMap,
    highlightedLineage,
    matchesFilter,
    unitMatchesFilterDeep,
    unitMatchesFilter,
    hasActiveFilter,
    matchedCount,
  };
}
