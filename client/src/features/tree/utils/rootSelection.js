import {
  computeGenerations,
  createPeopleMap,
  getBranch,
  getRelationship,
} from '../../../utils/index.js';

/**
 * Pick the default root person when the Family Tree loads:
 *   1. Direct paternal-line Grandfather (You → Father → Paternal Grandfather)
 *   2. Any paternal-branch Grandfather / gen -2 ancestor (preferring male)
 *   3. Oldest paternal-branch direct ancestor (if tree has < 2 paternal generations)
 *   4. Maternal/other Grandfather or oldest ancestor ONLY if no paternal ancestors exist
 *   5. Fallback to subject or first record
 */
export function findDefaultRootPersonId(people, subjectId) {
  if (!Array.isArray(people) || people.length === 0) return null;
  const map = createPeopleMap(people);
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

  // 1. Strict agnatic paternal chain walk: You (0) → Father (1) → Grandfather (2)
  const paternalChain = [resolvedSubject];
  let curr = resolvedSubject;
  for (let step = 0; step < 2; step++) {
    const parents = getParentsOf(curr);
    const father = pickFather(parents);
    if (!father || paternalChain.includes(father)) break;
    paternalChain.push(father);
    curr = father;
  }

  // Exact paternal Grandfather (2 steps up strictly through fathers)
  if (paternalChain.length === 3) {
    return paternalChain[2];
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
    const isGrandfather = relLower === 'grandfather';
    const isGrandGen = gen === -2;

    let priority = 99;
    // Paternal side ALWAYS takes priority over maternal side
    if (isPaternal && isGrandfather) priority = 0;
    else if (isPaternal && isGrandGen && isMale) priority = 1;
    else if (isPaternal && isGrandGen && !isFemale) priority = 2;
    else if (isPaternal && isGrandGen) priority = 3;
    else if (isPaternal && isMale) priority = 4;
    else if (isPaternal) priority = 5;
    // Maternal / other only if no paternal ancestor exists
    else if (isGrandfather) priority = 20;
    else if (isGrandGen && isMale) priority = 21;
    else if (isGrandGen) priority = 22;
    else priority = 30 + (isMale ? 0 : 1);

    scored.push({ id, priority, gen, name: String(p.fullName || '').toLowerCase() });
  }

  if (scored.length === 0) return paternalChain[paternalChain.length - 1] || resolvedSubject;

  scored.sort((a, b) => {
    if (a.priority !== b.priority) return a.priority - b.priority;
    // Prefer closest to grandfather (gen -2) or oldest ancestor within same priority
    const distA = Math.abs(a.gen + 2);
    const distB = Math.abs(b.gen + 2);
    if (distA !== distB) return distA - distB;
    if (a.gen !== b.gen) return a.gen - b.gen;
    return a.name.localeCompare(b.name);
  });

  return scored[0].id;
}
