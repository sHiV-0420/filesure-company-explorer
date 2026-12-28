# Phase 4 QA Test Report

## Scope and independent data checks

> Historical Phase 4 closeout snapshot. A later independent audit reran the complete suite after targeted search attribution and documentation corrections: 97 Vitest tests and 6 Playwright tests passed. Current verdict and detailed evidence are in [FINAL_INDEPENDENT_AUDIT.md](FINAL_INDEPENDENT_AUDIT.md).

`companies.csv` was read with Python's standard-library CSV reader, independently of `CompanySearchEngine`. It contains 600 rows and these seven columns: `company_number`, `name`, `old_name`, `state`, `incorporated`, `status`, and `paid_up_capital_inr`. All 600 registration numbers are unique. There are 424 distinct current-name values; 132 names repeat, covering 308 records. 90 rows contain former names and 510 have blank former names. All required fields are populated; dates parse from 1985-01-05 through 2024-12-17; capital values are integers from INR 200,000 to INR 49,900,000.

| State | Records | Active | Amalgamated | Strike Off | Under Liquidation |
|---|---:|---:|---:|---:|---:|
| Delhi | 70 | 42 | 4 | 11 | 13 |
| Gujarat | 67 | 32 | 12 | 11 | 12 |
| Karnataka | 62 | 35 | 10 | 10 | 7 |
| Kerala | 52 | 29 | 12 | 6 | 5 |
| Maharashtra | 60 | 32 | 9 | 7 | 12 |
| Rajasthan | 65 | 36 | 12 | 7 | 10 |
| Tamil Nadu | 52 | 35 | 7 | 5 | 5 |
| Telangana | 45 | 24 | 5 | 9 | 7 |
| Uttar Pradesh | 70 | 40 | 13 | 10 | 7 |
| West Bengal | 57 | 34 | 7 | 9 | 7 |
| **Total** | **600** | **339** | **91** | **85** | **85** |

Independent expected sets were calculated directly from these CSV rows. The added QA suite checks all 600 exact registration lookups, the normalized current-name cohort for each record, all 90 former-name records, all 132 repeated-name groups, and all 40 state/status combinations.

## Functional and regression results

Final Vitest run: 5 files, **94 passed, 0 failed**. The suite includes the existing data, search, performance, and UI tests plus exhaustive dataset QA, all six sort modes, detail values, copy failure, storage restriction, recent-search cap/clear, filter page reset, comparison across pages/searches, keyboard Escape, and date formatting.

Final Playwright run (`npx.cmd playwright test`): **6 passed, 0 failed** in installed Chrome. It checks UI states and runtime errors, 320/375/390/430/768/932/1024/1366/1440/1920 layouts in light/dark where applicable, portrait/landscape dimensions, all 600 unique records across page sizes 10/25/50, two browser time zones, and mobile comparison overflow.

Production build passed with Vite 6.4.6 (1,597 modules; JS 317.13 kB / 99.59 kB gzip; CSS 39.72 kB / 8.76 kB gzip). `npm.cmd exec -- tsc -b --pretty false` passed. Vite Preview returned HTTP 200 for `/`, `/data/companies.csv` (600 data rows), and `/favicon.svg`; Chrome rendered 10 cards with no page exceptions.

## Search and measured performance

All 600 exact company-number searches returned the intended record first with no duplicate result IDs. Every record was included in its independently calculated exact current-name cohort. Each of the 90 former-name records was discoverable by that name. Deterministic results suppress fuzzy fallback; unrelated `xyzabc123` and `zzzzzzzz` queries returned no results. Abbreviation, case, punctuation, whitespace, partial number, typo, single-character, Unicode, emoji-only, and 10,000-character queries were exercised. Symbols-only input now returns no matches instead of the browse list.

Final local Node benchmark: CSV parse 4.00 ms; index build 2.61 ms; exact-number search average 0.449 ms; typo/fuzzy query average 3.958 ms; combined filter average 0.012 ms; 120 mixed queries averaged 1.742 ms. Local Chrome production-preview navigation to a rendered directory took about 172 ms; the CSV resource took 3.7 ms. These are single-machine observations, not guarantees.

## Browser and test limitations

Only installed Chrome was available. Firefox and WebKit binaries are absent; `playwright install --list` could not enumerate the missing local `.links` directory. No Firefox, WebKit, real Safari, physical-device, or assistive-technology session is claimed. True browser zoom at 200% was not exercised. There is no axe-core accessibility runner installed; accessibility checks are manual/code-based and focused regression tests, not a WCAG conformance certification.

Node 26 emits an experimental `localStorage` warning in Vitest workers because Node storage is not enabled. The UI test environment uses jsdom storage, and a test that makes storage reads/writes throw confirms the app catches restricted-storage failures. This is a Node test-runtime warning, not an application exception.

During QA authoring, initial broad query-count expectations incorrectly assumed typo/prefix searches returned exact-only records; they were replaced with independent identity/tier assertions. A whitespace-only multiline test input was correctly classified as browse. TypeScript caught an unsupported Testing Library `exact` option, and a refresh test initially reused a consumed Fetch Response; both test-harness issues were corrected. These were not product defects.
