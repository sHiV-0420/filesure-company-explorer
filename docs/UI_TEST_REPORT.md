# UI test report

## Automated verification

- `npm.cmd run test` — 4 test files, 67 tests passed, 0 failed (after the Phase 3 UI tests were added).
- `npm.cmd run build` — passed; includes TypeScript build and Vite production output.
- `npm.cmd exec -- tsc -b --pretty false` — passed with no diagnostics.
- `npm.cmd run test:e2e -- --reporter=line` — 2 Playwright tests passed in installed Chrome.

The React/jsdom integration suite covers the real 600-record CSV, exact current-name duplicates, former names, fuzzy notice, combined filters, filter/sort reset, name sorting, page navigation/page size, all-field details, Escape and focus restoration, compare/difference display, the three-company cap, persistent theme, empty search and filter states, clipboard feedback, keyboard shortcut/suggestion activation, tips dialog, long input, and loading retry.

The Playwright suite captures nine screenshots and checks document overflow at 320, 375, 390, 768, 1024, 1440 and 1920 pixels. It passed without horizontal overflow. Screenshots were opened and visually inspected; the focused search suggestion popover initially covered the result rows in captures, so the capture flow now blurs the input and waits for the popover to close before saving result-state screenshots.

## Discovered issues and corrections

- Node 26 exposed an unavailable global `localStorage` in the jsdom worker. App storage now explicitly uses `window.localStorage`, and test setup provides a small storage implementation for the browser test environment.
- Initial UI assertions assumed pagination text was a single text node, that former-name results were unique, and that selected suggestions had one fixed legal form. Assertions now check the visible pagination content, dataset-backed duplicates, and the actual active suggestion.
- The details dialog's accessible name comes from the company title, not its kicker text; test selection was adjusted to use the dialog role.
- Initial browser capture kept the suggestion list open and retained comparison selections in the mobile screenshot. Captures now close suggestions and clear the selection before the mobile initial-state image.

## Screenshot inventory

All files are real screenshots captured from the app in installed Chrome:

- `docs/screenshots/desktop-initial.png`
- `docs/screenshots/desktop-search-results.png`
- `docs/screenshots/former-name-search.png`
- `docs/screenshots/fuzzy-search.png`
- `docs/screenshots/company-details-drawer.png`
- `docs/screenshots/company-comparison.png`
- `docs/screenshots/empty-results.png`
- `docs/screenshots/mobile-layout.png`
- `docs/screenshots/dark-mode.png`

## Remaining verification

Playwright checks Chrome only. There is no automated screen-reader, Safari, Firefox or mobile-device test. Clipboard fallback behavior can vary by browser. Search and all records are client-side by design; the current dataset is only 600 rows.

## Phase 3.5 verification

Following manual screenshot review, the interface was refined and screenshots regenerated. The final Playwright suite passed 2 tests, including viewport overflow checks for 320, 375, 390, 768, 1024, 1440, and 1920 CSS pixels in both light and dark themes. The UI state test captures initial, exact search, former-name, fuzzy, details, comparison, empty, mobile, and dark-theme screenshots. Additional responsive/theme captures cover 375, 768, 1440, and 1920 pixels. These images were opened for visual review. Duplicate status badges observed in the first refinement capture were removed before the final run.

Final commands/results: `npm.cmd run test` — 68 passed, 0 failed; `npm.cmd run build` — passed; `npm.cmd exec -- tsc -b --pretty false` — passed; `npm.cmd run test:e2e -- --reporter=line` — 2 passed. Node emitted an experimental localStorage warning from test worker startup. See the Phase 3.5 entry in `docs/DEVELOPMENT_LOG.md` for the recorded search benchmark and exact build output.
Modal screenshots wait for active CSS animations and use viewport-sized captures so the fixed drawer/dialog backdrop is not clipped against a taller full-page image.
