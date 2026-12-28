# Search test report

## Verification

Commands executed after implementation:

- `npm.cmd run test` — 3 test files passed, 48 tests passed, 0 failed.
- `npm.cmd run build` — passed. The script runs `tsc -b` followed by Vite production build; Vite reported 28 modules transformed and a successful build.
- `npm.cmd exec -- tsc -b --pretty false` — passed with no diagnostics.

The benchmark test uses the real 600-record CSV, creates one `CompanySearchEngine`, and repeats 120 searches over five representative cases (exact duplicate name, typo, exact number, former-name prefix, unrelated query). In the final recorded run, index construction took 2.49 ms and 120 searches took 158.51 ms total (1.321 ms average). These are one local Vitest run, not a cross-device performance guarantee.

## Coverage

The suite checks exact and partial registration lookup, exact current/former names, legal-form aliases, case/space/punctuation normalization, prefix/token/substring/fuzzy tiers, deterministic ordering, duplicate preservation, match-once behavior, field/explanation/highlight metadata, state/status and combined filters, reset/options, empty browse behavior, numeric/invalid identifiers, single-character and long input, missing former names, unrelated fuzzy false positives, and performance.

The first implementation run exposed genuine mismatches: broader exact token/former-name candidates were present alongside the five current-name duplicates; a legal-form test incorrectly assumed no token matches with additional words; the typo search threshold excluded the target; and current exact-name search could accumulate irrelevant fuzzy rows. The tier assertions were updated to reflect real CSV cases, Fuse threshold was tuned to include the requested typo, fuzzy lookup was made a fallback, and a type error was corrected by selecting a match without relying on a field that Fuse does not expose. A later ranking test queried a string with no former-name match; its fixture query was corrected to the actual Harbourly current/former-name collision. Final verification passed without weakening expected behavior.

Representative dataset results: the exact current name `Manthan Logistics Private Limited` puts all five current-name records first (`U10578RJ2006PTC147813`, `U16488TG1997PTC100685`, `U36240MH2012PTC125756`, `U41667KA1994PTC104110`, `U98736TG2000PTC157129`). Exact number `U16488TG1997PTC100685` returns that one record. `Harbourly Electricals Private Limited` finds the `U16488TG1997PTC100685` former-name match alongside the current-name record with that exact name. The combined `Manthan Logistics` + Karnataka + Active filter returns `U41667KA1994PTC104110`.

## Limits

Highlight metadata supplies normalized terms and field rather than exact character ranges. Fuzzy matching is a fallback only; it does not append “did you mean” alternatives to a successful deterministic search. Filtered fuzzy results are filtered after the reusable Fuse index search, which is appropriate for this 600-row data set but could be revisited for much larger data.
