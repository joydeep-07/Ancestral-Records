import {
  BRANCH_GAP_Y,
  CURVE_GAP_PILL,
  CURVE_GAP_TEXT,
  LEAF_GAP_Y,
  NODE_FONT,
  NODE_HEIGHT,
  PADDING_X,
  PADDING_Y,
  ROOT_FONT,
  ROOT_HEIGHT,
  ROOT_PAD_X,
  SELF_HEIGHT,
  SELF_PAD_X,
  SEP_FONT,
  SEP_TEXT,
  TOP_BRANCH_GAP_Y,
  formatGenBadge,
} from './layoutConstants.js';
import { measureTextWidth } from './textMeasure.js';

export function measureAndAssignCoords(roots, map) {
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

    maxWidthByDepth.set(depth, Math.max(maxWidthByDepth.get(depth) || 0, unit.width));
    maxChildrenByDepth.set(
      depth,
      Math.max(maxChildrenByDepth.get(depth) || 0, unit.children.length)
    );

    for (const cu of unit.children) {
      measureUnit(cu, depth + 1);
    }
  };

  for (const root of roots) {
    measureUnit(root, 0);
  }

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

  let totalForestHeight = 0;
  for (let i = 0; i < roots.length; i++) {
    totalForestHeight += computeSubtreeHeight(roots[i]);
    if (i > 0) {
      totalForestHeight += gapBetweenSiblings(roots[i - 1], roots[i], 0);
    }
  }

  // Assign X & Y coordinates top-down; center each parent vertically over its children
  const assignCoords = (unit, topY) => {
    unit.x = colX.get(unit.depth) ?? PADDING_X;
    unit.subtreeTop = topY;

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
  const canvasHeight = Math.max(620, totalForestHeight + PADDING_Y * 2);

  // Vertically center independent branches inside the canvas when shorter than the minimum height
  let cursorY = Math.max(PADDING_Y, (canvasHeight - totalForestHeight) / 2);
  for (let i = 0; i < roots.length; i++) {
    if (i > 0) {
      cursorY += gapBetweenSiblings(roots[i - 1], roots[i], 0);
    }
    assignCoords(roots[i], cursorY);
    cursorY += roots[i].subtreeHeight;
  }

  return { allUnits, colX, canvasWidth, canvasHeight };
}

export function buildEdges({ people, allUnits, unitByMember, parentsOf, spouseMap }) {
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
        sx,
        sy,
        tx,
        ty,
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
        isForward,
        sx,
        sy,
        tx,
        ty,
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

  return edges;
}

export function flattenNodes(allUnits) {
  const nodes = [];
  for (const unit of allUnits) {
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
  return nodes;
}

export function buildGenLabels(allUnits, colX) {
  const genByDepth = new Map();
  for (const u of allUnits) {
    if (u.gen == null) continue;
    if (!genByDepth.has(u.depth)) genByDepth.set(u.depth, u.gen);
  }
  return [...genByDepth.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([depth, gen]) => ({
      depth,
      gen,
      x: colX.get(depth) ?? PADDING_X,
      label: formatGenBadge(gen),
    }));
}
