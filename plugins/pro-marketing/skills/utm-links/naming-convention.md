# Naming convention

One convention applies to every link: lowercase, with a hyphen between words, in every part.
Allowed characters are `a-z`, `0-9` and `-`, plus `.` inside a partner's domain.

## The choice made

The two upstream sources disagree.
One uses a hyphen inside a part and an underscore between parts (`paid_social`).
The other uses hyphens everywhere.
This plugin uses hyphens everywhere because it is the simpler rule to state and to check by script (`--separator -` is the default).
Google's default channel rules still match `paid-social` through the `paid.*` pattern for paid mediums.
A team that already reports under underscores should keep them and pass `--separator _` for the whole batch.
Mixing both in one batch is the failure to avoid.

## Rules

- Lowercase everything.
  Analytics treats `LinkedIn` and `linkedin` as two sources and the split never merges back.
- One spelling per source: `linkedin`, never also `li` or `linkedin.com`.
- Specific but short: `blog-footer-cta`, not `cta1`.
- Campaign value pattern: `<goal>-<offer-or-theme>-<yyyymm>`, for example `launch-waitlist-202611`.
  The same launch keeps the same value on every placement.
- Keep `shop` out of campaign values unless the campaign is shopping.
  It can push every link in the campaign into a shopping channel.
- `utm_term` stays empty except for paid search keywords.
- No personal data: no emails, names, phone numbers or user ids.
  A creator's public handle is fine.
- Percent-encode values.
  Leave ad platform macros such as `{{campaign.name}}` as they are.
- Keep the allowed values in a shared sheet and build links from it.

## Existing spellings

If the analytics property already holds a different spelling, reuse the most used one so new links add to the same row.
Record it as a kept spelling.
Switching is the team's call, made once at a clean break.

Adapted from Insightful-Pipe/marketing-skills skills/bulk-utm-links (efba88b), MIT, Copyright (c) 2026 InsightfulPipe.
Adapted from coreyhaines31/marketingskills skills/analytics (52e78c7), MIT, Copyright (c) 2025 Corey Haines.
