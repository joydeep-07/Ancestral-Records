/**
 * Dynamic BFS / Lowest Common Ancestor (LCA) Relationship Engine.
 * Computes relationships solely from graph edges (parentIds, spouseIds) and gender.
 * No hardcoded relationship labels are stored in the database.
 */
import {
  findLCA,
  getAncestorDistances,
  getId,
  getParents,
  getSpouses,
  isConnectedUndirected,
  toMap,
} from './graphHelpers.js';
import {
  genderPick,
  labelBlood,
  labelBloodOfSpouse,
  labelSpouseOfBlood,
} from './labelFormatters.js';

export { getAncestorDistances };

function getBloodRelationRaw(subjectId, targetId, map) {
  const lca = findLCA(subjectId, targetId, map);
  if (!lca) return null;
  const target = map.get(targetId);
  const subject = map.get(subjectId);
  const subjectParentsCount = getParents(subject).length;
  const label = labelBlood(
    lca.d1,
    lca.d2,
    target?.gender,
    lca.sharedParentsCount,
    subjectParentsCount
  );
  return { ...lca, label };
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
