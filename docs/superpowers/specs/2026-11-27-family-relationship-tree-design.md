# Family relationship and tree visualizer design document

## 1. Intent and purpose
In multi-generational families, identifying the exact relationship between relatives (e.g., whether someone is a second cousin, first cousin once removed, maternal uncle, grand-uncle, or niece) is difficult. Standard genealogy software displays large full-family charts that are hard to navigate.

This project delivers a full-stack web application (Option B) where a user can upload an Excel sheet or CSV of family records, search and select two people, and immediately see:
1. A concise, accurate kinship badge (e.g., "Brother", "Maternal Uncle", "Second Cousin").
2. A step-by-step explanatory path in plain English.
3. A clean, interactive 2D hierarchical focused path tree showing the ancestors connecting the two individuals up to their Lowest Common Ancestor (LCA).

---

## 2. Goals, non-goals, and anti-goals

### Goals
- **Dual format ingestion:** Parse both wide multi-column genealogy exports and minimal 6-column CSV/XLSX spreadsheets via drag-and-drop.
- **SQLite persistence:** Store people, parentage edges, and normalized partnerships in SQLite.
- **Searchable autocomplete:** Two dropdown inputs (Person 1, Person 2) with instant search showing name, birth year, and parents to eliminate duplicate-name confusion.
- **LCA kinship engine:** Determine exact genealogical kinship using Lowest Common Ancestor coordinates $(d_1, d_2)$ and bloodline priority, rather than unweighted graph hop counts.
- **2D hierarchical visual tree:** Display the connecting lineage as a vertical family tree with shared ancestors at the top and Person A / Person B highlighted at the bottom.
- **Pre-seeded sample dataset:** Bootstrapped with a 13-person fictional sample tree (`P01` through `P13`) so the application works out of the box without exposing private family records.

### Non-goals
- **AI/ML face recognition:** Excluded to keep the system simple and focused.
- **Multi-tenant authentication:** Not needed for local desktop usage.
- **Interactive in-browser node editing:** Tree modifications are performed via Excel/CSV re-upload.

### Anti-goals
- **Cluttered full-tree spaghetti diagrams:** Never overwhelm the screen with unrelated nodes when comparing two people.
- **Unreliable heuristic kinship naming:** Never guess cousin degrees from raw hop counts.

---

## 3. Architecture and data model

### Database schema (SQLite)
```sql
CREATE TABLE IF NOT EXISTS people (
  id TEXT PRIMARY KEY,
  full_name TEXT NOT NULL,
  gender TEXT NOT NULL DEFAULT '',
  birth_year INTEGER,
  father_id TEXT,
  mother_id TEXT,
  notes TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS partnerships (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  person1_id TEXT NOT NULL,
  person2_id TEXT NOT NULL,
  partnership_type TEXT NOT NULL DEFAULT 'Partner'
);

CREATE INDEX IF NOT EXISTS idx_people_father ON people(father_id);
CREATE INDEX IF NOT EXISTS idx_people_mother ON people(mother_id);
CREATE INDEX IF NOT EXISTS idx_people_name ON people(full_name);
```

### Ingestion and upload lifecycle
- `POST /api/upload`: Transactional atomic replace (`BEGIN; DELETE FROM partnerships; DELETE FROM people; ... COMMIT;`). Uploading a new spreadsheet cleanly replaces the active family tree so datasets never contaminate each other.
- `POST /api/reset-sample`: Restores the pre-seeded 13-person fictional sample dataset at any time.

---

## 4. Kinship engine specification

### Lowest Common Ancestor (LCA) coordinates
To distinguish between relationships with identical graph hop counts (e.g., Great-Uncle vs. Second Cousin vs. First Cousin Once Removed), the engine computes the generational distance $(d_1, d_2)$ from the Lowest Common Ancestor:
- $d_1$: Generation steps from Person 1 up to LCA.
- $d_2$: Generation steps from Person 2 up to LCA.

| $(d_1, d_2)$ | Male relative (Person 2) | Female relative (Person 2) |
|---|---|---|
| $(0, 1)$ | Son | Daughter |
| $(1, 0)$ | Father | Mother |
| $(0, 2)$ | Grandson | Granddaughter |
| $(2, 0)$ | Grandfather | Grandmother |
| $(1, 1)$ | Brother | Sister |
| $(1, 2)$ | Nephew | Niece |
| $(2, 1)$ | Uncle (Paternal / Maternal) | Aunt (Paternal / Maternal) |
| $(2, 2)$ | First Cousin | First Cousin |
| $(2, 3)$ | First Cousin Once Removed | First Cousin Once Removed |
| $(3, 2)$ | First Cousin Once Removed | First Cousin Once Removed |
| $(3, 1)$ | Great-Uncle | Great-Aunt |
| $(3, 3)$ | Second Cousin | Second Cousin |

### Affinal and spouse rules
- If Person 1 is spouse of Person 2: `Husband` or `Wife`.
- If path traverses a partner link: classified symmetrically as in-law (`Father-in-law`, `Brother-in-law`, etc.) or `<KinshipTerm> (by marriage)`.
- Bloodline priority: If both consanguineous bloodline and in-law paths exist, bloodline takes precedence.

---

## 5. API endpoints

- `GET /api/people`: Search and autocomplete payload:
  ```json
  [
    {
      "id": "P12",
      "name": "Noah Miller",
      "gender": "Male",
      "birthYear": 2004,
      "fatherName": "Thomas Miller",
      "motherName": "Laura Vance"
    }
  ]
  ```
- `GET /api/relationship?from=<id>&to=<id>`:
  ```json
  {
    "from": { "id": "P12", "name": "Noah Miller" },
    "to": { "id": "P09", "name": "Maya Vance" },
    "relationshipLabel": "Second Cousin",
    "description": "Noah Miller's mother is Laura Vance, whose father is George Vance, whose brother is Edward Vance, whose son is David Vance, whose daughter is Maya Vance.",
    "lca": { "id": "P01", "name": "Arthur Vance" },
    "treeNodes": [
      { "id": "P01", "name": "Arthur Vance", "generation": 0, "role": "ancestor" },
      { "id": "P05", "name": "George Vance", "generation": 1, "role": "lineage" },
      { "id": "P03", "name": "Edward Vance", "generation": 1, "role": "lineage" },
      { "id": "P07", "name": "Laura Vance", "generation": 2, "role": "lineage" },
      { "id": "P06", "name": "David Vance", "generation": 2, "role": "lineage" },
      { "id": "P12", "name": "Noah Miller", "generation": 3, "role": "target_a" },
      { "id": "P09", "name": "Maya Vance", "generation": 3, "role": "target_b" }
    ],
    "treeEdges": [
      { "from": "P01", "to": "P05", "type": "child" },
      { "from": "P01", "to": "P03", "type": "child" },
      { "from": "P05", "to": "P07", "type": "child" },
      { "from": "P03", "to": "P06", "type": "child" },
      { "from": "P07", "to": "P12", "type": "child" },
      { "from": "P06", "to": "P09", "type": "child" }
    ]
  }
  ```

---

## 6. Frontend UI layout
1. **Top nav:** Project title (`Famree`), active dataset indicator, and `Upload Excel / CSV` button.
2. **Selector panel:** Two side-by-side search boxes for Person 1 and Person 2 displaying `Full Name (b. YYYY • s/o Father, d/o Mother)`, plus `Swap` and `Find Relationship` buttons.
3. **Result view:** Bold kinship tag, plain English lineage description, and focused 2D SVG diagram with ancestor peak at the top and Person 1 and Person 2 highlighted.
