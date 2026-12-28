# Phase 4 Regression Report

## Final commands

| Command | Result |
|---|---|
| `npm.cmd run test` | 5 files, 94 passed, 0 failed |
| `npm.cmd run build` | Passed; Vite 6.4.6 production bundle generated |
| `npm.cmd exec -- tsc -b --pretty false` | Passed, no diagnostics |
| `npx.cmd playwright test` | 6 passed, 0 failed in installed Chrome |
| `npm.cmd run preview -- --host 127.0.0.1 --port 4174 --strictPort` | Started successfully; page/data/favicon returned 200 |

The preview smoke test loaded the built app, saw the directory heading and 10 initial result cards, fetched the bundled CSV, and observed no page exceptions. Development remains at port 5173; production Preview was tested separately at port 4174.

Regression coverage includes all 600 exact registration numbers, all exact current-name cohorts, 90 former names, all 132 repeated-name groups, 40 state/status combinations, all sort modes, all page sizes, full 600-record traversal without repeats, details and comparison values, pagination reset, storage failures, keyboard shortcuts, suggestions, copy failures, mobile comparisons, two time zones, refresh persistence, and theme/layout checks.

A new Playwright console/network assertion exposed a missing favicon (404); the asset was added and the full browser suite passed. The non-empty symbols-only query defect was fixed and has a search regression test. Search ranking and CSV were not changed.

Detailed output and measured local performance are in `QA_TEST_REPORT.md`. Browser availability and limitations are in `ACCESSIBILITY_REPORT.md` and that test report.
