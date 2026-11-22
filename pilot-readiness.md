# VenturePulse paid pilot readiness

**Conditional Go for a four-week, five-market design-partner pilot.** Use the local preview for internal evaluation. Charge for access after commercial reuse and founder-data obligations are documented, a controlled access model is agreed, and a weekly refresh rehearsal succeeds. The branch is `fix/pilot-readiness-and-ui`.

The target buyer is a small VC or CVC team that prepares a Monday cross-market shortlist. The paid proposition is a concise, reproducible briefing across Australia, the Netherlands, Spain, Sweden and Switzerland. An analyst can see which deals explain a week's move, inspect the filing or announcement trail and founder profiles, then hand over a filtered export with currency and coverage context.

## Monday workflow before and after

| Task | Baseline observation | Research Desk observation |
| --- | --- | --- |
| Isolate the latest equity week | Selecting the final week showed eight cards in roughly 0.49 seconds of scripted browser time. The week did not survive reload, which returned to 41 equity records. | The monitor shows five country comparisons at once and distinguishes unavailable prior coverage from a calculated change. The four-week history includes deal counts and comparable amounts. The ledger restores the week on reload. |
| Screen a five-country shortlist | Eight founder blocks appeared in the feed. There were zero save controls in the sourced results, so the watchlist workflow stopped there. | For an illustrative technology infrastructure mandate, I inspected and saved Q-CTRL, Optics11, Durcal, Stackship and Light Frame, one per country. Durcal is an adjacent care-monitoring candidate to validate against the mandate. All five remained on the watchlist after reload. |
| Verify deal and founder evidence | Evidence required scanning the cards. The baseline exercise stopped before a five-deal evidence handoff. | Every selected dossier exposed financing type, announced amount and basis, funding evidence and founder sources. The three non-USD examples show fixed ECB conversion context. The series of five opens, closes and saves plus switching to the shortlist took 5.2 seconds of scripted interaction. That excludes reading, independent source checks and downloads. |
| Hand off the shortlist | The analyst could export a filtered feed, with no direct five-company watchlist in that feed. | Downloaded and parsed both CSV and JSON. Both contained the same five equity deal IDs, with funding and founder evidence URLs. A separately downloaded watchlist backup reimported without duplicating the five saves. |

The baseline did not yield an end-to-end time. The 5.2-second run shows interface execution time. Buyer time savings require a timed manual comparison by analysts doing the same evidence work.

## Highest-impact changes

| Verified deficiency | Change and implementation |
| --- | --- |
| Weekly capital can be read as a national market total, and a single deal can dominate the change | `dist/pilot.js` renders the fixed equity comparison, cohort disclosure, observed deal count changes and priced-volume concentration at 75% or above. `dist/pilot-model.js` calculates concentration using deal-level USD cents. The Dutch prior equity week is unavailable even though the all-financing ledger has a debt facility. |
| A refresh or reusable link could lose research context | `dist/pilot-model.js` validates and serializes query, facets, reporting week, financing, sort and dossier selection. Watchlist membership stays in browser storage and can be transferred as JSON. The link carries the view; the backup carries the saved deals. |
| Analyst handoff could lose evidence and FX context | `dist/pilot.js` presents fundraise and founder links, issued versus converted amounts, and country attribution caveats. `dist/pilot-model.js` exports original and comparable amounts, qualifier, instrument, source class and URLs, reference date and rates, and cohort metadata. An issuer-reported USD equivalent has its own field. |
| A malformed or incomplete snapshot can undermine comparison | `dist/pilot-model.js` validates schema and period, strict dates, HTTPS evidence, amount and currency, normalized company/date duplicates, country quotas and threshold. `dist/pilot.js` handles fetch, parse and validation failures with a retry action and labels editions at least seven days old as stale. |
| Legacy discovery, analyst signals and heuristic exit scores could blur the research surface | `dist/index.html` and `dist/pilot.css` provide the sourced, responsive Research Desk. The prior feature set remains in `dist/sandbox.html` behind an explicit illustrative label and return link. |

## Evidence and decisions

The frozen 19 October–15 November 2026 cohort contains 50 companies and 101 listed founder entries. All five countries exceed US$1 million in at least one observed week under the disclosed all-financing rule. Equity accounts for 41 deals and approximately $1.576 billion. All priced financing totals approximately $2.690 billion. The source and rights audit includes a separate decimal recomputation, primary and editorial spot checks, the Optics11 day-boundary discrepancy, the Sweden backfill across snapshot versions, and the comparisons with Dealroom and Tech.eu plus a spreadsheet. See [the detailed evidence report](pilot-evidence.md).

The source badges describe publisher categories and can help triage links. Host-based classification does not establish field-level corroboration or sharing rights. The normalized company/date check can miss a renamed company or a deal announced twice on different dates. For each paid edition, keep a per-field evidence and rights ledger, review attribution for multi-market companies, and publish changes explicitly when a new edition backfills an earlier week.

| Priority | Gate | Evidence needed |
| --- | --- | --- |
| 1 | Source and founder-data rights | Rights and provenance review for the contracts and content actually used. Resolve aggregator-only records, founder-data privacy and correction handling, and downloadable access scope. |
| 2 | Dependable publication | Name an edition owner and reviewer. Run a weekly refresh rehearsal with reproducible rates, stable event identities and an edition change log. Add timestamped publication and archive prior editions. |
| 3 | Controlled buyer access | Agree the cohort, seats and allowed exports. Verify authenticated access to private data before offering a shared workspace, and exercise export and recovery in that environment. |
| 4 | Commercial demand | Compare the same five-deal assignment against the buyer's current toolset, measure time saved, and confirm budget and willingness to pay. |

Target a median analyst time reduction of **30%** versus that same manual task, funding links and sourced founder evidence on **5 of 5** shortlisted deals, and **4 of 4** approved weekly editions ready before the agreed Monday meeting. Use the evidence report's planning assumptions of **$200–$720 per edition**, or **$870–$3,120 per average month** for editorial labor. Legal review, licensed data, engineering and support are separate costs. A licensed feed stays quote-dependent.

## Verification

**Ran and observed.** `npm run check`, `node --test` (12 passed, 0 failed), direct syntax checks of the pilot modules, and `git diff --check`. Intentionally regressed one behavior per new model test, saw all six fail, restored the code and saw all twelve tests pass. Added an empty-snapshot regression, observed its missing exception before the change, and reran the full suite successfully. Tested the local browser on desktop and a 390-pixel viewport override, with no document-level overflow. Exercised founder dossier links in the DOM, keyboard search and focus return, watchlist save and reload, CSV/JSON and watchlist downloads, backup reimport, combined country facets, ascending amount sort, financing filter, empty state, reset and sandbox navigation. The independent verifier reran the Node checks, recomputed the data, matched current and archived snapshot hashes against HEAD, and confirmed local HTTP routing.

**Independent acceptance still needed.** Run a side-by-side analyst time trial with the same meeting brief. Check all eligible funding and founder source claims and the rights ledger. Exercise stale-display and network-failure retry in a browser, check assistive technology and additional browser/device combinations, and test private access and refresh reliability in the environment that will serve the pilot.

The work is local. There is no deployment, data purchase, or prospect outreach.
