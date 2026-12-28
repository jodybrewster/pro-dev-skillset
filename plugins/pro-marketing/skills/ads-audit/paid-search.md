# Paid search: Google Ads and Microsoft Advertising

Read this when the data is a search campaign, a search terms report, keyword rows or a bidding question.
Everything here is diagnosis from exports.
The skill does not touch an account.
Platform behaviour changes often: where this file states a vendor rule, check the vendor documentation listed in `sources.md` before relying on it.

## Evidence to ask for

- Search terms report (not just keywords) with clicks, cost, conversions and match type for 30 or more days.
- Brand versus non-brand split, because brand terms convert at a rate that hides everything else.
- Impression share, lost impression share to budget and to rank, by campaign.
- Bid strategy, target and the date each last changed.
- The change history.
- Quality score components at keyword level, if keywords are in play.
- For Performance Max: asset group and channel reporting, search category or search term insights and the brand exclusions in place.

## Query mining

A search terms report is read by theme, not by row.
Group terms by intent: brand, competitor, product category, problem phrase, informational, jobs and free, irrelevant.
Compute CPA and conversion rate per theme from summed clicks and conversions.

Decision rules:

- A term with 2 clicks and no conversion is noise: no action, no negative.
- A negative needs evidence of irrelevance (the meaning does not fit the offer) or a theme that has spent a meaningful amount of clicks with no conversion.
  State the volume in clicks, not currency.
- A term that looks off-topic but converts is a finding, not a negative candidate.
  Check what it means before excluding it.
- A converting term that is not an exact keyword is a candidate to add as a keyword to control bid and message.
- Negatives do not match close variants: an exact negative for "boots" does not block "boot".
  List singular, plural and misspelling forms if the intent is the same.
- A negative added at account or shared-list level has a wider blast radius than one at ad group level.
  Name the level and the campaigns it touches.

## Match types and drift

Exact, phrase and broad each widen what a query can trigger and close variants widen exact and phrase further.
Broad match with a conversion-based bidding strategy relies on the bidding signal to filter intent: it works when conversion tracking is clean and fails quietly when it is not.
Signals of match type drift: the share of spend on terms that are not keywords rises, the average query is longer or vaguer, the conversion rate on the non-exact share is lower than exact.
Fix order: tracking quality first, negatives second, match type narrowing third.

## Bidding strategies and learning

| Strategy | Needs | Fails when |
|---|---|---|
| Manual or enhanced CPC | judgment, time | many keywords with sparse data, nobody maintains it |
| Maximise clicks | a traffic goal, a bid cap | the aim is conversions, it buys cheap low-intent clicks |
| Maximise conversions or conversion value | steady conversion volume, accurate tracking | volume is thin, tracking is wrong, the budget is capped |
| Target CPA or target ROAS | a stable history at the target, volume | the target is far from the recent actual, the campaign is in learning |

After a strategy change, a large target change, a large budget change or a conversion action change, the system re-learns.
Judge the result only after the learning period: the vendor documents a window of days or a count of conversions and the exact figures change, so read the current guidance.
During learning, volatile CPA is expected: the call is HOLD with a stated review date, not FIX.
Changing the target again during learning restarts it and is a common self-inflicted cause of a long unstable period.
A target far below the recent actual CPA starves delivery: impressions and spend fall, CPA may look good and conversions fall.
Check conversion count as well as CPA before praising a lower CPA.

## Performance Max

PMax pools search, display, video, discovery and other inventory in one campaign, so a good blended figure can hide a weak channel mix.
Questions to answer from exports: how much conversion value comes from branded searches (a brand exclusion or a brand-only search campaign beside it changes this), what the asset group reporting says about which assets carry the result, whether new customer value is separated.
PMax cannibalising brand search is a hypothesis to test with a brand exclusion or an experiment, not a fact to assert from a reduction in brand search conversions.
Final URL expansion and automatically created assets change what is shown: ask whether either is on.
Reporting is limited, so a claim about channel-level performance needs the channel report and is otherwise labelled unknown.

## Quality score

Quality score is a diagnostic from expected CTR, ad relevance and landing page experience, each rated below average, average or above average and it is estimated at auction time.
It is not a key performance indicator and not an input to a profit decision.
Use the three component ratings to find the weak part: low expected CTR points to ad text and query match, low ad relevance to a keyword and ad mismatch within the ad group, low landing page experience to page content, speed or mobile layout.
A below-average component on a keyword with little traffic is not worth work.
A below-average component on a keyword that carries spend is worth a hypothesis and a test.

## Microsoft Advertising notes

Most accounts start as an import of Google Ads campaigns.
Check what the import did not carry: bid strategy settings, audience and demographic bid adjustments, conversion goals and the UET tag mapping.
Volume is smaller, so learning takes longer and thresholds for low volume apply sooner.
The audience mix differs (older, more desktop, more B2B in many accounts), so do not carry Google CPA targets across unchanged.
Search partner traffic and the audience network are separate delivery surfaces: read the network split in the export.
Conversion tracking needs the UET tag and its goals: a Microsoft count of zero from a live campaign is a tracking suspect before it is a performance fact.

## Failure modes

- Adding a negative from one row of a search terms report.
- Reading CPA during the learning period and changing the target.
- Praising a lower CPA while conversions and impressions fell.
- Treating quality score as a goal.
- Reading PMax as one channel.
- Importing Google targets into Microsoft unchanged.
