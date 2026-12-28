# Why platform totals exceed backend totals

Seven causes explain most gaps.
Name the ones the export can support and label the rest Inferred.

1. Date basis: one platform books a conversion to the click date and another to the conversion date.
2. Attribution model: each platform credits itself first.
   Several platforms can claim the same order and each is right by its own rules.
3. View-through and cross-device: some platforms count conversions without a click or across devices.
4. Counting rules: every conversion against first conversion, per event against per session.
5. Modeled conversions: consent-limited data is estimated by each platform on its own.
6. Processing lag: the newest days are incomplete.
7. Time zone and currency: mismatched day boundaries or currencies shift counts between dates.

Add one more for exports: a duplicated event, such as a browser tag and a server event both sent without a shared id, doubles a count inside one source.

## Reading the gap

- Heuristic, not a standard: a gap of roughly 10 to 30 percent between an ad platform and analytics is often explained by window, model and consent differences.
- Heuristic, not a standard: investigate above about 40 percent and always for a flipped direction, a sudden shift or a zero.
- Never state a magnitude for ad blockers, consent loss or browser limits without a source the person supplies.
  Those figures date fast.

## Phrasing

Use "consistent with" and "coincided with".
Do not write "caused" or "because" about a gap.
Say what extra data would confirm the cause, for example the backend order list with timestamps.

Adapted from coreyhaines31/marketingskills skills/conversion-tracking references/discrepancies.md (52e78c7), MIT, Copyright (c) 2025 Corey Haines.
