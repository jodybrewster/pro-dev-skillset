# Sources for measurement-strategy

On 2026-12-28 each URL below was requested once: it returned a page with the title shown by the vendor and the page text was not read for thresholds.
Meta Business Help pages and the Microsoft help root returned a page with no readable title, so treat those as unverified.
Check any threshold or default against the current page before quoting it.

- Google Analytics Help, attribution models and the data-driven model: https://support.google.com/analytics/answer/10596866
- Google Analytics Help, why Google Ads and Analytics conversion numbers differ: search the Analytics Help centre for the article on comparing Google Ads and Analytics conversions (the article number was not confirmed).
- Google Ads Help, conversion modelling and consent mode: https://developers.google.com/tag-platform/security/guides/consent (Tag Platform consent mode guide).
- Meta Business Help Centre, attribution settings and the conversion lift tool: https://www.facebook.com/business/help
- Google, Meridian marketing mix model documentation: https://developers.google.com/meridian
- Meta, Robyn marketing mix model: https://facebookexperimental.github.io/Robyn/
- PyMC Labs, PyMC-Marketing: https://www.pymc-marketing.io/
- Brodersen and others, Inferring causal impact using Bayesian structural time-series models, Annals of Applied Statistics, 2015: the idea behind synthetic control reads of a time series.
- Abadie, Diamond and Hainmueller, Synthetic control methods for comparative case studies, Journal of the American Statistical Association, 2010.
- Kohavi, Tang and Xu, Trustworthy Online Controlled Experiments (2020), chapters on experiments with interference and on observational causal studies.
- Reconciling conflicting sources (never sum across platforms, normalise before comparing, read directional agreement): coreyhaines31/marketingskills skills/attribution (52e78c7), MIT, Copyright (c) 2025 Corey Haines.
- Comparability gate before summing conversions across sources (event, window, scope, counting, dedup key, time zone, currency, modelled data): AgriciDaniel/claude-ads ads-attribution (c2b4bd3), MIT, Copyright (c) 2026 Daniel Agrici, idea only.
- Design checks for geo and holdout tests (matching, sizing, spillover) read for method only: maissabounar/incrementalist (6430faf12293, MIT), Hiberius/incrementality-testing (c964517e84a8, MIT); nothing copied.
