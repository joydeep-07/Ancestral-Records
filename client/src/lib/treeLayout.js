import { computeGenerations } from './relationships.js';

export const CARD_WIDTH = 232;
export const CARD_HEIGHT = 116;
const SPOUSE_GAP = 44;
const SIBLING_GAP = 44;
const SUBTREE_GAP = 76;
const COMPONENT_GAP = 116;
const GEN_GAP_Y = 238;
const PADDING_X = 180;
const PADDING_Y = 96;

/**
 * Official Google four-color palette for relationship connectors.
 */
export const GOOGLE_COLORS = {
  blue: '#4285F4',
  red: '#EA4335',
  yellow: '#FBBC05',
  green: '#34A853',
};

const BRANCH_PALETTE = [
  GOOGLE_COLORS.blue,
  GOOGLE_COLORS.red,
  GOOGLE_COLORS.green,
  GOOGLE_COLORS.yellow,
];

/**
 * Hierarchical Family-Unit Subtree Layout:
 *   Parents → Spouses horizontally beside each other → Children grouped in a row directly beneath them.
 *
 * Every subtree reserves its own disjoint horizontal bounding box so siblings stay grouped,
 * parents sit centered above their children, and lines stay short, clear, and crossing-free.
 */
export function buildTreeLayout(people, subjectId) {
  if (!Array.isArray(people) || people.length === 0) {
    return {
      nodes: [],
      edges: [],
      junctions: [],
      width: 960,
      height: 520,
      genLabels: [],
    };
  }

  const map = new Map(people.map((p) => [String(p._id), p]));
  const gens = computeGenerations(people, subjectId);

  // Build symmetric spouse adjacency and parent->children lookup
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

  // Order spouse pair consistently: prefer Male left, Female right (otherwise blood-line / name)
  const orderPair = (a, b) => {
    const ga = map.get(a)?.gender;
    const gb = map.get(b)?.gender;
    if (ga === 'M' && gb === 'F') return [a, b];
    if (ga === 'F' && gb === 'M') return [b, a];
    return nameOf(a).localeCompare(nameOf(b)) <= 0 ? [a, b] : [b, a];
  };

  // Pick a primary same-generation spouse (preferring one with shared children)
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

  // Precompute ancestor score so subject's own bloodline roots sort cleanly first
  const hasSubjectInDescendants = (startId) => {
    if (!subjectId) return false;
    const target = String(subjectId);
    const seen = new Set();
    const stack = [startId];
    while (stack.length > 0) {
      const curr = stack.pop();
      if (curr === target) return true;
      if (seen.has(curr)) continue;
      seen.add(curr);
      for (const cid of childrenByParent.get(curr) || []) stack.push(cid);
    }
    return false;
  };

  // Choose recursive subtree roots:
  // Nodes with NO parents whose spouse also has no parents (or subject's bloodline wins ties).
  const allIds = people.map((p) => String(p._id));
  const candidateRoots = allIds
    .filter((id) => (parentsOf.get(id) || []).length === 0)
    .sort((a, b) => {
      // Lower (older) generation first
      const ga = gens.get(a) ?? 0;
      const gb = gens.get(b) ?? 0;
      if (ga !== gb) return ga - gb;
      // Subject's ancestral line first
      const sa = hasSubjectInDescendants(a) ? 0 : 1;
      const sb = hasSubjectInDescendants(b) ? 0 : 1;
      if (sa !== sb) return sa - sb;
      // More descendants first for balanced primary tree
      const ca = (childrenByParent.get(a) || new Set()).size;
      const cb = (childrenByParent.get(b) || new Set()).size;
      if (ca !== cb) return cb - ca;
      return nameOf(a).localeCompare(nameOf(b));
    });

  // Only start a top-level tree from a root if it doesn't have a spouse who descends from parents
  const isTrueRoot = (id) => {
    const spouses = [...(spouseMap.get(id) || [])];
    const hasSpouseWithParents = spouses.some(
      (sid) => (parentsOf.get(sid) || []).length > 0
    );
    return !hasSpouseWithParents;
  };

  const placed = new Set();
  const units = [];

  // Recursively build a FamilyUnit tree:
  //   { members: [id] | [id1, id2], primaryId, children: FamilyUnit[], gen, ownWidth, subtreeWidth }
  const buildUnit = (seedId, keepSeedLeft = false) => {
    if (placed.has(seedId)) return null;
    placed.add(seedId);

    const primarySpouse = pickPrimarySpouse(seedId, placed);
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

    // Collect all children of this couple/person that are one generation below
    const rawChildren = new Set();
    for (const mid of members) {
      for (const cid of childrenByParent.get(mid) || []) {
        if (!placed.has(cid)) rawChildren.add(cid);
      }
    }

    // Sort children: shared children of both spouses first, then by birth year, then by name
    const sortedChildIds = [...rawChildren].sort((a, b) => {
      const aParents = parentsOf.get(a) || [];
      const bParents = parentsOf.get(b) || [];
      const aShared = members.length === 2 && members.every((m) => aParents.includes(m)) ? 0 : 1;
      const bShared = members.length === 2 && members.every((m) => bParents.includes(m)) ? 0 : 1;
      if (aShared !== bShared) return aShared - bShared;

      const byA = extractYear(map.get(a)?.birthDate);
      const byB = extractYear(map.get(b)?.birthDate);
      if (byA && byB && byA !== byB) return byA - byB;

      return nameOf(a).localeCompare(nameOf(b));
    });

    const childUnits = [];
    for (const cid of sortedChildIds) {
      if (placed.has(cid)) continue;
      // Only descend cleanly downward to avoid weird inverted loops
      if ((gens.get(cid) ?? gen + 1) <= gen) continue;
      const childUnit = buildUnit(cid, false);
      if (childUnit) childUnits.push(childUnit);
    }

    // Also attach any remaining unplaced extra spouses right beside this unit on same generation
    const extraSpouses = [...(spouseMap.get(seedId) || [])].filter(
      (sid) => !placed.has(sid) && gens.get(sid) === gen
    );
    for (const esid of extraSpouses) {
      placed.add(esid);
      members.push(esid);
    }

    const ownWidth =
      members.length * CARD_WIDTH + Math.max(0, members.length - 1) * SPOUSE_GAP;

    let childrenWidth = 0;
    for (let i = 0; i < childUnits.length; i++) {
      childrenWidth += childUnits[i].subtreeWidth;
      if (i < childUnits.length - 1) {
        // Slightly tighter spacing between childless siblings, wider between branches with kids
        const gap =
          childUnits[i].children.length > 0 || childUnits[i + 1].children.length > 0
            ? SUBTREE_GAP
            : SIBLING_GAP;
        childrenWidth += gap;
      }
    }

    const unit = {
      members,
      primaryId: seedId,
      children: childUnits,
      gen,
      ownWidth,
      childrenWidth,
      subtreeWidth: Math.max(ownWidth, childrenWidth),
      // Set during assignX:
      ownLeftX: 0,
      ownCenterX: 0,
    };

    units.push(unit);
    return unit;
  };

  const rootUnits = [];

  // 1. Primary true roots (highest generation ancestors)
  for (const id of candidateRoots) {
    if (placed.has(id) || !isTrueRoot(id)) continue;
    const u = buildUnit(id, false);
    if (u) rootUnits.push(u);
  }

  // 2. Fallback: any remaining unplaced people (e.g. in-law roots whose child married in, or cycles)
  const remaining = allIds
    .filter((id) => !placed.has(id))
    .sort((a, b) => (gens.get(a) ?? 0) - (gens.get(b) ?? 0) || nameOf(a).localeCompare(nameOf(b)));
  for (const id of remaining) {
    if (placed.has(id)) continue;
    const u = buildUnit(id, false);
    if (u) rootUnits.push(u);
  }

  // Assign X coordinates recursively so:
  //   - Siblings sit cleanly side-by-side in a row directly beneath their parents
  //   - Parents sit strictly centered above their children (or over their primary children's midpoint)
  const pos = new Map(); // id -> { x, y, gen, rowIdx }
  const allGens = [...new Set(allIds.map((id) => gens.get(id) ?? 0))].sort((a, b) => a - b);
  const rowIndexByGen = new Map(allGens.map((g, idx) => [g, idx]));

  const assignX = (unit, leftX) => {
    let childrenSpanLeft = leftX + (unit.subtreeWidth - unit.childrenWidth) / 2;

    if (unit.children.length > 0) {
      let cursor = childrenSpanLeft;
      const childAnchorCenters = [];

      for (let i = 0; i < unit.children.length; i++) {
        const cu = unit.children[i];
        assignX(cu, cursor);

        // Anchor to the blood-line child's card center (not spouse) for symmetrical direct drops
        const primaryPos = pos.get(cu.primaryId);
        childAnchorCenters.push(
          primaryPos ? primaryPos.x + CARD_WIDTH / 2 : cu.ownCenterX
        );

        const gap =
          cu.children.length > 0 ||
          (unit.children[i + 1] && unit.children[i + 1].children.length > 0)
            ? SUBTREE_GAP
            : SIBLING_GAP;
        cursor += cu.subtreeWidth + gap;
      }

      const firstCx = childAnchorCenters[0];
      const lastCx = childAnchorCenters[childAnchorCenters.length - 1];
      const desiredCenter = (firstCx + lastCx) / 2;

      const minLeft = leftX;
      const maxLeft = leftX + unit.subtreeWidth - unit.ownWidth;
      unit.ownLeftX = Math.max(minLeft, Math.min(maxLeft, desiredCenter - unit.ownWidth / 2));
    } else {
      unit.ownLeftX = leftX + (unit.subtreeWidth - unit.ownWidth) / 2;
    }

    unit.ownCenterX = unit.ownLeftX + unit.ownWidth / 2;

    // Place every spouse inside this unit strictly side-by-side horizontally
    const rowIdx = rowIndexByGen.get(unit.gen) ?? 0;
    const y = rowIdx * GEN_GAP_Y;
    let cx = unit.ownLeftX;
    for (let i = 0; i < unit.members.length; i++) {
      const mid = unit.members[i];
      pos.set(mid, {
        x: cx,
        y,
        gen: unit.gen,
        rowIdx,
      });
      cx += CARD_WIDTH + (i < unit.members.length - 1 ? SPOUSE_GAP : 0);
    }
  };

  // Place root forest components side-by-side
  let forestCursor = 0;
  for (let i = 0; i < rootUnits.length; i++) {
    const ru = rootUnits[i];
    assignX(ru, forestCursor);
    forestCursor += ru.subtreeWidth + (i < rootUnits.length - 1 ? COMPONENT_GAP : 0);
  }

  // Final overlap safety guard per row (handles rare in-law root trees touching a main tree)
  const unitsByRow = new Map();
  for (const u of units) {
    const r = rowIndexByGen.get(u.gen) ?? 0;
    if (!unitsByRow.has(r)) unitsByRow.set(r, []);
    unitsByRow.get(r).push(u);
  }

  for (const rowUnits of unitsByRow.values()) {
    rowUnits.sort((a, b) => a.ownLeftX - b.ownLeftX);
    for (let i = 1; i < rowUnits.length; i++) {
      const prev = rowUnits[i - 1];
      const curr = rowUnits[i];
      const minX = prev.ownLeftX + prev.ownWidth + SIBLING_GAP;
      if (curr.ownLeftX < minX) {
        const shift = minX - curr.ownLeftX;
        curr.ownLeftX += shift;
        curr.ownCenterX += shift;
        for (const mid of curr.members) {
          const p = pos.get(mid);
          if (p) p.x += shift;
        }
      }
    }
  }

  // Normalize canvas bounds cleanly around padding
  let minX = Infinity;
  let maxX = -Infinity;
  for (const p of pos.values()) {
    if (p.x < minX) minX = p.x;
    if (p.x + CARD_WIDTH > maxX) maxX = p.x + CARD_WIDTH;
  }
  if (!Number.isFinite(minX)) {
    minX = 0;
    maxX = CARD_WIDTH;
  }

  const contentWidth = maxX - minX;
  const canvasWidth = Math.max(1080, contentWidth + PADDING_X * 2);
  const canvasHeight = Math.max(540, allGens.length * GEN_GAP_Y + PADDING_Y * 2 - 44);
  const shiftX = (canvasWidth - contentWidth) / 2 - minX;

  for (const p of pos.values()) {
    p.x += shiftX;
    p.y += PADDING_Y;
  }

  // Group children by exact parent set to draw crisp curved Google-colored connectors
  const familyGroupsMap = new Map();
  for (const child of people) {
    const childId = String(child._id);
    if (!pos.has(childId)) continue;
    const validParents = (parentsOf.get(childId) || []).filter((pid) => pos.has(pid)).sort();
    if (validParents.length === 0) continue;

    const key = validParents.join('|');
    if (!familyGroupsMap.has(key)) {
      familyGroupsMap.set(key, {
        key,
        parentIds: validParents,
        childIds: [],
      });
    }
    familyGroupsMap.get(key).childIds.push(childId);
  }

  const familyGroups = [...familyGroupsMap.values()].map((fg) => {
    const pPositions = fg.parentIds.map((pid) => pos.get(pid));
    const anchorX =
      pPositions.reduce((sum, p) => sum + p.x + CARD_WIDTH / 2, 0) / pPositions.length;
    const maxParentRow = Math.max(...pPositions.map((p) => p.rowIdx));
    return { ...fg, pPositions, anchorX, maxParentRow };
  });

  familyGroups.sort((a, b) => a.maxParentRow - b.maxParentRow || a.anchorX - b.anchorX);

  const familyColorByPair = new Map();
  const rowTotalLanes = new Map();
  for (const fg of familyGroups) {
    rowTotalLanes.set(fg.maxParentRow, (rowTotalLanes.get(fg.maxParentRow) || 0) + 1);
  }
  const rowLaneCounts = new Map();
  const outerLaneCounts = { left: 0, right: 0 };
  const edges = [];
  const junctions = [];

  familyGroups.forEach((fg, idx) => {
    const laneIdx = rowLaneCounts.get(fg.maxParentRow) || 0;
    rowLaneCounts.set(fg.maxParentRow, laneIdx + 1);
    const totalLanes = rowTotalLanes.get(fg.maxParentRow) || 1;

    const color = BRANCH_PALETTE[idx % BRANCH_PALETTE.length];
    if (fg.parentIds.length === 2) {
      familyColorByPair.set([...fg.parentIds].sort().join('|'), color);
    }

    const parentRowY = Math.max(...fg.pPositions.map((p) => p.y));
    const corridorTop = parentRowY + CARD_HEIGHT + 20;
    const corridorBottom = (fg.maxParentRow + 1) * GEN_GAP_Y + PADDING_Y - 24;
    const corridorSpan = Math.max(40, corridorBottom - corridorTop);

    // Distribute parallel parent-family hubs smoothly across the open corridor
    const laneFrac =
      totalLanes <= 1 ? 0.36 : 0.14 + (laneIdx / (totalLanes - 1)) * 0.7;
    const hubY = corridorTop + laneFrac * corridorSpan;

    const adjacentParents =
      fg.parentIds.length === 2 &&
      Math.abs(fg.pPositions[0].y - fg.pPositions[1].y) < 10 &&
      Math.abs(
        Math.max(fg.pPositions[0].x, fg.pPositions[1].x) -
          (Math.min(fg.pPositions[0].x, fg.pPositions[1].x) + CARD_WIDTH)
      ) <=
        SPOUSE_GAP + 20;

    const hubX = adjacentParents
      ? (Math.min(fg.pPositions[0].x, fg.pPositions[1].x) +
          CARD_WIDTH +
          Math.max(fg.pPositions[0].x, fg.pPositions[1].x)) /
        2
      : fg.anchorX;

    // 1. Parent(s) → Family Hub stem
    if (adjacentParents) {
      const bridgeY = fg.pPositions[0].y + CARD_HEIGHT / 2 - 3;
      const midY = bridgeY + (hubY - bridgeY) * 0.5;
      edges.push({
        id: `stem-${fg.key}`,
        type: 'parent',
        color,
        fromId: fg.parentIds[0],
        toId: fg.childIds[0],
        branchIds: [...fg.parentIds, ...fg.childIds],
        d: `M ${hubX} ${bridgeY} C ${hubX} ${midY}, ${hubX} ${midY}, ${hubX} ${hubY}`,
      });
    } else {
      fg.parentIds.forEach((pid, pIdx) => {
        const pp = fg.pPositions[pIdx];
        const portOffset =
          fg.parentIds.length > 1 ? (pIdx - (fg.parentIds.length - 1) / 2) * 14 : 0;
        const sx = pp.x + CARD_WIDTH / 2 + portOffset;
        const sy = pp.y + CARD_HEIGHT;
        const localHubY =
          pp.rowIdx === fg.maxParentRow ? hubY : pp.y + CARD_HEIGHT + 34;
        const dx = hubX - sx;
        const c1x = sx + dx * 0.16;
        const c1y = sy + (localHubY - sy) * 0.55;
        const c2x = hubX - dx * 0.22;
        const c2y = localHubY - (localHubY - sy) * 0.22;

        edges.push({
          id: `stem-${fg.key}-${pid}`,
          type: 'parent',
          color,
          fromId: pid,
          toId: fg.childIds[0],
          branchIds: [pid, ...fg.childIds],
          d:
            pp.rowIdx === fg.maxParentRow
              ? `M ${sx} ${sy} C ${c1x} ${c1y}, ${c2x} ${c2y}, ${hubX} ${localHubY}`
              : routeOuterArc(sx, sy, hubX, hubY, canvasWidth, outerLaneCounts),
        });
      });
    }

    if (fg.childIds.length > 1 || fg.parentIds.length === 2) {
      junctions.push({
        id: `hub-${fg.key}`,
        x: hubX,
        y: hubY,
        color,
        kind: 'hub',
        branchIds: [...fg.parentIds, ...fg.childIds],
      });
    }

    // 2. Family Hub → Each Child (clean fanned S-curves directly down to each sibling)
    const sortedChildren = [...fg.childIds].sort(
      (a, b) => pos.get(a).x - pos.get(b).x
    );
    const childCount = sortedChildren.length;

    sortedChildren.forEach((cid, cIdx) => {
      const cp = pos.get(cid);
      const tx = cp.x + CARD_WIDTH / 2;
      const ty = cp.y;
      const rowDiff = cp.rowIdx - fg.maxParentRow;

      let d;
      if (rowDiff === 1) {
        const dx = tx - hubX;
        const dy = ty - hubY;
        const spreadIdx = childCount > 1 ? cIdx - (childCount - 1) / 2 : 0;

        if (Math.abs(dx) > 420) {
          const bypassShift = ((laneIdx + cIdx) % 4) * 9 - 13;
          const c1x = hubX + dx * 0.24;
          const c1y = hubY + bypassShift;
          const c2x = tx - dx * 0.24;
          const c2y = ty - Math.max(36, dy * 0.62) + bypassShift * 0.4;
          d = `M ${hubX} ${hubY} C ${c1x} ${c1y}, ${c2x} ${c2y}, ${tx} ${ty}`;
        } else {
          const fanX = spreadIdx * 8;
          const ratioOffset = Math.min(0.12, Math.abs(spreadIdx) * 0.045);
          const c1x = hubX + dx * (0.14 + ratioOffset) + fanX * 0.35;
          const c1y = hubY + dy * (0.56 - ratioOffset);
          const c2x = tx - dx * (0.14 + ratioOffset);
          const c2y = ty - dy * (0.44 + ratioOffset * 0.5);
          d = `M ${hubX} ${hubY} C ${c1x} ${c1y}, ${c2x} ${c2y}, ${tx} ${ty}`;
        }
      } else {
        d = routeOuterArc(hubX, hubY, tx, ty, canvasWidth, outerLaneCounts);
      }

      edges.push({
        id: `pc-${fg.key}-${cid}`,
        type: 'parent',
        color,
        fromId: fg.parentIds[0],
        toId: cid,
        branchIds: [...fg.parentIds, cid],
        d,
      });

      junctions.push({
        id: `child-dot-${fg.key}-${cid}`,
        x: tx,
        y: ty,
        color,
        kind: 'port',
        branchIds: [...fg.parentIds, cid],
      });
    });
  });

  // 3. Curved Spouse Connectors horizontally between paired partners
  const drawnSpouses = new Set();
  let spouseColorCursor = 0;

  for (const p of people) {
    const id = String(p._id);
    const from = pos.get(id);
    if (!from) continue;

    for (const sid of spouseMap.get(id) || []) {
      const key = id < sid ? `${id}|${sid}` : `${sid}|${id}`;
      if (drawnSpouses.has(key)) continue;
      drawnSpouses.add(key);
      const to = pos.get(sid);
      if (!to) continue;

      const color =
        familyColorByPair.get(key) ||
        BRANCH_PALETTE[spouseColorCursor++ % BRANCH_PALETTE.length];

      const sameRow = Math.abs(from.y - to.y) < 10;
      if (sameRow) {
        const left = from.x < to.x ? from : to;
        const right = from.x < to.x ? to : from;
        const gapBetween = right.x - (left.x + CARD_WIDTH);
        const isAdjacent = gapBetween >= -4 && gapBetween <= SPOUSE_GAP + 20;
        const y = left.y + CARD_HEIGHT / 2;

        if (isAdjacent) {
          const x1 = left.x + CARD_WIDTH;
          const x2 = right.x;
          const mx = (x1 + x2) / 2;
          edges.push({
            id: `sp-${key}`,
            type: 'spouse',
            color,
            fromId: id,
            toId: sid,
            branchIds: [id, sid],
            d: `M ${x1} ${y} C ${x1 + 12} ${y - 4}, ${x2 - 12} ${y - 4}, ${x2} ${y}`,
          });
          junctions.push({
            id: `sp-dot-${key}`,
            x: mx,
            y: y - 3,
            color,
            kind: 'spouse',
            branchIds: [id, sid],
          });
        } else {
          // Non-adjacent spouses in the same row: arc cleanly ABOVE the row
          const x1 = left.x + CARD_WIDTH / 2;
          const x2 = right.x + CARD_WIDTH / 2;
          const topY = left.y;
          const arcY = topY - 34;
          edges.push({
            id: `sp-${key}`,
            type: 'spouse',
            color,
            fromId: id,
            toId: sid,
            branchIds: [id, sid],
            d: `M ${x1} ${topY} C ${x1} ${arcY}, ${x2} ${arcY}, ${x2} ${topY}`,
          });
        }
      } else {
        edges.push({
          id: `sp-${key}`,
          type: 'spouse',
          color,
          fromId: id,
          toId: sid,
          branchIds: [id, sid],
          d: routeOuterArc(
            from.x + CARD_WIDTH / 2,
            from.y + CARD_HEIGHT / 2,
            to.x + CARD_WIDTH / 2,
            to.y + CARD_HEIGHT / 2,
            canvasWidth,
            outerLaneCounts
          ),
        });
      }
    }
  }

  const nodes = people.map((person) => {
    const id = String(person._id);
    const p = pos.get(id) || { x: PADDING_X, y: PADDING_Y, gen: 0 };
    return {
      person,
      id,
      x: p.x,
      y: p.y,
      gen: p.gen,
    };
  });

  const genLabels = allGens.map((g, idx) => ({
    gen: g,
    y: idx * GEN_GAP_Y + PADDING_Y + CARD_HEIGHT / 2,
    label: formatGenBadge(g),
  }));

  return {
    nodes,
    edges,
    junctions,
    width: canvasWidth,
    height: canvasHeight,
    genLabels,
    rowIndexByGen,
  };
}

function extractYear(dateStr) {
  if (!dateStr) return null;
  const match = String(dateStr).match(/\b(1[5-9]\d{2}|20\d{2})\b/);
  return match ? Number(match[1]) : null;
}

/**
 * Route an outer curved arc along the less-busy left or right canvas margin so multi-generation
 * connectors never slice across intermediate profile cards or crowd a single route.
 */
function routeOuterArc(sx, sy, tx, ty, canvasWidth, outerLaneCounts) {
  const preferLeft = sx + tx < canvasWidth;
  let useLeft = preferLeft;
  if (preferLeft && outerLaneCounts.left > outerLaneCounts.right + 1) {
    useLeft = false;
  } else if (!preferLeft && outerLaneCounts.right > outerLaneCounts.left + 1) {
    useLeft = true;
  }

  const slot = useLeft ? outerLaneCounts.left++ : outerLaneCounts.right++;
  const gutter = 42 + (slot % 7) * 20;
  const sideX = useLeft ? gutter : canvasWidth - gutter;
  const ctrlY1 = sy + (ty - sy) * 0.16;
  const ctrlY2 = sy + (ty - sy) * 0.84;
  return `M ${sx} ${sy} C ${sideX} ${ctrlY1}, ${sideX} ${ctrlY2}, ${tx} ${ty}`;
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
