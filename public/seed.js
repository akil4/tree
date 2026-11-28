import { GENDER } from './kinship.js';

const person = (id, fullName, gender, birthYear, fatherId = null, motherId = null) => ({
  id,
  fullName,
  gender,
  birthYear,
  fatherId,
  motherId,
});

function deepFreeze(obj) {
  Object.freeze(obj);
  for (const value of Object.values(obj)) {
    if (value && typeof value === 'object' && !Object.isFrozen(value)) {
      deepFreeze(value);
    }
  }
  return obj;
}

export const SAMPLE_FAMILY = deepFreeze({
  people: [
    person('P01', 'Arthur Vance', GENDER.MALE, 1910),
    person('P02', 'Clara Vance', GENDER.FEMALE, 1917),
    person('P03', 'Edward Vance', GENDER.MALE, 1940, 'P01', 'P02'),
    person('P04', 'Helen Brooks', GENDER.FEMALE, 1945),
    person('P05', 'George Vance', GENDER.MALE, 1944, 'P01', 'P02'),
    person('P06', 'David Vance', GENDER.MALE, 1968, 'P03', 'P04'),
    // Single-parent lineage cases (P07, P09, P10) exercise one-parent walks
    person('P07', 'Laura Vance', GENDER.FEMALE, 1977, 'P05'),
    person('P08', 'Thomas Miller', GENDER.MALE, 1973),
    person('P09', 'Maya Vance', GENDER.FEMALE, 1999, 'P06'),
    person('P10', 'Liam Vance', GENDER.MALE, 2004, 'P06'),
    // Intentionally disconnected from all parents, partners, and children to exercise "Not connected"
    person('P11', 'Nora Reed', GENDER.FEMALE, 1989),
    person('P12', 'Noah Miller', GENDER.MALE, 2004, 'P08', 'P07'),
    person('P13', 'Ethan Miller', GENDER.MALE, 2002, 'P08', 'P07'),
  ],
  partnerships: [
    { person1Id: 'P01', person2Id: 'P02', partnershipType: 'Partner' },
    { person1Id: 'P03', person2Id: 'P04', partnershipType: 'Partner' },
    { person1Id: 'P07', person2Id: 'P08', partnershipType: 'Partner' },
  ],
});
