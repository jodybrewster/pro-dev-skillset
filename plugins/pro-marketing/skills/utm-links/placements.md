# Placements and predicted channels

Starting values per placement.
Change them to match the spellings the team already reports.

| Placement | utm_source | utm_medium | utm_content |
|---|---|---|---|
| Search ad, auto-tagging off | `google` or `bing` | `cpc` | ad or asset |
| Paid social ad | the network, such as `facebook` or `linkedin` | `paid-social` | ad name |
| Organic social post | the network | `social` | date and format |
| Email | the list name | `email` | link position, such as `hero-button` |
| SMS | the list or tool | `sms` | message number |
| Creator, paid | the network | `paid-social` | `creator-<handle>` |
| Creator, commission | `creator-<handle>` | `affiliate` | network and format |
| Partner site | the partner domain | `referral` | placement on their page |
| QR or print | `flyer`, `poster` or `packaging` | `qr` | the piece and version |
| Podcast read | the show, as one word | `audio` | episode |
| Display banner | the network or site | `display` | size or creative |

Search ads with auto-tagging on need no UTM values.
Two links for two dates of one placement keep their clicks separate.

## Predicted channel

Label each source and medium pair predicted unless the analytics property already shows it.
Rules checked in order, medium matched without regard to case:

- A paid medium (matches `cp.*`, `ppc`, `retargeting` or `paid.*`) with a search, social or video source gives Paid Search, Paid Social or Paid Video.
- `display`, `banner` or `cpm` gives Display.
- `social` gives Organic Social.
- `email` gives Email.
- `affiliate` gives Affiliates.
- `referral` gives Referral.
- `audio` gives Audio.
- `sms` gives SMS.
- Anything else gives Unassigned.

`qr` lands in Unassigned by default.
Show every Unassigned row before the links go out and let the person choose a custom channel rule or accept it.
Google's published rules change.
Verified on 2026-12-28 against the upstream snapshot only, so ask the person to confirm against the current Google page.

Adapted from Insightful-Pipe/marketing-skills skills/bulk-utm-links (efba88b), MIT, Copyright (c) 2026 InsightfulPipe.
