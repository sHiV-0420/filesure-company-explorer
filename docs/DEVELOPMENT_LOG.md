# Development log

## 2026-12-28 — Phase 1 foundation

### Dataset inspection

Inspected `companies.csv` using Python's standard `csv` module. It has 600 data rows and these columns, in order: `company_number`, `name`, `old_name`, `state`, `incorporated`, `status`, `paid_up_capital_inr`.

- Missing values: 510 in `old_name`; zero in every other column.
- Company numbers: 600 unique values, no duplicates.
- Repeated company names: 132 distinct name values repeat. Records are retained as-is; duplicate names are expected and valid.
- States: Uttar Pradesh 70, Rajasthan 65, Tamil Nadu 52, West Bengal 57, Karnataka 62, Telangana 45, Maharashtra 60, Kerala 52, Gujarat 67, Delhi 70.
- Statuses: Active 339, Amalgamated 91, Strike Off 85, Under Liquidation 85.

### Implementation decisions

- Kept the original root CSV and copied it to `public/data/companies.csv` so Vite can serve the dataset as a static asset. No backend is needed.
- Normalized CSV headers to a `Company` interface with camelCase fields. Company number remains a string; state and status use unions based on the observed dataset; paid-up capital becomes a finite non-negative number; blank former names become `null`.
- Validate the CSV header and required fields, valid calendar dates, known state/status values, capital value, and company-number uniqueness. Repeated company names do not trigger validation failures.
- Added minimal foundation screen only; the search engine and full UI remain Phase 2 work.
- Added Vitest tests for the actual 600-row dataset, missing former names, malformed schema and capital, duplicate company numbers, and repeated names.

### Commands and results

- `python -c "...csv.DictReader..."` — completed; produced the dataset findings above.
- `node --version` — v26.14.0.
- `npm.cmd --version` — 11.21.3.
- `npm.cmd create vite@latest . -- --template react-ts` — failed before scaffolding because the environment denied access to `https://registry.npmjs.org/create-vite` (`EACCES`). The project files were then authored directly.
- `npm.cmd install --ignore-scripts --no-audit --no-fund --offline` — failed with `ENOTCACHED`; required packages are absent from the local npm cache.
- `npm.cmd test` — unable to start because `vitest` is not installed.
- `npm.cmd run build` — unable to start because `tsc` is not installed.
- `npm.cmd run dev -- --host 127.0.0.1` — unable to start because `vite` is not installed.
- Python consistency check — passed: 600 rows, 132 repeated-name groups, identical source/public CSV copies, valid package JSON.
- Build, dev server and Vitest results are not verified: dependencies could not be fetched in this restricted environment. No passing test result is claimed.

### Phase 1 closeout note

At the end of Phase 1 in this environment, npm registry access was blocked and installation/runtime verification was pending. The user later reported external PowerShell verification with 185 packages installed, four dataset tests passing, TypeScript compilation successful, production build successful, and the Vite development server running. Phase 2 verification below was run in the resulting installed environment without reinstalling dependencies.

## Phase 2 — Intelligent search engine

### Implementation decisions

- Added a framework-independent `CompanySearchEngine` that precomputes normalized current/former name fields and initializes one Fuse.js index per engine instance.
- Added deterministic company-number, current-name, former-name, prefix, token, and substring tiers, with fuzzy fallback only when deterministic matching finds no result. Ties sort by company number, and result identity stays `companyNumber` so duplicate names remain separate.
- Added legal-form, punctuation, whitespace and case normalization; capped input at 256 characters; skipped fuzzy matching for short, numeric, and truncated queries.
- Added dataset-derived filter options, combined state/status filtering, a filtered browse state, and a filter reset helper.
- Added 43 search behavior tests and a repeatable benchmark alongside the 4 existing data validation tests.

### Verification and discovered issues

- First search test run: 16 failed and 29 passed. Inspection confirmed the CSV also contains an exact former-name match and a related `Manthan Logistics India` record. Assertions were updated to verify the five exact current-name records rank first while retaining relevant secondary matches. Fuse threshold was raised to accept the requested typo, and fuzzy matching was made fallback-only to avoid irrelevant fuzzy additions when deterministic matches exist.
- TypeScript initially flagged an unused helper and an unsupported `FuseResultMatch.score` field. Removed the unused helper and selected the match field without assuming that property.
- A later ranking test initially used a query without an exact former-name candidate; it now uses the real Harbourly current/former-name collision.
- Final `npm.cmd run test`: 3 test files passed; 48 tests passed, 0 failed.
- Final `npm.cmd run build`: passed, including `tsc -b`; Vite 6.4.6 transformed 28 modules and built production assets successfully.
- `npm.cmd exec -- tsc -b --pretty false`: passed with no diagnostics.
- Final performance test: 600 records, one index build at 2.49 ms; 120 representative searches in 158.51 ms total, 1.321 ms average. This is a local test-run measurement.

Further details are in `docs/SEARCH_ARCHITECTURE.md` and `docs/SEARCH_TEST_REPORT.md`.

## Phase 3 — Responsive UI and search integration

### Implementation decisions

- Replaced the Phase 1 placeholder screen with a responsive search-first explorer while preserving `CompanySearchEngine` and `companies.csv`.
- Added a single app controller and focused reusable components for header/theme/help, search suggestions/recents, filters/sorting, company rows, details drawer, comparison, pagination and toast feedback.
- Search executes against one memoized engine per loaded dataset. Sorting is a display-order step; filter controls call the existing engine. Page resets on search/filter/sort/page-size changes.
- Added local theme and five-item intentional recent-search persistence, safe text-only matching highlights, complete seven-field details/comparison, copy feedback, focus-managed dialogs and reduced-motion styling.
- Captured and visually inspected the nine requested screenshot states in `docs/screenshots/`.

### Issues discovered and corrected

- Node 26's jsdom worker did not supply `window.localStorage`. App storage now addresses `window.localStorage`, and Vitest setup supplies a minimal storage implementation.
- Initial UI tests made assumptions about pagination text node boundaries, duplicate former-name results, suggestion legal form, and dialog accessible naming. Updated checks to use the real dataset and actual accessible UI behavior.
- The first browser capture failed to return to the browse state after clearing a filled search. It now uses the visible Reset search action. Search-state screenshots also blur the input and wait for the suggestion popover to close; comparison selection is cleared before capturing the mobile initial state.
- The installed Playwright browser was Chrome rather than Playwright's bundled Chromium, so the Playwright project now targets the available Chrome channel. The browser test suite passed.

### Final verification

- `npm.cmd run test` — 4 test files, 67 passed, 0 failed. Node emitted an experimental `localStorage` warning during worker startup; the configured jsdom storage used by the app tests worked correctly.
- `npm.cmd run build` — passed; TypeScript build and Vite 6.4.6 production build transformed 1,597 modules.
- `npm.cmd exec -- tsc -b --pretty false` — passed with no diagnostics.
- `npm.cmd run test:e2e -- --reporter=line` — 2 Playwright tests passed in installed Chrome. Responsive test covered 320, 375, 390, 768, 1024, 1440 and 1920 CSS-pixel viewports with no document-level horizontal overflow.

See `docs/UI_DESIGN.md` for design/accessibility decisions and `docs/UI_TEST_REPORT.md` for screenshot inventory and detailed verification.

## Phase 3.5 — Visual refinement after manual screenshot review

The following refinements were requested after manual review of the rendered application. The existing dataset, search engine, ranking, data contracts, component structure, and behaviors were preserved.

### Changes made

- Increased responsive heading, supporting copy, search field, result-name, body, metadata, and control typography; strengthened secondary text contrast and adjusted control focus/hover surfaces.
- Kept the search field aligned with the results container and removed the redundant helper instruction.
- Rebalanced result cards into aligned identity, state/status, incorporation, capital, and action columns; retained a stacked mobile layout. Removed the duplicate status badge from each card so the state/status column is the single status display.
- Replaced the browsing count badge with a dynamic “companies across states” summary and added dynamic exact, former-name, related, and fuzzy result breakdowns, without changing ranking.
- Kept fuzzy result names unhighlighted, improved deterministic match highlight treatment, and selected Ctrl+K or Command+K based on platform.
- Improved filter labels and drawer field typography/spacing. The drawer still shows all seven dataset fields.
- Re-captured screenshots at 375, 768, 1440, and 1920 CSS pixels in both themes, as well as the requested interaction states. Screenshot review caught duplicate status display in cards; the repeated badge was removed and screenshots regenerated.

### Verification

- `npm.cmd run test`: 4 files passed, 68 tests passed, 0 failed (including all prior tests and one platform shortcut test).
- `npm.cmd run build`: passed; TypeScript build and Vite 6.4.6 production build completed (1,597 modules; CSS 39.42 kB, JS 317.03 kB before gzip).
- `npm.cmd exec -- tsc -b --pretty false`: passed with no diagnostics.
- `npm.cmd run test:e2e -- --reporter=line`: 2 Playwright tests passed in installed Chrome. Responsive checks covered 320, 375, 390, 768, 1024, 1440, and 1920 CSS pixels in light and dark themes without document-level horizontal overflow.
- Search benchmark observed in the test run: 600 records, index build 2.64 ms, 120 searches 170.74 ms total / 1.423 ms average. This is a local benchmark observation, not a performance guarantee.
- Vitest emitted Node's experimental localStorage warning at worker startup; it did not affect test results.

Updated screenshots are in `docs/screenshots/`, including the named nine UI states and `refinement-{375,768,1440,1920}-{light,dark}.png` responsive/theme captures.
- Modal screenshot capture initially used full-page mode, leaving the fixed drawer/dialog backdrop only over the viewport portion of a taller image. Captures now wait for CSS animations and use viewport-sized images for the drawer and comparison dialog; regenerated captures show these overlays cleanly.

## Phase 4 — Independent QA and regression audit

- Independently inspected the CSV with Python's standard `csv` module: 600 rows, 600 unique company numbers, 424 distinct current names, 132 repeated-name groups spanning 308 records, 90 former names, and no missing required fields. Dates and capital values were valid; full distributions are in `docs/QA_TEST_REPORT.md`.
- Added exhaustive independent-set checks for all 600 registration numbers and current-name cohorts, every former-name row, all 132 repeated-name groups, and all 40 state/status pairs. Added all sorting modes, pagination traversal, details and comparison source values, storage failure, recent-search, theme-refresh, focus, clipboard, and edge-query regression checks.
- Corrected FS-QA-001: symbols-only queries had normalized to empty and opened the 600-record browse state. Non-empty symbol-only queries now return an empty non-browse result while empty/whitespace still browse.
- Corrected FS-QA-002: Chrome's implicit `/favicon.ico` request returned 404. Added and linked `public/favicon.svg`; Playwright now collects console errors and failed HTTP responses.
- Final `npm.cmd run test`: 5 files, 94 passed, 0 failed. Final `npx.cmd playwright test`: 6 passed in installed Chrome. The browser suite checks requested viewport widths in both themes, portrait/landscape, every record exactly once for page sizes 10/25/50, two time zones, mobile comparison, refresh persistence, and console/request errors.
- Final `npm.cmd run build`: passed (Vite 6.4.6; JS 317.13 kB, 99.59 kB gzip; CSS 39.72 kB, 8.76 kB gzip). `npm.cmd exec -- tsc -b --pretty false`: no diagnostics.
- Vite Preview on port 4174 returned 200 for page, dataset, and favicon. Chrome rendered 10 initial records with no page exceptions. Development server remains at port 5173.
- Final local benchmark: CSV parse 4.00 ms, index build 2.61 ms, exact registration search 0.449 ms average, typo query 3.958 ms, combined filter 0.012 ms, mixed query average 1.742 ms over 120 operations.
- Node emitted its experimental localStorage warning in Vitest workers. A restricted-storage UI test passed; the warning is runtime/environment behavior and did not require an application change.
- Firefox/WebKit, physical Safari/device, assistive technology, and true 200% browser zoom were not available and are not claimed. See `docs/QA_TEST_REPORT.md`, `docs/BUG_REPORT.md`, `docs/REGRESSION_REPORT.md`, and `docs/ACCESSIBILITY_REPORT.md` for detailed evidence and limits.

## Independent final engineering and product audit

- Recorded independent findings before audit-driven source and packaging changes in `docs/FINAL_INDEPENDENT_AUDIT.md`.
- Reproduced a fuzzy explanation defect: a typo in a current or former name could be attributed to the other field when Fuse returned incidental spans for both. Changed field attribution to compare Fuse span coverage and added regression assertions for one typo in each field. Deterministic/fuzzy ranking and the configured threshold remain unchanged.
- Added an exhaustive normalized current/former collision check: 49 distinct name values collide across the two fields, and every corresponding current/former record remains at its correct tier.
- Trialled a stricter Fuse threshold after the generated typo benchmark showed noisy top-ten candidates. The stricter threshold failed the required `Manthn Logistcs` recovery, so it was reverted; the measured recall/noise trade-off is documented instead of weakening the typo assertion.
- Added `.gitignore` rules for build/test outputs, local environment files, and npm logs. Updated the root and folder READMEs because `ai-chats` held only a generic instruction README, not conversation records; owner-provided original conversations have not been supplied.
- Re-ran `npm.cmd run test`: 5 files, 97 passed, 0 failed. Re-ran `npm.cmd run build` and explicit TypeScript verification successfully. `npx.cmd playwright test` passed 6 installed-Chrome cases. Production Vite Preview served the page and CSV with HTTP 200 and no page exceptions.
- A clean-copy `npm.cmd ci` installed 185 packages and a clean-copy production build passed. The first attempt in the machine Temp path was blocked by the workspace boundary; a disposable copy inside the authorized workspace was used and then removed. Existing project `node_modules` was left intact.
- Firefox and WebKit Playwright executables are absent. No real Safari, physical device, assistive-technology, or actual 200% zoom result is claimed. Node 26's experimental localStorage worker warning remains an environment warning; app storage-failure tests pass.
- The directory has no Git worktree or remote. `.gitignore` is in place, but GitHub history/remote/staging and public dataset publication rights remain owner checks. Vercel was not deployed; root-path static build and preview behavior passed locally.
- TypeScript initially rejected a possibly absent Fuse match value during field-coverage calculation. The denominator now uses a null-safe value length; the full regression suite, production build, and explicit TypeScript check passed after the correction.

## Company Explorer redesign

The revised React UI brings in the illustrated skyline, locally bundled DM Sans, a responsive grid, a compact list and saved companies. The search implementation and both CSV copies are unchanged. Bookmarks use company numbers. The Saved view uses the same engine on the saved subset.

### Verification and corrections

- Installed locked dependencies with npm ci and built with npm run build. TypeScript and Vite passed.
- The original CPU-heavy typo sweep tied up the Vitest worker. It now yields every 32 names and allows up to three minutes for all 1,808 mutations. No sample or assertion was removed. All 99 tests passed with npm test -- --maxWorkers=2 --minWorkers=1.
- A first pagination run timed out and reported a repeated record. The test now waits for each page number and has a 150-second allowance. Page changes scroll immediately to the results. The rerun reached all 600 distinct registrations at 10, 25 and 50 rows per page.
- Escape could clear a native search field in Chromium. The shortcut now prevents the native clearing action. The 32 UI tests were rerun after this change. The browser test asserts the typed query survives. An ambiguous Explore button locator was also made exact.
- All seven Playwright tests passed against the production preview in headless Chromium 143 on Linux with a temporary browser-path override and a 90-second general test allowance. The project's installed-Chrome configuration remains unchanged. Desktop and mobile layouts were checked at simulated viewport sizes, not on physical devices. No Firefox, Safari or screen-reader run was performed.
- An offline HTML copy of the production bundle was checked separately for saved companies, list view, theme switching, typo recovery and comparison. Its inline assets and CSV allow local review without a server. The regular source continues to load the CSV through Vite.
