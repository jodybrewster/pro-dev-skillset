# Paid social: Meta, LinkedIn and TikTok

Read this when the data is an ad set, ad or audience export from a social platform.
Platform rules and defaults change often: check the vendor documentation listed in `sources.md` before stating one as current.
Everything here is diagnosis from exports with no account access.

## Evidence to ask for

- Ad-level export with impressions, reach, frequency, link clicks (not all clicks), spend, results and the result definition.
- The attribution setting on each column, because platforms report several windows side by side.
- Placement, age, gender and device breakdowns for the same dates.
- Audience definition and size per ad set and whether audiences overlap.
- Creative inventory with launch dates, format and the concept each ad tests.
- The change history, especially edits that restart learning.
- A backend count of orders or qualified leads for the same dates.

## Learning phase

Delivery systems need a minimum flow of optimisation events before they stabilise.
The vendor documents a count over a window (for Meta, a number of optimisation events in a week) and the figure differs by platform and objective: read the current text.
Signals the ad set is learning-limited: results below the threshold, unstable daily CPA, a "learning limited" status, many ad sets splitting a small budget.
The cure for learning-limited is fewer ad sets with more budget each, a higher-funnel optimisation event with more volume or a longer window.
It is not another bid change.
A significant edit (budget jump, new creative in an ad set, audience change, bid or optimisation change) restarts learning: attribute a CPA wobble in the following week to the edit before blaming the market.

## Creative fatigue

Fatigue is a time-series claim: frequency rising while CTR falls for the same audience, with CPM flat or rising and spend steady.
Frequency alone is not fatigue: a retargeting pool at high frequency can convert well.
Age alone is not fatigue: a creative may run for months if its audience keeps refreshing.
Checks, in order:

1. Is the drop campaign-wide? If the whole campaign fell, the cause is not one ad.
2. Is it concentrated in the ads that carry most of the spend? A spend share of 70 percent or more in ads older than the account's typical lifespan is a risk, not proof.
3. Did the audience shrink or saturate? Reach growth flattening while impressions grow means the same people are being served more often.
4. Did a new creative take share? Check for spend moving to a launch, which resets frequency and flatters the account.

Evidence needed to call fatigue: at least 30 clicks in the peak period, a sustained decline from peak, frequency data and no confounder open.
Without frequency say MISSING and call it low confidence.
Do not output a fatigue score.

## Audience and structure

- Overlap: two ad sets targeting overlapping audiences compete in the same auction and raise each other's CPM.
- Size: a small audience (common on LinkedIn) saturates in days: reach plateaus and frequency climbs fast.
- Broad targeting with strong creative and clean conversion signals often beats narrow interest stacks on the auto-optimising platforms.
  Treat that as a test to run and not a rule to assert.
- Prospecting and retargeting need separate reads: blended ROAS flatters prospecting when retargeting is harvesting demand that was already there.
- Exclusions: purchasers and recent leads in prospecting ad sets, or else prospecting spend buys existing customers.

## Meta notes

Advantage+ shopping and sales campaigns and Advantage+ audience hand targeting and placement to the system.
The reporting trade-off: fewer levers and less breakdown visibility, so an existing-customer share is not visible unless the account reports it.
Ask for the new-customer share the platform reports and treat it as a platform claim.
Attribution windows differ by column (click and view combinations): a large view-through share makes the result sensitive to the window and the real effect uncertain (as a rough heuristic and not a platform rule, treat a share above a third as large).
Breakdown effect: a segment with higher average CPA in a breakdown report may be absorbing the marginal budget at low marginal cost.
Do not recommend removing a placement or an age group from a breakdown average alone: frame it as a test.

## LinkedIn notes

Cost per click is high, audiences are small and B2B cycles are long: the click-to-qualified-lead delay can exceed the report window.
Judge on pipeline or qualified leads from the CRM and treat form fills as an intermediate result.
Lead gen forms give more leads at lower cost per lead and lower quality than a landing page: compare at the qualified stage.
Frequency and audience size matter more than creative age.
Title and company targeting is only as accurate as the profiles: lean on company lists for account-based work.

## TikTok notes

Creative lifespan is short and format native content matters: expect fatigue in days or weeks, so a creative pipeline is the lever, not a bid.
A minimum event flow is documented to exit learning: read current guidance.
Reporting differs between views and clicks and includes engaged-view conversions: state which is in the numbers.
Spark or partner content carries social proof the ad account's own creatives lack: compare it separately.

## Failure modes

- Calling fatigue from ad age or frequency alone.
- Pausing a segment from a breakdown average.
- Reading blended ROAS across prospecting and retargeting.
- Treating view-through conversions as clicks.
- Restarting learning with edits during the read.
- Comparing LinkedIn lead cost with Meta lead cost without a qualified-lead stage.
