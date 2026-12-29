# Sources

Checked 2026-12-29.
Candidates were inspected through `gh api`.
This skill is original text with no copied content.
It owns general statistics in this marketplace and the references stay close to textbook material that does not date.

## Candidate skill sources

| Candidate | Licence | Last commit read | Decision | Reason |
| --- | --- | --- | --- | --- |
| anthropics/knowledge-work-plugins `data` (statistical-analysis, validate-data, explore-data) | Apache-2.0 | cda82fc (2026-12-18) | Rejected as a dependency, read as a cross-check | Wired to connector tools and slash commands; useful checklist of pitfalls (join explosion, survivorship, incomplete periods, denominator shifts) that this skill covers in its own words and extends with unit of randomisation, interference and causal limits |
| pro-marketing `experiment-design` and `measurement-strategy` | repo | this repo | Kept as the specialist owners | Sample size arithmetic scripts and media incrementality methods for marketing; this skill points to them |
| pro-ml `ml-experiments-and-validation` | repo | this repo | Kept as the specialist owner | Predictive model validation, leakage and calibration |
| wshobson/agents `business-analytics` | MIT | 6bd8827 (2026-12-25) | Rejected | Dashboard and storytelling; no inference content |
| anthropics/skills | none stated on the repo | (2026-12-22 push) | Rejected | No statistics or analysis skill in the tree |

## Reference works

| Source | Used for |
| --- | --- |
| Kohavi, Tang and Xu, Trustworthy Online Controlled Experiments (book) | Unit of randomisation, sample ratio mismatch, novelty, peeking, guardrails, winner's curse |
| Gelman, Hill and Vehtari, Regression and Other Stories (book) | Estimands, uncertainty, causal inference limits |
| Hernan and Robins, Causal Inference: What If (book) | Confounding, selection, colliders, the assumptions of each design |
| Little and Rubin, Statistical Analysis with Missing Data (book) | Missingness mechanisms and treatments |
| Efron and Hastie, Computer Age Statistical Inference (book) | Bootstrap and intervals |
| American Statistical Association statement on p-values (2016) | What a p-value does and does not say |

## Not verified

- The text of each book was not re-read for this edit.
  The references state widely taught practice and name no page numbers or figures.
- No numeric thresholds are claimed except the commonly quoted rule of three, marked approximate.
