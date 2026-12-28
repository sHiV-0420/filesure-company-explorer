# Search architecture

## Scope

The search implementation in `src/search/index.ts` is a framework-independent client-side module. It receives normalized `Company[]` records and exposes a reusable `CompanySearchEngine`, typed results, filter options, and filter reset helper. Construct one engine when the dataset is loaded and reuse it for subsequent searches. It does not add UI behavior.

## Normalization

Search name normalization uses Unicode decomposition, lowercasing, punctuation-to-space conversion, whitespace trimming/collapse, and these legal-form expansions: `pvt` → `private`, `ltd` → `limited`. Both CSV values and query text use the same function. Company-number matching uses an alphanumeric-only uppercase form; the original `Company` values are never changed and are returned for display.

## Match tiers and ranking

Each record gets at most one result. The first matching strategy wins, with these tiers:

1. Exact company number
2. Partial company number
3. Exact current name
4. Exact former name
5. Name prefix (whole phrase, or a prefix of the first name token)
6. Complete multi-token match, in any order
7. Name substring
8. Fuse.js fuzzy fallback

Partial number lookup is kept directly below exact identifier lookup because it is an explicit identifier match. The remaining name priorities follow the assessment order. Results within a tier sort by relevance score and then company number ascending, so repeated names have stable order and are never merged. Current and former names are evaluated separately; if both match, only the stronger field/type is returned.

Scores are ordinal relevance values used for ordering, not confidence or probability percentages. Explanations state which field and strategy matched. `highlight` gives the matched field and normalized query terms for a later UI to highlight; it does not claim exact source-text character offsets.

## Fuzzy fallback

Fuse.js is constructed once per `CompanySearchEngine`. Its precomputed documents hold normalized current and former names. Current name has weight `0.75`, former name `0.25`; options use `ignoreLocation`, `minMatchCharLength: 4`, and `threshold: 0.5` (maximum accepted Fuse score). Fuzzy matching is disabled for numeric/identifier-like queries, queries shorter than four normalized characters, and truncated long queries. It runs only when no deterministic exact/prefix/token/substring/number result exists; this prevents fuzzy suggestions from diluting a successful exact lookup. When both fields contain incidental fuzzy spans, the reported field is selected from the relative coverage of each Fuse match's indexed spans, with ties preferring the current name. Fuzzy highlights are not rendered because Fuse spans are not treated as exact user-facing source offsets.

## Filters and browse state

State and status options are derived from actual records and sorted for stable display. Both filters can be combined with each other and with search. Empty and whitespace-only input returns the filtered browsing set in company-number order. `resetCompanyFilters()` returns both filters cleared.

## Edge cases and limits

Queries are capped at 256 input characters. A capped query reports `queryTruncated` and does not run fuzzy matching. One-character and numeric searches can still return deterministic name/number matches but never use Fuse. Missing former names normalize to an empty indexed field and are safe to skip. Punctuation is treated literally as separators, never as a regular expression.

The dataset is small (600 records), so deterministic matching scans precomputed records per query. Fuzzy lookup uses the one reusable Fuse index. Filtered fuzzy results are restricted to the active state/status set after Fuse returns candidates. The CSV loader intentionally validates the current ten state and four status values; adding values requires updating the TypeScript unions and validation allowlists.
