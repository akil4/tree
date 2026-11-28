# Frontend-Only Static Famree Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Convert Famree into a self-contained static frontend in `public/` where spreadsheet uploads stay in memory only and reset to the 13-person sample dataset on page refresh.

**Architecture:** Replace `/api/*` endpoints and SQLite (`src/server.js`, `src/db.js`) with browser ES modules in `public/` (`vendor/xlsx.mjs`, `parser.js`, `kinship.js`, `seed.js`, `family-store.js`) wired into `public/app.js`. Remove `express` and `multer` server runtime dependencies and provide a tiny zero-dependency static file preview script (`scripts/preview.js`) for local testing.

**Tech Stack:** Vanilla ES Modules, SVG, SheetJS (`xlsx.mjs`), Node.js `node:test` + `node:assert/strict` (unit tests).

**Spec:** [2026-11-27-frontend-only-static-design.md](file:///c:/Users/Machiavelli/Desktop/AKIL/project/famree/docs/superpowers/specs/2026-11-27-frontend-only-static-design.md)

## Global Constraints
- Pure static files in `public/` with relative ES module imports (zero bundler, zero CDN runtime dependency, zero `/api/*` requests).
- No `localStorage`, `sessionStorage`, or `IndexedDB`; refreshing the page resets to the 13-person `SAMPLE_FAMILY`.
- Keep all spreadsheet alias rules, partner deduplication, LCA bloodline priority, and affinal classification identical.

## Review Focus
1. Oversized (> 5 MB) or invalid CSV/XLSX uploads throw clear errors without corrupting the currently loaded family dataset.
2. Both browser `ArrayBuffer` / `Uint8Array` and Node `Buffer` inputs work identically in `parseSpreadsheet`.
3. Selecting an unknown or missing person ID throws a clear error in `findRelationship`.
4. `getPeople()` returns people sorted case-insensitively with resolved `fatherName` and `motherName` even when parent IDs appear after child rows or are missing.
5. Relative asset URLs in `public/index.html` work both at `/` and subpath deployments.

---

### Task 1: Vendor SheetJS ESM module and port `parser.js`, `seed.js`, and `kinship.js` to `public/`

**Files:**
- Create: `public/vendor/xlsx.mjs` (copied from `node_modules/xlsx/xlsx.mjs`)
- Create: `public/parser.js`
- Create: `public/seed.js`
- Create: `public/kinship.js`
- Modify: `test/parser.test.js`, `test/kinship.test.js`

- [ ] **Step 1: Update `test/parser.test.js` and `test/kinship.test.js` to target `../public/parser.js` and `../public/kinship.js`, adding `ArrayBuffer` / 5 MB limit test cases**
- [ ] **Step 2: Run `node --test test/parser.test.js test/kinship.test.js` and confirm failure (modules do not exist yet)**
- [ ] **Step 3: Copy `node_modules/xlsx/xlsx.mjs` to `public/vendor/xlsx.mjs` and implement `public/parser.js` (using `{ type: 'array', raw: true }`), `public/seed.js`, and `public/kinship.js`**
- [ ] **Step 4: Run `node --test test/parser.test.js test/kinship.test.js` and confirm pass**

---

### Task 2: Build in-memory `public/family-store.js`

**Files:**
- Create: `test/family-store.test.js`
- Create: `public/family-store.js`

- [ ] **Step 1: Write failing tests in `test/family-store.test.js` covering:**
  - Fresh `createFamilyStore()` starts with 13 `SAMPLE_FAMILY` people sorted case-insensitively with resolved `fatherName` / `motherName`.
  - `loadSpreadsheetBytes(bytes)` replaces people & partnerships from valid CSV/XLSX `ArrayBuffer`, and failed uploads leave prior people intact.
  - `findRelationship(fromId, toId)` returns expected kinship results and throws on missing/unknown IDs.
  - `resetSample()` restores `SAMPLE_FAMILY`, and creating a new store (page reload semantics) always starts fresh at 13 people without shared persistence.
- [ ] **Step 2: Run `node --test test/family-store.test.js` and confirm failure**
- [ ] **Step 3: Implement `createFamilyStore()` in `public/family-store.js`**
- [ ] **Step 4: Run `node --test test/family-store.test.js` and confirm pass**

---

### Task 3: Wire `public/app.js` to `family-store.js` and remove backend server/DB artifacts

**Files:**
- Modify: `public/app.js`
- Modify: `package.json`
- Modify: `README.md`
- Create: `scripts/preview.js` (local-only static server for `public/` with zero npm dependencies)
- Delete: `public/api.js`, `src/server.js`, `src/db.js`, `src/parser.js`, `src/kinship.js`, `src/seed.js`, `test/api.test.js`, `test/client-api.test.js`, `test/db.test.js`

- [ ] **Step 1: Update `public/app.js` to use `createFamilyStore()` directly for initial load, `handleFileUpload(file)` via `file.arrayBuffer()`, `resetBtn`, and `lookupRelationship()`**
- [ ] **Step 2: Remove obsolete backend/DB/API files and update `package.json` (`express` and `multer` removed, `"start": "node scripts/preview.js"`) and `README.md`**
- [ ] **Step 3: Run full `npm.cmd test` and live static browser verification (initial sample, CSV upload, refresh reset)**
