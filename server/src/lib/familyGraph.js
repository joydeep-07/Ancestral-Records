/**
 * Backend Family Graph & Database-Aware Retrieval Engine.
 * Dynamically computes relationships, paths, branches, generations, ancestors,
 * descendants, and question-targeted subgraphs directly from live MongoDB records.
 */

const MAX_ANCESTOR_DEPTH = 15;
const FULL_DETAIL_LIMIT = 140;

function getId(val) {
  if (!val) return '';
  if (typeof val === 'string') return val;
  if (typeof val === 'object' && val._id != null) return String(val._id);
  return String(val);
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
 * Build indexed adjacency structures once per request.
 */
export function buildGraphIndex(people) {
  const map = new Map();
  const childrenMap = new Map();
  const spousesMap = new Map();

  for (const p of people) {
    const id = getId(p?._id);
    if (!id) continue;
    map.set(id, { ...p, _id: id });
    childrenMap.set(id, new Set());
    spousesMap.set(id, new Set());
  }

  for (const [id, p] of map.entries()) {
    const parentIds = Array.isArray(p.parentIds) ? p.parentIds.map(getId).filter(Boolean) : [];
    for (const pid of parentIds) {
      if (pid !== id && map.has(pid)) {
        childrenMap.get(pid).add(id);
      }
    }

    const spouseIds = Array.isArray(p.spouseIds) ? p.spouseIds.map(getId).filter(Boolean) : [];
    for (const sid of spouseIds) {
      if (sid !== id && map.has(sid)) {
        spousesMap.get(id).add(sid);
        spousesMap.get(sid).add(id);
      }
    }
  }

  return { map, childrenMap, spousesMap };
}

function getParentIds(id, index) {
  const person = index.map.get(id);
  if (!person || !Array.isArray(person.parentIds)) return [];
  const seen = new Set();
  const out = [];
  for (const raw of person.parentIds) {
    const pid = getId(raw);
    if (pid && pid !== id && index.map.has(pid) && !seen.has(pid)) {
      seen.add(pid);
      out.push(pid);
    }
  }
  return out;
}

function getSpouseIds(id, index) {
  const set = index.spousesMap.get(id);
  return set ? [...set] : [];
}

function getChildIds(id, index) {
  const set = index.childrenMap.get(id);
  return set ? [...set] : [];
}

function getSiblingRecords(id, index) {
  const myParents = getParentIds(id, index);
  if (myParents.length === 0) return [];
  const myParentSet = new Set(myParents);
  const sibSet = new Set();

  for (const pid of myParents) {
    for (const cid of getChildIds(pid, index)) {
      if (cid !== id) sibSet.add(cid);
    }
  }

  return [...sibSet].map((sibId) => {
    const sibParents = getParentIds(sibId, index);
    const sharedCount = sibParents.filter((p) => myParentSet.has(p)).length;
    const isHalf = myParents.length >= 2 && sibParents.length >= 2 && sharedCount === 1;
    const isSingleShared = sharedCount === 1 && (myParents.length < 2 || sibParents.length < 2);
    const kind = isHalf ? 'half-sibling' : isSingleShared ? 'sibling (1 shared recorded parent)' : 'full sibling';
    return {
      id: sibId,
      kind,
      sharedParentIds: sibParents.filter((p) => myParentSet.has(p)),
    };
  });
}

export function getAncestorDistances(startId, index, maxDepth = MAX_ANCESTOR_DEPTH) {
  const dist = new Map();
  if (!startId || !index.map.has(startId)) return dist;

  dist.set(startId, 0);
  const queue = [{ id: startId, depth: 0 }];

  while (queue.length > 0) {
    const { id, depth } = queue.shift();
    if (depth >= maxDepth) continue;

    for (const parentId of getParentIds(id, index)) {
      if (!dist.has(parentId)) {
        dist.set(parentId, depth + 1);
        queue.push({ id: parentId, depth: depth + 1 });
      }
    }
  }

  return dist;
}

function findLCA(subjectId, targetId, index) {
  const aDist = getAncestorDistances(subjectId, index);
  const bDist = getAncestorDistances(targetId, index);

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
  if (d1 === 0 && d2 === 0) return 'Self';

  if (d2 === 0) {
    if (d1 === 1) return genderPick(targetGender, 'Father', 'Mother', 'Parent');
    if (d1 === 2) return genderPick(targetGender, 'Grandfather', 'Grandmother', 'Grandparent');
    return `${formatGreatPrefix(d1 - 2)}${genderPick(targetGender, 'Grandfather', 'Grandmother', 'Grandparent')}`;
  }

  if (d1 === 0) {
    if (d2 === 1) return genderPick(targetGender, 'Son', 'Daughter', 'Child');
    if (d2 === 2) return genderPick(targetGender, 'Grandson', 'Granddaughter', 'Grandchild');
    return `${formatGreatPrefix(d2 - 2)}${genderPick(targetGender, 'Grandson', 'Granddaughter', 'Grandchild')}`;
  }

  if (d1 === 1 && d2 === 1) {
    const base = genderPick(targetGender, 'Brother', 'Sister', 'Sibling');
    const isHalf = subjectParentsCount >= 2 && sharedParentsCount === 1;
    return isHalf ? `Half-${base}` : base;
  }

  if (d2 === 1 && d1 >= 2) {
    return `${formatGreatPrefix(d1 - 2)}${genderPick(targetGender, 'Uncle', 'Aunt', 'Aunt/Uncle')}`;
  }

  if (d1 === 1 && d2 >= 2) {
    return `${formatGreatPrefix(d2 - 2)}${genderPick(targetGender, 'Nephew', 'Niece', 'Niece/Nephew')}`;
  }

  const degree = Math.min(d1, d2) - 1;
  const removed = Math.abs(d1 - d2);
  return `${ordinal(degree)} Cousin${formatRemoved(removed)}`;
}

function getBloodRelationRaw(subjectId, targetId, index) {
  const lca = findLCA(subjectId, targetId, index);
  if (!lca) return null;
  const target = index.map.get(targetId);
  const subjectParentsCount = getParentIds(subjectId, index).length;
  const label = labelBlood(lca.d1, lca.d2, target?.gender, lca.sharedParentsCount, subjectParentsCount);
  return { ...lca, label };
}

function labelSpouseOfBlood(blood, targetGender) {
  const { d1, d2, label } = blood;
  if (d1 === 1 && d2 === 0) return genderPick(targetGender, 'Stepfather', 'Stepmother', 'Stepparent');
  if (d1 === 1 && d2 === 1) return genderPick(targetGender, 'Brother-in-Law', 'Sister-in-Law', 'Sibling-in-Law');
  if (d1 === 0 && d2 === 1) return genderPick(targetGender, 'Son-in-Law', 'Daughter-in-Law', 'Child-in-Law');
  if (d2 === 1 && d1 >= 2) {
    return `${formatGreatPrefix(d1 - 2)}${genderPick(targetGender, 'Uncle', 'Aunt', 'Aunt/Uncle')} (by marriage)`;
  }
  if (d1 === 1 && d2 >= 2) {
    return `${formatGreatPrefix(d2 - 2)}${genderPick(targetGender, 'Nephew', 'Niece', 'Niece/Nephew')} (by marriage)`;
  }
  return `Spouse of ${label}`;
}

function labelBloodOfSpouse(blood, targetGender) {
  const { d1, d2, label } = blood;
  if (d1 === 1 && d2 === 0) return genderPick(targetGender, 'Father-in-Law', 'Mother-in-Law', 'Parent-in-Law');
  if (d1 === 2 && d2 === 0) return genderPick(targetGender, 'Grandfather-in-Law', 'Grandmother-in-Law', 'Grandparent-in-Law');
  if (d1 > 2 && d2 === 0) {
    return `${formatGreatPrefix(d1 - 2)}${genderPick(targetGender, 'Grandfather-in-Law', 'Grandmother-in-Law', 'Grandparent-in-Law')}`;
  }
  if (d1 === 1 && d2 === 1) return genderPick(targetGender, 'Brother-in-Law', 'Sister-in-Law', 'Sibling-in-Law');
  if (d1 === 0 && d2 === 1) return genderPick(targetGender, 'Stepson', 'Stepdaughter', 'Stepchild');
  if (d1 === 0 && d2 === 2) return genderPick(targetGender, 'Step-Grandson', 'Step-Granddaughter', 'Step-Grandchild');
  return `${label} (in-law)`;
}

/**
 * Shortest undirected path across parent, child, and spouse edges.
 * Returns array of { id, name, edgeFromPrev } or null if unlinked.
 */
export function findRelationshipPath(fromId, toId, index) {
  const sId = getId(fromId);
  const tId = getId(toId);
  if (!sId || !tId || !index.map.has(sId) || !index.map.has(tId)) return null;
  if (sId === tId) {
    return [{ id: sId, name: index.map.get(sId).fullName, edgeFromPrev: null }];
  }

  const visited = new Set([sId]);
  const parentStep = new Map();
  const queue = [sId];

  while (queue.length > 0) {
    const curr = queue.shift();
    if (curr === tId) break;

    const neighbors = [];
    for (const pid of getParentIds(curr, index)) {
      const p = index.map.get(pid);
      neighbors.push({ id: pid, label: genderPick(p?.gender, 'father', 'mother', 'parent') });
    }
    for (const cid of getChildIds(curr, index)) {
      const c = index.map.get(cid);
      neighbors.push({ id: cid, label: genderPick(c?.gender, 'son', 'daughter', 'child') });
    }
    for (const sid of getSpouseIds(curr, index)) {
      const s = index.map.get(sid);
      neighbors.push({ id: sid, label: genderPick(s?.gender, 'husband', 'wife', 'spouse') });
    }

    for (const n of neighbors) {
      if (!visited.has(n.id)) {
        visited.add(n.id);
        parentStep.set(n.id, { prevId: curr, label: n.label });
        queue.push(n.id);
      }
    }
  }

  if (!visited.has(tId)) return null;

  const path = [];
  let cursor = tId;
  while (cursor !== sId) {
    const step = parentStep.get(cursor);
    path.push({
      id: cursor,
      name: index.map.get(cursor).fullName,
      edgeFromPrev: step.label,
    });
    cursor = step.prevId;
  }
  path.push({
    id: sId,
    name: index.map.get(sId).fullName,
    edgeFromPrev: null,
  });
  return path.reverse();
}

export function formatPath(path, subjectId = null) {
  if (!path || path.length === 0) return 'No recorded connection path in the database.';
  return path
    .map((step, idx) => {
      const displayName =
        subjectId && step.id === subjectId ? `${step.name} (You)` : step.name;
      if (idx === 0) return displayName;
      return `--[${step.edgeFromPrev}]--> ${displayName}`;
    })
    .join(' ');
}

export function getRelationship(subjectId, targetId, index) {
  const sId = getId(subjectId);
  const tId = getId(targetId);
  if (!sId || !tId || !index.map.has(sId) || !index.map.has(tId)) return 'Relative';
  if (sId === tId) return 'You';

  const targetGender = index.map.get(tId)?.gender || 'Unknown';

  const blood = getBloodRelationRaw(sId, tId, index);
  if (blood) return blood.label;

  const subjectSpouses = getSpouseIds(sId, index);
  if (subjectSpouses.includes(tId)) {
    return genderPick(targetGender, 'Husband', 'Wife', 'Spouse');
  }

  const targetSpouses = getSpouseIds(tId, index);
  for (const tsId of targetSpouses) {
    const rel = getBloodRelationRaw(sId, tsId, index);
    if (rel && !(rel.d1 === 0 && rel.d2 === 0)) {
      return labelSpouseOfBlood(rel, targetGender);
    }
  }

  for (const ssId of subjectSpouses) {
    const rel = getBloodRelationRaw(ssId, tId, index);
    if (rel && !(rel.d1 === 0 && rel.d2 === 0)) {
      return labelBloodOfSpouse(rel, targetGender);
    }
  }

  for (const ssId of subjectSpouses) {
    for (const tsId of targetSpouses) {
      const rel = getBloodRelationRaw(ssId, tsId, index);
      if (rel && rel.d1 === 1 && rel.d2 === 1) {
        return genderPick(targetGender, 'Brother-in-Law', 'Sister-in-Law', 'Sibling-in-Law');
      }
      if (rel && !(rel.d1 === 0 && rel.d2 === 0)) {
        return `${rel.label} (in-law)`;
      }
    }
  }

  return findRelationshipPath(sId, tId, index) ? 'Extended In-Law' : 'Unlinked Relative';
}

export function getBranch(subjectId, targetId, index) {
  const sId = getId(subjectId);
  const tId = getId(targetId);
  if (!sId || !tId || !index.map.has(sId) || !index.map.has(tId)) return 'other';
  if (sId === tId) return 'self';

  const parents = getParentIds(sId, index);
  const fatherId = parents.find((pid) => index.map.get(pid)?.gender === 'M') || null;
  const motherId = parents.find((pid) => index.map.get(pid)?.gender === 'F') || null;

  const subjectSpouses = getSpouseIds(sId, index);
  if (subjectSpouses.includes(tId)) return 'spouse';

  const rel = getBloodRelationRaw(sId, tId, index);
  if (rel) {
    if (rel.d1 === 0 && rel.d2 > 0) return 'descendant';
    if (rel.d1 === 1 && rel.d2 === 1) return 'self';
  }

  const checkAncestorBranch = (nodeId) => {
    const nodeAnc = getAncestorDistances(nodeId, index);
    if (fatherId && nodeAnc.has(fatherId)) {
      if (!(motherId && nodeAnc.has(motherId))) return 'paternal';
    }
    if (motherId && nodeAnc.has(motherId)) {
      if (!(fatherId && nodeAnc.has(fatherId))) return 'maternal';
    }
    if (fatherId && getAncestorDistances(fatherId, index).has(nodeId)) return 'paternal';
    if (motherId && getAncestorDistances(motherId, index).has(nodeId)) return 'maternal';
    if (fatherId && findLCA(fatherId, nodeId, index)) return 'paternal';
    if (motherId && findLCA(motherId, nodeId, index)) return 'maternal';
    return null;
  };

  const direct = checkAncestorBranch(tId);
  if (direct) return direct;

  for (const tsId of getSpouseIds(tId, index)) {
    const sb = checkAncestorBranch(tsId);
    if (sb) return sb;
  }

  for (const ssId of subjectSpouses) {
    if (findLCA(ssId, tId, index)) return 'inlaw';
  }

  return 'other';
}

export function computeGenerations(index, subjectId) {
  const gens = new Map();
  const sId = getId(subjectId);

  if (sId && index.map.has(sId)) {
    gens.set(sId, 0);
    const queue = [sId];

    while (queue.length > 0) {
      const curr = queue.shift();
      const g = gens.get(curr);

      for (const pid of getParentIds(curr, index)) {
        if (!gens.has(pid)) {
          gens.set(pid, g - 1);
          queue.push(pid);
        }
      }
      for (const cid of getChildIds(curr, index)) {
        if (!gens.has(cid)) {
          gens.set(cid, g + 1);
          queue.push(cid);
        }
      }
      for (const sid of getSpouseIds(curr, index)) {
        if (!gens.has(sid)) {
          gens.set(sid, g);
          queue.push(sid);
        }
      }
    }
  }

  for (const [id, person] of index.map.entries()) {
    if (!gens.has(id)) {
      gens.set(id, Number.isFinite(Number(person.generationHint)) ? Number(person.generationHint) : 0);
    }
  }

  return gens;
}

export function collectDescendants(rootId, index, maxDepth = 15) {
  const results = [];
  const visited = new Set([rootId]);
  const queue = [{ id: rootId, depth: 0 }];

  while (queue.length > 0) {
    const { id, depth } = queue.shift();
    if (depth >= maxDepth) continue;
    for (const cid of getChildIds(id, index)) {
      if (visited.has(cid)) continue;
      visited.add(cid);
      const child = index.map.get(cid);
      const relLabel = labelBlood(0, depth + 1, child?.gender);
      const spouseNames = getSpouseIds(cid, index).map((sid) => index.map.get(sid)?.fullName).filter(Boolean);
      results.push({
        id: cid,
        name: child.fullName,
        depth: depth + 1,
        relationToRoot: relLabel,
        parentName: index.map.get(id)?.fullName || '',
        spouses: spouseNames,
      });
      queue.push({ id: cid, depth: depth + 1 });
    }
  }

  return results;
}

export function collectAncestors(rootId, index, maxDepth = 15) {
  const results = [];
  const visited = new Set([rootId]);
  const queue = [{ id: rootId, depth: 0, lineage: '' }];

  while (queue.length > 0) {
    const { id, depth, lineage } = queue.shift();
    if (depth >= maxDepth) continue;
    for (const pid of getParentIds(id, index)) {
      if (visited.has(pid)) continue;
      visited.add(pid);
      const parent = index.map.get(pid);
      const stepSide = parent?.gender === 'M' ? "father's" : parent?.gender === 'F' ? "mother's" : "parent's";
      const nextLineage = lineage ? `${lineage} -> ${stepSide}` : stepSide;
      const relLabel = labelBlood(depth + 1, 0, parent?.gender);
      results.push({
        id: pid,
        name: parent.fullName,
        depth: depth + 1,
        relationToRoot: relLabel,
        lineage: nextLineage,
      });
      queue.push({ id: pid, depth: depth + 1, lineage: nextLineage });
    }
  }

  return results;
}

function formatPersonMeta(p, compact = false) {
  const parts = [];
  if (p.gender === 'M') parts.push('M');
  else if (p.gender === 'F') parts.push('F');
  else if (p.gender && p.gender !== 'Unknown') parts.push(p.gender);
  if (p.maidenName) parts.push(`née ${p.maidenName}`);
  if (p.birthDate) parts.push(`b:${p.birthDate}`);
  if (p.deathDate) parts.push(`d:${p.deathDate}`);
  if (!compact) {
    if (p.birthPlace) parts.push(`bp:${p.birthPlace}`);
    if (p.ancestralVillage) parts.push(`v:${p.ancestralVillage}`);
    if (p.occupation) parts.push(`occ:${p.occupation}`);
    if (p.gotra) parts.push(`g:${p.gotra}`);
    if (p.status === 'pending') parts.push('pending');
    if (p.notes) parts.push(`note:${p.notes.replace(/\s+/g, ' ').slice(0, 120)}`);
    if (Array.isArray(p.sources) && p.sources.length > 0) {
      parts.push(`src:${p.sources.slice(0, 3).join(';')}`);
    }
  } else {
    if (p.ancestralVillage) parts.push(`v:${p.ancestralVillage}`);
    if (p.gotra) parts.push(`g:${p.gotra}`);
  }
  return parts.join('|');
}

function formatPersonCompactLine(id, index, subjectId, generations, relMap, branchMap, compact = false) {
  const p = index.map.get(id);
  if (!p) return '';
  const parents = getParentIds(id, index).map((pid) => index.map.get(pid)?.fullName).filter(Boolean);
  const spouses = getSpouseIds(id, index).map((sid) => index.map.get(sid)?.fullName).filter(Boolean);
  const gen = generations.get(id) ?? 0;
  const rel = subjectId ? relMap.get(id) : '';
  const branch = subjectId ? branchMap.get(id) : '';

  const fields = [p.fullName];
  const meta = formatPersonMeta(p, compact);
  if (meta) fields.push(meta);
  fields.push(`G${gen >= 0 ? `+${gen}` : gen}`);
  if (branch && branch !== 'other') fields.push(branch);
  if (rel) fields.push(`rel:${rel}`);
  if (parents.length) fields.push(`P:${parents.join(',')}`);
  if (spouses.length) fields.push(`S:${spouses.join(',')}`);
  return `- ${fields.join(' | ')}`;
}

/**
 * Find people mentioned in the question (and optionally recent conversation history).
 */
export function findMentionedPeople(text, index) {
  if (!text || typeof text !== 'string') return [];
  const lower = text.toLowerCase();
  const words = new Set(lower.split(/[^a-z0-9\u0900-\u097f]+/).filter((w) => w.length >= 2));

  const scored = [];
  for (const [id, p] of index.map.entries()) {
    const full = String(p.fullName || '').trim().toLowerCase();
    if (!full) continue;

    let score = 0;
    if (lower.includes(full)) {
      score = 100 + full.length;
    } else if (p.maidenName && lower.includes(String(p.maidenName).trim().toLowerCase())) {
      score = 80;
    } else {
      const nameParts = full.split(/\s+/).filter((part) => part.length >= 3);
      let hits = 0;
      for (const part of nameParts) {
        if (words.has(part)) hits += 1;
      }
      if (hits >= 2) score = 60 + hits * 10;
      else if (hits === 1 && nameParts.length === 1) score = 50;
      else if (hits === 1 && nameParts[0] && words.has(nameParts[0])) score = 35;
    }

    if (score > 0) {
      scored.push({ id, name: p.fullName, score });
    }
  }

  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, 8)
    .map(({ id, name }) => ({ id, fullName: name }));
}

function buildPersonSpotlight(personId, index, subjectId, compact = false) {
  const p = index.map.get(personId);
  if (!p) return '';
  const lines = [`[${p.fullName}${personId === subjectId ? ' (You)' : ''}]`];

  if (subjectId && personId !== subjectId) {
    const rel = getRelationship(subjectId, personId, index);
    const path = findRelationshipPath(subjectId, personId, index);
    lines.push(`Rel: ${rel} | Path: ${formatPath(path, subjectId)}`);
  }

  const parents = getParentIds(personId, index).map((pid) => index.map.get(pid));
  const father = parents.find((x) => x?.gender === 'M');
  const mother = parents.find((x) => x?.gender === 'F');
  if (parents.length) {
    lines.push(`Parents: ${parents.map((x) => `${x.fullName}(${x.gender})`).join(', ')}`);
  } else {
    lines.push(`Parents: none recorded`);
  }

  const spouses = getSpouseIds(personId, index).map((sid) => index.map.get(sid)?.fullName).filter(Boolean);
  if (spouses.length) lines.push(`Spouses: ${spouses.join(', ')}`);

  const sibs = getSiblingRecords(personId, index);
  if (sibs.length > 0 && !compact) {
    lines.push(
      `Siblings: ${sibs
        .map((s) => {
          const sp = index.map.get(s.id);
          const sKids = getChildIds(s.id, index).map((x) => index.map.get(x)?.fullName).filter(Boolean);
          return `${sp.fullName}(${sp.gender}${sKids.length ? `; kids:${sKids.join(',')}` : ''})`;
        })
        .join(' | ')}`
    );
  }

  if (father) {
    const fSibs = getSiblingRecords(father._id, index);
    lines.push(
      `Father (${father.fullName}) siblings: ${
        fSibs.length
          ? fSibs
              .map((s) => {
                const sp = index.map.get(s.id);
                const kids = getChildIds(s.id, index).map((k) => index.map.get(k)?.fullName).filter(Boolean);
                return `${sp.fullName}(${sp.gender}${kids.length ? `; kids:${kids.join(',')}` : ''})`;
              })
              .join(' | ')
          : 'none recorded'
      }`
    );
  }
  if (mother) {
    const mSibs = getSiblingRecords(mother._id, index);
    lines.push(
      `Mother (${mother.fullName}) siblings: ${
        mSibs.length
          ? mSibs
              .map((s) => {
                const sp = index.map.get(s.id);
                const kids = getChildIds(s.id, index).map((k) => index.map.get(k)?.fullName).filter(Boolean);
                return `${sp.fullName}(${sp.gender}${kids.length ? `; kids:${kids.join(',')}` : ''})`;
              })
              .join(' | ')
          : 'none recorded'
      }`
    );
  }

  const ancestors = collectAncestors(personId, index, compact ? 5 : 10);
  if (ancestors.length > 0) {
    lines.push(
      `Ancestors (${ancestors.length}): ${ancestors
        .slice(0, compact ? 20 : 40)
        .map((a) => `${a.name}[G-${a.depth},${a.relationToRoot}]`)
        .join(', ')}`
    );
  }

  const descendants = collectDescendants(personId, index, compact ? 5 : 10);
  if (descendants.length > 0) {
    lines.push(
      `Descendants (${descendants.length}): ${descendants
        .slice(0, compact ? 25 : 50)
        .map((d) => `${d.name}[G+${d.depth},${d.relationToRoot},of ${d.parentName}]`)
        .join(', ')}`
    );
  }

  return lines.join('\n');
}

/**
 * Assemble compact, lossless database context, stats, pre-retrieved graph facts,
 * and system instructions for the LLM (tuned to stay comfortably under 8k TPM limits).
 */
export function buildAssistantContext({
  question,
  history = [],
  people = [],
  subjectId = null,
  user = null,
  compactMode = false,
}) {
  const index = buildGraphIndex(people);
  const resolvedSubjectId =
    subjectId && index.map.has(String(subjectId))
      ? String(subjectId)
      : people[0]?._id
        ? String(people[0]._id)
        : null;

  const generations = computeGenerations(index, resolvedSubjectId);
  const relMap = new Map();
  const branchMap = new Map();
  const branchCounts = new Map();
  const genCounts = new Map();
  const villageCounts = new Map();
  const gotraCounts = new Map();

  let livingCount = 0;
  let deceasedCount = 0;

  for (const [id, p] of index.map.entries()) {
    const rel = resolvedSubjectId ? getRelationship(resolvedSubjectId, id, index) : 'Relative';
    const branch = resolvedSubjectId ? getBranch(resolvedSubjectId, id, index) : 'other';
    const gen = generations.get(id) ?? 0;

    relMap.set(id, rel);
    branchMap.set(id, branch);
    branchCounts.set(branch, (branchCounts.get(branch) || 0) + 1);
    genCounts.set(gen, (genCounts.get(gen) || 0) + 1);

    if (p.isLiving) livingCount += 1;
    else deceasedCount += 1;

    if (p.ancestralVillage) {
      const v = p.ancestralVillage.trim();
      villageCounts.set(v, (villageCounts.get(v) || 0) + 1);
    }
    if (p.gotra) {
      const g = p.gotra.trim();
      gotraCounts.set(g, (gotraCounts.get(g) || 0) + 1);
    }
  }

  const sortedGens = [...genCounts.keys()].sort((a, b) => a - b);
  const totalGenerations = sortedGens.length;
  const minGen = sortedGens[0] ?? 0;
  const maxGen = sortedGens[sortedGens.length - 1] ?? 0;
  const subjectPerson = resolvedSubjectId ? index.map.get(resolvedSubjectId) : null;

  const useCompact = compactMode || index.map.size > FULL_DETAIL_LIMIT;

  // Match mentioned members in current question (and last user message only to keep spotlights tight)
  const mentionedCurrent = findMentionedPeople(question, index);
  const lastHistoryText = history.slice(-2).map((m) => m.content || '').join(' ');
  const mentionedHistory = useCompact ? [] : findMentionedPeople(lastHistoryText, index);

  const spotlightIds = new Set();
  if (resolvedSubjectId) spotlightIds.add(resolvedSubjectId);
  for (const m of mentionedCurrent.slice(0, useCompact ? 2 : 4)) spotlightIds.add(m.id);
  for (const m of mentionedHistory.slice(0, 1)) spotlightIds.add(m.id);

  // Pairwise paths between mentioned people
  const pairPaths = [];
  if (mentionedCurrent.length >= 2) {
    for (let i = 0; i < Math.min(mentionedCurrent.length, 3); i += 1) {
      for (let j = i + 1; j < Math.min(mentionedCurrent.length, 3); j += 1) {
        const a = mentionedCurrent[i];
        const b = mentionedCurrent[j];
        const relAB = getRelationship(a.id, b.id, index);
        const relBA = getRelationship(b.id, a.id, index);
        const path = findRelationshipPath(a.id, b.id, index);
        pairPaths.push(
          `${a.fullName} -> ${b.fullName}: ${relAB} (reverse: ${relBA}) | Path: ${formatPath(path, resolvedSubjectId)}`
        );
      }
    }
  }

  const summaryLines = [
    `Members: ${index.map.size} (${livingCount} living, ${deceasedCount} deceased) | Anchor ("You"): ${subjectPerson ? subjectPerson.fullName : 'unlinked'}`,
    `Generations: ${totalGenerations} recorded (G${minGen >= 0 ? `+${minGen}` : minGen} to G${maxGen >= 0 ? `+${maxGen}` : maxGen}) -> ${sortedGens.map((g) => `G${g >= 0 ? `+${g}` : g}:${genCounts.get(g)}`).join(', ')}`,
    `Branches: ${[...branchCounts.entries()].map(([b, c]) => `${b}:${c}`).join(', ')}`,
  ];
  if (villageCounts.size > 0 && !useCompact) {
    summaryLines.push(`Villages: ${[...villageCounts.entries()].map(([v, c]) => `${v}:${c}`).join(', ')}`);
  }
  if (gotraCounts.size > 0 && !useCompact) {
    summaryLines.push(`Gotras: ${[...gotraCounts.entries()].map(([g, c]) => `${g}:${c}`).join(', ')}`);
  }

  const spotlightBlocks = [...spotlightIds]
    .slice(0, useCompact ? 2 : 4)
    .map((id) => buildPersonSpotlight(id, index, resolvedSubjectId, useCompact));

  const allIds = [...index.map.keys()].sort((a, b) => {
    const ga = generations.get(a) ?? 0;
    const gb = generations.get(b) ?? 0;
    if (ga !== gb) return ga - gb;
    return (index.map.get(a)?.fullName || '').localeCompare(index.map.get(b)?.fullName || '');
  });

  const ledgerSection = allIds
    .map((id) => formatPersonCompactLine(id, index, resolvedSubjectId, generations, relMap, branchMap, useCompact))
    .join('\n');

  const systemPrompt = [
    `You are the AI Family Assistant for a private Family Tree Archive. Answer using ONLY the records below.`,
    `Rules: Never invent people, dates, or relations. If something is missing, explicitly say it is unavailable/not recorded. Trust the pre-computed G (generation relative to You=G0), branch, rel, P (parents), S (spouses), and subgraph paths. Format concisely with **bold names** and short lists/tables. No internal IDs.`,
    `Legend: M=Male, F=Female, b=birth, d=death, bp=birthplace, v=ancestral village, occ=occupation, g=gotra, P=parents, S=spouses.`,
    ``,
    `SUMMARY`,
    summaryLines.join('\n'),
    ...(pairPaths.length > 0 ? [``, `PATHS`, pairPaths.join('\n')] : []),
    ...(spotlightBlocks.length > 0 ? [``, `SUBGRAPHS`, spotlightBlocks.join('\n\n')] : []),
    ``,
    `RECORDS (all ${index.map.size} members)`,
    ledgerSection || 'No family members recorded.',
  ].join('\n');

  const referencedCandidates = allIds.map((id) => ({
    _id: id,
    fullName: index.map.get(id).fullName,
  }));

  return {
    systemPrompt,
    stats: {
      totalPeople: index.map.size,
      totalGenerations,
      minGen,
      maxGen,
    },
    referencedCandidates,
  };
}
