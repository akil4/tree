import test from 'node:test';
import assert from 'node:assert/strict';
import { SAMPLE_FAMILY } from '../public/seed.js';
import { findRelationship } from '../public/kinship.js';

function loadSampleGraph() {
  return {
    peopleMap: new Map(SAMPLE_FAMILY.people.map((p) => [p.id, p])),
    partnerships: SAMPLE_FAMILY.partnerships,
  };
}

test('findRelationship handles self selection', () => {
  const graph = loadSampleGraph();
  const res = findRelationship(graph, 'P12', 'P12');
  assert.equal(res.relationshipLabel, 'Self');
  assert.equal(res.treeNodes.length, 1);
  assert.equal(res.treeNodes[0].role, 'target_a');
  assert.equal(res.treeEdges.length, 0);
});

test('findRelationship identifies parent, child, and siblings accurately', () => {
  const graph = loadSampleGraph();

  const noahToLaura = findRelationship(graph, 'P12', 'P07');
  assert.equal(noahToLaura.relationshipLabel, 'Mother');
  assert.equal(noahToLaura.treeNodes.length, 2);

  const lauraToNoah = findRelationship(graph, 'P07', 'P12');
  assert.equal(lauraToNoah.relationshipLabel, 'Son');

  const noahToEthan = findRelationship(graph, 'P12', 'P13');
  assert.equal(noahToEthan.relationshipLabel, 'Brother');
  assert.ok(noahToEthan.lca);
});

test('findRelationship distinguishes Second Cousin, First Cousin Once Removed, and Great-Uncle via LCA coordinates', () => {
  const graph = loadSampleGraph();

  const noahToMaya = findRelationship(graph, 'P12', 'P09');
  assert.equal(noahToMaya.relationshipLabel, 'Second Cousin');
  assert.equal(noahToMaya.lca.id, 'P01');
  assert.equal(noahToMaya.treeNodes.length, 7);
  assert.equal(noahToMaya.treeEdges.length, 6);
  assert.equal(noahToMaya.treeNodes.find((n) => n.id === 'P01').generation, 0);
  assert.equal(noahToMaya.treeNodes.find((n) => n.id === 'P12').generation, 3);
  assert.equal(noahToMaya.treeNodes.find((n) => n.id === 'P09').generation, 3);

  const noahToDavid = findRelationship(graph, 'P12', 'P06');
  assert.equal(noahToDavid.relationshipLabel, 'First Cousin Once Removed');

  const noahToEdward = findRelationship(graph, 'P12', 'P03');
  assert.equal(noahToEdward.relationshipLabel, 'Maternal Great-Uncle');
});

test('findRelationship handles spouses, symmetric affinal links, and disconnected individuals', () => {
  const graph = loadSampleGraph();

  const edwardToHelen = findRelationship(graph, 'P03', 'P04');
  assert.equal(edwardToHelen.relationshipLabel, 'Wife');
  assert.equal(edwardToHelen.treeEdges.length, 1);
  assert.equal(edwardToHelen.treeEdges[0].type, 'partner');

  const noahToHelen = findRelationship(graph, 'P12', 'P04');
  assert.equal(noahToHelen.relationshipLabel, 'Great-Aunt (by marriage)');

  const helenToNoah = findRelationship(graph, 'P04', 'P12');
  assert.equal(helenToNoah.relationshipLabel, 'Great-Nephew (by marriage)');

  const helenToLaura = findRelationship(graph, 'P04', 'P07');
  assert.equal(helenToLaura.relationshipLabel, 'Niece (by marriage)');

  const noahToNora = findRelationship(graph, 'P12', 'P11');
  assert.equal(noahToNora.relationshipLabel, 'Not connected');
  assert.equal(noahToNora.treeEdges.length, 0);
});

test('findRelationship handles consanguineous marriage and distant generational paths without cycles', () => {
  const peopleMap = new Map([
    ['G0', { id: 'G0', fullName: 'Root Elder', gender: 'Male', birthYear: 1871, fatherId: null, motherId: null, notes: '' }],
    ['G1A', { id: 'G1A', fullName: 'Branch A Elder', gender: 'Male', birthYear: 1910, fatherId: 'G0', motherId: null, notes: '' }],
    ['G1B', { id: 'G1B', fullName: 'Branch B Elder', gender: 'Male', birthYear: 1928, fatherId: 'G0', motherId: null, notes: '' }],
    ['G2A', { id: 'G2A', fullName: 'Parent A1', gender: 'Male', birthYear: 1940, fatherId: 'G1A', motherId: null, notes: '' }],
    ['G2B', { id: 'G2B', fullName: 'Parent A2', gender: 'Male', birthYear: 1944, fatherId: 'G1A', motherId: null, notes: '' }],
    ['G2C', { id: 'G2C', fullName: 'Parent A3', gender: 'Female', birthYear: 1947, fatherId: 'G1A', motherId: null, notes: '' }],
    ['G2D', { id: 'G2D', fullName: 'Branch B Child', gender: 'Male', birthYear: 1962, fatherId: 'G1B', motherId: null, notes: '' }],
    ['G3A', { id: 'G3A', fullName: 'Cousin Son', gender: 'Male', birthYear: 1968, fatherId: 'G2A', motherId: null, notes: '' }],
    ['G3B', { id: 'G3B', fullName: 'Cousin Wife', gender: 'Female', birthYear: 1977, fatherId: 'G2B', motherId: null, notes: '' }],
    ['G3C', { id: 'G3C', fullName: 'Cousin Husband', gender: 'Male', birthYear: 1973, fatherId: null, motherId: 'G2C', notes: '' }],
    ['G3D', { id: 'G3D', fullName: 'Distant Cousin', gender: 'Female', birthYear: 1989, fatherId: 'G2D', motherId: null, notes: '' }],
    ['G4A', { id: 'G4A', fullName: 'Target Child', gender: 'Male', birthYear: 2004, fatherId: 'G3C', motherId: 'G3B', notes: '' }],
  ]);

  const partnerships = [{ person1Id: 'G3B', person2Id: 'G3C', partnershipType: 'Partner' }];
  const graph = { peopleMap, partnerships };

  const targetToDistant = findRelationship(graph, 'G4A', 'G3D');
  assert.equal(targetToDistant.relationshipLabel, 'Second Cousin Once Removed');
  assert.equal(targetToDistant.lca.id, 'G0');
  assert.ok(targetToDistant.treeNodes.length >= 5);

  // Bloodline takes precedence when marriage detour is longer or tied
  const targetToCousinSon = findRelationship(graph, 'G4A', 'G3A');
  assert.equal(targetToCousinSon.relationshipLabel, 'First Cousin Once Removed');

  // Nearest match wins when married cousins have a 1-hop partner edge vs 4-hop blood path
  const wifeToHusband = findRelationship(graph, 'G3B', 'G3C');
  assert.equal(wifeToHusband.relationshipLabel, 'Husband');
  assert.equal(wifeToHusband.lca, null);
  assert.equal(wifeToHusband.treeNodes.length, 2);
  assert.equal(wifeToHusband.treeEdges.length, 1);
  assert.equal(
    wifeToHusband.description,
    "Cousin Wife's husband is Cousin Husband. Also First Cousin by blood (via Branch A Elder)."
  );
});

test('findRelationship picks shorter in-law match with blood note and lets bloodline win equal-hop ties', () => {
  const peopleMap = new Map([
    ['GF', { id: 'GF', fullName: 'Grandpa', gender: 'Male', birthYear: 1920, fatherId: null, motherId: null, notes: '' }],
    ['UNCLE', { id: 'UNCLE', fullName: 'Uncle Bob', gender: 'Male', birthYear: 1945, fatherId: 'GF', motherId: null, notes: '' }],
    ['SIB', { id: 'SIB', fullName: 'Dad', gender: 'Male', birthYear: 1948, fatherId: 'GF', motherId: null, notes: '' }],
    ['SPOUSE', { id: 'SPOUSE', fullName: 'Wife Sue', gender: 'Female', birthYear: 1975, fatherId: 'UNCLE', motherId: null, notes: '' }],
    ['PROBAND', { id: 'PROBAND', fullName: 'Kid Joe', gender: 'Male', birthYear: 1973, fatherId: 'SIB', motherId: null, notes: '' }],
    ['BRO', { id: 'BRO', fullName: 'Bro Max', gender: 'Male', birthYear: 1976, fatherId: 'SIB', motherId: null, notes: '' }],
  ]);

  const partnerships = [{ person1Id: 'PROBAND', person2Id: 'SPOUSE', partnershipType: 'Married' }];
  const graph = { peopleMap, partnerships };

  // 2-hop Father-in-law beats 3-hop Paternal Uncle
  const inLawVsUncle = findRelationship(graph, 'PROBAND', 'UNCLE');
  assert.equal(inLawVsUncle.relationshipLabel, 'Father-in-law');
  assert.equal(
    inLawVsUncle.description,
    "Kid Joe's wife is Wife Sue, whose father is Uncle Bob. Also Paternal Uncle by blood (via Grandpa)."
  );

  // Equal 3-hop tie: BRO -> UNCLE (Paternal Uncle, 3 hops) vs BRO -> PROBAND -> SPOUSE -> UNCLE (3 hops) -> blood wins
  const tieCase = findRelationship(graph, 'BRO', 'UNCLE');
  assert.equal(tieCase.relationshipLabel, 'Paternal Uncle');
  assert.doesNotMatch(tieCase.description, /Also/);
});

test('findRelationship labels grandparents with side, step-relations, and defaults missing partnerships', () => {
  const peopleMap = new Map([
    ['PGF', { id: 'PGF', fullName: 'Pat Grandpa', gender: 'Male', birthYear: 1920, fatherId: null, motherId: null, notes: '' }],
    ['PGM', { id: 'PGM', fullName: 'Pat Grandma', gender: 'Female', birthYear: 1922, fatherId: null, motherId: null, notes: '' }],
    ['MGF', { id: 'MGF', fullName: 'Mat Grandpa', gender: 'Male', birthYear: 1925, fatherId: null, motherId: null, notes: '' }],
    ['MGM', { id: 'MGM', fullName: 'Mat Grandma', gender: 'Female', birthYear: 1927, fatherId: null, motherId: null, notes: '' }],
    ['DAD', { id: 'DAD', fullName: 'Father One', gender: 'Male', birthYear: 1950, fatherId: 'PGF', motherId: 'PGM', notes: '' }],
    ['MOM', { id: 'MOM', fullName: 'Mother One', gender: 'Female', birthYear: 1952, fatherId: 'MGF', motherId: 'MGM', notes: '' }],
    ['AUNT', { id: 'AUNT', fullName: 'Pat Aunt', gender: 'Female', birthYear: 1954, fatherId: 'PGF', motherId: 'PGM', notes: '' }],
    ['STEPM', { id: 'STEPM', fullName: 'Step Mom', gender: 'Female', birthYear: 1958, fatherId: null, motherId: null, notes: '' }],
    ['STEPN', { id: 'STEPN', fullName: 'Step Neutral', gender: '', birthYear: 1960, fatherId: null, motherId: null, notes: '' }],
    ['CHILD', { id: 'CHILD', fullName: 'Kid One', gender: 'Male', birthYear: 1980, fatherId: 'DAD', motherId: 'MOM', notes: '' }],
    ['CHILDN', { id: 'CHILDN', fullName: 'Kid Neutral', gender: '', birthYear: 1981, fatherId: 'MOM', motherId: null, notes: '' }],
    ['SIB', { id: 'SIB', fullName: 'Sis One', gender: 'Female', birthYear: 1983, fatherId: 'DAD', motherId: 'MOM', notes: '' }],
    ['COUSIN', { id: 'COUSIN', fullName: 'Cousin One', gender: 'Male', birthYear: 1984, fatherId: null, motherId: 'AUNT', notes: '' }],
  ]);

  const partnerships = [
    { person1Id: 'DAD', person2Id: 'MOM', partnershipType: 'Married' },
    { person1Id: 'DAD', person2Id: 'STEPM', partnershipType: 'Married' },
    { person1Id: 'MOM', person2Id: 'STEPN', partnershipType: 'Partner' },
  ];

  const cases = [
    ['CHILD', 'PGF', 'Paternal Grandfather'],
    ['CHILD', 'PGM', 'Paternal Grandmother'],
    ['CHILD', 'MGF', 'Maternal Grandfather'],
    ['CHILD', 'MGM', 'Maternal Grandmother'],
    ['CHILD', 'SIB', 'Sister'],
    ['CHILD', 'COUSIN', 'First Cousin'],
    ['DAD', 'MOM', 'Wife'],
    ['CHILD', 'STEPM', 'Stepmother'],
    ['STEPM', 'CHILD', 'Stepson'],
    ['STEPM', 'SIB', 'Stepdaughter'],
    ['CHILD', 'STEPN', 'Stepparent'],
    ['STEPN', 'CHILD', 'Stepson'],
    ['STEPN', 'CHILDN', 'Stepchild'],
  ];

  for (const [fromId, toId, expected] of cases) {
    assert.equal(findRelationship({ peopleMap, partnerships }, fromId, toId).relationshipLabel, expected);
  }

  // Verify unified prose descriptions for bloodline, sibling compression, and step-relations
  assert.equal(
    findRelationship({ peopleMap, partnerships }, 'CHILD', 'COUSIN').description,
    "Kid One's father is Father One, whose sister is Pat Aunt, whose son is Cousin One."
  );
  assert.equal(
    findRelationship({ peopleMap, partnerships }, 'CHILD', 'STEPM').description,
    "Kid One's father is Father One, whose wife is Step Mom."
  );

  // Missing partnerships field defaults cleanly to []
  assert.equal(findRelationship({ peopleMap }, 'CHILD', 'PGF').relationshipLabel, 'Paternal Grandfather');
  assert.equal(findRelationship({ peopleMap }, 'CHILD', 'STEPM').relationshipLabel, 'Not connected');

  // Great-grandparent on sample graph includes side
  const sample = loadSampleGraph();
  assert.equal(findRelationship(sample, 'P12', 'P01').relationshipLabel, 'Maternal Great-Grandfather');
  assert.equal(
    findRelationship(sample, 'P12', 'P09').description,
    "Noah Miller's mother is Laura Vance, whose father is George Vance, whose brother is Edward Vance, whose son is David Vance, whose daughter is Maya Vance."
  );
});

test('findRelationship formats cousin ordinals accurately past 8 (teens and st/nd/rd)', () => {
  function buildCousinDegreeGraph(degree) {
    const peopleMap = new Map([
      ['ROOT', { id: 'ROOT', fullName: 'Root', gender: 'Male', birthYear: 1000, fatherId: null, motherId: null, notes: '' }],
    ]);
    let prevA = 'ROOT';
    let prevB = 'ROOT';
    for (let gen = 1; gen <= degree + 1; gen++) {
      const aId = `A${gen}`;
      const bId = `B${gen}`;
      peopleMap.set(aId, { id: aId, fullName: aId, gender: 'Male', birthYear: 1000 + gen, fatherId: prevA, motherId: null, notes: '' });
      peopleMap.set(bId, { id: bId, fullName: bId, gender: 'Male', birthYear: 1000 + gen, fatherId: prevB, motherId: null, notes: '' });
      prevA = aId;
      prevB = bId;
    }
    return { graph: { peopleMap, partnerships: [] }, a: prevA, b: prevB };
  }

  const expectedOrdinals = [
    [9, '9th Cousin'],
    [11, '11th Cousin'],
    [12, '12th Cousin'],
    [13, '13th Cousin'],
    [21, '21st Cousin'],
    [22, '22nd Cousin'],
    [23, '23rd Cousin'],
    [112, '112th Cousin'],
  ];

  for (const [degree, label] of expectedOrdinals) {
    const { graph, a, b } = buildCousinDegreeGraph(degree);
    assert.equal(findRelationship(graph, a, b).relationshipLabel, label);
  }
});
