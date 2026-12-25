import { computeGenerations, getBranch, getRelationship } from './relationships.js';

export const NODE_HEIGHT = 28;
export const SELF_HEIGHT = 34;
export const ROOT_HEIGHT = 44;

const ROOT_PAD_X = 22;
const SELF_PAD_X = 12;
const CURVE_GAP_TEXT = 11;
const CURVE_GAP_PILL = 4;

const LEAF_GAP_Y = 10;
const BRANCH_GAP_Y = 24;
const TOP_BRANCH_GAP_Y = 38;
const PADDING_X = 96;
const PADDING_Y = 92;

const ROOT_FONT = '600 15px "Inter", system-ui, -apple-system, sans-serif';
const NODE_FONT = '500 13px "Inter", system-ui, -apple-system, sans-serif';
const SEP_TEXT = '  &  ';
const SEP_FONT = '400 11.5px "Inter", system-ui, -apple-system, sans-serif';

const VIRTUAL_ROOT_ID = '__family_root__';

let measureCtx = null;
const widthCache = new Map();

function measureTextWidth(text, font) {
  const safe = String(text || '');
  if (!safe) return 0;
  const key = `${font}|${safe}`;
  if (widthCache.has(key)) return widthCache.get(key);

  let width = 0;
  if (typeof document !== 'undefined') {
    if (!measureCtx) {
      const canvas = document.createElement('canvas');
      measureCtx = canvas.getContext('2d');
    }
    if (measureCtx) {
      measureCtx.font = font;
      width = measureCtx.measureText(safe).width;
    }
  }

  if (!width) {
    const isRoot = font.includes('15px');
    const avgChar = isRoot ? 8.3 : 7.1;
    width = safe.length * avgChar;
  }

  const rounded = Math.ceil(width);
  widthCache.set(key, rounded);
  return rounded;
}

/**
 * Horizontal Left-to-Right Mind-Map / Functional-Map Layout:
 *   Root pill (left) → Generations fan horizontally left-to-right via delicate cubic Bézier S-curves.
 *
 * Couples sit inline inside a single horizontal unit with individually clickable member spans so
 * curves remain razor-sharp and symmetric while every person remains directly interactive.
 */
/**
 * Pick the default root person when the Family Tree loads:
 *   1. Direct paternal-line Great-Grandfather (You → Father → Paternal Grandfather → Paternal Great-Grandfather)
 *   2. Any paternal-branch Great-Grandfather / gen -3 ancestor (preferring male)
 *   3. Oldest paternal-branch direct ancestor (if tree has < 3 paternal generations)
 *   4. Maternal/other Great-Grandfather or oldest ancestor ONLY if no paternal ancestors exist
 *   5. Fallback to subject or first record
 */
export function findDefaultRootPersonId(people, subjectId) {
  if (!Array.isArray(people) || people.length === 0) return null;
  const map = new Map(people.map((p) => [String(p._id), p]));
  const resolvedSubject =
    subjectId && map.has(String(subjectId)) ? String(subjectId) : String(people[0]._id);

  const getParentsOf = (id) =>
    (map.get(id)?.parentIds || [])
      .map(String)
      .filter((pid) => map.has(pid) && pid !== id);

  const pickFather = (ids) => {
    if (ids.length === 0) return null;
    const male = ids.find((pid) => map.get(pid)?.gender === 'M');
    if (male) return male;
    const nonFemale = ids.find((pid) => map.get(pid)?.gender !== 'F');
    return nonFemale || null;
  };

  // 1. Strict agnatic paternal chain walk: You (0) → Father (1) → Grandfather (2) → Great-Grandfather (3)
  const paternalChain = [resolvedSubject];
  let curr = resolvedSubject;
  for (let step = 0; step < 3; step++) {
    const parents = getParentsOf(curr);
    const father = pickFather(parents);
    if (!father || paternalChain.includes(father)) break;
    paternalChain.push(father);
    curr = father;
  }

  // Exact paternal Great-Grandfather (3 steps up strictly through fathers)
  if (paternalChain.length === 4) {
    return paternalChain[3];
  }

  // 2. Fallback: paternal branch scoring (strictly preferring paternal over maternal)
  const gens = computeGenerations(people, resolvedSubject);
  const scored = [];

  for (const p of people) {
    const id = String(p._id);
    if (id === resolvedSubject) continue;
    const rel = String(getRelationship(resolvedSubject, id, map) || '');
    const relLower = rel.toLowerCase();
    const branch = getBranch(resolvedSubject, id, map);
    const gen = gens.get(id) ?? 0;
    if (gen >= 0) continue;

    const isMale = p.gender === 'M';
    const isFemale = p.gender === 'F';
    const isInLaw =
      relLower.includes('in-law') ||
      relLower.includes('by marriage') ||
      relLower.includes('spouse of');
    if (isInLaw) continue;

    const isSideRelative =
      relLower.includes('uncle') ||
      relLower.includes('aunt') ||
      relLower.includes('cousin') ||
      relLower.includes('sibling');
    if (isSideRelative) continue;

    const isPaternal = branch === 'paternal';
    const isGreatGrandfather =
      relLower === 'great-grandfather' ||
      (relLower.includes('great-grandfather') && !relLower.includes('x great-'));
    const isGreatGen = gen === -3;

    let priority = 99;
    // Paternal side ALWAYS takes priority over maternal side
    if (isPaternal && isGreatGrandfather) priority = 0;
    else if (isPaternal && isGreatGen && isMale) priority = 1;
    else if (isPaternal && isGreatGen && !isFemale) priority = 2;
    else if (isPaternal && isGreatGen) priority = 3;
    else if (isPaternal && isMale) priority = 4;
    else if (isPaternal) priority = 5;
    // Maternal / other only if no paternal ancestor exists
    else if (isGreatGrandfather) priority = 20;
    else if (isGreatGen && isMale) priority = 21;
    else if (isGreatGen) priority = 22;
    else priority = 30 + (isMale ? 0 : 1);

    scored.push({ id, priority, gen, name: String(p.fullName || '').toLowerCase() });
  }

  if (scored.length === 0) return paternalChain[paternalChain.length - 1] || resolvedSubject;

  scored.sort((a, b) => {
    if (a.priority !== b.priority) return a.priority - b.priority;
    // Prefer closest to great-grandfather (gen -3) or oldest ancestor within same priority
    if (a.gen !== b.gen) return a.gen - b.gen;
    return a.name.localeCompare(b.name);
  });

  return scored[0].id;
}

export function buildTreeLayout(people, subjectId, rootPersonId = null) {
  if (!Array.isArray(people) || people.length === 0) {
    return {
      nodes: [],
      units: [],
      edges: [],
      width: 960,
      height: 520,
      genLabels: [],
      activeRootId: null,
      prevGenerationPersonId: null,
    };
  }

  const map = new Map(people.map((p) => [String(p._id), p]));
  const gens = computeGenerations(people, subjectId);
  const subjectKey = subjectId ? String(subjectId) : null;
  const focusedRootKey =
    rootPersonId && map.has(String(rootPersonId)) ? String(rootPersonId) : null;

  // Symmetric spouse adjacency + parent/child lookup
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

  const nameOf = (id) => String(map.get(id)?.fullName || '').toLowerCase();

  const orderPair = (a, b) => {
    const ga = map.get(a)?.gender;
    const gb = map.get(b)?.gender;
    if (ga === 'M' && gb === 'F') return [a, b];
    if (ga === 'F' && gb === 'M') return [b, a];
    return nameOf(a).localeCompare(nameOf(b)) <= 0 ? [a, b] : [b, a];
  };

  const pickPrimarySpouse = (id, placed) => {
    const candidates = [...(spouseMap.get(id) || [])].filter(
      (sid) => !placed.has(sid) && gens.get(sid) === gens.get(id)
    );
    if (candidates.length === 0) return null;
    candidates.sort((a, b) => {
      const sharedA = [...(childrenByParent.get(id) || [])].filter((cid) =>
        (parentsOf.get(cid) || []).includes(a)
      ).length;
      const sharedB = [...(childrenByParent.get(id) || [])].filter((cid) =>
        (parentsOf.get(cid) || []).includes(b)
      ).length;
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

  const isTrueRoot = (id) => {
    const spouses = [...(spouseMap.get(id) || [])];
    return !spouses.some((sid) => (parentsOf.get(sid) || []).length > 0);
  };

  const placed = new Set();
  const unitByMember = new Map();

  const buildUnit = (seedId, keepSeedLeft = false, allowAnySpouseGen = false, allowAnyChildGen = false) => {
    if (placed.has(seedId)) return null;
    placed.add(seedId);

    const primarySpouse = allowAnySpouseGen
      ? [...(spouseMap.get(seedId) || [])]
          .filter((sid) => !placed.has(sid))
          .sort((a, b) => {
            const sharedA = [...(childrenByParent.get(seedId) || [])].filter((cid) =>
              (parentsOf.get(cid) || []).includes(a)
            ).length;
            const sharedB = [...(childrenByParent.get(seedId) || [])].filter((cid) =>
              (parentsOf.get(cid) || []).includes(b)
            ).length;
            if (sharedA !== sharedB) return sharedB - sharedA;
            return nameOf(a).localeCompare(nameOf(b));
          })[0] || null
      : pickPrimarySpouse(seedId, placed);

    let members;
    if (primarySpouse) {
      placed.add(primarySpouse);
      members = keepSeedLeft
        ? [seedId, primarySpouse]
        : orderPair(seedId, primarySpouse);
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

    // Sort children: shared first, then birth year, then name
    const sortedChildIds = [...rawChildren].sort((a, b) => {
      const aParents = parentsOf.get(a) || [];
      const bParents = parentsOf.get(b) || [];
      const aShared = members.length >= 2 && members.slice(0, 2).every((m) => aParents.includes(m)) ? 0 : 1;
      const bShared = members.length >= 2 && members.slice(0, 2).every((m) => bParents.includes(m)) ? 0 : 1;
      if (aShared !== bShared) return aShared - bShared;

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
      gen,
      depth: 0,
      isRoot: false,
      isVirtual: false,
      hasSelf: members.includes(subjectKey),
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

    for (const cu of childUnits) cu.parentUnitId = unit.id;
    for (const mid of members) unitByMember.set(mid, unit);
    return unit;
  };

  const rootUnits = [];
  let topRoot;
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
            gen: gens.get(sid) ?? focused.gen,
            depth: 0,
            isRoot: false,
            isContext: true,
            isVirtual: false,
            hasSelf: sid === subjectKey,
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
          unitByMember.set(sid, u);
          return u;
        });

        // Sort active root naturally alongside siblings by birth year, then name
        const siblingsAndRoot = [...siblingEntries, focused].sort((a, b) => {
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
          gen: gens.get(orderedParents[0]) ?? (focused.gen - 1),
          depth: 0,
          isRoot: false,
          isContext: true,
          isVirtual: false,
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

        topRoot = parentUnit;
      } else {
        topRoot = focused;
      }
    }
  } else {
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
      topRoot = rootUnits[0];
      topRoot.isRoot = true;
    } else {
      topRoot = {
        id: VIRTUAL_ROOT_ID,
        members: [],
        primaryId: VIRTUAL_ROOT_ID,
        children: rootUnits,
        parentUnitId: null,
        gen: null,
        depth: 0,
        isRoot: true,
        isVirtual: true,
        hasSelf: false,
        label: 'Family Tree',
        x: 0,
        y: 0,
        width: 0,
        height: ROOT_HEIGHT,
        centerY: 0,
        subtreeHeight: ROOT_HEIGHT,
        memberLayouts: [],
        separators: [],
      };
      for (const ru of rootUnits) ru.parentUnitId = topRoot.id;
    }
  }

  if (!topRoot) {
    return {
      nodes: [],
      units: [],
      edges: [],
      width: 960,
      height: 520,
      genLabels: [],
      activeRootId: null,
      prevGenerationPersonId: null,
    };
  }

  // Flatten units & assign exact depth, fonts, and measured horizontal widths
  const allUnits = [];
  const maxWidthByDepth = new Map();
  const maxChildrenByDepth = new Map();

  const measureUnit = (unit, depth) => {
    unit.depth = depth;
    allUnits.push(unit);

    const font = unit.isRoot ? ROOT_FONT : NODE_FONT;
    const padX = unit.isRoot ? ROOT_PAD_X : unit.hasSelf ? SELF_PAD_X : 0;
    const h = unit.isRoot ? ROOT_HEIGHT : unit.hasSelf ? SELF_HEIGHT : NODE_HEIGHT;
    const sepWidth = measureTextWidth(SEP_TEXT, SEP_FONT);

    unit.height = h;
    unit.memberLayouts = [];
    unit.separators = [];

    if (unit.isVirtual) {
      const labelW = measureTextWidth(unit.label, ROOT_FONT);
      unit.width = labelW + padX * 2;
    } else {
      let cursor = padX;
      unit.members.forEach((mid, idx) => {
        const person = map.get(mid);
        const name = person?.fullName || 'Unknown';
        const mw = measureTextWidth(name, font);
        unit.memberLayouts.push({
          id: mid,
          person,
          offsetX: cursor,
          width: mw,
        });
        cursor += mw;
        if (idx < unit.members.length - 1) {
          unit.separators.push({
            key: `sep-${unit.id}-${idx}`,
            offsetX: cursor,
            width: sepWidth,
            text: '&',
          });
          cursor += sepWidth;
        }
      });
      unit.width = cursor + padX;
    }

    maxWidthByDepth.set(depth, Math.max(maxWidthByDepth.get(depth) || 0, unit.width));
    maxChildrenByDepth.set(
      depth,
      Math.max(maxChildrenByDepth.get(depth) || 0, unit.children.length)
    );

    for (const cu of unit.children) {
      measureUnit(cu, depth + 1);
    }
  };

  measureUnit(topRoot, 0);

  // Compute column X origins based on max measured width + graceful fan corridor
  const maxDepth = Math.max(0, ...maxWidthByDepth.keys());
  const colX = new Map();
  let runningX = PADDING_X;
  for (let d = 0; d <= maxDepth; d++) {
    colX.set(d, runningX);
    const colW = maxWidthByDepth.get(d) || 120;
    const maxFan = maxChildrenByDepth.get(d) || 1;
    const curveCorridor = Math.min(168, 108 + Math.max(0, maxFan - 2) * 7);
    runningX += colW + curveCorridor;
  }

  // Compute subtree vertical heights bottom-up
  const gapBetweenSiblings = (prevUnit, currUnit, parentDepth) => {
    if (parentDepth === 0 && (prevUnit.children.length > 0 || currUnit.children.length > 0)) {
      return TOP_BRANCH_GAP_Y;
    }
    if (prevUnit.children.length > 0 || currUnit.children.length > 0) {
      return BRANCH_GAP_Y;
    }
    return LEAF_GAP_Y;
  };

  const computeSubtreeHeight = (unit) => {
    if (unit.children.length === 0) {
      unit.subtreeHeight = unit.height;
      return unit.subtreeHeight;
    }

    let total = 0;
    for (let i = 0; i < unit.children.length; i++) {
      const cu = unit.children[i];
      total += computeSubtreeHeight(cu);
      if (i > 0) {
        total += gapBetweenSiblings(unit.children[i - 1], cu, unit.depth);
      }
    }
    unit.subtreeHeight = Math.max(unit.height, total);
    return unit.subtreeHeight;
  };

  computeSubtreeHeight(topRoot);

  // Assign X & Y coordinates top-down; center each parent vertically over its children
  const assignCoords = (unit, topY) => {
    unit.x = colX.get(unit.depth) ?? PADDING_X;

    if (unit.children.length === 0) {
      unit.centerY = topY + unit.subtreeHeight / 2;
      unit.y = unit.centerY - unit.height / 2;
      return;
    }

    let totalChildrenH = 0;
    for (let i = 0; i < unit.children.length; i++) {
      totalChildrenH += unit.children[i].subtreeHeight;
      if (i > 0) {
        totalChildrenH += gapBetweenSiblings(unit.children[i - 1], unit.children[i], unit.depth);
      }
    }

    let cursorY = topY + (unit.subtreeHeight - totalChildrenH) / 2;
    for (let i = 0; i < unit.children.length; i++) {
      const cu = unit.children[i];
      if (i > 0) {
        cursorY += gapBetweenSiblings(unit.children[i - 1], cu, unit.depth);
      }
      assignCoords(cu, cursorY);
      cursorY += cu.subtreeHeight;
    }

    const firstCenter = unit.children[0].centerY;
    const lastCenter = unit.children[unit.children.length - 1].centerY;
    unit.centerY = (firstCenter + lastCenter) / 2;
    unit.y = unit.centerY - unit.height / 2;
  };

  // Canvas dimensions with generous dark breathing room
  const canvasWidth = Math.max(1080, runningX - 108 + PADDING_X);
  const canvasHeight = Math.max(620, topRoot.subtreeHeight + PADDING_Y * 2);

  // Vertically center the tree inside the canvas when the tree is shorter than the minimum height
  const startY = Math.max(PADDING_Y, (canvasHeight - topRoot.subtreeHeight) / 2);
  assignCoords(topRoot, startY);

  // Build crisp horizontal cubic Bézier S-curves from parent right edge to child left edge
  const edges = [];
  const drawnUnitPairs = new Set();

  const getStartX = (unit) =>
    unit.x + unit.width + (unit.isRoot || unit.hasSelf ? CURVE_GAP_PILL : CURVE_GAP_TEXT);

  const getEndX = (unit) =>
    unit.x - (unit.isRoot || unit.hasSelf ? CURVE_GAP_PILL : CURVE_GAP_TEXT);

  for (const unit of allUnits) {
    if (unit.children.length === 0) continue;
    const sx = getStartX(unit);
    const sy = unit.centerY;

    for (const cu of unit.children) {
      const tx = getEndX(cu);
      const ty = cu.centerY;
      const dx = Math.max(24, tx - sx);
      const c1x = sx + dx * 0.5;
      const c2x = tx - dx * 0.5;
      drawnUnitPairs.add(`${unit.id}|${cu.id}`);

      edges.push({
        id: `edge-${unit.id}-${cu.id}`,
        type: 'parent',
        fromUnitId: unit.id,
        toUnitId: cu.id,
        fromIds: unit.members,
        toIds: cu.members,
        branchIds: [...unit.members, ...cu.members],
        d: `M ${sx} ${sy} C ${c1x} ${sy}, ${c2x} ${ty}, ${tx} ${ty}`,
      });
    }
  }

  // Secondary lineage links (e.g. when a maternal/in-law parent connects to a child absorbed as a spouse)
  for (const p of people) {
    const childId = String(p._id);
    const childUnit = unitByMember.get(childId);
    if (!childUnit) continue;
    for (const pid of parentsOf.get(childId) || []) {
      const parentUnit = unitByMember.get(pid);
      if (!parentUnit || parentUnit.id === childUnit.id) continue;
      const pairKey = `${parentUnit.id}|${childUnit.id}`;
      if (drawnUnitPairs.has(pairKey)) continue;
      drawnUnitPairs.add(pairKey);

      const isForward = parentUnit.x < childUnit.x;
      const sx = isForward ? getStartX(parentUnit) : parentUnit.x + parentUnit.width / 2;
      const sy = isForward
        ? parentUnit.centerY
        : parentUnit.y + (parentUnit.centerY <= childUnit.centerY ? parentUnit.height + 2 : -2);
      const tx = isForward ? getEndX(childUnit) : childUnit.x + childUnit.width / 2;
      const ty = isForward
        ? childUnit.centerY
        : childUnit.y + (parentUnit.centerY <= childUnit.centerY ? -2 : childUnit.height + 2);
      const midX = (sx + tx) / 2;

      edges.push({
        id: `edge-sec-${parentUnit.id}-${childUnit.id}`,
        type: 'spouse',
        fromUnitId: parentUnit.id,
        toUnitId: childUnit.id,
        fromIds: parentUnit.members,
        toIds: childUnit.members,
        branchIds: [...parentUnit.members, ...childUnit.members],
        d: `M ${sx} ${sy} C ${midX} ${sy}, ${midX} ${ty}, ${tx} ${ty}`,
      });
    }
  }

  // Rare extra spouse links where spouses landed in different units (e.g., cross-gen marriage)
  const drawnCrossSpouses = new Set();
  for (const p of people) {
    const id = String(p._id);
    const u1 = unitByMember.get(id);
    if (!u1) continue;
    for (const sid of spouseMap.get(id) || []) {
      const u2 = unitByMember.get(sid);
      if (!u2 || u1.id === u2.id) continue;
      const key = id < sid ? `${id}|${sid}` : `${sid}|${id}`;
      if (drawnCrossSpouses.has(key)) continue;
      drawnCrossSpouses.add(key);

      const left = u1.x <= u2.x ? u1 : u2;
      const right = u1.x <= u2.x ? u2 : u1;
      const sx = left.x + left.width / 2;
      const sy = left.y + (left.centerY <= right.centerY ? left.height + 2 : -2);
      const tx = right.x + right.width / 2;
      const ty = right.y + (left.centerY <= right.centerY ? -2 : right.height + 2);
      const midX = (sx + tx) / 2;

      edges.push({
        id: `sp-cross-${key}`,
        type: 'spouse',
        fromUnitId: u1.id,
        toUnitId: u2.id,
        fromIds: [id],
        toIds: [sid],
        branchIds: [id, sid],
        d: `M ${sx} ${sy} C ${midX} ${sy}, ${midX} ${ty}, ${tx} ${ty}`,
      });
    }
  }

  // Flatten individual person node entries for search, focus cluster, and centering
  const nodes = [];
  for (const unit of allUnits) {
    if (unit.isVirtual) continue;
    for (const ml of unit.memberLayouts) {
      nodes.push({
        id: ml.id,
        person: ml.person,
        unitId: unit.id,
        x: unit.x + ml.offsetX,
        y: unit.y,
        width: ml.width,
        height: unit.height,
        centerX: unit.x + ml.offsetX + ml.width / 2,
        centerY: unit.centerY,
        gen: unit.gen,
        isRoot: unit.isRoot,
      });
    }
  }

  // Build subtle column generation labels if helpful
  const genByDepth = new Map();
  for (const u of allUnits) {
    if (u.isVirtual || u.gen == null) continue;
    if (!genByDepth.has(u.depth)) genByDepth.set(u.depth, u.gen);
  }
  const genLabels = [...genByDepth.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([depth, gen]) => ({
      depth,
      gen,
      x: colX.get(depth) ?? PADDING_X,
      label: formatGenBadge(gen),
    }));

  return {
    nodes,
    units: allUnits,
    edges,
    width: canvasWidth,
    height: canvasHeight,
    genLabels,
    unitByMember,
    activeRootId: focusedRootKey,
    prevGenerationPersonId,
  };
}

function extractYear(dateStr) {
  if (!dateStr) return null;
  const match = String(dateStr).match(/\b(1[5-9]\d{2}|20\d{2})\b/);
  return match ? Number(match[1]) : null;
}

export function formatGenBadge(gen) {
  if (gen === 0) return 'Gen 0 · You';
  if (gen === -1) return 'Gen −1 · Parents';
  if (gen === -2) return 'Gen −2 · Grandparents';
  if (gen < -2) return `Gen ${gen}`;
  if (gen === 1) return 'Gen +1 · Children';
  if (gen === 2) return 'Gen +2 · Grandchildren';
  return `Gen +${gen}`;
}
