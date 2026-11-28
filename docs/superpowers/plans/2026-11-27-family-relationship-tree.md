# Family relationship and tree visualizer implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a full-stack web application that reads family CSV or Excel spreadsheets into SQLite, computes accurate genealogical relationships between any two people, and renders a focused 2D lineage tree.

**Architecture:** A single Node.js and Express backend serves both a REST API backed by built-in `node:sqlite` and a static ES module frontend. Uploaded `.csv` and `.xlsx` files are parsed through SheetJS (`xlsx`), validated in memory before atomically replacing database records, and queried via a Lowest Common Ancestor (LCA) and affinal BFS kinship engine.

**Tech Stack:** Node.js v26 (`node:sqlite`, `node:test`, `node:assert/strict`), Express, Multer, SheetJS (`xlsx`), vanilla HTML, CSS, and ES modules with SVG tree rendering.

**Spec:** [2026-11-27-family-relationship-tree-design.md](file:///c:/Users/Machiavelli/Desktop/AKIL/project/famree/docs/superpowers/specs/2026-11-27-family-relationship-tree-design.md)

## Global constraints

- Runtime is Windows with Node.js `v26.13.0` and `npm.cmd` `11.20.0`; Python is unavailable.
- Database uses built-in `node:sqlite` (`DatabaseSync`) with normalized `people` and `partnerships` tables.
- Spreadsheet parser must support both wide multi-column genealogy exports and 6-column minimal test files.
- Uploading a file replaces the active dataset atomically only after parsing succeeds; `POST /api/reset-sample` restores the default fictional sample dataset.
- Kinship classification uses LCA generational distances $(d_1, d_2)$ with bloodline precedence over marriage links.
- Private user spreadsheets remain untracked on disk (gitignored); tracked code, tests, and documentation use fictional sample fixtures only.
- No AI or ML image recognition features.
- Keep code plain, direct, and minimal without redundant abstractions or filler.

## Review focus

1. Disconnected individuals with no path return `"Not connected"` cleanly in the API and a clear message in the UI instead of an empty SVG or server error.
2. Genealogy rows with missing `Full name` (such as ID-only partner stubs) fall back to given name or `ID` so autocomplete search never fails on null strings.
3. Cousin marriages and overlapping family branches terminate cleanly without cycles and prefer biological bloodline paths over longer or affinal detours.
4. Selecting the same person in both inputs returns `"Self"` and renders a single highlighted node.
5. Invalid, empty, or column-missing file uploads return HTTP 400 with a specific error message before modifying existing SQLite tables.

---

### Task 1: Project initialization, SQLite schema, and fictional seed data

**Files:**
- Create: `package.json`
- Create: `src/db.js`
- Create: `src/seed.js`
- Test: `test/db.test.js`

**Interfaces:**
- Produces in `src/db.js`:
  - `initDb(dbPath: string) -> DatabaseSync`
  - `replaceFamily(db: DatabaseSync, data: { people: PersonRecord[], partnerships: PartnershipRecord[] }) -> { count: number }`
  - `getPeople(db: DatabaseSync) -> Array<{ id, name, gender, birthYear, fatherId, motherId, fatherName, motherName }>`
  - `getGraphData(db: DatabaseSync) -> { peopleMap: Map<string, PersonRecord>, partnerships: PartnershipRecord[] }`
- Produces in `src/seed.js`:
  - `SAMPLE_FAMILY: { people: PersonRecord[], partnerships: PartnershipRecord[] }`
  - `seedSampleFamily(db: DatabaseSync) -> { count: number }`

- [ ] **Step 1: Initialize `package.json` and install dependencies**

Create `package.json` with `"type": "module"`, scripts `"start": "node src/server.js"` and `"test": "node --test test/*.test.js"`, and install `express`, `multer`, `xlsx` using `npm.cmd install`.

- [ ] **Step 2: Write failing tests in `test/db.test.js` using fictional `P01`-`P13` records**

- [ ] **Step 3: Run `node --test test/db.test.js` to confirm failure**

- [ ] **Step 4: Implement `src/db.js` and `src/seed.js` (13 fictional members `P01`-`P13`)**

- [ ] **Step 5: Verify `node --test test/db.test.js` passes and commit**

---

### Task 2: Spreadsheet parser for CSV and Excel files

**Files:**
- Create: `src/parser.js`
- Test: `test/parser.test.js`

- [ ] **Step 1: Write failing tests in `test/parser.test.js` using synthetic minimal, multi-column, blank-name, and xlsx fixtures**

- [ ] **Step 2: Run `node --test test/parser.test.js` to confirm failure**

- [ ] **Step 3: Implement `parseSpreadsheet(buffer)` in `src/parser.js`**

- [ ] **Step 4: Verify `node --test test/parser.test.js` passes and commit**

---

### Task 3: LCA kinship classification and focused tree builder

**Files:**
- Create: `src/kinship.js`
- Test: `test/kinship.test.js`

- [ ] **Step 1: Write failing tests in `test/kinship.test.js` covering self, parent/child, sibling, second cousin, first cousin once removed, great-uncle, symmetric affinal links, disconnected nodes, and consanguinity precedence**

- [ ] **Step 2: Run `node --test test/kinship.test.js` to confirm failure**

- [ ] **Step 3: Implement `findRelationship(graphData, fromId, toId)` in `src/kinship.js`**

- [ ] **Step 4: Verify `node --test test/kinship.test.js` passes and commit**

---

### Task 4: Express REST API and integration tests

**Files:**
- Create: `src/server.js`
- Test: `test/api.test.js`

- [ ] **Step 1: Write failing tests in `test/api.test.js` for `/api/people`, `/api/relationship`, `/api/upload`, and `/api/reset-sample`**

- [ ] **Step 2: Run `node --test test/api.test.js` to confirm failure**

- [ ] **Step 3: Implement `src/server.js`**

- [ ] **Step 4: Verify `node --test test/api.test.js` passes and commit**

---

### Task 5: Frontend UI, searchable dropdowns, and focused SVG tree renderer

**Files:**
- Create: `public/index.html`, `public/styles.css`, `public/api.js`, `public/autocomplete.js`, `public/tree-view.js`, `public/app.js`
- Test: `test/client-api.test.js`

- [ ] **Step 1: Implement `public/` files and `fetchJson` error handling with tests in `test/client-api.test.js`**

- [ ] **Step 2: Run `npm.cmd test` to confirm all tests pass and commit**
