# Final Independent Engineering and Product Audit

**Verdict: READY WITH DOCUMENTED LIMITATIONS**

The application builds reproducibly from the lockfile, the static production preview serves the page and CSV, the full current test suite passes, and the main product workflows are supported by source inspection, dataset-derived assertions, browser tests, and rendered screenshots. It is suitable as a static internship assessment prototype. A GitHub/Vercel release is not yet a completed repository handoff: this directory has no `.git` worktree or remote, Firefox/WebKit were unavailable, and dataset publication rights and the owner-provided original AI conversations remain outside this code audit. `ai-chats` currently contains only an instruction README, no chat history.

## Executive findings

- Independently counted 600 CSV rows and 600 unique registration numbers. The dataset has 424 distinct current-name values; 132 repeated-name groups contain 308 records. There are 90 former names and 510 blank former-name cells. All seven fields have the expected shape, valid dates, and numeric capital values.
- State distribution: Delhi 70, Gujarat 67, Karnataka 62, Kerala 52, Maharashtra 60, Rajasthan 65, Tamil Nadu 52, Telangana 45, Uttar Pradesh 70, West Bengal 57. Status distribution: Active 339, Amalgamated 91, Strike Off 85, Under Liquidation 85.
- Registration lookup, exact current-name cohorts, former-name discovery, repeated-name preservation, and all 40 state/status combinations passed dataset-backed checks.
- 97 Vitest cases and 6 Playwright cases passed in the final run. The browser project is Chrome-only. Production build, explicit TypeScript verification, clean-copy `npm ci` plus build, and Vite Preview smoke checks passed.
- One user-visible fuzzy explanation bug was confirmed and corrected: a result could be labelled as matching the former name when the current name had the stronger Fuse match. A regression now checks typos in both fields.
- Fuzzy matching remains a documented quality trade-off. On 1,808 generated one-character typo queries, top-result target hit rates were 92.9–96.0%; exact-name-cohort precision among the first ten results was 24.0–31.6%. The latter metric treats every differently named company as irrelevant, including plausible related candidates. This is a synthetic test, not an estimate of real user traffic.

## Requirement traceability

| Requirement | Implementation location | Independent verification | Evidence | Status | Remaining risk |
|---|---|---|---|---|---|
| Current company name search | `src/search/index.ts` (`getNameMatch`, `CompanySearchEngine.search`) | Exhaustive exact-name cohort loop | Every record's independently normalized name cohort was returned; all five Manthan exact names rank ahead of related results | Pass | Current-name matching is ASCII-oriented after NFKD; non-Latin names are not represented by this dataset |
| Former company name search | `src/search/index.ts`; `src/components/CompanyCard.tsx`; `src/components/CompanyDetailsDrawer.tsx` | All 90 former-name rows queried; all normalized current/former collision values checked; browser former-name workflow | Each of the 90 target IDs is discoverable; all 49 normalized collision values retain correct current/former tiers; former names show in cards/details when present | Pass | Typo ranking is weaker for former-name-only evidence because former name has lower Fuse weight |
| Registration number search | `src/search/index.ts` | All 600 IDs searched; UI and production-preview checks | Exact unique record first for all 600; lowercase and partial examples pass | Pass | Internal whitespace in a number query prevents identifier classification; punctuation is normalized |
| Common spelling mistakes | Fuse fallback in `src/search/index.ts` | Four one-character mutation types for 452 normalized values; named typo regressions | 1,808 generated queries; top-1 target hit rates: missing 94.2%, extra 96.0%, swap 92.9%, substitution 94.9% | Pass with limitation | First-page related results can be noisy; some generated typos miss the exact-name cohort |
| Distinguish similar/duplicate names | Company number identity throughout search, React keys, compare state | All 132 repeated-name groups and 308 records in them checked; pagination traversal | No repeated-name record collapsed; all 600 IDs reachable once at each page size | Pass | Users still need state/date/number context to distinguish same-name rows, which is shown in the result layout |
| Filter by state and status | `src/search/index.ts`; `src/components/FilterBar.tsx` | Independent record comparison for 10 states × 4 statuses | All 40 pairs match the expected CSV set; browser controls are labelled | Pass | Loader intentionally allowlists the current dataset values; adding a new state/status requires a code update |
| Empty, invalid, and unrelated searches | `src/search/index.ts`; `src/App.tsx` | Empty, whitespace, punctuation, emoji, numeric, nonsense, and regression cases | Empty/whitespace browses; symbols-only and `xyzabc123`/`zzzzzzzz` return no matches; UI offers reset/spelling guidance | Pass | Search does not provide an explicit “query truncated” notice for inputs over 256 characters |
| Extremely long input | `src/search/index.ts`; search/UI tests | 10,000-character text and repeated numeric input | No crash; query is capped at 256 characters; fuzzy search is skipped for truncated input | Pass | No explicit truncation notice; long UI text display is clipped to a safe summary |
| Desktop and mobile usability | `src/styles.css`, component layout, `tests/e2e/company-explorer.spec.ts` | Chrome width checks in light/dark, portrait/landscape; visual review of generated screenshots | No document horizontal overflow at 320–1920 CSS px; screenshots include mobile, drawer, comparison, empty and theme states | Pass in tested Chrome | No physical device, Firefox, WebKit/Safari, or actual browser zoom session |

## Architecture and source review

- The application is a small Vite React + TypeScript static client. `src/App.tsx` owns loading, engine lifetime, filters, ordering, pagination, theme, history, and selected IDs; presentation is divided among focused components. Search itself has no React dependency.
- `src/data/loadCompanies.ts` uses Papa Parse and validates exact headers, required values, state/status membership, ISO dates, capital numbers, and unique company numbers. `old_name` maps to nullable `oldName`. Names are not deduplicated. The static CSV served from `public/data/companies.csv` is byte-identical to the root `companies.csv` checked during this audit.
- The search engine precomputes normalized names and constructs one Fuse index per engine. Deterministic tiers precede fuzzy fallback. Stable tie ordering uses company number. State/status options come from records, though data validation unions/allowlists are intentionally fixed to this assessment dataset.
- UI sort and pagination are separate from matching; changing search/filter/sort resets the page. Comparison identity and React keys use `companyNumber`. Browser local-storage access is guarded so restricted storage does not prevent app use.
- The seven source fields are the only company facts shown. The details drawer and comparison do not invent company information. Date presentation uses date-only parsing and was checked under two browser time zones.
- Dependencies are limited to React, Fuse.js, Papa Parse, Lucide, and development/build/test tools. Tailwind's Vite plugin is configured, though the current styling primarily lives in `src/styles.css`; this is a minor unused-capability/configuration excess, not a runtime defect. `src/pages` is a documented reserved directory.
- `searchCompanies` is an exported convenience wrapper with no in-repository callers; it is not a runtime defect and remains available as part of the search module's public surface.
- Vite uses root-relative `/data/companies.csv` and favicon paths. Root-hosted GitHub Pages/Vercel-style hosting is compatible; deployments under a nested URL prefix need a configured Vite base and matching asset path strategy.

## Independent search evaluation

Expected IDs were derived from CSV record values, with a separate test-only normalization helper for name cohorts; the production engine was not used to build expected sets. A separate standard-library CSV inspection established the row/schema/distribution baseline. Search accuracy is reported as separate deterministic and fuzzy measures rather than one pooled percentage.

| Deterministic check | Result |
|---|---|
| Exact registration lookup | 600 / 600 intended IDs first; one exact-number result per query; no duplicate result IDs |
| Exact current-name cohort | Every CSV-equivalent current-name ID included; exact matches precede related tiers |
| Former-name discovery | 90 / 90 rows discoverable by exact former name, with `oldName` attribution |
| Current/former collisions | 49 distinct normalized names appear in both columns; each associated current and former record is retained and placed in its correct tier |
| Repeated-name groups | 132 / 132 groups retained; 308 rows across those groups preserved |
| Combined filters | 40 / 40 state/status combinations equal independently filtered rows |
| Nonsense false-positive checks | `xyzabc123` and `zzzzzzzz` returned zero records |

The typo benchmark used 452 distinct normalized current/former values. For each value, it mutated the midpoint of its longest token once by deletion, insertion, adjacent swap, and substitution, producing 1,808 query cases. Query-hit@k means at least one expected CSV ID is among the first k. Precision@10 means exact expected-name-cohort records divided by returned records in the first ten, aggregated per mutation. Duplicate groups count as multiple relevant rows. These values measure this construction only; similar-name results may be useful to a person despite falling outside the exact cohort.

| Mutation | Query hit @1 | Query hit @10 | Exact-cohort precision @10 |
|---|---:|---:|---:|
| Missing letter | 94.2% | 98.5% | 24.0% |
| Extra letter | 96.0% | 98.7% | 28.2% |
| Adjacent transposition | 92.9% | 94.9% | 31.6% |
| Substitution | 94.9% | 98.7% | 26.5% |

The fuzzy fallback is run only if deterministic matching returns no rows. In this synthetic mutation sample, zero expected cohorts were hidden by a weak deterministic match. The required “Manthn Logistcs” query and other explicit examples passed at the configured threshold of 0.5. A trial threshold of 0.4 reduced exact-cohort noise but caused this required typo query to stop recovering the target, so it was reverted. That experiment is recorded as evidence of a recall/noise trade-off, not as an adopted change.

## Test quality and user experience

The suite has meaningful identity and ordering assertions for exact names, registration numbers, duplicates, former names, all filters, all sort modes, pagination, details/comparison values, date rendering, storage failure, keyboard shortcut/suggestion behavior, copy failure, and loading retry. E2E tests exercise screenshots, runtime/request errors, responsive widths/themes, all 600 records through pagination, two time zones, mobile comparison, and persistence.

Coverage has limits. One browser test combines several visual states in a single case, so its pass count does not represent six completely independent user journeys. Unit/UI tests provide deeper checks for some search and control behavior. The generated typo test's expected cohort is strict name equality; it can mark a useful similar-name suggestion as a precision false positive. Automated tests do not replace direct assistive-technology or zoom testing.

Rendered screenshot review found no clipped names or horizontal overflow in the displayed states. Exact-name results visibly separate same-name records with registration number, state, status, date, and capital. The comparison and details views expose all seven dataset values. The no-results state presents spelling, fewer-words, registration-number, and reset guidance.

## Accessibility findings

- Search, filters, comparison selections, copy/detail actions, pagination, dialogs, and theme controls have accessible names or associated labels. Search suggestions use combobox/listbox options and keyboard handling; the count and fuzzy message use live/status semantics.
- Dialogs declare modal semantics, move focus inside, trap Tab at the first/last controls, close on Escape, prevent body scrolling, and restore prior focus. Reduced-motion CSS is present. Text labels accompany status colors.
- Visible focus styles exist. Representative source colors calculate to 4.52:1 for light secondary text on the page, 5.49:1 for light soft text, 7.61:1 for dark secondary text, and 5.70:1 for the primary purple against white. This sampling is not a complete contrast audit of every state or component.
- No axe-core or equivalent automated accessibility suite is installed. No screen-reader, real keyboard-only assistive workflow, physical touch-target measurement, or actual 200% browser zoom session was performed. Do not claim WCAG conformance from these checks.

## Defects and corrections

| ID | Severity | Finding and reproduction | Correction / regression | Status |
|---|---|---|---|---|
| AUD-001 | Medium | Search `Manthan Logitics Private Limited`; the correct record U16488TG1997PTC100685 was returned but explained as a former-name match even though the current name was typoed. A naive first-key preference also mislabelled a former-name typo when Fuse had incidental spans in both fields. | Select the fuzzy field based on relative matched-span coverage, with current-name tie preference. Added regression assertions for both current-name and former-name typo queries. | Fixed; regression passes |
| AUD-002 | Low | No `.gitignore` existed while local `node_modules`, `dist`, and Playwright artifacts were present, risking accidental staging. | Added ignores for generated directories, local env files, and npm logs. | Fixed; source directory still has no Git metadata/remote |
| AUD-003 | Low | README described `ai-chats` as containing conversation notes although it contained only a generic instruction README and no conversation records. | Root and folder READMEs now state that only original owner-provided conversations belong there and that no history is currently present. | Fixed |
| LIMIT-001 | Medium | Fuzzy top-10 exact-cohort precision is low in the synthetic typo set; reducing threshold to 0.4 broke a required typo recovery. | No threshold change adopted; preserved target recall and documented measured trade-off. | Open limitation; re-evaluate with real evaluator queries |

## Repository and deployment readiness

- `package-lock.json` supports deterministic install: a clean copy with all existing dependencies removed completed `npm ci` (185 packages), then `npm run build` passed. A first attempt under the machine Temp path hit a workspace access restriction; repeating under a disposable directory inside the authorized workspace succeeded. The disposable directory was removed afterward; the project's existing `node_modules` was not reinstalled or replaced.
- The main project build passed. Vite Preview returned HTTP 200 for `/` and `/data/companies.csv`; Chrome rendered 10 first-page cards and reported no page exceptions. The Playwright server tests use the configured Vite server; the separate preview smoke used the built `dist` output.
- Production assets from the final build: JS 317.04 kB (99.56 kB gzip), CSS 38.34 kB (8.45 kB gzip). No backend or environment secrets are required. `.gitignore` is now present. The source dataset and its static public copy are duplicated by design for runtime access.
- The folder is not a Git worktree and has no verified GitHub remote or commit history. GitHub handoff cannot be verified until the owner initializes/connects the repository and reviews what will be tracked. `.gitignore` reduces generated-file risk but does not replace that review.
- A targeted scan of tracked-style text/config/data files found no common credential-assignment patterns, private-key headers, or personal machine paths. This is a pattern scan, not a security certification.
- Vercel-style static deployment is technically build-compatible at the origin root; no Vercel-specific configuration is needed for the current single-page root route. No deployment was attempted. Public deployment still depends on confirming permission/provenance for publishing `companies.csv`, choosing the final hosting path, and doing a post-deployment smoke test.
- `ai-chats` exists and currently contains only its instruction README. The original AI conversations are an owner-supplied submission item and were not fabricated or recreated.

## Final regression evidence

| Check | Actual result |
|---|---|
| `npm.cmd run test` | 5 files, 97 passed, 0 failed |
| `npm.cmd run build` | Passed; Vite 6.4.6, 1,597 modules |
| `npm.cmd exec -- tsc -b --pretty false` | Passed, no diagnostics |
| `npx.cmd playwright test` | 6 passed in installed Chrome, 0 failed |
| Clean-copy `npm.cmd ci` + `npm.cmd run build` | 185 packages installed; build passed |
| Vite production preview | `/` 200; CSV 200; 10 cards rendered; zero page exceptions |
| Firefox / WebKit launch | Not run successfully; Playwright executables are absent from this environment |

Repeatable local benchmark from the final full Vitest run: 600 records, CSV parse 3.37 ms, index construction 2.57 ms, 120 mixed searches 176.53 ms total / 1.471 ms average; exact-number average 0.425 ms, fuzzy average 3.851 ms, combined filter average 0.013 ms. These are a single-machine test observation, not a production SLA. Vitest workers emit Node 26's experimental `localStorage` warning because `--localstorage-file` was not provided. The jsdom app tests and restricted-storage test pass; no product change or warning suppression was made.

During validation, a stricter fuzzy threshold failed the existing required typo test and was reverted. TypeScript flagged an optional Fuse match value in the new field-coverage helper; the denominator was made null-safe and the final compiler/build passed. The collision test first used a raw case-folded count (29), while its independently normalized comparison correctly found 49 equivalent values; the test expectation was corrected to the stated normalized-name definition. No passing behavior assertion was relaxed.
