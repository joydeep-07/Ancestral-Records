const MAX_ANCESTOR_DEPTH = 15;

export function toMap(peopleMap) {
  if (peopleMap instanceof Map) return peopleMap;
  const map = new Map();
  if (Array.isArray(peopleMap)) {
    for (const p of peopleMap) {
      if (p && p._id != null) map.set(String(p._id), p);
    }
  } else if (peopleMap && typeof peopleMap === 'object') {
    for (const [k, v] of Object.entries(peopleMap)) {
      map.set(String(k), v);
    }
  }
  return map;
}

export function getId(val) {
  if (!val) return '';
  if (typeof val === 'string') return val;
  if (typeof val === 'object' && val._id != null) return String(val._id);
  return String(val);
}

export function getParents(person) {
  if (!person || !Array.isArray(person.parentIds)) return [];
  return person.parentIds.map(getId).filter(Boolean);
}

export function getSpouses(id, map) {
  const result = new Set();
  const person = map.get(id);
  if (person && Array.isArray(person.spouseIds)) {
    for (const sid of person.spouseIds) {
      const clean = getId(sid);
      if (clean && clean !== id && map.has(clean)) result.add(clean);
    }
  }
  // Treat spouse edge symmetrically even if only one side lists it
  for (const [otherId, other] of map.entries()) {
    if (otherId === id || !Array.isArray(other?.spouseIds)) continue;
    if (other.spouseIds.map(getId).includes(id)) {
      result.add(otherId);
    }
  }
  return [...result];
}

/**
 * BFS upwards through parentIds returning Map<ancestorId, shortestDistance>.
 */
export function getAncestorDistances(startId, map, maxDepth = MAX_ANCESTOR_DEPTH) {
  const dist = new Map();
  if (!startId || !map.has(startId)) return dist;

  dist.set(startId, 0);
  const queue = [{ id: startId, depth: 0 }];

  while (queue.length > 0) {
    const { id, depth } = queue.shift();
    if (depth >= maxDepth) continue;
    const person = map.get(id);
    if (!person) continue;

    for (const parentId of getParents(person)) {
      if (!map.has(parentId)) continue;
      if (!dist.has(parentId)) {
        dist.set(parentId, depth + 1);
        queue.push({ id: parentId, depth: depth + 1 });
      }
    }
  }

  return dist;
}

/**
 * Finds the best Lowest Common Ancestor between two nodes.
 * Returns { id, d1, d2, sharedParentsCount } or null.
 */
export function findLCA(subjectId, targetId, map) {
  const aDist = getAncestorDistances(subjectId, map);
  const bDist = getAncestorDistances(targetId, map);

  let best = null;
  let bestScore = Infinity;
  let sharedParentsCount = 0;

  for (const [ancId, d1] of aDist.entries()) {
    if (!bDist.has(ancId)) continue;
    const d2 = bDist.get(ancId);
    if (d1 === 1 && d2 === 1) {
      sharedParentsCount += 1;
    }
    const score = d1 + d2;
    if (
      score < bestScore ||
      (score === bestScore && best && Math.min(d1, d2) < Math.min(best.d1, best.d2))
    ) {
      bestScore = score;
      best = { id: ancId, d1, d2 };
    }
  }

  if (!best) return null;
  return { ...best, sharedParentsCount };
}

export function isConnectedUndirected(startId, targetId, map) {
  const visited = new Set([startId]);
  const queue = [startId];

  // Build quick child lookup
  const childrenMap = new Map();
  for (const [id, p] of map.entries()) {
    for (const pid of getParents(p)) {
      if (!childrenMap.has(pid)) childrenMap.set(pid, []);
      childrenMap.get(pid).push(id);
    }
  }

  while (queue.length > 0) {
    const curr = queue.shift();
    if (curr === targetId) return true;
    const person = map.get(curr);
    const neighbors = [
      ...getParents(person),
      ...(childrenMap.get(curr) || []),
      ...getSpouses(curr, map),
    ];
    for (const n of neighbors) {
      if (!visited.has(n) && map.has(n)) {
        visited.add(n);
        queue.push(n);
      }
    }
  }
  return false;
}
