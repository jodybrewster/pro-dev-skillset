# Consent, modelled conversions and what an export can show

This file covers measurement effects only.
Consent configuration is a legal and product decision for the owner and their adviser.
This plugin never asks for personal data and never reads an account.

## What consent changes in the numbers

When a visitor denies consent for advertising or analytics storage, tags either do not fire or fire in a reduced form without identifiers, depending on the setup.
Effects to look for in an export:

- Observed conversions fall in regions or browsers with high denial and the fall is a step if a consent banner was introduced or changed on a date.
- Platform and analytics tools may add modelled conversions to partly fill the gap.
  The modelled share rises as the observed base shrinks.
- Click ids and UTM parameters may be dropped on landing, so sessions arrive as direct and a channel looks smaller than it is.
- Retargeting and remarketing audiences shrink, which raises the cost of audience campaigns.

## Consent signals and modes

Google's consent mode has signals for advertising storage, analytics storage, user data use and ad personalisation.
Two broad implementation levels exist: one where tags do not fire until consent is granted and one where tags load and send cookieless pings when consent is denied, from which modelling is built.
Which level a site uses changes what an export contains and what modelled counts can exist.
Ask which is configured and when it was last changed: the answer is a prime suspect for a step in conversions.
Eligibility thresholds apply for modelling: read current vendor text.

## Checks from an export

1. Plot conversions per day by region or by consent state if the export has the column: a step with no change in clicks is a consent or tag cause.
2. Compare the share of purchase rows with a missing source or click id over time: a rise is a loss of attribution signal.
3. Compare the ratio of platform to business conversions before and after a banner release.
4. Look for a column marking modelled rows: if there is none, say modelled and observed cannot be separated here.
5. Check whether the banner blocks tags before choice, which also hides legitimate first-party measurement.

## Rules for the reply

- State the finding as Observed, Reported or Inferred.
- Call a consent cause an inference unless the export shows consent state per row.
- Recommend the owner confirm the configuration with the person responsible and their adviser.
- Do not recommend collecting more identifiers to compensate.
- Do not suggest ways around a visitor's choice.
- Suggest aggregate alternatives: a backend order count by day, a post-purchase survey with consent, aggregate campaign-level lift tests, a mix model.

## Worked example

A site shipped a new consent banner on 12 November.
From that date, platform-reported purchases fell 30 percent while backend orders were flat.
The share of purchase rows with an empty click id rose from 4 percent to 38 percent.
Reading: the platform sees fewer purchases because fewer have its identifier, not because fewer happened.
Hypothesis list: a banner that blocks tags until choice, a redirect that drops parameters after the banner, modelled conversions not yet ramped.
Evidence that would confirm: a test purchase with consent granted and denied, the tag manager preview on both paths, the date the platform's modelling began.
Do not say conversions fell.
Say reporting fell and the business result did not.
