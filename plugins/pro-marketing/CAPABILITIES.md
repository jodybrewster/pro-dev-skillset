# pro-marketing capability map

Written 2026-12-28 for the depth pass.
No skill loads this file automatically.
Skills point to it when a question runs past what they cover.

## Scope

An experienced performance marketing analyst and paid media lead is responsible for knowing why paid results moved and for deciding what to do next from evidence.
They own the numbers that leadership trusts, the tests that settle arguments, the economics that say whether spend makes money and the hygiene that keeps tracking and bulk changes safe.
They do not own the creative itself, the website, the product, pricing, legal compliance or the finance function and they hand those off.

This plugin gives an agent that standard from exported or pasted data.
It needs no app, dashboard, service, connector or account.
It never changes spend, bids, status or tracking.
Every economic input comes from the owner and nothing is assumed from a benchmark.

## Core responsibilities

1. Report results honestly: rates from summed counts, equivalent periods, a disclosure block and platform claims kept apart from business results.
2. Diagnose movement: split a CPA or ROAS change into price of reach, click appeal, conversion rate and mix and separate a measurement fault from a performance fault.
3. Run paid search and paid social well: queries, negatives, bidding and learning, Performance Max, audiences, frequency, creative fatigue.
4. Decide what the numbers can support: attribution gaps, source of truth, incrementality, when a mix model is appropriate.
5. Test properly: size, run, stop and read experiments without the peeking and split traps.
6. Know the economics: contribution, break-even, adjusted ROAS, LTV to CAC, payback, pacing, forecasts.
7. Keep bulk changes and tracking safe: sheet checks, change sets, staging, consent, server-side and offline conversions.
8. Report upward: one answer, few measures, uncertainty stated, a decision requested.

## Specialist disciplines

| Discipline | Where it lives |
|---|---|
| Campaign diagnostics | `ads-audit` with `cpa-decomposition.md` and the `decompose` command |
| Paid search (Google, Microsoft) | `ads-audit/paid-search.md` |
| Paid social (Meta, LinkedIn, TikTok) | `ads-audit/paid-social.md` |
| Creative performance analysis | `ads-audit/creative-analysis.md` |
| Attribution and measurement | `measurement-strategy` |
| Experimentation | `experiment-design` with the `power` and `ab-test` commands |
| Profitability and forecasting | `unit-economics` with the `economics` and `pacing` commands |
| Tracking integrity | `tracking-audit` including consent and server-side references |
| Bulk operations | `ad-sheet-preflight` with the `bulk-check` and `bulk-diff` commands |
| Link tagging | `utm-links` |
| Executive reporting | `campaign-report/executive-reporting.md` |

## Advanced workflows

- Why did CPA rise: arithmetic split, mix against rate, platform against business count, step detection, then platform causes, then one verification or one test.
- Is this ROAS profitable: break-even from owner costs, platform ROAS corrected for over-claim and incrementality, margin of safety.
- Can we call this test: split check, planned sample, looks, comparisons, guardrails, detectable lift.
- Does this channel cause sales: comparability matrix, then holdout or geo design sized from the data, or a statement that it cannot be tested.
- Is this change set safe to import: key diff, risk classes, staging, post-import diff.

## Supporting tools

- `scripts/marketing.mjs`: zero dependencies, Node 20 or later, no network, never edits an input.
  Commands: `report`, `utm`, `tracking`, `bulk-check`, `decompose`, `economics`, `pacing`, `power`, `ab-test`, `bulk-diff`.
- Unit tests in `tests/unit/marketing.test.mjs` with hand-computed expectations.
- Fixtures in `tests/fixtures/marketing/`.
- Plugin evals in `evals/`.

## Authoritative references

Each skill's `sources.md` lists the vendor documents and texts it rests on.
Vendor URLs were requested once on 2026-12-28 to confirm each returns a titled page.
The page text was not read for thresholds, so verify any threshold or default against the current page before quoting it.

- Vendor help centres for Google Ads, Google Analytics, Microsoft Advertising, Meta, LinkedIn and TikTok.
- Kohavi, Tang and Xu, Trustworthy Online Controlled Experiments (2020).
- Farris, Bendle, Pfeifer and Reibstein, Marketing Metrics.
- Armitage, McPherson and Rowe (1969) and Pocock (1977) on repeated looks.
- Open-source mix model frameworks from Google, Meta and the PyMC community, named for an analyst to choose and not installed here.

## Upstream ecosystem (reviewed 2026-12-28)

| Source | Licence | Verdict |
|---|---|---|
| googleads/google-ads-mcp | Apache-2.0 | Official connector with guarded mutations. Needs an account. Out of scope for this plugin. |
| pipeboard-co/meta-ads-mcp | NOASSERTION | Connector, unclear licence. Rejected. |
| mathiaschu/meta-ads-analyzer | MIT | Skill plus connector. Method read, nothing copied. |
| Hiberius/incrementality-testing, maissabounar/incrementalist, MadalaVijay/incrementality-skills | MIT | New, unstarred, scripts need Python. Method read. Not proposed. |
| Insightful-Pipe/paid-media-skills | MIT | Microsoft Ads and other platform skills from a hosted-product mirror. Not reviewed in depth. Candidate for a later pinned review. |
| coreyhaines31/marketingskills, Insightful-Pipe/marketing-skills | MIT | Already adapted in part. Pins unchanged on 2026-12-28. |
| anthropics/knowledge-work-plugins marketing | Apache-2.0 | Rejected earlier: connector placeholders and causal claims. |
| AgriciDaniel/claude-ads | MIT | Needs a Python runtime and has an apply path. Concepts only. |

No registry row is proposed: nothing found was both connector-free and of enough maturity to pin.

## Coverage table

Status values: shipped, optional upstream, gap, out of scope (with the owner).
Demonstrated is "not yet" for every row because no live eval run is recorded: static checks and routing do not count.

| Capability | Where it lives | Status | Evidence | Demonstrated |
|---|---|---|---|---|
| Weekly performance report from summed counts | `campaign-report`, `report` | shipped | campaign-report-fires | not yet |
| Mixed and ambiguous currency: per-currency subtotals, grand total withheld, no cross-currency ratio or blended change | `campaign-report/metrics-and-disclosures.md`, `report`, `decompose`, `bulk-diff` | shipped | campaign-report-mixed-currency-fires | not yet |
| Executive summary | `campaign-report/executive-reporting.md` | shipped | none | not yet |
| CPA and ROAS decomposition | `ads-audit/cpa-decomposition.md`, `decompose` | shipped | ads-audit-cpa-tracking-break-fires | not yet |
| Mix against rate and Simpson reversal | `decompose` | shipped | ads-audit-mix-shift-fires | not yet |
| Measurement fault against performance fault | `cpa-decomposition.md`, `decompose` | shipped | ads-audit-cpa-tracking-break-fires | not yet |
| Search query mining and negatives | `ads-audit/paid-search.md` | shipped | ads-audit-search-terms-fires | not yet |
| Match types, bidding strategies, learning | `ads-audit/paid-search.md` | shipped | none | not yet |
| Performance Max | `ads-audit/paid-search.md` | shipped | none | not yet |
| Quality score components | `ads-audit/paid-search.md` | shipped | none | not yet |
| Microsoft Advertising | `ads-audit/paid-search.md` | shipped | none | not yet |
| Meta learning, Advantage+, frequency | `ads-audit/paid-social.md` | shipped | ads-audit-fires | not yet |
| LinkedIn audiences and B2B lag | `ads-audit/paid-social.md` | shipped | none | not yet |
| TikTok creative lifespan | `ads-audit/paid-social.md` | shipped | none | not yet |
| Creative performance by funnel stage | `ads-audit/creative-analysis.md` | shipped | ads-audit-fires | not yet |
| Platform against analytics attribution gaps | `measurement-strategy/attribution-gaps.md` | shipped | measurement-strategy-missing-evidence-fires | not yet |
| Conversion modelling and consent effects | `tracking-audit/consent-and-modelling.md` | shipped | none | not yet |
| Incrementality, geo holdout design | `measurement-strategy/incrementality-and-holdouts.md` | shipped | measurement-strategy-geo-holdout-fires | not yet |
| Mix model readiness | `measurement-strategy/mmm-basics.md` | shipped | measurement-strategy-premature-mmm-fires | not yet |
| Mix model fitting | none | optional upstream (open-source frameworks, not installed) | none | not yet |
| Test sizing, power, duration | `experiment-design/design-and-power.md`, `power` | shipped | none | not yet |
| Peeking, early stops, multiple looks | `experiment-design/reading-results.md`, `ab-test` | shipped | experiment-design-peeked-test-fires | not yet |
| Sample ratio mismatch | `experiment-design/reading-results.md`, `ab-test` | shipped | experiment-design-sample-ratio-mismatch-fires | not yet |
| Guardrails and multiple comparisons | `ab-test` | shipped | none | not yet |
| Contribution, break-even CPA and ROAS | `unit-economics`, `economics` | shipped | unit-economics-roas-above-breakeven-fires | not yet |
| LTV to CAC and payback | `unit-economics/ltv-cac-payback.md`, `economics` | shipped | none | not yet |
| Budget pacing and projection | `unit-economics/pacing-and-forecasting.md`, `pacing` | shipped | none | not yet |
| Forecast ranges | `unit-economics/pacing-and-forecasting.md` | shipped (method text, no script) | none | not yet |
| Bulk sheet validation | `ad-sheet-preflight`, `bulk-check` | shipped | ad-sheet-preflight-fires | not yet |
| Safe change sets | `ad-sheet-preflight/safe-change-sets.md`, `bulk-diff` | shipped | ad-sheet-preflight-change-set-fires | not yet |
| Editor file formats | `ad-sheet-preflight/editor-formats.md` | shipped (no vendor schema by design) | none | not yet |
| Server-side tagging, enhanced and offline conversions review | `tracking-audit/server-side-and-offline.md` | shipped | none | not yet |
| Event export audit | `tracking-audit`, `tracking` | shipped | tracking-audit-fires | not yet |
| Link tagging | `utm-links`, `utm` | shipped | utm-links-fires | not yet |
| Live account reads | google-ads-mcp and similar | out of scope (needs an account and credentials) | none | not yet |
| Ad copy and creative production | none | out of scope (copywriting and design plugins) | none | not yet |
| Landing page speed and CRO | none | out of scope (`pro-quality` web performance, design plugins) | none | not yet |
| SEO, email, CRM lifecycle | none | out of scope (no owner in this repo) | none | not yet |
| Tag and container implementation | none | out of scope (the coding session) | measurement-strategy-stays-quiet | not yet |
| Tax, accounting, privacy law, platform policy | none | out of scope (the owner's advisers) | unit-economics-stays-quiet | not yet |
| Feature experiments in product code | none | out of scope (the coding session) | experiment-design-stays-quiet | not yet |
| Conversion lag curve estimation | none | gap | none | not yet |
| Impression share and auction insight analysis | none | gap | none | not yet |
| Geo test and synthetic control computation | none | gap | none | not yet |
| Always-valid sequential tests and variance reduction | none | gap | none | not yet |
| Seasonal and statistical forecasting | none | gap | none | not yet |

Counts across 45 rows: 32 shipped (2 with a stated limit), 1 optional upstream, 5 gaps, 7 out of scope.
Eval evidence exists for 20 rows and does not exist for the rest.

## Ranked gap list

1. Live runs of the new eval cases.
   Nothing here is demonstrated.
   Closing it means running `claude plugin eval plugins/pro-marketing` on the maintainer's go-ahead, with a pinned model and recording the result.
2. Conversion lag curves.
   Every diagnosis depends on the last days being incomplete.
   A `lag` command could take a daily export with a conversion date and a click date and return the share of conversions that arrive by day N.
   It needs a new input format and tests.
3. Geo and synthetic control computation.
   The design guidance is text.
   A `geo-power` command could estimate the detectable lift from a regional weekly series.
   It needs a defined method (difference in differences first) and a fixture.
4. Evals for the shipped rows with no evidence: PMax, Microsoft Advertising, LinkedIn, TikTok, LTV and payback, pacing, consent and server-side, test sizing.
   Each needs a fixture and a grader, about an hour apiece.
5. Impression share and auction insight analysis.
   Needs a column map for the common exports and a loss decomposition (budget against rank).
6. Sequential tests and variance reduction.
   A mixture sequential probability ratio test is the usual choice.
   It needs careful unit tests and a plain-language output.
7. Seasonal forecasting.
   Needs at least a year of data from the person, a method choice and an honest range.
8. A pinned review of Insightful-Pipe/paid-media-skills for Microsoft Ads and other platform checklists.
   A candidate registry row only if the skills prove connector-free and the pin is stable.
9. Vendor fact refresh.
   Learning thresholds, windows and defaults in the platform references are perishable.
   Fetch each page in the `sources.md` files and date-stamp what holds.

## Things not verified in this pass

- Vendor help URLs in the `sources.md` files were checked for a response and a title only.
  Meta Business Help pages returned no readable title and are unverified.
- Platform-specific thresholds (learning counts, windows, budget overspend rules) are stated as "read the current text" and not as numbers.
- No live eval run exists.
- The cadence and thresholds in the reference files are working defaults and not standards.
  Each has a flag: a margin of safety inside 10 percent is called break-even (`economics --break-even-band`), a change set over 30 percent of rows is staged (`bulk-diff --max-share`), a budget move over 50 percent is flagged (`bulk-diff --max-change`), a budget rise over 20 percent may restart learning (`bulk-diff --learning-reset-change`) and a conversion rate step needs 30 conversions on each side (`decompose --min-step-conversions`).
