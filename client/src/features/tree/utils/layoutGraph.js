import { extractYear } from '../../../utils/index.js';
import { NODE_HEIGHT } from './layoutConstants.js';

export function buildAdjacency(people, map) {
  const spouseMap = new Map();
  const childrenByParent = new Map();
  const parentsOf = new Map();

  for (const p of people) {
    const id = String(p._id);
    if (!spouseMap.has(id)) spouseMap.set(id, new Set());
    if (!childrenByParent.has(id)) childrenByParent.set(id, new Set());

    const validParents = (p.parentIds || [])
      .map(String)
      .filter((pid) => map.has(pid) && pid !== id);
    parentsOf.set(id, validParents);

    for (const pid of validParents) {
      if (!childrenByParent.has(pid)) childrenByParent.set(pid, new Set());
      childrenByParent.get(pid).add(id);
    }

    for (const sid of p.spouseIds || []) {
      const s = String(sid);
      if (map.has(s) && s !== id) {
        spouseMap.get(id).add(s);
        if (!spouseMap.has(s)) spouseMap.set(s, new Set());
        spouseMap.get(s).add(id);
      }
    }
  }

  return { spouseMap, childrenByParent, parentsOf };
}

export function createHierarchy({
  people,
  map,
  gens,
  subjectKey,
  focusedRootKey,
  spouseMap,
  childrenByParent,
  parentsOf,
}) {
  const nameOf = (id) => String(map.get(id)?.fullName || '').toLowerCase();

  const sortOrderOf = (id) => {
    const val = Number(map.get(id)?.sort_order);
    return Number.isFinite(val) ? val : 0;
  };

  const siblingGroupKeyOf = (id) => {
    const parents = (parentsOf.get(id) || []).slice().sort();
    return parents.length > 0 ? parents.join('|') : null;
  };

  const orderPair = (a, b) => {
    const ga = map.get(a)?.gender;
    const gb = map.get(b)?.gender;
    if (ga === 'M' && gb === 'F') return [a, b];
    if (ga === 'F' && gb === 'M') return [b, a];
    return nameOf(a).localeCompare(nameOf(b)) <= 0 ? [a, b] : [b, a];
  };

  const countSharedChildren = (idA, idB) =>
    [...(childrenByParent.get(idA) || [])].filter((cid) =>
      (parentsOf.get(cid) || []).includes(idB)
    ).length;

  const pickPrimarySpouse = (id, placed, allowAnyGen = false) => {
    const candidates = [...(spouseMap.get(id) || [])].filter(
      (sid) => !placed.has(sid) && (allowAnyGen || gens.get(sid) === gens.get(id))
    );
    if (candidates.length === 0) return null;
    candidates.sort((a, b) => {
      const sharedA = countSharedChildren(id, a);
      const sharedB = countSharedChildren(id, b);
      if (sharedA !== sharedB) return sharedB - sharedA;
      return nameOf(a).localeCompare(nameOf(b));
    });
    return candidates[0];
  };

  const hasSubjectInDescendants = (startId) => {
    if (!subjectKey) return false;
    const seen = new Set();
    const stack = [startId];
    while (stack.length > 0) {
      const curr = stack.pop();
      if (curr === subjectKey) return true;
      if (seen.has(curr)) continue;
      seen.add(curr);
      for (const cid of childrenByParent.get(curr) || []) stack.push(cid);
    }
    return false;
  };

  const isTrueRoot = (id) => {
    const spouses = [...(spouseMap.get(id) || [])];
    return !spouses.some((sid) => (parentsOf.get(sid) || []).length > 0);
  };

  const placed = new Set();
  const unitByMember = new Map();

  const buildUnit = (
    seedId,
    keepSeedLeft = false,
    allowAnySpouseGen = false,
    allowAnyChildGen = false
  ) => {
    if (placed.has(seedId)) return null;
    placed.add(seedId);

    const primarySpouse = pickPrimarySpouse(seedId, placed, allowAnySpouseGen);

    let members;
    if (primarySpouse) {
      placed.add(primarySpouse);
      members = keepSeedLeft ? [seedId, primarySpouse] : orderPair(seedId, primarySpouse);
    } else {
      members = [seedId];
    }

    const gen = gens.get(seedId) ?? 0;

    // Also include remaining unplaced spouses inline
    const extraSpouses = [...(spouseMap.get(seedId) || [])].filter(
      (sid) => !placed.has(sid) && (allowAnySpouseGen || gens.get(sid) === gen)
    );
    for (const esid of extraSpouses) {
      placed.add(esid);
      members.push(esid);
    }

    // Gather children of this person / couple
    const rawChildren = new Set();
    for (const mid of members) {
      for (const cid of childrenByParent.get(mid) || []) {
        if (!placed.has(cid)) rawChildren.add(cid);
      }
    }

    // Sort children: shared parents first, then persisted sort_order ASC, then birth year, then name
    const sortedChildIds = [...rawChildren].sort((a, b) => {
      const aParents = parentsOf.get(a) || [];
      const bParents = parentsOf.get(b) || [];
      const aShared =
        members.length >= 2 && members.slice(0, 2).every((m) => aParents.includes(m)) ? 0 : 1;
      const bShared =
        members.length >= 2 && members.slice(0, 2).every((m) => bParents.includes(m)) ? 0 : 1;
      if (aShared !== bShared) return aShared - bShared;

      const soDiff = sortOrderOf(a) - sortOrderOf(b);
      if (soDiff !== 0) return soDiff;

      const byA = extractYear(map.get(a)?.birthDate);
      const byB = extractYear(map.get(b)?.birthDate);
      if (byA && byB && byA !== byB) return byA - byB;

      return nameOf(a).localeCompare(nameOf(b));
    });

    const childUnits = [];
    for (const cid of sortedChildIds) {
      if (placed.has(cid)) continue;
      if (!allowAnyChildGen && (gens.get(cid) ?? gen + 1) <= gen) continue;
      const cu = buildUnit(cid, false, allowAnySpouseGen, allowAnyChildGen);
      if (cu) childUnits.push(cu);
    }

    const unit = {
      id: `unit-${members.join('-')}`,
      members,
      primaryId: seedId,
      children: childUnits,
      parentUnitId: null,
      siblingGroupKey: siblingGroupKeyOf(seedId),
      gen,
      depth: 0,
      isRoot: false,
      hasSelf: members.includes(subjectKey),
      label: null,
      x: 0,
      y: 0,
      width: 0,
      height: NODE_HEIGHT,
      centerY: 0,
      subtreeTop: 0,
      subtreeHeight: NODE_HEIGHT,
      memberLayouts: [],
      separators: [],
    };

    for (const cu of childUnits) cu.parentUnitId = unit.id;
    for (const mid of members) unitByMember.set(mid, unit);
    return unit;
  };

  const rootUnits = [];
  let roots = [];
  let prevGenerationPersonId = null;

  if (focusedRootKey) {
    // Focused interactive root mode: selected person (+ spouse(s)) is ALWAYS the gradient root pill
    const focused = buildUnit(focusedRootKey, true, true, true);
    if (focused) {
      focused.isRoot = true;
      rootUnits.push(focused);

      // Determine previous-generation navigation target for Chevron Left
      const directParents = (parentsOf.get(focusedRootKey) || []).filter((pid) => map.has(pid));
      const pickPreferredParent = (ids) => {
        if (ids.length === 0) return null;
        const male = ids.find((pid) => map.get(pid)?.gender === 'M');
        if (male) return male;
        const female = ids.find((pid) => map.get(pid)?.gender === 'F');
        if (female) return female;
        return ids[0];
      };

      if (directParents.length > 0) {
        prevGenerationPersonId = pickPreferredParent(directParents);
      } else {
        // Fallback: check spouse's parents so user can keep navigating upward
        const spouseParentIds = [];
        for (const sid of spouseMap.get(focusedRootKey) || []) {
          for (const pid of parentsOf.get(sid) || []) {
            if (map.has(pid)) spouseParentIds.push(pid);
          }
        }
        prevGenerationPersonId = pickPreferredParent([...new Set(spouseParentIds)]);
      }

      // Show direct biological parents (left) and siblings (beside root) as quiet clickable context
      const parentMembers = directParents.filter((pid) => !placed.has(pid));
      if (parentMembers.length > 0) {
        const orderedParents =
          parentMembers.length === 2
            ? orderPair(parentMembers[0], parentMembers[1])
            : [...parentMembers].sort((a, b) => nameOf(a).localeCompare(nameOf(b)));

        for (const pid of orderedParents) placed.add(pid);

        // Gather siblings sharing any parent with the focused root
        const siblingIdsSet = new Set();
        for (const pid of orderedParents) {
          for (const cid of childrenByParent.get(pid) || []) {
            if (!placed.has(cid)) siblingIdsSet.add(cid);
          }
        }

        const siblingEntries = [...siblingIdsSet].map((sid) => {
          placed.add(sid);
          const u = {
            id: `unit-sib-${sid}`,
            members: [sid],
            primaryId: sid,
            children: [],
            parentUnitId: null,
            siblingGroupKey: siblingGroupKeyOf(sid),
            gen: gens.get(sid) ?? focused.gen,
            depth: 0,
            isRoot: false,
            isContext: true,
            hasSelf: sid === subjectKey,
            label: null,
            x: 0,
            y: 0,
            width: 0,
            height: NODE_HEIGHT,
            centerY: 0,
            subtreeTop: 0,
            subtreeHeight: NODE_HEIGHT,
            memberLayouts: [],
            separators: [],
          };
          unitByMember.set(sid, u);
          return u;
        });

        // Sort active root naturally alongside siblings by persisted sort_order ASC, then birth year, then name
        const siblingsAndRoot = [...siblingEntries, focused].sort((a, b) => {
          const soDiff = sortOrderOf(a.primaryId) - sortOrderOf(b.primaryId);
          if (soDiff !== 0) return soDiff;
          const byA = extractYear(map.get(a.primaryId)?.birthDate);
          const byB = extractYear(map.get(b.primaryId)?.birthDate);
          if (byA && byB && byA !== byB) return byA - byB;
          return nameOf(a.primaryId).localeCompare(nameOf(b.primaryId));
        });

        const parentUnit = {
          id: `unit-par-${orderedParents.join('-')}`,
          members: orderedParents,
          primaryId: orderedParents[0],
          children: siblingsAndRoot,
          parentUnitId: null,
          gen: gens.get(orderedParents[0]) ?? focused.gen - 1,
          depth: 0,
          isRoot: false,
          isContext: true,
          hasSelf: orderedParents.includes(subjectKey),
          label: null,
          x: 0,
          y: 0,
          width: 0,
          height: NODE_HEIGHT,
          centerY: 0,
          subtreeHeight: NODE_HEIGHT,
          memberLayouts: [],
          separators: [],
        };

        for (const childUnit of siblingsAndRoot) {
          childUnit.parentUnitId = parentUnit.id;
        }
        for (const pid of orderedParents) {
          unitByMember.set(pid, parentUnit);
        }

        roots = [parentUnit];
      } else {
        roots = [focused];
      }
    }
  } else {
    const allIds = people.map((p) => String(p._id));
    const candidateRoots = allIds
      .filter((id) => (parentsOf.get(id) || []).length === 0)
      .sort((a, b) => {
        const ga = gens.get(a) ?? 0;
        const gb = gens.get(b) ?? 0;
        if (ga !== gb) return ga - gb;
        const sa = hasSubjectInDescendants(a) ? 0 : 1;
        const sb = hasSubjectInDescendants(b) ? 0 : 1;
        if (sa !== sb) return sa - sb;
        const ca = (childrenByParent.get(a) || new Set()).size;
        const cb = (childrenByParent.get(b) || new Set()).size;
        if (ca !== cb) return cb - ca;
        return nameOf(a).localeCompare(nameOf(b));
      });

    for (const id of candidateRoots) {
      if (placed.has(id) || !isTrueRoot(id)) continue;
      const u = buildUnit(id, false);
      if (u) rootUnits.push(u);
    }

    const remaining = allIds
      .filter((id) => !placed.has(id))
      .sort((a, b) => (gens.get(a) ?? 0) - (gens.get(b) ?? 0) || nameOf(a).localeCompare(nameOf(b)));
    for (const id of remaining) {
      if (placed.has(id)) continue;
      const u = buildUnit(id, false);
      if (u) rootUnits.push(u);
    }

    if (rootUnits.length === 1) {
      rootUnits[0].isRoot = true;
    }
    roots = rootUnits;
  }

  return { roots, unitByMember, prevGenerationPersonId };
}
