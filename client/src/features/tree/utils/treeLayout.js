import { computeGenerations, createPeopleMap } from '../../../utils/index.js';
import { NODE_HEIGHT, ROOT_HEIGHT, SELF_HEIGHT, formatGenBadge } from './layoutConstants.js';
import { findDefaultRootPersonId } from './rootSelection.js';
import { buildAdjacency, createHierarchy } from './layoutGraph.js';
import {
  buildEdges,
  buildGenLabels,
  flattenNodes,
  measureAndAssignCoords,
} from './layoutGeometry.js';

export { NODE_HEIGHT, ROOT_HEIGHT, SELF_HEIGHT, formatGenBadge, findDefaultRootPersonId };

const EMPTY_LAYOUT = {
  nodes: [],
  units: [],
  edges: [],
  width: 960,
  height: 520,
  genLabels: [],
  activeRootId: null,
  prevGenerationPersonId: null,
};

/**
 * Horizontal Left-to-Right Mind-Map / Functional-Map Layout:
 *   Root pill (left) → Generations fan horizontally left-to-right via delicate cubic Bézier S-curves.
 *
 * Couples sit inline inside a single horizontal unit with individually clickable member spans so
 * curves remain razor-sharp and symmetric while every person remains directly interactive.
 */
export function buildTreeLayout(people, subjectId, rootPersonId = null) {
  if (!Array.isArray(people) || people.length === 0) {
    return EMPTY_LAYOUT;
  }

  const map = createPeopleMap(people);
  const gens = computeGenerations(people, subjectId);
  const subjectKey = subjectId ? String(subjectId) : null;
  const focusedRootKey =
    rootPersonId && map.has(String(rootPersonId)) ? String(rootPersonId) : null;

  const { spouseMap, childrenByParent, parentsOf } = buildAdjacency(people, map);
  const { roots, unitByMember, prevGenerationPersonId } = createHierarchy({
    people,
    map,
    gens,
    subjectKey,
    focusedRootKey,
    spouseMap,
    childrenByParent,
    parentsOf,
  });

  if (roots.length === 0) {
    return EMPTY_LAYOUT;
  }

  const { allUnits, colX, canvasWidth, canvasHeight } = measureAndAssignCoords(roots, map);
  const edges = buildEdges({ people, allUnits, unitByMember, parentsOf, spouseMap });
  const nodes = flattenNodes(allUnits);
  const genLabels = buildGenLabels(allUnits, colX);

  return {
    nodes,
    units: allUnits,
    edges,
    width: canvasWidth,
    height: canvasHeight,
    genLabels,
    unitByMember,
    activeRootId: focusedRootKey,
    prevGenerationPersonId,
  };
}
