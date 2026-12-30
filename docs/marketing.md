# Marketing plugin guide

`pro-marketing` is an opt-in plugin for people who work with exported marketing data.
It reads files you give it and writes new files.
It never connects to an ad or analytics account.

## Install

```bash
claude plugin install pro-marketing@pro-dev-skillset
codex plugin add pro-marketing@pro-dev-skillset
```

Restart the session after installing.
The commands need Node 20 or later because the checks run as a small script on your machine.

## The eight commands

Every example below is fictional.
The output excerpts are trimmed from real runs of `plugins/pro-marketing/scripts/marketing.mjs` on the fixtures in `tests/fixtures/marketing/`.
Each command shows its input file and the script lines that matter.
The reply you get from Claude is written around those lines.

### /pro-marketing:report

Turns a campaign export into a weekly report.
Rates come from summed counts, never from an average of campaign rates.
Every report opens with a disclosure block: currency, time zone, source, attribution window, freshness and missing inputs.
It describes what happened and never claims why.
The script takes an optional `--as-of YYYY-MM-DD` date that the freshness check measures against.
Without it the date is today in UTC, so pass it when you want the same answer twice.
With `--compare` it sets a second file against the first and flags periods that are not like for like: a different number of distinct dates or a different count of each weekday.
Two seven-day weeks that start on different weekdays are like for like.
Money is never added across currencies.
The currency of a row comes from the `currency` column, an ISO code written in the value (`USD 100`) or a symbol that names one currency (the euro sign).
A `$`, yen, pound, won (`₩`) or `kr` symbol alone could be several currencies, so it is kept as "symbol only" and never turned into an ISO code.
A currency can also be declared in a money column header, such as `Spend (EUR)`, `Revenue [USD]` or `Amount spent USD`.
It applies to every unmarked value in that column (`basis` is `header`).
A currency cell that holds a known currency name (`Euro`, `US dollar`, `RMB`) is read as its ISO code.
A three-letter cell that is not an active ISO 4217 code (`TBD`) is kept as written and flagged `unrecognised_currency`.
A multi-code symbol agrees with a currency cell that names any code on its list and with any code that no symbol in the tool claims, so `$` with `JMD` is fine.
It conflicts with a code that another symbol claims, so `$` with `EUR` or `GBP` is a `currency_conflict`.
A one-currency symbol such as the euro sign conflicts with every other code.
When the currency cell is a bare symbol or an unrecognised name, the money cells of the row are still checked against each other, so USD spend and CAD revenue give no ROAS.
An unmarked money cell that shares a row with a marked one takes the marked cell's currency and the report raises `currency_inherited` (a warning) with the rows.
Separators follow one rule: `1,234.56` and `1.234,56` both read as 1234.56 and `12,5` reads as 12.5.
A value whose only separator is a dot followed by exactly three digits (`1.500`) is 1500 where the dot groups thousands and 1.5 where it is the decimal point.
The report refuses such a value (skipped row, reason "ambiguous decimal separator", flag `ambiguous_decimal_separator`) unless the other values in the file show the convention: a comma decimal (`1.234,56`) or a dot with another number of digits (`12.5`, `1,234.56`).
A file that shows both conventions shows neither.
A comma and three digits (`1,500`) reads as thousands unless the file uses comma decimals.
The rule applies to counts (impressions, clicks, conversions) too, and the convention is read from every numeric column of the file together.
A fractional count such as `12.5` is still accepted and shows a dot decimal.
`meta.decimal_convention` reports what the file showed.
When the file holds more than one currency the report prints one section per currency with its raw values as evidence, withholds the grand total and gives the remedy.
A symbol that disagrees with the currency column is a `currency_conflict`: the row stays out of every total.
A file with no currency information at all still totals, as an "unknown currency" with a warning.
With `--compare` each currency is compared on its own: a currency missing from one period shows "no observations" and never zero.
When the file has `business_conversions` and `business_revenue` columns it shows the over-claim ratio.

Input snippet (`weekly-current.csv`):

```
date,campaign,channel,spend,impressions,clicks,conversions,revenue,currency
2025-03-03,Alpha Search,google,100.00,1000,100,10,400.00,USD
2025-03-04,Alpha Search,google,300.00,9000,200,40,1500.00,USD
2025-03-03,Beta Social,meta,50.00,5000,50,0,0.00,USD
2025-03-05,Beta Social,meta,150.00,15000,250,0,0.00,USD
2025-03-05,Gamma Display,google,20.00,4000,40,2,60.00,USD
```

Run: `report --input weekly-current.csv --compare weekly-previous.csv --as-of 2025-03-07`.

Output excerpt:

```
## Flags

- partial_period (warning): the latest date in the input (2025-03-05) is within 3 days of 2025-03-07; conversions are often still arriving for recent days (conversion lag), so recent figures may rise

## Currency: USD

| campaign | spend | impressions | clicks | conversions | revenue | CTR | CPC | CPA | ROAS | CVR | Flags |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| (total) | 620.00 | 34,000 | 640 | 52 | 1,960.00 | 1.88% | 0.97 | 11.92 | 3.16x | 8.13% |  |
| Alpha Search | 400.00 | 10,000 | 300 | 50 | 1,900.00 | 3.00% | 1.33 | 8.00 | 4.75x | 16.67% |  |
| Beta Social | 200.00 | 20,000 | 300 | 0 | 0.00 | 1.50% | 0.67 | n/a | 0.00x | 0.00% | low_volume |

- Beta Social: CPA n/a (zero conversions)
- Beta Social: low_volume (conversions 0 < 10); thresholds are min clicks 100, min conversions 10
```

The comparison table gives each group a change such as `400.00 -> 400.00 (+0.00, +0.0%)`.
A group missing from the earlier file, here Gamma Display, shows `n/a (no previous)`.

A file with mixed currencies (`mixed-currency.csv`, headers `Day,Campaign Name,Cost,Impr,Clicks,Conv,Conversion Value,Currency,Notes`) maps the common export headers and prints:

```
- mixed_currency: more than one currency (EUR, USD); figures are reported per currency and never summed across them, so there is no grand total
```

The same holds when the currency is only in the values.
A file with the header `campaign,spend` and the rows `A,$100` and `B,€100` prints:

```
- mixed_currency: more than one currency ($ (symbol only), EUR); figures are reported per currency and never summed across them, so there is no grand total
- ambiguous_currency_symbol (warning): $ (could be USD, CAD, AUD, NZD, HKD, SGD, MXN, ARS, CLP, COP, UYU, TWD) written without an ISO code; the symbol is not mapped to an ISO code and its rows are kept apart from every other currency marker

Grand total: withheld - more than one currency ($ (symbol only), EUR). Figures stay per currency below.
Remedy: Add a currency column with ISO 4217 codes (such as USD or EUR) on every row or write the code in each value (USD 100). To get one total, convert to a single currency outside this tool, state the rate source and date, then run the report on the converted file.
```

Each currency section lists the raw cells it was built from.
The JSON carries the same facts: `current.money.grand_total.status` is `ok` or `withheld` and each entry of `current.currencies` has a `basis` (`iso`, `header`, `symbol_only`, `unstated`, `label` or `mixed_columns`) and `evidence.raw_samples`.
Spend and revenue written in two currencies on one row give ROAS `n/a` with the reason, never a ratio.
`decompose` follows the same rules and flags a currency that is missing from either period (`currency_missing_in_previous`, `currency_missing_in_current`).
`bulk-diff` does not compute a percentage between `$100` and `€100`: it raises `budget_currency_change`.
It raises the same flag and computes no percentage or learning-reset risk when the row's currency column changed, as in `A,100,USD` to `A,300,EUR`.
It raises `budget_currency_unclear` when only one side names a currency.
`bulk-check` compares budgets of one campaign across rows by their currency, whether it is written in the cell or held in a `currency` column.
`economics` and `pacing` take plain numbers in one currency, refuse a value written with a symbol or code and take `--currency <ISO>` to name it in the output.

A file with `business_conversions` and `business_revenue` columns (`business.csv`) adds the platform against business table.
The store figure covers a scope, so enter it once on one row and leave the cell empty on the other rows.
An empty business cell means not reported and never zero.
The row keeps its spend, clicks and platform figures and the output counts the rows with no business figure:

```
Rows with no business figure (an empty cell is "not reported", not zero; the row still counts for spend, clicks and platform figures): business_conversions 0 of 2, business_revenue 0 of 2.
```

Two platform rows that claim 90 purchases each against one store figure of 71 look like this (`--group none` or `--group campaign`; grouping by channel would set the 71 against one platform alone):

```
Rows with no business figure (an empty cell is "not reported", not zero; the row still counts for spend, clicks and platform figures): business_conversions 1 of 2, business_revenue 1 of 2.

| Scope | platform conv | business conv | platform rev | business rev | over_claim_conversions | over_claim_revenue |
| --- | --- | --- | --- | --- | --- | --- |
| (total) | 180 | 71 | 9,000.00 | 3,550.00 | 2.54x | 2.54x |
```

The business table for `business.csv`:

```
| campaign | platform conv | business conv | platform rev | business rev | over_claim_conversions | over_claim_revenue |
| --- | --- | --- | --- | --- | --- | --- |
| (total) | 50 | 28 | 5,000.00 | 2,800.00 | 1.79x | 1.79x |
```

### /pro-marketing:ads-audit

Audits an ad performance export.
Each finding carries its evidence, a confidence level and the confounders to rule out.
Each signal ends in one call: HOLD, FIX, TEST or INVESTIGATE.
It proposes at most one prioritised test and changes nothing in any account.
The evidence comes from the same `report` script run on the recent period with the prior period as `--compare`.
Pass `--as-of YYYY-MM-DD` for a repeatable freshness check.

Input snippet (`weekly-previous-short.csv` as the prior period, `weekly-current.csv` as the recent one):

```
date,campaign,channel,spend,impressions,clicks,conversions,revenue,currency
2025-02-24,Alpha Search,google,200.00,8000,200,20,700.00,USD
2025-02-25,Alpha Search,google,200.00,8000,200,20,700.00,USD
```

Run: `report --input weekly-current.csv --compare weekly-previous-short.csv --as-of 2025-03-07`.

Output excerpt:

```
- partial_period (warning): the latest date in the input (2025-03-05) is within 3 days of 2025-03-07; conversions are often still arriving for recent days (conversion lag), so recent figures may rise
- unequal_periods: periods differ: current has 3 distinct dates (Mon:1 Tue:1 Wed:1), previous has 2 (Mon:1 Tue:1); changes in raw counts and spend are not like for like
```

Those two flags decide the call: with periods that are not like for like and recent days still maturing, the answer is HOLD or INVESTIGATE and the confidence is low.

### /pro-marketing:tracking

Checks an exported events file for naming variants, repeated event ids, several sources claiming one order, missing ids, values or currency and mismatches with a tracking spec.
It explains why platform totals can exceed backend orders.
It does not read live tags.
`--window-days` sets the expected attribution window and defaults to 7.

Input snippet (`events.csv`, first rows):

```
event_name,timestamp,event_id,transaction_id,source,value,currency,attribution_window
purchase,2025-03-03T10:00:00Z,e1,T100,ga4,50,USD,7d
purchase,2025-03-03T10:00:05Z,e2,T100,meta,50,USD,28d
Purchase,2025-03-03T11:00:00Z,e3,T101,ga4,30,USD,7d
purchase_complete,2025-03-03T12:00:00Z,e4,T102,google_ads,20,USD,7d
```

Run: `tracking --input events.csv --spec events-spec.json`.

Output excerpt:

```
- naming_convention: event names that are not snake_case: "Purchase" [rows 4]
- duplicate_event_id: 1 ids repeat within one source: ga4 event_id e1 (rows 2, 6) [rows 2, 6]
- overlapping_attribution: 1 orders are claimed as a conversion by more than one source: T100 (ga4, meta) [rows 2, 3]
- missing_id: 1 conversion events have no transaction_id or order_id [rows 7]
- window_mismatch: attribution windows differ across sources (ga4: 7d; meta: 28d; google_ads: 7d); expected 7d. Counts from different windows are not comparable [rows 3]
- not_in_spec: events not in the spec: "Purchase" (1), "purchase_complete" (1), "page_view" (1) [rows 4, 5, 10]
- spec_event_unseen: spec events never seen: "checkout_started"
```

### /pro-marketing:utm

Tags a batch of campaign URLs from a CSV.
Existing query strings and fragments are kept.
One convention applies: lowercase with hyphens.
`--case` takes `lower`, `upper` or `keep` and `--separator` takes `-`, `_` or `.`.
`--out` writes a new CSV with the input columns plus `tagged_url` and `issues`.
A row with personal data in the URL or in a parameter is blocked: no link is built and no message, JSON field or `--out` cell repeats the URL or the value.
The messages say "value withheld (personal data)" in its place, also for a URL that fails to parse and for case variants of an email in `utm_content`.
A number counts as a phone number only in context: a parameter named like a phone (phone, tel, mobile, msisdn, whatsapp, sms) or a value with phone formatting, such as a leading `+` or separators between digit groups, 10 to 15 digits in all.
Product IDs such as `?variant=39812345678901`, path segments and the value of `utm_id` are never read as phone numbers.
A column named `id` is not `utm_id`; only `utm_id` or `utm id` maps.
The output lists which input column became which utm key.
The script does not predict channels.

Input snippet (`utm-batch.csv`, first rows):

```
url,utm_source,utm_medium,utm_campaign,utm_content,utm_term
https://shop.example.com/sale?ref=abc&color=red#reviews,Newsletter,Email,Spring Sale,,
https://shop.example.com/old?utm_source=legacy&x=1,facebook,paid social,spring sale,,
https://shop.example.com/signup?email=jane@example.com,google,cpc,brand,,
```

Output excerpt:

```
- Mapped columns: url <- url, utm_source <- utm_source, utm_medium <- utm_medium, utm_campaign <- utm_campaign, utm_content <- utm_content, utm_term <- utm_term

| 2 | https://shop.example.com/sale?ref=abc&color=red&utm_source=newsletter&utm_medium=email&utm_campaign=spring-sale#reviews | inconsistent_case, inconsistent_case, inconsistent_case |
| 3 | https://shop.example.com/old?utm_source=facebook&x=1&utm_medium=paid-social&utm_campaign=spring-sale | inconsistent_case, overwrote_existing |
| 7 | (not built) | personal_data |

- row 3: overwrote_existing - replaced existing utm_source in the destination URL
- row 7: personal_data - email address in destination URL; parameter name "email" in destination URL
```

### /pro-marketing:bulk-check

Preflights a bulk ad sheet against a spec you supply, before your team uploads it with its own tool.
Without a spec it runs generic checks and says `platform compatibility: unverified (no spec supplied)`.
If you paste the uploader's documentation it can help you write the spec.
You review the spec before use.

Input snippet (`ad-sheet.csv`, first rows, with `ad-spec.json` limiting `headline` to 30 characters):

```
campaign,ad_group,headline,description,final_url,daily_budget,image_ref,status
Brand,Core,Buy Shoes Today,Great shoes,https://shop.example.com/shoes,20,shoes.png,enabled
Brand,Core,Buy Shoes Today,Great shoes,https://shop.example.com/shoes,20,shoes.png,enabled
Brand,Core,A headline that is far too long for thirty chars,Short,https://shop.example.com/shoes,25,shoes.png,paused
Brand,Boots,Boots Sale,,not a url,20,boots.png,enabled
```

Run: `bulk-check --input ad-sheet.csv --spec ad-spec.json`.

Output excerpt:

```
platform compatibility: unverified (checked against the supplied spec only)

## conflicting_budget (5)

- row 2, daily_budget: campaign "Brand" has different budgets on different rows: 20, 25

## duplicate_key (1)

- row 3, campaign+ad_group+headline: same campaign + ad_group + headline as row 2

## too_long (1)

- row 4, headline: headline is 48 characters, the limit is 30

## malformed_url (1)

- row 5, final_url: not a valid http(s) URL: "not a url"
```

A spec that is not the right shape, for example `"unique": "campaign"` or an `allowed_values` entry that is not an array, stops the run with exit code 2 and a message such as `spec: "unique" must be an array of column-name arrays, for example [["campaign", "headline"]]`.

The same sheet run without `--spec` prints `platform compatibility: unverified (no spec supplied)` and only the generic findings: `conflicting_budget`, `duplicate_row`, `malformed_url`, `missing_field` and `formula_like_cell`.
The headline length, the duplicate key, the creative list and the allowed values need the spec.

## Depth: analysis, economics, experiments and measurement

Three further commands cover the work a senior performance marketer does around the weekly numbers.
Each one has its own skill with reference files that are read on demand and a command in the same script.
The arithmetic is in `scripts/marketing.mjs`.
Every example below is fictional and the fixtures are in `tests/fixtures/marketing/`.

### /pro-marketing:experiment

Sizes a test or reads a finished one from counts.
`power` gives visitors per arm from a baseline rate and the smallest lift worth acting on, or the lift a given sample can detect.
`ab-test` returns the lift, an interval, a p-value and a verdict.
It blocks the read on a sample ratio mismatch and answers keep running when the planned sample is not reached.
It applies a stricter bar for repeated looks and for several comparisons.
A 3.0 percent against 3.9 percent result that was read five times on day 4 of a planned 20,000 per arm comes back as `keep_running`.
The false positive figures for repeated looks (about 8 percent at 2 looks and 14 percent at 5) and the Pocock bounds were checked by simulation.

### /pro-marketing:economics

Works from the owner's own numbers.
`economics` returns contribution per order, break-even CPA and ROAS, platform ROAS corrected for over-claim and incrementality, LTV to CAC and payback.
It will not run without a gross margin.
It labels any missing correction as the optimistic case.
`pacing` returns the straight-line pace, the spend still needed per day and a projection from the recent run rate.

### /pro-marketing:measurement

Advice on which source decides which question.
It builds a comparability matrix for platform, analytics and backend counts, lists the causes of a gap with the evidence that confirms each, designs a holdout or geo test and checks whether a mix model is appropriate.
It never sums conversions across platforms and never turns a gap into a multiplier.

### Added script commands

| Command | Used by | What it does |
|---|---|---|
| `decompose` | `ads-audit` | Splits a CPA move into CPM, CTR and CVR terms that add exactly, separates mix from rate by group, compares platform with business counts and finds a step in conversion rate. |
| `economics` | `unit-economics` | Contribution, break-even, adjusted ROAS, LTV to CAC, payback. |
| `pacing` | `unit-economics` | Budget pace and projection. |
| `power` | `experiment-design`, `measurement-strategy` | Sample size, detectable lift, duration. |
| `ab-test` | `experiment-design` | Two-proportion read with split, peeking, comparison and guardrail checks. |
| `bulk-diff` | `ad-sheet-preflight` | Change set between two sheets with flags for large budget moves and status, bid, URL, match type and negative changes. |

Excerpt, `decompose` on a 14 day CPA rise from 12.50 to 18.25 with flat traffic:

```
| cvr | 0.05 | 0.034756 | -30.5% | 96.2% | 5.52 |
Source check: platform conversions -28.7%, business conversions +2.6%
Conversion rate step at 2026-11-23: 0.05 to 0.019512
```

Reference files added to existing skills: paid search, paid social, CPA decomposition and creative analysis under `ads-audit`; consent and modelling and server-side and offline conversions under `tracking-audit`; editor formats and safe change sets under `ad-sheet-preflight`; executive reporting under `campaign-report`.
The capability map, the coverage table and the ranked gap list are in `plugins/pro-marketing/CAPABILITIES.md`.

## Minimum inputs

| Command | Minimum |
|---|---|
| `/pro-marketing:report` | A CSV with campaign, impressions, clicks, spend and a conversion count. Add revenue for ROAS. A `date` column lets the freshness and comparison checks run. |
| `/pro-marketing:ads-audit` | Two CSVs (recent and prior period) with date, campaign, channel, spend, impressions, clicks and conversions. Put the ad name in the `campaign` column for creative checks. |
| `/pro-marketing:tracking` | A CSV with `event_name`, `timestamp` and one of `event_id`, `transaction_id` or `order_id`. Add `source`, `value`, `currency` and `attribution_window` for more checks. |
| `/pro-marketing:utm` | A CSV with `url`, `utm_source`, `utm_medium` and `utm_campaign`. |
| `/pro-marketing:bulk-check` | The sheet as CSV. A spec in JSON for platform-specific rules. For a change set add the account's current export and the key columns. |
| `/pro-marketing:experiment` | Visitors and conversions per arm. For planning, the baseline rate, the smallest lift worth acting on and daily traffic. |
| `/pro-marketing:economics` | Order value, gross margin, variable costs and return rate from the owner. Platform ROAS and the platform to business conversion ratio for the correction. |
| `/pro-marketing:measurement` | The figures that disagree with their windows and date ranges, the decision at stake and a backend count. |

## Anonymise an export before use

1. Delete columns you do not need, especially names, emails, phone numbers and customer ids.
2. Replace account names and order ids with short labels such as `acct-1` and `T-1001` if the real ones are sensitive.
3. Keep the dates, counts and the columns the checks use.
4. Check that no cell starts with `=`, `+`, `-` or `@` unless it is a real number.
5. Save the copy under a new name and keep the original untouched.

The checks refuse to overwrite their input and treat every cell as data.

## What it does not do

- No live account access.
  It never logs in to an ad or analytics platform and never asks for credentials.
- No uploads.
  It does not upload ads, publish sheets or call a platform API.
- No spend changes.
  It does not pause, rename, rebudget or edit anything.
- No platform compatibility claim without a spec.
  Without your spec, compatibility is unverified.
  The plugin never guesses which uploader you use.
- No causal attribution.
  A report can say two things moved together.
  It cannot say one caused the other.

## Upstream material adapted

- Insightful-Pipe/marketing-skills at efba88bf161b501e20b8f900de0f0764291604d7: `skills/bulk-utm-links`, `skills/blended-roas-report`, `skills/ad-creative-fatigue-detector`.
  MIT, Copyright (c) 2026 InsightfulPipe.
- coreyhaines31/marketingskills at 52e78c716af775e50b80f72025413872aa0b09b5: `skills/analytics`, `skills/conversion-tracking` (with `references/discrepancies.md`), `skills/attribution` and `skills/ads` audit references.
  MIT, Copyright (c) 2025 Corey Haines.

The scripts, the disclosure block, the sheet preflight and the eval cases are original to this repo.
The depth reference files are original text.
Where a method came from an upstream skill the skill's `sources.md` names the repository and the commit.

## Upstream review for the depth pass (2026-12-28)

Read through `gh api` only: nothing was installed or run.
No registry row is proposed from this pass.

| Candidate | Licence | What it is | Verdict |
|---|---|---|---|
| googleads/google-ads-mcp (70f2665fda9e) | Apache-2.0 | Official Google Ads MCP server: GAQL reads and guarded mutations behind propose and confirm | Not a skill and it needs an account and credentials. It breaks the no connector rule. Optional for an owner who wants live reads: use it outside this plugin. |
| pipeboard-co/meta-ads-mcp (5ba9b7da21ac) | NOASSERTION | Meta Ads MCP server | A connector with no clear licence. Rejected. |
| mathiaschu/meta-ads-analyzer (66b4bfedd50f) | MIT | Meta analysis skill plus an MCP server | The skill tells the model to call the recommendations API first, so it assumes a connector. Its breakdown effect rule (a higher average cost in a breakdown can mean the system found low marginal cost first) was read for method and is stated in `paid-social.md` in original words. |
| Hiberius/incrementality-testing (c964517e84a8), maissabounar/incrementalist (6430faf12293), MadalaVijay/incrementality-skills (4ec8c278594f) | MIT | Experiment and holdout skills, some with Python scripts | Zero stars, created within the last four months, scripts that need a Python environment. Read for method only. Not proposed. |
| Insightful-Pipe/paid-media-skills (c36b3ce79bd1) | MIT | Microsoft Ads, TikTok, Pinterest and other platform skills from the same mirror of a hosted product as the pinned marketing skills | Same pin caveat as the pinned repo: automated syncs, tied to a hosted account for live data. Not reviewed in depth this pass. A later pass could pin and review the Microsoft Ads skills. |
| Ryze-AI-Adgent/marketing-engineering-skills, hyperfx-ai/marketing-skills, dgtldept/claude-marketing | none, MIT, MIT | Large community collections | Seen in the search only. The first has no licence. None was reviewed. |

Platform behaviour (learning thresholds, windows, defaults) is perishable.
The reference files say which statements to verify against current vendor documents and each `sources.md` lists the pages.
