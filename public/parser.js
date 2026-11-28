import * as XLSX from './vendor/xlsx.mjs';
import * as cptable from './vendor/cpexcel.full.mjs';
import { GENDER } from './kinship.js';

XLSX.set_cptable(cptable);

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
export const MAX_DATA_ROWS = 20000;

const COLUMN_ALIASES = {
  id: ['id', 'person id'],
  fullName: ['full name', 'fullname', 'name'],
  givenName: ['given names now', 'given name', 'first name', 'firstname'],
  surname: ['surname now', 'surname', 'last name', 'lastname'],
  gender: ['gender', 'sex'],
  birthYear: ['birth year', 'birthyear', 'yob'],
  fatherId: ['father id', 'fatherid'],
  motherId: ['mother id', 'motherid'],
  partnerId: ['partner id', 'partnerid', 'spouse id', 'spouse ids'],
  extraPartnerIds: ['extra partner ids'],
  partnershipType: ['partnership type'],
  bioNotes: ['bio notes', 'notes'],
};

const MALE_VALUES = new Set(['m', 'male', 'man', 'boy']);
const FEMALE_VALUES = new Set(['f', 'female', 'woman', 'girl']);

function toByteArray(input) {
  if (!input) return null;
  if (input instanceof ArrayBuffer) {
    return new Uint8Array(input);
  }
  if (ArrayBuffer.isView(input)) {
    return new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
  }
  return null;
}

function normalizeHeader(key) {
  return String(key).trim().toLowerCase().replace(/[\s_-]+/g, ' ');
}

function buildHeaderMap(rawRows) {
  const rawByNorm = new Map();
  for (const rawKey of Object.keys(rawRows[0])) {
    const norm = normalizeHeader(rawKey);
    if (norm && !rawByNorm.has(norm)) {
      rawByNorm.set(norm, rawKey);
    }
  }

  const fieldKeys = {};
  for (const [field, aliases] of Object.entries(COLUMN_ALIASES)) {
    fieldKeys[field] = aliases.map((alias) => rawByNorm.get(alias)).filter(Boolean);
  }
  return fieldKeys;
}

function pickField(rawRow, keys) {
  for (const key of keys) {
    const val = rawRow[key];
    if (val !== undefined && val !== null) {
      const trimmed = String(val).trim();
      if (trimmed !== '') return trimmed;
    }
  }
  return '';
}

function normalizeGender(raw) {
  const g = raw.trim().toLowerCase();
  if (MALE_VALUES.has(g)) return GENDER.MALE;
  if (FEMALE_VALUES.has(g)) return GENDER.FEMALE;
  return '';
}

function parseBirthYear(raw) {
  if (!raw) return null;
  const match = /\b(1\d{3}|20\d\d)\b/.exec(raw);
  return match ? Number(match[1]) : null;
}

function splitIds(raw) {
  if (!raw) return [];
  return raw
    .split(/[\s,;]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function selectTargetSheet(workbook) {
  if (!workbook.SheetNames || workbook.SheetNames.length === 0) {
    throw new Error('Spreadsheet contains no sheets.');
  }

  let firstNonEmptySheet = null;
  for (const sheetName of workbook.SheetNames) {
    const sheet = workbook.Sheets[sheetName];
    const rawRows = XLSX.utils.sheet_to_json(sheet, { defval: '' });
    if (rawRows.length === 0) continue;

    if (rawRows.length > MAX_DATA_ROWS) {
      throw new Error(`Spreadsheet exceeds the ${MAX_DATA_ROWS.toLocaleString('en-US')}-row limit.`);
    }

    if (!firstNonEmptySheet) firstNonEmptySheet = sheetName;
    const headerMap = buildHeaderMap(rawRows);
    if (headerMap.id.length > 0) {
      return { rawRows, headerMap };
    }
  }

  if (!firstNonEmptySheet) {
    throw new Error('Spreadsheet is empty or contains no data rows.');
  }

  throw new Error(
    `Missing required ID column in sheet "${firstNonEmptySheet}". Accepted headers: ${COLUMN_ALIASES.id.join(', ')}.`
  );
}

function detectParentCycles(peopleById, warnings) {
  // 0 = unvisited, 1 = on current DFS stack, 2 = finished
  const state = new Map();
  const flaggedEdges = new Set();

  function visit(id) {
    state.set(id, 1);
    const p = peopleById.get(id);
    if (p) {
      for (const parentId of [p.fatherId, p.motherId]) {
        if (!parentId || parentId === id || !peopleById.has(parentId)) continue;
        const parentState = state.get(parentId) || 0;
        if (parentState === 1) {
          const edgeKey = `${id}|${parentId}`;
          if (!flaggedEdges.has(edgeKey)) {
            flaggedEdges.add(edgeKey);
            const parent = peopleById.get(parentId);
            warnings.push(
              `Parent lineage cycle detected involving ${p.fullName} (${id}) and ${parent.fullName} (${parentId}).`
            );
          }
        } else if (parentState === 0) {
          visit(parentId);
        }
      }
    }
    state.set(id, 2);
  }

  for (const id of peopleById.keys()) {
    if ((state.get(id) || 0) === 0) {
      visit(id);
    }
  }
}

/**
 * Validates referential integrity, parent birth order, and parent-lineage cycles.
 */
export function validateFamily({ people = [], partnerships = [] } = {}) {
  const warnings = [];
  const peopleById = new Map();
  for (const p of people) {
    peopleById.set(p.id, p);
  }

  for (const p of people) {
    for (const [field, label] of [['fatherId', 'father'], ['motherId', 'mother']]) {
      const ref = p[field];
      if (!ref) continue;
      if (ref === p.id) {
        warnings.push(`${p.fullName} is listed as their own ${label}.`);
      } else if (!peopleById.has(ref)) {
        warnings.push(`${p.fullName}: ${label} ID "${ref}" not found.`);
      } else {
        const parent = peopleById.get(ref);
        if (
          Number.isFinite(parent.birthYear) &&
          Number.isFinite(p.birthYear) &&
          parent.birthYear >= p.birthYear
        ) {
          warnings.push(
            `${p.fullName}: ${label} (${parent.fullName}, b. ${parent.birthYear}) is not older than child (b. ${p.birthYear}).`
          );
        }
      }
    }
  }

  detectParentCycles(peopleById, warnings);

  for (const rel of partnerships) {
    if (!peopleById.has(rel.person1Id)) {
      const linked = peopleById.get(rel.person2Id)?.fullName || rel.person2Id;
      warnings.push(`Partner ID "${rel.person1Id}" not found (linked to ${linked}).`);
    }
    if (!peopleById.has(rel.person2Id)) {
      const linked = peopleById.get(rel.person1Id)?.fullName || rel.person1Id;
      warnings.push(`Partner ID "${rel.person2Id}" not found (linked to ${linked}).`);
    }
  }

  return warnings;
}

/**
 * Parse a CSV or Excel binary buffer into normalized people, deduplicated partnerships, and data warnings.
 */
export function parseSpreadsheet(input) {
  const bytes = toByteArray(input);
  if (!bytes || bytes.byteLength === 0) {
    throw new Error('Uploaded file is empty.');
  }
  if (bytes.byteLength > MAX_UPLOAD_BYTES) {
    throw new Error('Uploaded file exceeds the 5 MB size limit.');
  }

  let workbook;
  try {
    workbook = XLSX.read(bytes, {
      type: 'array',
      raw: true,
      sheetRows: MAX_DATA_ROWS + 2,
      codepage: 65001,
    });
  } catch {
    throw new Error('Could not read this file. Verify it is a valid CSV or Excel spreadsheet.');
  }

  const { rawRows, headerMap } = selectTargetSheet(workbook);
  const warnings = [];

  const hasRelationCols =
    headerMap.fatherId.length > 0 ||
    headerMap.motherId.length > 0 ||
    headerMap.partnerId.length > 0 ||
    headerMap.extraPartnerIds.length > 0;
  if (!hasRelationCols) {
    warnings.push('No parent or partner columns found; all people will show as "Not connected".');
  }

  const peopleById = new Map();
  const partnerMap = new Map();

  rawRows.forEach((rawRow, index) => {
    const rowNum = index + 2;
    const id = pickField(rawRow, headerMap.id);
    if (!id) {
      warnings.push(`Row ${rowNum}: no ID, skipped.`);
      return;
    }

    if (peopleById.has(id)) {
      warnings.push(`Row ${rowNum}: duplicate ID "${id}", this row replaces the earlier one.`);
    }

    const fullNameRaw = pickField(rawRow, headerMap.fullName);
    const givenName = pickField(rawRow, headerMap.givenName);
    const surname = pickField(rawRow, headerMap.surname);
    const derivedName = [givenName, surname].filter(Boolean).join(' ').trim();
    const fullName = fullNameRaw || derivedName || `Unknown (${id})`;

    peopleById.set(id, {
      id,
      fullName,
      gender: normalizeGender(pickField(rawRow, headerMap.gender)),
      birthYear: parseBirthYear(pickField(rawRow, headerMap.birthYear)),
      fatherId: pickField(rawRow, headerMap.fatherId) || null,
      motherId: pickField(rawRow, headerMap.motherId) || null,
      notes: pickField(rawRow, headerMap.bioNotes),
    });

    const pType = pickField(rawRow, headerMap.partnershipType) || 'Partner';
    const partnerIds = [
      ...splitIds(pickField(rawRow, headerMap.partnerId)),
      ...splitIds(pickField(rawRow, headerMap.extraPartnerIds)),
    ];

    for (const partnerId of partnerIds) {
      if (partnerId === id) continue;
      const [p1, p2] = [id, partnerId].sort();
      const key = `${p1}|${p2}`;
      if (!partnerMap.has(key)) {
        partnerMap.set(key, {
          person1Id: p1,
          person2Id: p2,
          partnershipType: pType,
        });
      }
    }
  });

  if (peopleById.size === 0) {
    throw new Error('Spreadsheet contains no valid person records with an ID.');
  }

  const people = Array.from(peopleById.values());
  const partnerships = Array.from(partnerMap.values());
  warnings.push(...validateFamily({ people, partnerships }));

  return {
    people,
    partnerships,
    warnings,
  };
}
