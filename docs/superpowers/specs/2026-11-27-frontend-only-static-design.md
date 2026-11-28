# Frontend-only static architecture design

## Intent and constraints
- Convert Famree from an Express + `node:sqlite` server app into a 100% client-side static web application deployable on free static hosts (Cloudflare Pages, Netlify, Vercel, GitHub Pages).
- Uploaded CSV/Excel spreadsheets live strictly in memory for the current page session (no `localStorage`, `sessionStorage`, `IndexedDB`, or backend storage). Refreshing or reopening the page discards any upload and starts fresh with the 13-person fictional sample dataset (`P01`–`P13`).
- Facial recognition is explicitly out of scope.

## Approach
Move spreadsheet parsing, sample data, and the LCA/affinal kinship engine directly into `public/` as native browser ES modules backed by an in-memory store (`createFamilyStore`), importing a vendored SheetJS ES module (`public/vendor/xlsx.mjs`). Remove Express, Multer, and SQLite backend code so there are no `/api/*` network calls or dual server/client code paths.

## Data flow
1. On page load, `public/app.js` creates a fresh `createFamilyStore()` preloaded in memory with `SAMPLE_FAMILY` and computes `P12` → `P09`.
2. Selecting or dropping a `.csv`, `.xlsx`, or `.xls` file (max 5 MB) reads `await file.arrayBuffer()`, runs `parseSpreadsheet(bytes)` via `public/parser.js`, and atomically replaces the store's in-memory `peopleMap` and `partnerships` (leaving prior state intact if validation fails).
3. `Reset Sample` reloads `SAMPLE_FAMILY` into the active store; reloading the browser page recreates a fresh JS runtime starting from `SAMPLE_FAMILY`.
