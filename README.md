# FileSure Company Explorer

[Open the live demo](https://filesure-company-explorer.vercel.app/) · [View the AI conversations](ai-chats/)

FileSure Company Explorer is a client-side React + TypeScript application for the FileSure AI Builder Internship assessment. It includes the validated CSV pipeline, deterministic explainable search, and responsive company explorer UI. This is an independent assessment prototype with fictional records.

![Company Explorer](docs/screenshots/desktop-initial.png)

## Using the directory

Choose **Explore** for the full dataset or **Saved** to search your bookmarks. Select the bookmark on any card to keep that registration on this device. Grid and list layouts share filters, sorting and comparison selections. The theme, layout, bookmarks and last five submitted searches stay in local browser storage when available.

Try **Manthan Logistics Private Limited** to compare same-name companies, **Harbourly Electricals** for former names, or **Manthn Logistcs** for typo recovery. Use **Ctrl+K** or **Command+K** to focus search. Press Escape to dismiss suggestions while keeping the query.

## Getting started

```bash
npm ci
npm run dev
```

Useful commands:

```bash
npm run build
npm test
npm run test:e2e
```

## Data

The supplied `companies.csv` remains the source dataset. A byte-for-byte copy at `public/data/companies.csv` makes it available to the static Vite app without a backend. `src/data/loadCompanies.ts` parses rows with Papa Parse and checks the exact CSV schema, required values, date format, numeric capital and unique company numbers. It maps the optional `old_name` field to `string | null`. Company names are never used as keys or deduplicated, so repeated names remain separate records.

`Company` represents normalized application data: snake_case headers become camelCase fields and capital is a number. Company numbers remain strings because they are identifiers, not quantities.

## Architecture

- `src/components`: reusable header, search, filters, company rows, dialogs and feedback.
- `src/pages`: route-level screens (reserved for future routing).
- `src/search`: reusable search/index, ranking, normalization, filters, tests, and performance baseline. See [Search Architecture](docs/SEARCH_ARCHITECTURE.md).
- `src/data`: CSV loading, parsing and validation.
- `src/types`: shared TypeScript contracts and CSV schema.
- `src/utils`: small formatting helpers.
- `src/tests` and `tests/e2e`: Vitest unit tests and Playwright browser-test boundary.
- `docs`: implementation notes and decisions.
- [AI conversations](ai-chats/) contains three Codex exports and the [ChatGPT planning and redesign conversation](https://chatgpt.com/share/6b327502-e260-83ee-b39f-301071ad08c4).

Tailwind CSS is enabled through its Vite plugin, and Lucide React supplies interface icons. Fuse.js is indexed once per `CompanySearchEngine`; Vitest and Playwright cover search and UI behavior. There is no backend, database, authentication or paid API.

## Search engine

`CompanySearchEngine` supports exact and partial company-number matches, exact current and former names, prefixes, token and substring matching, and a Fuse.js typo-tolerant fallback. It returns a typed result with the original company, strongest match, matched field, ordinal relevance score, explanation, and highlight terms. Filter choices come from the dataset and state/status filters combine with search. See [Search Test Report](docs/SEARCH_TEST_REPORT.md) for actual verification and performance results.

## Dataset snapshot

The checked-in dataset contains 600 rows and 7 columns. It has 600 unique company numbers and 132 distinct name values that occur more than once. `old_name` is blank for 510 rows. Other columns have no blank values. State and status distributions are recorded in `docs/DEVELOPMENT_LOG.md`.

## Verification

The production build uses Vite. Local browser tests use Google Chrome by default. The [UI notes](docs/UI_DESIGN.md) describe the redesign. See the [development log](docs/DEVELOPMENT_LOG.md) for the latest test run. Earlier reports, including the [independent audit](docs/FINAL_INDEPENDENT_AUDIT.md), document the versions tested at each phase.
