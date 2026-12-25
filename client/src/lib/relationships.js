/**
 * Dynamic BFS / Lowest Common Ancestor (LCA) Relationship Engine.
 * Computes relationships solely from graph edges (parentIds, spouseIds) and gender.
 * No hardcoded relationship labels are stored in the database.
 */

const MAX_ANCESTOR_DEPTH = 15;

function toMap(peopleMap) {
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

function getId(val) {
  if (!val) return '';
  if (typeof val === 'string') return val;
  if (typeof val === 'object' && val._id != null) return String(val._id);
  return String(val);
}

function getParents(person) {
  if (!person || !Array.isArray(person.parentIds)) return [];
  return person.parentIds.map(getId).filter(Boolean);
}

function getSpouses(id, map) {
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

function genderPick(gender, male, female, neutral) {
  if (gender === 'M') return male;
  if (gender === 'F') return female;
  return neutral;
}

function ordinal(n) {
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
  switch (n % 10) {
    case 1:
      return `${n}st`;
    case 2:
      return `${n}nd`;
    case 3:
      return `${n}rd`;
    default:
      return `${n}th`;
  }
}

function formatGreatPrefix(greats) {
  if (greats <= 0) return '';
  if (greats === 1) return 'Great-';
  return `${greats}x Great-`;
}

function formatRemoved(removed) {
  if (removed <= 0) return '';
  if (removed === 1) return ' Once Removed';
  if (removed === 2) return ' Twice Removed';
  return ` ${removed}x Removed`;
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
function findLCA(subjectId, targetId, map) {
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

function labelBlood(d1, d2, targetGender, sharedParentsCount = 0, subjectParentsCount = 0) {
  if (d1 === 0 && d2 === 0) return 'You';

  // Direct ancestor of subject (target is d1 generations above subject)
  if (d2 === 0) {
    if (d1 === 1) return genderPick(targetGender, 'Father', 'Mother', 'Parent');
    if (d1 === 2) return genderPick(targetGender, 'Grandfather', 'Grandmother', 'Grandparent');
    const greats = d1 - 2;
    const base = genderPick(targetGender, 'Grandfather', 'Grandmother', 'Grandparent');
    return `${formatGreatPrefix(greats)}${base}`;
  }

  // Direct descendant of subject (target is d2 generations below subject)
  if (d1 === 0) {
    if (d2 === 1) return genderPick(targetGender, 'Son', 'Daughter', 'Child');
    if (d2 === 2) return genderPick(targetGender, 'Grandson', 'Granddaughter', 'Grandchild');
    const greats = d2 - 2;
    const base = genderPick(targetGender, 'Grandson', 'Granddaughter', 'Grandchild');
    return `${formatGreatPrefix(greats)}${base}`;
  }

  // Siblings
  if (d1 === 1 && d2 === 1) {
    const base = genderPick(targetGender, 'Brother', 'Sister', 'Sibling');
    const isHalf = subjectParentsCount >= 2 && sharedParentsCount === 1;
    return isHalf ? `Half-${base}` : base;
  }

  // Uncle / Aunt / Great-Uncle / Great-Aunt
  if (d2 === 1 && d1 >= 2) {
    const base = genderPick(targetGender, 'Uncle', 'Aunt', 'Aunt/Uncle');
    return `${formatGreatPrefix(d1 - 2)}${base}`;
  }

  // Nephew / Niece / Great-Nephew / Great-Niece
  if (d1 === 1 && d2 >= 2) {
    const base = genderPick(targetGender, 'Nephew', 'Niece', 'Niece/Nephew');
    return `${formatGreatPrefix(d2 - 2)}${base}`;
  }

  // Cousins (1st, 2nd, 3rd... Once/Twice/Nx Removed)
  const degree = Math.min(d1, d2) - 1;
  const removed = Math.abs(d1 - d2);
  return `${ordinal(degree)} Cousin${formatRemoved(removed)}`;
}

function getBloodRelationRaw(subjectId, targetId, map) {
  const lca = findLCA(subjectId, targetId, map);
  if (!lca) return null;
  const target = map.get(targetId);
  const subject = map.get(subjectId);
  const subjectParentsCount = getParents(subject).length;
  const label = labelBlood(lca.d1, lca.d2, target?.gender, lca.sharedParentsCount, subjectParentsCount);
  return { ...lca, label };
}

function labelSpouseOfBlood(blood, targetGender) {
  const { d1, d2, label } = blood;
  if (d1 === 1 && d2 === 0) {
    return genderPick(targetGender, 'Stepfather', 'Stepmother', 'Stepparent');
  }
  if (d1 === 1 && d2 === 1) {
    return genderPick(targetGender, 'Brother-in-Law', 'Sister-in-Law', 'Sibling-in-Law');
  }
  if (d1 === 0 && d2 === 1) {
    return genderPick(targetGender, 'Son-in-Law', 'Daughter-in-Law', 'Child-in-Law');
  }
  if (d2 === 1 && d1 >= 2) {
    const base = genderPick(targetGender, 'Uncle', 'Aunt', 'Aunt/Uncle');
    return `${formatGreatPrefix(d1 - 2)}${base} (by marriage)`;
  }
  if (d1 === 1 && d2 >= 2) {
    const base = genderPick(targetGender, 'Nephew', 'Niece', 'Niece/Nephew');
    return `${formatGreatPrefix(d2 - 2)}${base} (by marriage)`;
  }
  return `Spouse of ${label}`;
}

function labelBloodOfSpouse(blood, targetGender) {
  const { d1, d2, label } = blood;
  if (d1 === 1 && d2 === 0) {
    return genderPick(targetGender, 'Father-in-Law', 'Mother-in-Law', 'Parent-in-Law');
  }
  if (d1 === 2 && d2 === 0) {
    return genderPick(targetGender, 'Grandfather-in-Law', 'Grandmother-in-Law', 'Grandparent-in-Law');
  }
  if (d1 > 2 && d2 === 0) {
    const base = genderPick(targetGender, 'Grandfather-in-Law', 'Grandmother-in-Law', 'Grandparent-in-Law');
    return `${formatGreatPrefix(d1 - 2)}${base}`;
  }
  if (d1 === 1 && d2 === 1) {
    return genderPick(targetGender, 'Brother-in-Law', 'Sister-in-Law', 'Sibling-in-Law');
  }
  if (d1 === 0 && d2 === 1) {
    return genderPick(targetGender, 'Stepson', 'Stepdaughter', 'Stepchild');
  }
  if (d1 === 0 && d2 === 2) {
    return genderPick(targetGender, 'Step-Grandson', 'Step-Granddaughter', 'Step-Grandchild');
  }
  return `${label} (in-law)`;
}

function isConnectedUndirected(startId, targetId, map) {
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

/**
 * Primary exported helper: compute dynamic relationship label from subjectId to targetId.
 */
export function getRelationship(subjectId, targetId, peopleMap) {
  const map = toMap(peopleMap);
  const sId = getId(subjectId);
  const tId = getId(targetId);

  if (!sId || !tId || !map.has(sId) || !map.has(tId)) {
    return 'Relative';
  }
  if (sId === tId) return 'You';

  const target = map.get(tId);
  const targetGender = target?.gender || 'Unknown';

  // 1. Direct blood relationship via LCA
  const blood = getBloodRelationRaw(sId, tId, map);
  if (blood) {
    return blood.label;
  }

  // 2. Direct spouse
  const subjectSpouses = getSpouses(sId, map);
  if (subjectSpouses.includes(tId)) {
    return genderPick(targetGender, 'Husband', 'Wife', 'Spouse');
  }

  // 3. Target is the spouse of one of Subject's blood relatives
  const targetSpouses = getSpouses(tId, map);
  for (const tsId of targetSpouses) {
    const rel = getBloodRelationRaw(sId, tsId, map);
    if (rel && !(rel.d1 === 0 && rel.d2 === 0)) {
      return labelSpouseOfBlood(rel, targetGender);
    }
  }

  // 4. Target is a blood relative of one of Subject's spouses
  for (const ssId of subjectSpouses) {
    const rel = getBloodRelationRaw(ssId, tId, map);
    if (rel && !(rel.d1 === 0 && rel.d2 === 0)) {
      return labelBloodOfSpouse(rel, targetGender);
    }
  }

  // 5. Spouse of a blood relative of Subject's spouse (e.g. spouse's sibling's spouse)
  for (const ssId of subjectSpouses) {
    for (const tsId of targetSpouses) {
      const rel = getBloodRelationRaw(ssId, tsId, map);
      if (rel && rel.d1 === 1 && rel.d2 === 1) {
        return genderPick(targetGender, 'Brother-in-Law', 'Sister-in-Law', 'Sibling-in-Law');
      }
      if (rel && !(rel.d1 === 0 && rel.d2 === 0)) {
        return `${rel.label} (in-law)`;
      }
    }
  }

  // 6. Connected further through extended marriage edges vs completely unlinked
  return isConnectedUndirected(sId, tId, map) ? 'Extended In-Law' : 'Unlinked Relative';
}

/**
 * Dynamically classify which side of the logged-in user a relative belongs to.
 */
export function getBranch(subjectId, targetId, peopleMap) {
  const map = toMap(peopleMap);
  const sId = getId(subjectId);
  const tId = getId(targetId);

  if (!sId || !tId || !map.has(sId) || !map.has(tId)) return 'other';
  if (sId === tId) return 'self';

  const subject = map.get(sId);
  const parents = getParents(subject);
  const fatherId = parents.find((pid) => map.get(pid)?.gender === 'M') || null;
  const motherId = parents.find((pid) => map.get(pid)?.gender === 'F') || null;

  const subjectSpouses = getSpouses(sId, map);
  if (subjectSpouses.includes(tId)) return 'spouse';

  const rel = getBloodRelationRaw(sId, tId, map);
  if (rel) {
    if (rel.d1 === 0 && rel.d2 > 0) return 'descendant';
    if (rel.d1 === 1 && rel.d2 === 1) return 'self'; // siblings share both lines
  }

  const checkAncestorBranch = (nodeId) => {
    const nodeAnc = getAncestorDistances(nodeId, map);
    if (fatherId && nodeAnc.has(fatherId)) {
      const hasMother = motherId && nodeAnc.has(motherId);
      if (!hasMother) return 'paternal';
    }
    if (motherId && nodeAnc.has(motherId)) {
      const hasFather = fatherId && nodeAnc.has(fatherId);
      if (!hasFather) return 'maternal';
    }
    // Check if target is an ancestor of father or mother directly
    if (fatherId) {
      const fAnc = getAncestorDistances(fatherId, map);
      if (fAnc.has(nodeId)) return 'paternal';
    }
    if (motherId) {
      const mAnc = getAncestorDistances(motherId, map);
      if (mAnc.has(nodeId)) return 'maternal';
    }
    // Check uncles/aunts/cousins descending from father's or mother's ancestors
    if (fatherId && findLCA(fatherId, nodeId, map)) return 'paternal';
    if (motherId && findLCA(motherId, nodeId, map)) return 'maternal';
    return null;
  };

  const directBranch = checkAncestorBranch(tId);
  if (directBranch) return directBranch;

  // Check spouse's branch if married into paternal or maternal side
  for (const tsId of getSpouses(tId, map)) {
    const spouseBranch = checkAncestorBranch(tsId);
    if (spouseBranch) return spouseBranch;
  }

  // Check if related through subject's spouse
  for (const ssId of subjectSpouses) {
    if (findLCA(ssId, tId, map)) return 'inlaw';
  }

  return 'other';
}

/**
 * Compute relative generation numbers centered on subjectId (subject = 0, parents = -1, children = +1).
 */
export function computeGenerations(people, subjectId) {
  const map = toMap(people);
  const gens = new Map();

  if (subjectId && map.has(String(subjectId))) {
    const root = String(subjectId);
    gens.set(root, 0);
    const queue = [root];

    // Precompute children lookup
    const childrenMap = new Map();
    for (const [id, person] of map.entries()) {
      for (const pid of getParents(person)) {
        if (!childrenMap.has(pid)) childrenMap.set(pid, []);
        childrenMap.get(pid).push(id);
      }
    }

    while (queue.length > 0) {
      const curr = queue.shift();
      const g = gens.get(curr);
      const person = map.get(curr);

      for (const pid of getParents(person)) {
        if (map.has(pid) && !gens.has(pid)) {
          gens.set(pid, g - 1);
          queue.push(pid);
        }
      }
      for (const cid of childrenMap.get(curr) || []) {
        if (map.has(cid) && !gens.has(cid)) {
          gens.set(cid, g + 1);
          queue.push(cid);
        }
      }
      for (const sid of getSpouses(curr, map)) {
        if (map.has(sid) && !gens.has(sid)) {
          gens.set(sid, g);
          queue.push(sid);
        }
      }
    }
  }

  // Fallback for disconnected nodes
  for (const [id, person] of map.entries()) {
    if (!gens.has(id)) {
      gens.set(id, Number.isFinite(Number(person.generationHint)) ? Number(person.generationHint) : 0);
    }
  }

  return gens;
}
