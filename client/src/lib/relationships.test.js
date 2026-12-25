import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getRelationship, getBranch, computeGenerations } from './relationships.js';

/**
 * Isolated in-file test fixtures for verifying getRelationship().
 * These fixtures are strictly for unit tests and are never used in app code or the database.
 */
function buildFixture() {
  const people = [
    // Generation -10 to -3 (10-generation direct paternal line)
    { _id: 'g10', fullName: 'Gen -10 Ancestor', gender: 'M', parentIds: [], spouseIds: [] },
    { _id: 'g9', fullName: 'Gen -9 Ancestor', gender: 'M', parentIds: ['g10'], spouseIds: [] },
    { _id: 'g8', fullName: 'Gen -8 Ancestor', gender: 'M', parentIds: ['g9'], spouseIds: [] },
    { _id: 'g7', fullName: 'Gen -7 Ancestor', gender: 'M', parentIds: ['g8'], spouseIds: [] },
    { _id: 'g6', fullName: 'Gen -6 Ancestor', gender: 'M', parentIds: ['g7'], spouseIds: [] },
    { _id: 'g5', fullName: 'Gen -5 Ancestor', gender: 'M', parentIds: ['g6'], spouseIds: [] },
    { _id: 'g4', fullName: 'Gen -4 Ancestor', gender: 'M', parentIds: ['g5'], spouseIds: [] },
    { _id: 'g3_p', fullName: 'Paternal Great-Grandfather', gender: 'M', parentIds: ['g4'], spouseIds: ['g3_pm'] },
    { _id: 'g3_pm', fullName: 'Paternal Great-Grandmother', gender: 'F', parentIds: [], spouseIds: ['g3_p'] },

    // Generation -2 (Grandparents)
    { _id: 'gf_p', fullName: 'Paternal Grandfather', gender: 'M', parentIds: ['g3_p', 'g3_pm'], spouseIds: ['gm_p'] },
    { _id: 'gm_p', fullName: 'Paternal Grandmother', gender: 'F', parentIds: [], spouseIds: ['gf_p'] },
    { _id: 'gu_p', fullName: 'Paternal Great-Uncle', gender: 'M', parentIds: ['g3_p', 'g3_pm'], spouseIds: [] },
    { _id: 'gf_m', fullName: 'Maternal Grandfather', gender: 'M', parentIds: [], spouseIds: ['gm_m'] },
    { _id: 'gm_m', fullName: 'Maternal Grandmother', gender: 'F', parentIds: [], spouseIds: ['gf_m'] },

    // Generation -1 (Parents, Uncles, Aunts, 1st Cousin Once Removed above)
    { _id: 'father', fullName: 'Father', gender: 'M', parentIds: ['gf_p', 'gm_p'], spouseIds: ['mother'] },
    { _id: 'mother', fullName: 'Mother', gender: 'F', parentIds: ['gf_m', 'gm_m'], spouseIds: ['father'] },
    { _id: 'p_uncle', fullName: 'Paternal Uncle', gender: 'M', parentIds: ['gf_p', 'gm_p'], spouseIds: ['p_aunt_m'] },
    { _id: 'p_aunt_m', fullName: 'Paternal Aunt by Marriage', gender: 'F', parentIds: [], spouseIds: ['p_uncle'] },
    { _id: 'm_aunt', fullName: 'Maternal Aunt', gender: 'F', parentIds: ['gf_m', 'gm_m'], spouseIds: [] },
    { _id: 'f_1c', fullName: 'Father First Cousin', gender: 'M', parentIds: ['gu_p'], spouseIds: [] },

    // Generation 0 (Subject, siblings, spouse, in-laws, 1st & 2nd cousins)
    { _id: 'self', fullName: 'Subject', gender: 'M', parentIds: ['father', 'mother'], spouseIds: ['spouse'] },
    { _id: 'sister', fullName: 'Sister', gender: 'F', parentIds: ['father', 'mother'], spouseIds: ['bil'] },
    { _id: 'bil', fullName: 'Brother-in-Law', gender: 'M', parentIds: [], spouseIds: ['sister'] },
    { _id: 'half_bro', fullName: 'Half Brother', gender: 'M', parentIds: ['father'], spouseIds: [] },
    { _id: 'spouse', fullName: 'Spouse', gender: 'F', parentIds: ['fil', 'mil'], spouseIds: ['self'] },
    { _id: 'fil', fullName: 'Father-in-Law', gender: 'M', parentIds: [], spouseIds: ['mil'] },
    { _id: 'mil', fullName: 'Mother-in-Law', gender: 'F', parentIds: [], spouseIds: ['fil'] },
    { _id: 'sil', fullName: 'Spouse Sister', gender: 'F', parentIds: ['fil', 'mil'], spouseIds: ['cosil'] },
    { _id: 'cosil', fullName: 'Spouse Sister Husband', gender: 'M', parentIds: [], spouseIds: ['sil'] },
    { _id: 'cousin1', fullName: 'First Cousin', gender: 'M', parentIds: ['p_uncle', 'p_aunt_m'], spouseIds: [] },
    { _id: 'cousin2', fullName: 'Second Cousin', gender: 'F', parentIds: ['f_1c'], spouseIds: [] },

    // Generation +1 (Children, Nephews, First Cousin Once Removed)
    { _id: 'son', fullName: 'Son', gender: 'M', parentIds: ['self', 'spouse'], spouseIds: ['dil'] },
    { _id: 'dil', fullName: 'Daughter-in-Law', gender: 'F', parentIds: [], spouseIds: ['son'] },
    { _id: 'nephew', fullName: 'Nephew', gender: 'M', parentIds: ['sister', 'bil'], spouseIds: [] },
    { _id: 'c1r1', fullName: 'First Cousin Child', gender: 'F', parentIds: ['cousin1'], spouseIds: [] },

    // Generation +2 (Grandchildren, First Cousin Twice Removed)
    { _id: 'granddaughter', fullName: 'Granddaughter', gender: 'F', parentIds: ['son', 'dil'], spouseIds: [] },
    { _id: 'c1r2', fullName: 'First Cousin Grandchild', gender: 'M', parentIds: ['c1r1'], spouseIds: [] },

    // Completely unlinked node
    { _id: 'stranger', fullName: 'Unlinked Person', gender: 'Unknown', parentIds: [], spouseIds: [] },
  ];

  return new Map(people.map((p) => [p._id, p]));
}

describe('getRelationship()', () => {
  const map = buildFixture();

  it('identifies self', () => {
    assert.equal(getRelationship('self', 'self', map), 'You');
  });

  it('identifies direct ancestors up to 10 generations (8x Great-Grandfather)', () => {
    assert.equal(getRelationship('self', 'father', map), 'Father');
    assert.equal(getRelationship('self', 'mother', map), 'Mother');
    assert.equal(getRelationship('self', 'gf_p', map), 'Grandfather');
    assert.equal(getRelationship('self', 'g3_pm', map), 'Great-Grandmother');
    assert.equal(getRelationship('self', 'g4', map), '2x Great-Grandfather');
    assert.equal(getRelationship('self', 'g5', map), '3x Great-Grandfather');
    assert.equal(getRelationship('self', 'g10', map), '8x Great-Grandfather');
  });

  it('identifies direct descendants', () => {
    assert.equal(getRelationship('self', 'son', map), 'Son');
    assert.equal(getRelationship('self', 'granddaughter', map), 'Granddaughter');
    assert.equal(getRelationship('g3_p', 'self', map), 'Great-Grandson');
  });

  it('identifies full and half siblings', () => {
    assert.equal(getRelationship('self', 'sister', map), 'Sister');
    assert.equal(getRelationship('self', 'half_bro', map), 'Half-Brother');
  });

  it('identifies uncles, aunts, great-uncles, and nieces/nephews', () => {
    assert.equal(getRelationship('self', 'p_uncle', map), 'Uncle');
    assert.equal(getRelationship('self', 'm_aunt', map), 'Aunt');
    assert.equal(getRelationship('self', 'gu_p', map), 'Great-Uncle');
    assert.equal(getRelationship('self', 'p_aunt_m', map), 'Aunt (by marriage)');
    assert.equal(getRelationship('self', 'nephew', map), 'Nephew');
  });

  it('identifies 1st and 2nd cousins and once/twice removed', () => {
    assert.equal(getRelationship('self', 'cousin1', map), '1st Cousin');
    assert.equal(getRelationship('self', 'cousin2', map), '2nd Cousin');
    assert.equal(getRelationship('self', 'c1r1', map), '1st Cousin Once Removed');
    assert.equal(getRelationship('self', 'f_1c', map), '1st Cousin Once Removed');
    assert.equal(getRelationship('self', 'c1r2', map), '1st Cousin Twice Removed');
  });

  it('identifies spouses and in-laws', () => {
    assert.equal(getRelationship('self', 'spouse', map), 'Wife');
    assert.equal(getRelationship('spouse', 'self', map), 'Husband');
    assert.equal(getRelationship('self', 'fil', map), 'Father-in-Law');
    assert.equal(getRelationship('self', 'mil', map), 'Mother-in-Law');
    assert.equal(getRelationship('self', 'sil', map), 'Sister-in-Law');
    assert.equal(getRelationship('self', 'bil', map), 'Brother-in-Law');
    assert.equal(getRelationship('self', 'dil', map), 'Daughter-in-Law');
    assert.equal(getRelationship('self', 'cosil', map), 'Brother-in-Law');
  });

  it('recalculates dynamically from another logged-in relative perspective', () => {
    assert.equal(getRelationship('cousin1', 'self', map), '1st Cousin');
    assert.equal(getRelationship('cousin1', 'father', map), 'Uncle');
    assert.equal(getRelationship('cousin1', 'son', map), '1st Cousin Once Removed');
    assert.equal(getRelationship('son', 'sister', map), 'Aunt');
    assert.equal(getRelationship('son', 'fil', map), 'Grandfather');
  });

  it('handles unlinked nodes gracefully', () => {
    assert.equal(getRelationship('self', 'stranger', map), 'Unlinked Relative');
  });
});

describe('getBranch() and computeGenerations()', () => {
  const map = buildFixture();

  it('classifies paternal and maternal branches relative to subject', () => {
    assert.equal(getBranch('self', 'self', map), 'self');
    assert.equal(getBranch('self', 'p_uncle', map), 'paternal');
    assert.equal(getBranch('self', 'cousin1', map), 'paternal');
    assert.equal(getBranch('self', 'm_aunt', map), 'maternal');
    assert.equal(getBranch('self', 'gf_m', map), 'maternal');
    assert.equal(getBranch('self', 'spouse', map), 'spouse');
    assert.equal(getBranch('self', 'son', map), 'descendant');
  });

  it('computes accurate relative generations', () => {
    const gens = computeGenerations([...map.values()], 'self');
    assert.equal(gens.get('self'), 0);
    assert.equal(gens.get('father'), -1);
    assert.equal(gens.get('gf_p'), -2);
    assert.equal(gens.get('son'), 1);
    assert.equal(gens.get('granddaughter'), 2);
  });
});
