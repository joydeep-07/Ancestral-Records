import { computeGenerations } from './relationships.js';

export const CARD_WIDTH = 224;
export const CARD_HEIGHT = 112;
const SPOUSE_GAP = 28;
const UNIT_GAP = 48;
const GEN_GAP_Y = 184;

/**
 * Compute deterministic generational tree layout with spouse pairing and SVG edge paths.
 */
export function buildTreeLayout(people, subjectId) {
  if (!Array.isArray(people) || people.length === 0) {
    return { nodes: [], edges: [], width: 800, height: 500, genLabels: [] };
  }

  const map = new Map(people.map((p) => [String(p._id), p]));
  const gens = computeGenerations(people, subjectId);

  // Build symmetric spouse adjacency
  const spouseMap = new Map();
  for (const p of people) {
    const id = String(p._id);
    if (!spouseMap.has(id)) spouseMap.set(id, new Set());
    for (const sid of p.spouseIds || []) {
      const s = String(sid);
      if (map.has(s) && s !== id) {
        spouseMap.get(id).add(s);
        if (!spouseMap.has(s)) spouseMap.set(s, new Set());
        spouseMap.get(s).add(id);
      }
    }
  }

  // Group people by generation
  const rows = new Map();
  for (const p of people) {
    const id = String(p._id);
    const g = gens.get(id) ?? 0;
    if (!rows.has(g)) rows.set(g, []);
    rows.get(g).push(p);
  }

  const sortedGens = [...rows.keys()].sort((a, b) => a - b);
  const pos = new Map(); // id -> { x, y, gen }
  const unitsByGen = new Map();
  let maxRowWidth = 0;

  // First pass: group spouse pairs into horizontal units per generation
  for (const g of sortedGens) {
    const members = rows.get(g).sort((a, b) => {
      if (String(a._id) === String(subjectId)) return -1;
      if (String(b._id) === String(subjectId)) return 1;
      return String(a.fullName || '').localeCompare(String(b.fullName || ''));
    });

    const visited = new Set();
    const units = [];

    for (const person of members) {
      const id = String(person._id);
      if (visited.has(id)) continue;
      visited.add(id);
      const unit = [id];
      const spouses = [...(spouseMap.get(id) || [])].filter(
        (sid) => !visited.has(sid) && gens.get(sid) === g
      );
      if (spouses.length > 0) {
        // Pair primary spouse right beside person
        const sid = spouses[0];
        visited.add(sid);
        unit.push(sid);
      }
      units.push(unit);
    }

    unitsByGen.set(g, units);
  }

  // Second pass: sort units loosely by average parent X position for cleaner lines
  const rowWidths = new Map();
  for (let rowIdx = 0; rowIdx < sortedGens.length; rowIdx++) {
    const g = sortedGens[rowIdx];
    const units = unitsByGen.get(g);

    if (rowIdx > 0) {
      units.sort((uA, uB) => {
        const avgX = (unit) => {
          const xs = [];
          for (const id of unit) {
            const p = map.get(id);
            for (const pid of p?.parentIds || []) {
              const pPos = pos.get(String(pid));
              if (pPos) xs.push(pPos.x + CARD_WIDTH / 2);
            }
          }
          return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : Number.MAX_SAFE_INTEGER;
        };
        return avgX(uA) - avgX(uB);
      });
    }

    let cursorX = 0;
    for (const unit of units) {
      for (let i = 0; i < unit.length; i++) {
        pos.set(unit[i], {
          x: cursorX,
          y: rowIdx * GEN_GAP_Y,
          gen: g,
        });
        cursorX += CARD_WIDTH + (i < unit.length - 1 ? SPOUSE_GAP : 0);
      }
      cursorX += UNIT_GAP;
    }

    const rowWidth = Math.max(0, cursorX - UNIT_GAP);
    rowWidths.set(g, rowWidth);
    if (rowWidth > maxRowWidth) maxRowWidth = rowWidth;
  }

  // Center every row horizontally around canvas center
  const paddingX = 120;
  const paddingY = 88;
  const canvasWidth = Math.max(960, maxRowWidth + paddingX * 2);
  const canvasHeight = Math.max(520, sortedGens.length * GEN_GAP_Y + paddingY * 2);

  for (const g of sortedGens) {
    const offset = (canvasWidth - (rowWidths.get(g) || 0)) / 2;
    for (const person of rows.get(g)) {
      const id = String(person._id);
      const p = pos.get(id);
      if (p) {
        p.x += offset;
        p.y += paddingY;
      }
    }
  }

  const nodes = people.map((person) => {
    const id = String(person._id);
    const p = pos.get(id) || { x: paddingX, y: paddingY, gen: 0 };
    return {
      person,
      id,
      x: p.x,
      y: p.y,
      gen: p.gen,
    };
  });

  // Build spouse edges and parent-child family bus edges
  const edges = [];
  const drawnSpouses = new Set();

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

      const sameRow = Math.abs(from.y - to.y) < 10;
      if (sameRow) {
        const left = from.x < to.x ? from : to;
        const right = from.x < to.x ? to : from;
        const y = left.y + CARD_HEIGHT / 2;
        edges.push({
          id: `sp-${key}`,
          type: 'spouse',
          fromId: id,
          toId: sid,
          d: `M ${left.x + CARD_WIDTH} ${y} L ${right.x} ${y}`,
        });
      } else {
        edges.push({
          id: `sp-${key}`,
          type: 'spouse',
          fromId: id,
          toId: sid,
          d: `M ${from.x + CARD_WIDTH / 2} ${from.y + CARD_HEIGHT / 2} L ${to.x + CARD_WIDTH / 2} ${to.y + CARD_HEIGHT / 2}`,
        });
      }
    }
  }

  // Group children by exact parent set to create crisp orthogonal family lines
  const familyAnchorCache = new Map();
  for (const child of people) {
    const childId = String(child._id);
    const childPos = pos.get(childId);
    if (!childPos) continue;

    const validParents = (child.parentIds || [])
      .map(String)
      .filter((pid) => pos.has(pid));
    if (validParents.length === 0) continue;

    const parentKey = [...validParents].sort().join('|');
    let anchor = familyAnchorCache.get(parentKey);
    if (!anchor) {
      const pPositions = validParents.map((pid) => pos.get(pid));
      const xs = pPositions.map((p) => p.x + CARD_WIDTH / 2);
      const ys = pPositions.map((p) => p.y);
      const maxParentY = Math.max(...ys);
      anchor = {
        x: xs.reduce((a, b) => a + b, 0) / xs.length,
        y: maxParentY + CARD_HEIGHT,
        midY: maxParentY + CARD_HEIGHT + 34,
        parentPositions: pPositions,
      };
      familyAnchorCache.set(parentKey, anchor);

      // Draw short vertical drop from each parent if needed
      if (validParents.length === 2) {
        const [p1, p2] = pPositions;
        if (Math.abs(p1.y - p2.y) < 10) {
          // Drop from midpoint between paired spouses
          const yStart = p1.y + CARD_HEIGHT / 2;
          edges.push({
            id: `stem-${parentKey}`,
            type: 'parent',
            fromId: validParents[0],
            toId: childId,
            d: `M ${anchor.x} ${yStart} L ${anchor.x} ${anchor.midY}`,
          });
        } else {
          for (let i = 0; i < validParents.length; i++) {
            const pp = pPositions[i];
            edges.push({
              id: `stem-${parentKey}-${i}`,
              type: 'parent',
              fromId: validParents[i],
              toId: childId,
              d: `M ${pp.x + CARD_WIDTH / 2} ${pp.y + CARD_HEIGHT} L ${pp.x + CARD_WIDTH / 2} ${anchor.midY}`,
            });
          }
        }
      } else {
        edges.push({
          id: `stem-${parentKey}`,
          type: 'parent',
          fromId: validParents[0],
          toId: childId,
          d: `M ${anchor.x} ${anchor.y} L ${anchor.x} ${anchor.midY}`,
        });
      }
    }

    const childCenterX = childPos.x + CARD_WIDTH / 2;
    const childTopY = childPos.y;
    const busY = Math.min(anchor.midY, childTopY - 24);

    edges.push({
      id: `pc-${parentKey}-${childId}`,
      type: 'parent',
      fromId: validParents[0],
      toId: childId,
      d: `M ${anchor.x} ${busY} L ${childCenterX} ${busY} L ${childCenterX} ${childTopY}`,
    });
  }

  const genLabels = sortedGens.map((g, idx) => ({
    gen: g,
    y: idx * GEN_GAP_Y + paddingY + CARD_HEIGHT / 2,
    label: formatGenBadge(g),
  }));

  return { nodes, edges, width: canvasWidth, height: canvasHeight, genLabels };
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
