import {
  computeGenerations,
  createPeopleMap,
  getBranch,
  getRelationship,
} from '../../../utils/index.js';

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
