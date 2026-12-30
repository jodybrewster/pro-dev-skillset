# Why did CPA move: the decomposition procedure

Use this when the question is "why did CPA rise" or "why did ROAS fall".
The order matters: facts first, then arithmetic, then causes and a cause is only named when its evidence is in hand.

## Step 1: make the periods comparable

Check that both periods have the same number of days and the same weekday mix.
Check that the last 3 days are not still filling in (conversion lag).
Check one currency, one time zone, one attribution window and one conversion action in both files.
A mismatch in any of these is the first finding, ahead of any cause.
The engine decomposes each currency on its own and never blends them: a currency in only one period gets a `currency_missing_in_previous` or `currency_missing_in_current` flag ("no observations", not zero) and no decomposition.
Read `money.current.grand_total` and `money.previous.grand_total`: when either is `withheld`, quote each currency's CPA move separately and do not give one blended CPA.

## Step 2: split the move arithmetically

Run `decompose` from the plugin script with the recent file as `--input` and the prior file as `--compare`.

CPA is CPM divided by 1000 times CTR times CVR.
So a CPA move has exactly three arithmetic parts and the script gives each one's share of the move and its currency amount.

| Part that moved | What it says | Causes to test next |
|---|---|---|
| CPM (price of reach) | the same impressions cost more or less | auction pressure, competitor or seasonal demand, a bid or target change, a placement or audience shift, a budget change that pushed delivery into pricier inventory |
| CTR (click appeal) | the same impressions earned fewer or more clicks | creative fatigue or a new creative, a match type or query mix shift, an ad position change, a placement mix shift, a policy disapproval |
| CVR (post-click conversion) | the same clicks produced fewer or more conversions | landing page change or outage, price or stock change, tracking or consent change, lead quality shift, a traffic mix shift toward lower intent |

The shares can exceed 100 percent or go negative when two parts move in opposite directions.
That is correct: one part can offset another.
The CPC move is the CPM and CTR parts together, so a CPC-only story is a CPM story or a CTR story.

## Step 3: split mix from rate

Run `decompose --group campaign` and read the mix and rate rows before the three parts.
The three parts describe the blended total and a blended total moves when spend shifts between groups even when no group got worse.
If every group's own CPA held or improved while the total rose, the script says so: that is a mix reversal (Simpson's paradox).
The answer then is "budget moved toward a costlier group" and the follow-up question is whether the shift was chosen or caused by the platform.
Only after mix is ruled out do the CPM, CTR and CVR parts describe a change in performance.

Group by what the account owner can act on: campaign, channel, brand versus non-brand, new versus returning, device, geography.
Run the split on more than one grouping: a mix effect hidden in one grouping often shows in another.

## Step 4: check the data before the market

Order of suspicion when CVR fell and clicks did not:

1. Is the platform count alone moving? Compare to the business count (orders, qualified leads).
   Platform conversions down 15 percent with business conversions flat is a counting problem, not a performance problem.
2. Is the drop a step or a slope? A step on one date fits a tag, page, form, consent banner, feed or checkout change.
   A slope fits fatigue, saturation, seasonality or lead quality drift.
   The script reports `cvr_step_change` only when a two-proportion test over every split tried is significant at a Bonferroni-corrected level and each side has at least 30 conversions.
   The 30 is a working default and `--min-step-conversions` changes it.
3. Does the step line up with a deploy, a consent or CMP change, a tag manager publish, a domain or redirect change, a checkout provider change?
   Ask for the change log and the tag manager version history.
4. Did the conversion action change (a primary action swapped, a secondary action promoted, a counting rule changed, an import job failed)?

## Step 5: only then talk about the auction

CPM rising with CTR and CVR flat is an auction or inventory story.
Evidence to gather: impression share and lost impression share by cause (budget versus rank) for search, auction insights for named competitors, CPM by placement and by audience for social, the bid or target changes in the change history.
A competitor entering is a hypothesis until auction insights show it.
Seasonal CPM lifts (peak retail weeks, election periods) recur year on year: ask for the same weeks last year.

## Step 6: separate the three lists

Facts: what the arithmetic and exports show.
Hypotheses: causes consistent with the facts, each with the evidence that would confirm or kill it.
Missing: inputs that would change the call, named and never estimated.

Then pick one test or one verification, not a list.
When the cause is a probable tracking break, the one action is a verification (fire a test conversion and compare, check the tag version history), not a performance change.

## Worked example: CPA up 33 percent on a price of reach

Fictional social account, EUR, two 14-day periods.
CPA went from 41.67 to 55.61.
Spend rose 27 percent while impressions fell 5 percent.
Clicks fell 5 percent and conversions fell 5 percent.
The decomposition gives CPM from 15.00 to 20.00, which carries 99.7 percent of the CPA move.
CTR held at 1.2 percent and CVR held near 3.0 percent.
Platform conversions per business order sat at 1.09 in both periods.

The daily series shows CPM climbing across the last ten days of the second period with no single day that jumps.
The conversion rate has no step and the business count fell with the platform count.
That pattern points to the auction or the audience and away from tracking.
It fits a seasonal bidding peak or a new competitor.
Both are hypotheses until the evidence arrives.

Call: INVESTIGATE, confidence medium, one action: pull CPM by placement and audience for both periods and the same weeks last year.
The check that would kill the auction story is CPM rising in only one placement or one audience, which would make it a mix or a targeting change.
Do not recommend a creative change: CTR and CVR did not move.
Do not cut budget on this evidence: the loss is in the price of reach and not in post-click quality.
