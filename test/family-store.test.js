import test from 'node:test';
import assert from 'node:assert/strict';
import { createFamilyStore } from '../public/family-store.js';

test('createFamilyStore boots with 13 sample people sorted by name with resolved parent names', () => {
  const store = createFamilyStore();
  const people = store.getPeople();
  assert.equal(people.length, 13);
  assert.equal(people[0].name, 'Arthur Vance');

  const noah = people.find((p) => p.id === 'P12');
  assert.equal(noah.name, 'Noah Miller');
  assert.equal(noah.birthYear, 2004);
  assert.equal(noah.fatherName, 'Thomas Miller');
  assert.equal(noah.motherName, 'Laura Vance');
});

test('createFamilyStore loads uploaded spreadsheet in memory and keeps prior data if invalid', () => {
  const store = createFamilyStore();

  assert.throws(
    () => store.loadSpreadsheetBytes(new TextEncoder().encode('Name,Age\nAlice,22\n').buffer),
    /ID column/i
  );
  assert.equal(store.getPeople().length, 13);

  const csv = 'ID,Full name,Gender,Father ID,Mother ID,Partner ID\nX2,Jordan,Male,X1,,\nX1,Alex,Male,,,\n';
  const summary = store.loadSpreadsheetBytes(new TextEncoder().encode(csv).buffer);
  assert.deepEqual(summary, { count: 2, partnerships: 0, warnings: [] });

  const withWarning = 'ID,Full name,Gender,Father ID,Mother ID,Partner ID\nX1,Alex,Male,MISSING,,\n';
  const warnSummary = store.loadSpreadsheetBytes(new TextEncoder().encode(withWarning).buffer);
  assert.equal(warnSummary.warnings.length, 1);
  assert.match(warnSummary.warnings[0], /MISSING/);

  // Restore clean 2-person dataset for subsequent assertions
  store.loadSpreadsheetBytes(new TextEncoder().encode(csv).buffer);

  const people = store.getPeople();
  assert.equal(people.length, 2);
  assert.equal(people[0].name, 'Alex');
  assert.equal(people[1].fatherName, 'Alex');
  assert.equal(store.findRelationship('X2', 'X1').relationshipLabel, 'Father');
});

test('createFamilyStore validates lookup IDs, trims whitespace, accepts numeric IDs, and handles reload isolation', () => {
  const storeA = createFamilyStore();
  assert.throws(() => storeA.findRelationship('P12', ''), /required/i);
  assert.throws(() => storeA.findRelationship(null, 'P12'), /required/i);
  assert.throws(() => storeA.findRelationship('P12', 'MISSING'), /not found/i);
  assert.equal(storeA.findRelationship(' P12 ', ' P09 ').relationshipLabel, 'Second Cousin');

  const numericCsv = 'ID,Full name,Gender,Father ID,Mother ID,Partner ID\n1,Parent One,Male,,,\n2,Child Two,Female,1,,\n';
  storeA.loadSpreadsheetBytes(new TextEncoder().encode(numericCsv).buffer);
  assert.equal(storeA.findRelationship(2, 1).relationshipLabel, 'Father');

  // Fresh store instance (modeling a page reload) always starts from the sample dataset
  const storeAfterReload = createFamilyStore();
  assert.equal(storeAfterReload.getPeople().length, 13);

  const resetSummary = storeA.resetSample();
  assert.deepEqual(resetSummary, { count: 13, partnerships: 3, warnings: [] });
  assert.equal(storeA.getPeople().length, 13);
});

test('createFamilyStore resets to custom initialData, defaults missing partnerships, and breaks name ties by ID', () => {
  const customInitial = {
    people: [
      { id: 'B2', fullName: 'John Smith', gender: 'Male', birthYear: 1980, fatherId: null, motherId: null, notes: '' },
      { id: 'B1', fullName: 'John Smith', gender: 'Male', birthYear: 1950, fatherId: null, motherId: null, notes: '' },
      { id: 'A1', fullName: 'José García', gender: 'Male', birthYear: 1970, fatherId: null, motherId: null, notes: '' },
    ],
  };

  const store = createFamilyStore(customInitial);
  assert.deepEqual(store.getPeople().map((p) => p.id), ['B1', 'B2', 'A1']);

  const upload = 'ID,Full name,Gender,Father ID,Mother ID,Partner ID\nU1,Only One,Female,,,\n';
  store.loadSpreadsheetBytes(new TextEncoder().encode(upload).buffer);
  assert.equal(store.getPeople().length, 1);

  const resetSummary = store.resetSample();
  assert.deepEqual(resetSummary, { count: 3, partnerships: 0, warnings: [] });
  assert.deepEqual(store.getPeople().map((p) => p.id), ['B1', 'B2', 'A1']);
});
