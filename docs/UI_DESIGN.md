# UI design and component architecture

## Design system

The search banner uses the original vector illustration in `public/skyline.svg`. Both themes use locally bundled DM Sans, with its license in `public/fonts/OFL.txt`. Decorative company marks use the first word of the name. They are visual cues, not registered logos or identity keys. The registration number distinguishes same-name companies.

## Components

- `App.tsx` loads the CSV, creates one `CompanySearchEngine` per loaded dataset, connects search/filter state, applies sorting and pagination, and owns theme, compare, drawer, recent-search and toast state.
- `AppHeader` holds branding, Explore and Saved sections, comparison count, help and theme controls.
- `SearchBar` handles instant search, recent searches, result suggestions, keyboard navigation and Ctrl/Cmd+K.
- `FilterBar` exposes dataset-derived state/status values, sort choices, active chips and clear-all.
- `CompanyCard` displays an individual source record, copy and compare controls, formatted facts and safe React-element highlighting.
- `CompanyDetailsDrawer` shows all seven available source fields.
- `ComparisonDialog` compares up to three records and marks fields that differ.
- `Pagination`, `StatusBadge`, `Toast` and `useDialogAccessibility` keep common behavior reusable.

The search engine remains in `src/search/index.ts`. Presentation code consumes its result list and metadata; it does not recreate match logic. A caller can choose a non-relevance sort, while relevance keeps engine order. Filter changes are passed into the same engine call and any search/filter/sort/page-size change resets page 1.

## Responsive behavior

Grid mode uses three columns on desktop, two on tablets and one on phones. List mode aligns company facts horizontally on wide screens and compacts them on narrow screens. The header keeps comparison controls accessible as a user scrolls. The details drawer becomes full width on phones. The comparison table scrolls within its own region.

The Saved section indexes the bookmarked subset with the original search engine so unrelated matches in the full dataset cannot block fuzzy results in Saved. The layout switch preserves the query, filters, page and selected comparisons.

## Accessibility and local behavior

- Semantic headings, labeled controls, textual status names, live result/notification regions, and visible focus styles support keyboard and assistive technology use.
- Search suggestions use a combobox/listbox pattern with arrow-key selection and Enter activation.
- Details and comparison use modal dialog semantics, Escape and backdrop dismissal, a focus loop, initial focus, body scroll lock and focus restoration.
- Reduced-motion preferences shorten animations.
- Theme and up to five intentionally submitted/selected recent searches are stored in local storage. Search keystrokes alone are not saved.
- Copy feedback reports success or failure. The fallback uses the browser copy command only when Clipboard API is unavailable.

## Known design limits

Highlight metadata from Phase 2 has query terms but no source offsets. Exact/token/prefix text is highlighted with a safely escaped regular expression rendered as React elements. Fuzzy matches are not highlighted because their terms may not be present verbatim. Browser verification currently targets installed Chrome; other engines and assistive technology still need manual review.

## Earlier Phase 3.5 visual refinements (historical)

Following manual screenshot review, typography was enlarged responsively and secondary text contrast improved. The search field now spans the same content width as results, with one supporting description and the real dataset example searches. Desktop results distribute identity, state/status, incorporation, capital, and actions across aligned columns; smaller screens use stacked cards. Status is shown once per row. Browsing and search summaries distinguish dynamic exact current-name/number, former-name, related, and fuzzy counts while retaining Phase 2 engine ordering. Highlighting remains limited to non-fuzzy metadata-supported terms. The keyboard hint follows the host platform, filters have visible labels, and the existing seven-field details drawer has clearer spacing and registration-number presentation.

Responsive captures were taken and reviewed in Chrome for 375, 768, 1440, and 1920 CSS-pixel widths in both themes. Playwright also checked 320, 375, 390, 768, 1024, 1440, and 1920 CSS-pixel widths. At 375px, cards stack into a compact facts grid and remain readable without page-level horizontal overflow. At desktop widths, the result columns align and distribute the available space. The repeated status badge seen in the first refinement captures was removed, and the final captures reflect that correction. Full results are in `docs/screenshots/`.

Validation: 68 Vitest tests passed; 2 Playwright tests passed; standalone TypeScript build verification passed; production build passed. See `docs/DEVELOPMENT_LOG.md` for the actual run details and benchmark observation.
