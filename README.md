# Famree

Famree is a static frontend web app that parses family spreadsheets in your browser, finds the genealogical relationship between two people, and draws a focused 2D lineage tree.

Uploaded spreadsheets stay in browser memory for the current tab session. If you refresh the page, the browser clears any uploaded data and restarts with the 13-person sample dataset.

## Requirements and local preview

The app in `public/` runs as static files with no backend server, no database, and no npm runtime dependencies. You need Node.js only to run the unit tests or the local static preview server.

Start the local static preview server on Windows PowerShell:

```powershell
npm.cmd start
```

The preview server serves `public/` at `http://localhost:3000`. Set the `PORT` environment variable to change the port, or serve `public/` with any static HTTP server.

Run the 23 unit tests:

```powershell
npm.cmd test
```

## Free static hosting

Deploy the `public/` folder with no build step.

- **Cloudflare Pages, Netlify, and Vercel.** Set the publish or output directory to `public` and leave the build command empty.
- **GitHub Pages.** The workflow in `.github/workflows/pages.yml` runs `npm test` and deploys `public/` automatically on pushes to `main`. Enable it in repository **Settings > Pages > Build and deployment > Source: GitHub Actions**.

## Modules

- `public/index.html` and `public/styles.css`. Render the page layout, file upload controls, warning banner, **Reset Sample** button, person selectors, and SVG tree container.
- `public/app.js`. Wires the UI controls to `createFamilyStore()`.
- `public/vendor/xlsx.mjs` and `public/vendor/cpexcel.full.mjs`. Bundle SheetJS ES module version 0.20.3 with full codepage tables to parse `.csv`, `.xlsx`, and `.xls` files in the browser.
- `public/parser.js`. Reads `ArrayBuffer` or `Uint8Array` input up to 5 MB and 20,000 data rows with UTF-8 codepage support, normalizes headers and `GENDER` values, deduplicates partner pairs, and runs `validateFamily` to detect cycles, parent birth-order errors, and missing links before replacing state.
- `public/kinship.js`. Exports `GENDER` and runs upward breadth-first search from both people to find their Lowest Common Ancestor plus shortest-path mixed-edge search, returning whichever relationship is nearest in hops and noting secondary blood links when a shorter marriage path wins.
- `public/family-store.js`. Holds the active `peopleMap` and `partnerships` in memory, initialized with the deeply frozen `SAMPLE_FAMILY` from `public/seed.js`, and restores `initialData` on `resetSample()`.
- `public/autocomplete.js` and `public/tree-view.js`. Render searchable person dropdowns and the generation-tiered SVG lineage tree with adjacent partner grouping and role headers.
- `scripts/preview.js`. Serves `public/` over HTTP for local development preview only. Production static hosts do not run this file.

## Input format

Upload `.csv`, `.xlsx`, and `.xls` files up to 5 MB and 20,000 data rows with the **Upload Excel / CSV** button or by dragging a file onto the button. The parser scans workbook sheets and selects the first sheet that contains an `ID` column.

Both minimal 6-column sheets and wide genealogy exports work. The parser ignores unrecognized columns and matches headers case-insensitively after collapsing spaces, underscores, and hyphens.

## Expected attributes

The spreadsheet must contain an `ID` or `Person ID` column and at least one row with a non-empty ID. If the `ID` column is missing or empty, validation fails and the active dataset stays unchanged. Blank IDs, duplicate IDs, self-parents, parent-lineage cycles, parents not older than their children, and missing parent or partner IDs appear in the warning banner after import.

| Attribute | Required | Accepted header aliases | Parsing and fallback behavior |
|---|---|---|---|
| Person ID | Yes | `ID`, `Person ID` | Trims the string key. The parser skips rows with a blank ID and warns. |
| Full name | Recommended | `Full name`, `FullName`, `Name` | Uses `Given names now` plus `Surname now` when `Full name` is empty, then falls back to `Unknown (<ID>)`. |
| Given name | Optional | `Given names now`, `Given name`, `First name`, `FirstName` | The parser reads this only when `Full name` is empty. |
| Surname | Optional | `Surname now`, `Surname`, `Last name`, `LastName` | The parser reads this only when `Full name` is empty. |
| Gender | Optional | `Gender`, `Sex` | Normalizes `m`, `male`, `man`, `boy` to `Male` and `f`, `female`, `woman`, `girl` to `Female`. Other values produce neutral terms such as `Parent`, `Sibling`, `Child`, or `Aunt/Uncle`. |
| Birth year | Optional | `Birth year`, `BirthYear`, `YOB` | Extracts a 4-digit year from `1000` through `2099` or stores `null`. |
| Father ID | Optional | `Father ID`, `FatherID` | References a parent `ID` or `null`. Child rows can appear before parent rows. |
| Mother ID | Optional | `Mother ID`, `MotherID` | References a parent `ID` or `null`. |
| Partner IDs | Optional | `Partner ID`, `PartnerID`, `Spouse ID`, `Spouse IDs` | Splits values on whitespace, commas, or semicolons, then sorts and deduplicates undirected links. |
| Extra partners | Optional | `Extra partner IDs` | Splits values on whitespace, commas, or semicolons and merges them with `Partner ID`. |
| Partnership type | Optional | `Partnership type` | Defaults to `Partner`. |
| Notes | Optional | `Bio notes`, `Notes` | Stores text on the in-memory person record. |

The parser ignores `Ex-partner IDs`, `Second mother ID`, and `Second father ID` columns.

Minimal CSV example:

```csv
ID,Full name,Gender,Birth year,Father ID,Mother ID,Partner ID
P01,Arthur Vance,Male,1910,,,P02
P02,Clara Vance,Female,1917,,,P01
P03,Edward Vance,Male,1940,P01,P02,
```

## Kinship rules

- **Same person.** Selecting the same ID for both inputs returns `Self` with one `target_a` node and no edges.
- **Bloodline match.** Distance pairs `(d1, d2)` from the Lowest Common Ancestor map to direct ancestors and descendants such as `Father`, `Mother`, `Son`, `Daughter`, `Paternal Grandfather`, `Maternal Great-Grandmother`, and `Great-Grandson`, siblings `Brother` and `Sister`, collateral relatives such as `Nephew`, `Niece`, `Paternal Uncle`, and `Maternal Great-Aunt`, and cousins from `First Cousin` to `Nth Cousin K Times Removed`. Bloodline paths win when shorter than or equal in hops to any marriage path.
- **Marriage match.** When no common ancestor exists or a path using a partner edge has fewer hops than the bloodline path, shortest-path search returns the nearest match. Direct partners return `Husband`, `Wife`, or `Partner`. Two-hop links return `Father-in-law`, `Mother-in-law`, `Son-in-law`, `Daughter-in-law`, `Stepfather`, `Stepmother`, `Stepson`, or `Stepdaughter`. Three-hop in-law links return `Brother-in-law` or `Sister-in-law`. Paths with one partner link at either end of a bloodline return `<KinshipTerm> (by marriage)`. Deeper mixed paths return `Relative by marriage`. If a shorter marriage path overrides a bloodline connection, the description notes the blood link too.
- **Disconnected people.** When no path exists, the engine returns `Not connected` with both nodes at generation `0` and no edges, and the tree displays a dashed `No path` line.
