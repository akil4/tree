import test from 'node:test';
import assert from 'node:assert/strict';
import * as XLSX from '../public/vendor/xlsx.mjs';
import { parseSpreadsheet, validateFamily, MAX_UPLOAD_BYTES, MAX_DATA_ROWS } from '../public/parser.js';

const enc = (str) => new TextEncoder().encode(str).buffer;

test('parseSpreadsheet handles minimal 6-column CSV from Buffer and ArrayBuffer', () => {
  const csv = 'ID,Full name,Gender,Father ID,Mother ID,Partner ID\nP1,Alice,Female,,,P2\nP2,Bob,Male,,,P1\n';
  for (const input of [Buffer.from(csv, 'utf8'), enc(csv)]) {
    const result = parseSpreadsheet(input);
    assert.equal(result.people.length, 2);
    assert.equal(result.people[0].fullName, 'Alice');
    assert.equal(result.partnerships.length, 1);
    assert.deepEqual(result.partnerships[0], {
      person1Id: 'P1',
      person2Id: 'P2',
      partnershipType: 'Partner',
    });
    assert.deepEqual(result.warnings, []);
  }
});

test('parseSpreadsheet normalizes gender, hyphenated headers, UTF-8 names, and 4-digit birth years', () => {
  const csv = [
    'person-id,Full_name,sex,yob,father-id,mother_id,spouse-ids',
    'P1,José García,m,12/03/1985,,,P2',
    'P2,கண்ணன்,FEMALE,c. 1988,,,P1',
    'P3,Child One,boy,03-2010,P2,P1,',
    'P4,Elder One,woman,1485,,,',
  ].join('\n');

  const result = parseSpreadsheet(enc(csv));
  assert.equal(result.people.length, 4);
  assert.equal(result.people[0].fullName, 'José García');
  assert.equal(result.people[0].gender, 'Male');
  assert.equal(result.people[0].birthYear, 1985);

  assert.equal(result.people[1].fullName, 'கண்ணன்');
  assert.equal(result.people[1].gender, 'Female');
  assert.equal(result.people[1].birthYear, 1988);

  assert.equal(result.people[2].gender, 'Male');
  assert.equal(result.people[2].birthYear, 2010);

  assert.equal(result.people[3].gender, 'Female');
  assert.equal(result.people[3].birthYear, 1485);
  assert.equal(result.partnerships.length, 1);
  assert.deepEqual(result.warnings, []);
});

test('parseSpreadsheet handles wide multi-column genealogy CSV with blank-name rows and extra partners', () => {
  const headers = [
    'ID', 'Full name', 'Given names now', 'Surname now', 'Gender',
    'Mother ID', 'Father ID', 'Birth year', 'Partner ID', 'Partnership type',
    'Extra partner IDs', 'Email', 'Address', 'Bio notes',
  ];
  const rows = [
    ['U0001', '', '', '', 'Male', '', '', '', 'U0002', 'Partner', '', '', '', ''],
    ['U0002', '', 'Grace', 'Lee', 'Female', '', '', '1948', 'U0001', 'Partner', 'U0003', '', '', ''],
    ['U0003', 'Sam Lee', 'Sam', 'Lee', 'Male', 'U0002', 'U0001', '1975', '', '', '', '', '', 'Note'],
  ];
  const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
  const result = parseSpreadsheet(enc(csv));

  assert.equal(result.people.length, 3);
  assert.equal(result.people.find((p) => p.id === 'U0001').fullName, 'Unknown (U0001)');
  assert.equal(result.people.find((p) => p.id === 'U0002').fullName, 'Grace Lee');

  const sam = result.people.find((p) => p.id === 'U0003');
  assert.equal(sam.fullName, 'Sam Lee');
  assert.equal(sam.birthYear, 1975);
  assert.equal(sam.fatherId, 'U0001');
  assert.equal(sam.motherId, 'U0002');
  assert.equal(result.partnerships.length, 2);
});

test('parseSpreadsheet scans workbook tabs for ID column and handles xlsx alias columns', () => {
  const wb = XLSX.utils.book_new();
  const instructions = XLSX.utils.aoa_to_sheet([['Readme'], ['Upload family data on sheet 2']]);
  const data = XLSX.utils.json_to_sheet([
    { ID: 'A1', Name: 'Alex', Gender: 'Male', Father_ID: '', Mother_ID: '', Spouse_IDs: 'A2' },
    { ID: 'A2', Name: 'Jamie', Gender: 'Female', Father_ID: '', Mother_ID: '', Spouse_IDs: 'A1' },
  ]);
  XLSX.utils.book_append_sheet(wb, instructions, 'Instructions');
  XLSX.utils.book_append_sheet(wb, data, 'Family');

  const arrBuf = XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
  const result = parseSpreadsheet(arrBuf);
  assert.equal(result.people.length, 2);
  assert.equal(result.partnerships.length, 1);
});

test('parseSpreadsheet collects warnings for blank IDs, duplicates, self-parents, missing links, and missing relation columns', () => {
  const csv = [
    'ID,Full name,Father ID,Mother ID,Partner ID',
    ',Ghost Row,,,',
    'P1,First Name,,,',
    'P1,Replaced Name,P1,MISSING_MOM,MISSING_PARTNER',
  ].join('\n');

  const result = parseSpreadsheet(enc(csv));
  assert.equal(result.people.length, 1);
  assert.equal(result.people[0].fullName, 'Replaced Name');
  assert.ok(result.warnings.some((w) => /Row 2: no ID/i.test(w)));
  assert.ok(result.warnings.some((w) => /Row 4: duplicate ID "P1"/i.test(w)));
  assert.ok(result.warnings.some((w) => /own father/i.test(w)));
  assert.ok(result.warnings.some((w) => /mother ID "MISSING_MOM" not found/i.test(w)));
  assert.ok(result.warnings.some((w) => /Partner ID "MISSING_PARTNER" not found/i.test(w)));

  const noRelCols = parseSpreadsheet(enc('ID,Full name\nP1,Solo\n'));
  assert.ok(noRelCols.warnings.some((w) => /parent or partner columns/i.test(w)));

  const cycleAndAgeCsv = [
    'ID,Full name,Birth year,Father ID,Mother ID,Partner ID',
    'C1,Person A,1980,C2,,',
    'C2,Person B,1990,C1,,',
  ].join('\n');
  const cycleRes = parseSpreadsheet(enc(cycleAndAgeCsv));
  assert.ok(cycleRes.warnings.some((w) => /cycle/i.test(w)));
  assert.ok(cycleRes.warnings.some((w) => /not older than child/i.test(w)));

  const directWarn = validateFamily({
    people: [
      { id: 'A', fullName: 'Parent Younger', gender: 'Male', birthYear: 2000, fatherId: null, motherId: null },
      { id: 'B', fullName: 'Child Older', gender: 'Male', birthYear: 1995, fatherId: 'A', motherId: null },
    ],
    partnerships: [],
  });
  assert.equal(directWarn.length, 1);
  assert.match(directWarn[0], /not older than child/i);
});

test('parseSpreadsheet rejects empty, oversized, corrupt, row-capped, or missing-ID sheets', () => {
  assert.throws(() => parseSpreadsheet(enc('Name,Age\nAlice,22\n')), /accepted headers/i);
  assert.throws(() => parseSpreadsheet(new ArrayBuffer(0)), /empty/i);
  assert.throws(() => parseSpreadsheet(new Uint8Array(MAX_UPLOAD_BYTES + 1)), /5 MB/i);

  const corruptZip = new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0, 1, 2, 3, 255, 254]);
  assert.throws(() => parseSpreadsheet(corruptZip), /valid CSV or Excel/i);

  const tooManyRows = ['ID,Full name', ...Array.from({ length: MAX_DATA_ROWS + 1 }, (_, i) => `R${i},Name ${i}`)].join('\n');
  assert.throws(() => parseSpreadsheet(enc(tooManyRows)), /20,000-row limit/i);
});
