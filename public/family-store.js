import { SAMPLE_FAMILY } from './seed.js';
import { parseSpreadsheet } from './parser.js';
import { findRelationship as computeRelationship } from './kinship.js';

const NAME_COLLATOR = new Intl.Collator(undefined, { sensitivity: 'base', numeric: true });

function toGraphState({ people = [], partnerships = [] } = {}) {
  const peopleMap = new Map();
  for (const p of people) {
    peopleMap.set(p.id, { ...p, notes: p.notes || '' });
  }
  return {
    peopleMap,
    partnerships: partnerships.map((rel) => ({ ...rel })),
  };
}

function summarize(data, warnings = []) {
  return {
    count: data.people?.length ?? 0,
    partnerships: data.partnerships?.length ?? 0,
    warnings,
  };
}

/**
 * Create an isolated, in-memory family dataset store. Refreshing the page discards uploads.
 */
export function createFamilyStore(initialData = SAMPLE_FAMILY) {
  let state = toGraphState(initialData);

  return {
    getPeople() {
      return Array.from(state.peopleMap.values())
        .map((p) => ({
          id: p.id,
          name: p.fullName,
          gender: p.gender || '',
          birthYear: p.birthYear ?? null,
          fatherId: p.fatherId || null,
          motherId: p.motherId || null,
          fatherName: p.fatherId ? (state.peopleMap.get(p.fatherId)?.fullName ?? '') : '',
          motherName: p.motherId ? (state.peopleMap.get(p.motherId)?.fullName ?? '') : '',
        }))
        .sort((a, b) => NAME_COLLATOR.compare(a.name, b.name) || NAME_COLLATOR.compare(a.id, b.id));
    },

    loadSpreadsheetBytes(bytes) {
      const parsed = parseSpreadsheet(bytes);
      state = toGraphState(parsed);
      return summarize(parsed, parsed.warnings ?? []);
    },

    resetSample() {
      state = toGraphState(initialData);
      return summarize(initialData);
    },

    findRelationship(fromId, toId) {
      const from = String(fromId ?? '').trim();
      const to = String(toId ?? '').trim();
      if (!from || !to) {
        throw new Error('Both "from" and "to" person IDs are required.');
      }
      return computeRelationship(state, from, to);
    },
  };
}
