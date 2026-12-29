# Platform versus analytics: reading the gap

## Comparability matrix

Before comparing two counts, write one row per source with these columns.
A mismatch in any cell is a cause of a gap.

| Property | Platform | Analytics | Backend |
|---|---|---|---|
| Conversion definition (purchase, lead, qualified lead) | | | |
| Counting rule (every conversion or one per click or session) | | | |
| Attribution model (last click, data-driven, position-based, first click) | | | |
| Window (click and view lengths) | | | |
| Date basis (click date, conversion date, impression date) | | | |
| Time zone and day boundary | | | |
| Currency and revenue basis (tax, shipping, refunds) | | | |
| Scope (one campaign, one channel, all traffic) | | | |
| Modelled or observed | | | |

## Causes of a gap, with evidence

1. Date basis: some platforms report a conversion on the day of the click, analytics on the day of the conversion.
   Evidence: line up the daily series with a lag and see the gap shrink over a long window.
2. Attribution model: last click gives each order to one channel, a data-driven model splits credit across touches.
   Evidence: view the same channel under two models in the analytics tool.
3. View-through credit: platforms count a conversion after an ad view with no click.
   Evidence: the platform's click-only and view-through split, where it exists.
4. Counting rule: every conversion versus one per click.
   Evidence: conversion action settings and duplicate counts per click id.
5. Modelled conversions: a platform or analytics fills in conversions it could not observe (consent denied, blocked cookies).
   Evidence: whether the column states modelled data and how consent rate has changed.
6. Processing lag: the last days are incomplete.
   Evidence: the gap is largest on the latest dates and closes as they age.
7. Time zone and currency: a day boundary shifted, or a currency conversion applied at a different rate.
   Evidence: account and view time zone settings, order currency.
8. Tracking loss: a tag not firing on some pages or devices, an ad blocker, a consent banner that blocks the tag before choice, a redirect that drops the click id or UTM parameters.
   Evidence: tag firing on a test conversion, the share of landing sessions with a click id or UTM present, the events export checked with `/pro-marketing:tracking`.
9. Duplicate or overlapping claims: several platforms claim one order.
   Evidence: the sum of platform conversions against the backend count for the same dates.
10. Offline and delayed conversions: sales closed by phone or after a long delay, imported later or never.
    Evidence: the offline import log and its lag distribution.

## Reading the size and direction

A platform above analytics above backend is the usual order for an ad platform with view credit.
Backend above all platform sums is normal when unattributed traffic converts: direct, organic and email are all credited by someone or nobody.
A platform below analytics is unusual: suspect broken tags, a counting rule, a missing import or a window shorter than the sales cycle.
A sudden change in a stable gap points to a change on the site, the tag or consent, not the market: see the step check in `ads-audit`.
A gap by channel that differs sharply from the others points to that channel's tags or its parameters.

## Which source for which decision

| Decision | Use | Because |
|---|---|---|
| How many orders and how much revenue did we have | backend | it is deduplicated and complete |
| Which campaign inside a channel does better | that platform's own data | it is consistent within the platform |
| Is a channel worth its cost overall | experiment, then backend cost per order trend | attribution cannot answer a causal question |
| What the customer path looks like | analytics, labelled as modelled and incomplete | it sees several channels |
| Board reporting | backend totals with platform splits labelled as claims | claims must not be summed |

## Conversion modelling and consent

Where consent is denied, platforms and analytics may model the missing conversions from consenting users.
Modelled counts rise as consent falls: a rising modelled share means the observed base is shrinking.
Ask for the observed and modelled split where the tool provides it.
A modelled figure is an estimate with an unstated error: do not present it to more decimals than the observed data supports.
Do not ask for or collect personal data to close a gap.
Consent configuration is the owner's decision with their legal adviser: this skill states the measurement effect only.

## Attribution models

Rule-based models (first click, last click, linear, time decay, position-based) assign credit by a formula.
Data-driven models estimate credit from path differences and need volume.
Several platforms have retired some rule-based models: check what the tool offers now.
No model measures incrementality: a model that gives paid search the credit for the click does not know whether the customer would have bought without it.
