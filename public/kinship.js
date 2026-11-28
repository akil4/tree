/**
 * @typedef {Object} PersonRecord
 * @property {string} id
 * @property {string} fullName
 * @property {string} gender
 * @property {number|null} birthYear
 * @property {string|null} fatherId
 * @property {string|null} motherId
 * @property {string} notes
 */

/**
 * @typedef {Object} PartnershipRecord
 * @property {string} person1Id
 * @property {string} person2Id
 * @property {string} partnershipType
 */

/**
 * @typedef {Object} FamilyGraph
 * @property {Map<string, PersonRecord>} peopleMap
 * @property {PartnershipRecord[]} [partnerships]
 */

/**
 * @typedef {Object} TreeNode
 * @property {string} id
 * @property {string} name
 * @property {string} gender
 * @property {number|null} birthYear
 * @property {number} generation
 * @property {'target_a'|'target_b'|'ancestor'|'lineage'} role
 */

/**
 * @typedef {Object} TreeEdge
 * @property {string} from
 * @property {string} to
 * @property {'child'|'partner'} type
 */

/**
 * @typedef {Object} RelationshipResult
 * @property {{ id: string, name: string }} from
 * @property {{ id: string, name: string }} to
 * @property {string} relationshipLabel - What `to` is to `from` (e.g. "Mother", "Second Cousin").
 * @property {string} description
 * @property {{ id: string, name: string }|null} lca
 * @property {TreeNode[]} treeNodes
 * @property {TreeEdge[]} treeEdges
 */

const ORDINALS = ['', 'First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth'];

export const GENDER = Object.freeze({
  MALE: 'Male',
  FEMALE: 'Female',
});

const TERMS = Object.freeze({
  child: { [GENDER.MALE]: 'Son', [GENDER.FEMALE]: 'Daughter', default: 'Child' },
  grandchild: { [GENDER.MALE]: 'Grandson', [GENDER.FEMALE]: 'Granddaughter', default: 'Grandchild' },
  parent: { [GENDER.MALE]: 'Father', [GENDER.FEMALE]: 'Mother', default: 'Parent' },
  grandparent: { [GENDER.MALE]: 'Grandfather', [GENDER.FEMALE]: 'Grandmother', default: 'Grandparent' },
  sibling: { [GENDER.MALE]: 'Brother', [GENDER.FEMALE]: 'Sister', default: 'Sibling' },
  nibling: { [GENDER.MALE]: 'Nephew', [GENDER.FEMALE]: 'Niece', default: 'Nibling' },
  auntUncle: { [GENDER.MALE]: 'Uncle', [GENDER.FEMALE]: 'Aunt', default: 'Aunt/Uncle' },
  partner: { [GENDER.MALE]: 'Husband', [GENDER.FEMALE]: 'Wife', default: 'Partner' },
  parentInLaw: { [GENDER.MALE]: 'Father-in-law', [GENDER.FEMALE]: 'Mother-in-law', default: 'Parent-in-law' },
  childInLaw: { [GENDER.MALE]: 'Son-in-law', [GENDER.FEMALE]: 'Daughter-in-law', default: 'Child-in-law' },
  siblingInLaw: { [GENDER.MALE]: 'Brother-in-law', [GENDER.FEMALE]: 'Sister-in-law', default: 'Sibling-in-law' },
  stepParent: { [GENDER.MALE]: 'Stepfather', [GENDER.FEMALE]: 'Stepmother', default: 'Stepparent' },
  stepChild: { [GENDER.MALE]: 'Stepson', [GENDER.FEMALE]: 'Stepdaughter', default: 'Stepchild' },
});

function ordinal(n) {
  if (ORDINALS[n]) return ORDINALS[n];
  const teen = n % 100 >= 11 && n % 100 <= 13;
  const suffix = teen ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] ?? 'th');
  return `${n}${suffix}`;
}

function removedLabel(n) {
  if (n === 0) return '';
  if (n === 1) return ' Once Removed';
  if (n === 2) return ' Twice Removed';
  return ` ${n} Times Removed`;
}

function repeatPrefix(prefix, count) {
  return count > 0 ? prefix.repeat(count) : '';
}

function termFor(key, gender) {
  const entry = TERMS[key];
  return entry[gender] || entry.default;
}

function makeResult(fromPerson, toPerson, relationshipLabel, description, lca, treeNodes, treeEdges) {
  return {
    from: { id: fromPerson.id, name: fromPerson.fullName },
    to: { id: toPerson.id, name: toPerson.fullName },
    relationshipLabel,
    description,
    lca: lca ? { id: lca.id, name: lca.fullName } : null,
    treeNodes,
    treeEdges,
  };
}

function buildAncestorMap(peopleMap, startId) {
  const ancestors = new Map();
  ancestors.set(startId, { distance: 0, prev: null, firstSide: '' });

  const queue = [startId];
  let head = 0;
  while (head < queue.length) {
    const id = queue[head++];
    const current = ancestors.get(id);
    const person = peopleMap.get(id);
    if (!person) continue;

    const parents = [
      [person.fatherId, 'Paternal'],
      [person.motherId, 'Maternal'],
    ];

    for (const [parentId, side] of parents) {
      if (!parentId || !peopleMap.has(parentId) || ancestors.has(parentId)) continue;

      ancestors.set(parentId, {
        distance: current.distance + 1,
        prev: id,
        firstSide: current.distance === 0 ? side : current.firstSide,
      });
      queue.push(parentId);
    }
  }

  return ancestors;
}

function buildAncestorChain(ancestors, endId) {
  const chain = [];
  let cursor = endId;
  while (cursor !== null) {
    chain.push(cursor);
    cursor = ancestors.get(cursor)?.prev ?? null;
  }
  return chain.reverse();
}

function classifyBloodKinship(d1, d2, targetGender, side) {
  if (d1 === 0 && d2 === 0) return 'Self';
  if (d1 === 0 && d2 === 1) return termFor('child', targetGender);
  if (d1 === 0 && d2 >= 2) {
    return `${repeatPrefix('Great-', d2 - 2)}${termFor('grandchild', targetGender)}`;
  }
  if (d2 === 0 && d1 === 1) return termFor('parent', targetGender);
  if (d2 === 0 && d1 >= 2) {
    const sidePrefix = side ? `${side} ` : '';
    return `${sidePrefix}${repeatPrefix('Great-', d1 - 2)}${termFor('grandparent', targetGender)}`;
  }
  if (d1 === 1 && d2 === 1) return termFor('sibling', targetGender);
  if (d1 === 1 && d2 >= 2) {
    return `${repeatPrefix('Great-', d2 - 2)}${termFor('nibling', targetGender)}`;
  }
  if (d2 === 1 && d1 >= 2) {
    const sidePrefix = side ? `${side} ` : '';
    return `${sidePrefix}${repeatPrefix('Great-', d1 - 2)}${termFor('auntUncle', targetGender)}`;
  }

  const degree = Math.min(d1, d2) - 1;
  const removed = Math.abs(d1 - d2);
  return `${ordinal(degree)} Cousin${removedLabel(removed)}`;
}

function findLowestCommonAncestor(anc1, anc2) {
  let best = null;
  for (const [id, info1] of anc1.entries()) {
    const info2 = anc2.get(id);
    if (!info2) continue;

    const total = info1.distance + info2.distance;
    const maxDist = Math.max(info1.distance, info2.distance);
    if (
      !best ||
      total < best.total ||
      (total === best.total && maxDist < best.maxDist)
    ) {
      best = { id, info1, info2, total, maxDist };
    }
  }
  return best;
}

function bloodChainsToSteps(upChain, downChain, compressSibling = true) {
  const steps = [];
  const compressAtPeak = compressSibling && upChain.length >= 2 && downChain.length >= 2;
  const upLimit = compressAtPeak ? upChain.length - 2 : upChain.length - 1;

  for (let i = 0; i < upLimit; i++) {
    steps.push({ from: upChain[i], to: upChain[i + 1], kind: 'parent' });
  }
  if (compressAtPeak) {
    steps.push({ from: upChain[upChain.length - 2], to: downChain[1], kind: 'sibling' });
  }
  const downStart = compressAtPeak ? 1 : 0;
  for (let i = downStart; i < downChain.length - 1; i++) {
    steps.push({ from: downChain[i], to: downChain[i + 1], kind: 'child' });
  }
  return steps;
}

function stepsToTreeEdges(steps) {
  return steps.map((s) => {
    if (s.kind === 'parent') {
      return { source: s.from, target: s.to, genDelta: -1, edgeFrom: s.to, edgeTo: s.from, type: 'child' };
    }
    if (s.kind === 'child') {
      return { source: s.from, target: s.to, genDelta: 1, edgeFrom: s.from, edgeTo: s.to, type: 'child' };
    }
    return { source: s.from, target: s.to, genDelta: 0, edgeFrom: s.from, edgeTo: s.to, type: 'partner' };
  });
}

function describeSteps(peopleMap, steps) {
  const clauses = steps.map((step, i) => {
    const fromP = peopleMap.get(step.from);
    const toP = peopleMap.get(step.to);
    const lead = i === 0 ? `${fromP.fullName}'s` : 'whose';

    let rel;
    if (step.kind === 'parent') {
      rel = toP.id === fromP.fatherId ? 'father' : 'mother';
    } else if (step.kind === 'sibling') {
      rel = termFor('sibling', toP.gender).toLowerCase();
    } else if (step.kind === 'child') {
      rel = termFor('child', toP.gender).toLowerCase();
    } else {
      rel = termFor('partner', toP.gender).toLowerCase();
    }

    return `${lead} ${rel} is ${toP.fullName}`;
  });

  return `${clauses.join(', ')}.`;
}

function buildTreeFromSteps(peopleMap, fromId, toId, lcaId, edgesWithLevels) {
  const genById = new Map();
  let minGen = 0;

  genById.set(fromId, 0);
  for (const step of edgesWithLevels) {
    const fromGen = genById.get(step.source) ?? 0;
    const toGen = fromGen + step.genDelta;
    if (!genById.has(step.target)) {
      genById.set(step.target, toGen);
      if (toGen < minGen) minGen = toGen;
    }
  }

  const treeNodes = [];
  for (const [id, rawGen] of genById.entries()) {
    const person = peopleMap.get(id);
    if (!person) continue;
    let role = 'lineage';
    if (id === fromId) role = 'target_a';
    else if (id === toId) role = 'target_b';
    else if (id === lcaId) role = 'ancestor';

    treeNodes.push({
      id: person.id,
      name: person.fullName,
      gender: person.gender,
      birthYear: person.birthYear,
      generation: rawGen - minGen,
      role,
    });
  }

  const edgeSet = new Set();
  const treeEdges = [];
  for (const step of edgesWithLevels) {
    const from = step.edgeFrom;
    const to = step.edgeTo;
    const key = `${from}|${to}|${step.type}`;
    if (!edgeSet.has(key)) {
      edgeSet.add(key);
      treeEdges.push({ from, to, type: step.type });
    }
  }

  return { treeNodes, treeEdges };
}

function buildAdjacency(peopleMap, partnerships = []) {
  const adj = new Map();
  for (const id of peopleMap.keys()) {
    adj.set(id, []);
  }

  for (const person of peopleMap.values()) {
    if (person.fatherId && peopleMap.has(person.fatherId)) {
      adj.get(person.id).push({ to: person.fatherId, kind: 'parent', genDelta: -1 });
      adj.get(person.fatherId).push({ to: person.id, kind: 'child', genDelta: 1 });
    }
    if (person.motherId && peopleMap.has(person.motherId)) {
      adj.get(person.id).push({ to: person.motherId, kind: 'parent', genDelta: -1 });
      adj.get(person.motherId).push({ to: person.id, kind: 'child', genDelta: 1 });
    }
  }

  for (const rel of partnerships) {
    if (peopleMap.has(rel.person1Id) && peopleMap.has(rel.person2Id)) {
      adj.get(rel.person1Id).push({ to: rel.person2Id, kind: 'partner', genDelta: 0 });
      adj.get(rel.person2Id).push({ to: rel.person1Id, kind: 'partner', genDelta: 0 });
    }
  }

  return adj;
}

function classifyBloodSubpath(peopleMap, bloodFromId, bloodToId, targetGender) {
  const anc1 = buildAncestorMap(peopleMap, bloodFromId);
  const anc2 = buildAncestorMap(peopleMap, bloodToId);
  const lca = findLowestCommonAncestor(anc1, anc2);
  if (!lca) return null;
  const baseLabel = classifyBloodKinship(lca.info1.distance, lca.info2.distance, targetGender, '');
  return `${baseLabel} (by marriage)`;
}

function classifyAffinalSteps(peopleMap, steps) {
  const g = peopleMap.get(steps[steps.length - 1].to).gender;

  if (steps.length === 1 && steps[0].kind === 'partner') {
    return termFor('partner', g);
  }
  if (steps.length === 2 && steps[0].kind === 'partner' && steps[1].kind === 'parent') {
    return termFor('parentInLaw', g);
  }
  if (steps.length === 2 && steps[0].kind === 'child' && steps[1].kind === 'partner') {
    return termFor('childInLaw', g);
  }
  if (steps.length === 2 && steps[0].kind === 'parent' && steps[1].kind === 'partner') {
    return termFor('stepParent', g);
  }
  if (steps.length === 2 && steps[0].kind === 'partner' && steps[1].kind === 'child') {
    return termFor('stepChild', g);
  }
  if (
    steps.length === 3 &&
    ((steps[0].kind === 'partner' && steps[1].kind === 'parent' && steps[2].kind === 'child') ||
      (steps[0].kind === 'parent' && steps[1].kind === 'child' && steps[2].kind === 'partner'))
  ) {
    return termFor('siblingInLaw', g);
  }

  if (steps.length >= 2) {
    const allPrefixBlood = steps.slice(0, -1).every((s) => s.kind !== 'partner');
    if (allPrefixBlood && steps[steps.length - 1].kind === 'partner') {
      const label = classifyBloodSubpath(peopleMap, steps[0].from, steps[steps.length - 2].to, g);
      if (label) return label;
    }

    const allSuffixBlood = steps.slice(1).every((s) => s.kind !== 'partner');
    if (steps[0].kind === 'partner' && allSuffixBlood) {
      const label = classifyBloodSubpath(peopleMap, steps[0].to, steps[steps.length - 1].to, g);
      if (label) return label;
    }
  }

  return 'Relative by marriage';
}

function reconstructAffinalSteps(parentStep, toId) {
  const steps = [];
  let cursor = toId;
  while (parentStep.has(cursor)) {
    const step = parentStep.get(cursor);
    steps.push(step);
    cursor = step.from;
  }
  return steps.reverse();
}

function findShortestMixedSteps(peopleMap, partnerships, fromId, toId, maxSteps = Infinity) {
  const adj = buildAdjacency(peopleMap, partnerships);
  const dist = new Map([[fromId, 0]]);
  const parentStep = new Map();
  const queue = [fromId];
  let head = 0;

  while (head < queue.length) {
    const currId = queue[head++];
    if (currId === toId) {
      return reconstructAffinalSteps(parentStep, toId);
    }

    const currDist = dist.get(currId);
    if (currDist + 1 >= maxSteps) continue;

    for (const edge of adj.get(currId) || []) {
      if (dist.has(edge.to)) continue;
      dist.set(edge.to, currDist + 1);
      parentStep.set(edge.to, { from: currId, to: edge.to, kind: edge.kind });
      queue.push(edge.to);
    }
  }

  return null;
}

function buildMixedResult(peopleMap, fromPerson, toPerson, steps, bloodNote = '') {
  const { treeNodes, treeEdges } = buildTreeFromSteps(
    peopleMap,
    fromPerson.id,
    toPerson.id,
    null,
    stepsToTreeEdges(steps)
  );
  const description = bloodNote
    ? `${describeSteps(peopleMap, steps)} ${bloodNote}`
    : describeSteps(peopleMap, steps);

  return makeResult(
    fromPerson,
    toPerson,
    classifyAffinalSteps(peopleMap, steps),
    description,
    null,
    treeNodes,
    treeEdges
  );
}

/**
 * Computes what `toId` is to `fromId` (for example, if `toId` is the mother of `fromId`, returns "Mother").
 * Picks the nearest match by hop count: bloodline LCA wins when shorter or tied, while a strictly shorter
 * marriage or step path wins and notes the secondary bloodline connection in `description`.
 *
 * @param {FamilyGraph} graph
 * @param {string} fromId - Starting person ID ("Person 1").
 * @param {string} toId - Target relative ID ("Person 2").
 * @returns {RelationshipResult}
 */
export function findRelationship({ peopleMap, partnerships = [] }, fromId, toId) {
  const fromPerson = peopleMap.get(fromId);
  const toPerson = peopleMap.get(toId);

  if (!fromPerson || !toPerson) {
    throw new Error('Selected person ID was not found in the active dataset.');
  }

  if (fromId === toId) {
    return makeResult(
      fromPerson,
      toPerson,
      'Self',
      `${fromPerson.fullName} is the same person.`,
      fromPerson,
      [
        {
          id: fromPerson.id,
          name: fromPerson.fullName,
          gender: fromPerson.gender,
          birthYear: fromPerson.birthYear,
          generation: 0,
          role: 'target_a',
        },
      ],
      []
    );
  }

  const anc1 = buildAncestorMap(peopleMap, fromId);
  const anc2 = buildAncestorMap(peopleMap, toId);
  const lca = findLowestCommonAncestor(anc1, anc2);

  if (lca) {
    const label = classifyBloodKinship(lca.info1.distance, lca.info2.distance, toPerson.gender, lca.info1.firstSide);
    const lcaPerson = peopleMap.get(lca.id);

    if (lca.total > 1) {
      const shorterMixed = findShortestMixedSteps(peopleMap, partnerships, fromId, toId, lca.total);
      if (shorterMixed && shorterMixed.some((s) => s.kind === 'partner')) {
        return buildMixedResult(
          peopleMap,
          fromPerson,
          toPerson,
          shorterMixed,
          `Also ${label} by blood (via ${lcaPerson.fullName}).`
        );
      }
    }

    const upChain = buildAncestorChain(anc1, lca.id);
    const downChain = buildAncestorChain(anc2, lca.id).reverse();
    const rawSteps = bloodChainsToSteps(upChain, downChain, false);
    const { treeNodes, treeEdges } = buildTreeFromSteps(peopleMap, fromId, toId, lca.id, stepsToTreeEdges(rawSteps));
    const description = describeSteps(peopleMap, bloodChainsToSteps(upChain, downChain, true));

    return makeResult(fromPerson, toPerson, label, description, lcaPerson, treeNodes, treeEdges);
  }

  const mixedSteps = findShortestMixedSteps(peopleMap, partnerships, fromId, toId);
  if (mixedSteps) {
    return buildMixedResult(peopleMap, fromPerson, toPerson, mixedSteps);
  }

  return makeResult(
    fromPerson,
    toPerson,
    'Not connected',
    `No blood or marriage path connects ${fromPerson.fullName} and ${toPerson.fullName} in the active dataset.`,
    null,
    [
      { id: fromPerson.id, name: fromPerson.fullName, gender: fromPerson.gender, birthYear: fromPerson.birthYear, generation: 0, role: 'target_a' },
      { id: toPerson.id, name: toPerson.fullName, gender: toPerson.gender, birthYear: toPerson.birthYear, generation: 0, role: 'target_b' },
    ],
    []
  );
}
