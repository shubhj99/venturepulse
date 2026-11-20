# VenturePulse

## Weekly research refresh — 21 November 2026

Weekly Intelligence contains 50 sourced profiles: 10 each in Australia, Netherlands, Spain, Sweden and Switzerland. The current reporting window is 19 October–15 November 2026 (four completed Monday–Sunday weeks). This refresh replaces 12 expired profiles and retains 38 whose announcement dates remain in the window. Founder names, professional descriptions, financing dates, original amounts, and evidence links are embedded in `dist/research-data.json`; raw research files retain exclusions and gaps. The previous report is preserved in `research-history/2026-11-11.json`. Carried-forward records identify their earlier research date; not all founder biographies were independently re-audited.

The country threshold is strictly greater than US$1 million in at least one observed week. It is not asserted for every week. Country qualification uses all financing types, while the view defaults to equity only. Weekly totals cover this curated cohort, not the whole national market. Missing observations are not zero. Debt, mixed packages, grants and undisclosed investments are labeled and filterable. Country attribution caveats appear in research notes.

USD comparisons use fixed ECB reference FX from 6 November 2026, published by OeNB: USD/EUR1.1165, AUD/EUR1.6250, CHF/EUR0.9143, SEK/EUR11.0260. Each original amount is rounded to minor units and converted with integer arithmetic, with aggregation in USD cents. Source-reported USD equivalents remain in JSON for provenance but are not mixed with the fixed-rate chart estimates. Percent changes reflect the observed sample. This dataset is a dated snapshot; no scheduled ingestion or automatic refresh is configured.

Run `node --test funding.test.mjs refresh.test.mjs` for weekly boundaries, FX, financing separation, strict threshold, unknown values, growth, snapshot metadata and per-country quotas. The refresh-date test first failed against the previous snapshot. Changing the data window to a stale end date also made the metadata test fail; after restoring the data all six tests passed. Displayed dates now derive from the snapshot configuration; inconsistent research metadata produces a visible loading error instead of silently showing stale figures.

Run `npm run dev` and open http://127.0.0.1:5173. No dependency installation or compilation required. Deploy the `dist` directory as static assets.

This application is a local-first intelligence demo, not a live market data service. All financial values, investors, and scores in the seed dataset are illustrative. Some profiles are fictional. No claim is made that these are the ten highest-funded sectors or ecosystems. Changes and watchlists persist in this browser only; they are not shared across users or devices. The editor is a local data-entry tool, not an authenticated administrative interface.

Features include multi-select filters, debounced search, sorting, pagination, watchlists, CSV/JSON export, editable profiles, sector capital charts, ecosystem counts, technology exploration, and a documented exit-readiness heuristic. Charts use CSS bars with accessible buttons and numeric labels. Historical velocity is intentionally not fabricated.

Production data ingestion, authentication, shared database, sourced financial records, and historical funding observations require a separately configured backend and data-provider agreement.
