# Sources for experiment-design

URLs were not re-fetched in this pass: check each against the current page before quoting from it.

- Kohavi, Tang and Xu, Trustworthy Online Controlled Experiments (Cambridge University Press, 2020): sample ratio mismatch, guardrail metrics, A/A tests, novelty effects, variance reduction.
- Evan Miller, How Not to Run an A/B Test: https://www.evanmiller.org/how-not-to-run-an-ab-test.html
- Armitage, McPherson and Rowe, Repeated significance tests on accumulating data, Journal of the Royal Statistical Society A, 1969: the inflation of false positives with repeated looks. The figures in `reading-results.md` were also checked by simulation in this pass.
- Pocock, Group sequential methods in the design and analysis of clinical trials, Biometrika, 1977: the constant nominal bound for equally spaced looks. The five critical values used by the script (2.178, 2.289, 2.361, 2.413, 2.555 for 2, 3, 4, 5 and 10 looks at an overall two-sided 0.05) were checked by simulation in this pass.
- Sample size for two proportions: the normal-approximation formula in any standard text (for example Fleiss, Statistical Methods for Rates and Proportions); the script's 3 percent baseline and 10 percent relative lift result (53,211 per arm) was checked by hand.
- Bonferroni correction for several comparisons: any standard statistics text.
- Upstream idea source read for method, nothing copied: Hiberius/incrementality-testing (c964517e84a8, MIT) on checking randomisation first and valid-when-peeking tests.
