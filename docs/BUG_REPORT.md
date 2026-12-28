# Phase 4 Bug Report

## FS-QA-001 — Symbols-only queries showed all companies

- **Severity:** Low
- **Steps:** Open the explorer and enter only emoji or punctuation, for example `😀🧪` or `---`.
- **Expected:** A non-empty query that contains no searchable characters should show no matching companies (or an equivalent invalid-query state), not the default browse results.
- **Actual before correction:** Name normalization returned an empty string and the search engine treated it as an empty browse query, displaying all 600 records.
- **Root cause:** Browse handling tested only the normalized query and did not distinguish empty/whitespace input from non-empty symbols.
- **Correction:** `CompanySearchEngine.search` now returns an empty non-browse result for non-empty input whose normalized form is empty. Empty and whitespace-only input still browse.
- **Regression coverage:** `src/search/qaAudit.test.ts`, “keeps whitespace-only input as browse but does not turn symbols into a 600-record browse”.
- **Status:** Corrected and verified.

## FS-QA-002 — Browser favicon request returned 404

- **Severity:** Low
- **Steps:** Load the app in Chrome and inspect failed requests/console errors.
- **Expected:** The document's icon request should resolve successfully.
- **Actual before correction:** Chrome requested `/favicon.ico`, which did not exist, and logged a 404.
- **Root cause:** No favicon link or public icon asset was configured.
- **Correction:** Added `public/favicon.svg` and linked it from `index.html`.
- **Regression coverage:** Playwright UI flow collects HTTP responses >=400 and browser console errors; production Preview checks the favicon returns 200.
- **Status:** Corrected and verified.

No other confirmed application defects were found in the tested scope. Initial QA harness assertion and typing issues are described in `QA_TEST_REPORT.md`; they were corrected without weakening product assertions.
