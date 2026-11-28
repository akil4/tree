import test from 'node:test';
import assert from 'node:assert/strict';
import { SAMPLE_FAMILY } from '../public/seed.js';
import { validateFamily } from '../public/parser.js';
import { createFamilyStore } from '../public/family-store.js';

test('SAMPLE_FAMILY passes validateFamily with zero warnings and is deeply frozen', () => {
  assert.deepEqual(validateFamily(SAMPLE_FAMILY), []);
  assert.ok(Object.isFrozen(SAMPLE_FAMILY));
  assert.ok(Object.isFrozen(SAMPLE_FAMILY.people));
  assert.ok(Object.isFrozen(SAMPLE_FAMILY.people[0]));
  assert.ok(Object.isFrozen(SAMPLE_FAMILY.partnerships));
  assert.ok(Object.isFrozen(SAMPLE_FAMILY.partnerships[0]));
});

test('SAMPLE_FAMILY covers expected bloodline, marriage, and disconnected scenarios', () => {
  const store = createFamilyStore();
  const cases = [
    ['P06', 'P07', 'First Cousin'],
    ['P06', 'P05', 'Paternal Uncle'],
    ['P09', 'P12', 'Second Cousin'],
    ['P09', 'P01', 'Paternal Great-Grandfather'],
    ['P12', 'P13', 'Brother'],
    ['P06', 'P08', 'First Cousin (by marriage)'],
    ['P11', 'P12', 'Not connected'],
  ];

  for (const [fromId, toId, expected] of cases) {
    assert.equal(store.findRelationship(fromId, toId).relationshipLabel, expected);
  }
});
