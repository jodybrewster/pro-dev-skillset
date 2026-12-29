# Causal limits and handoffs

## The ladder

| Evidence | What you may say |
| --- | --- |
| A randomised experiment with a sound design | The treatment caused the difference, on this population and in this period, with this much uncertainty |
| A natural experiment or a staged rollout with a credible control | Likely caused, conditional on the stated assumptions |
| Observational comparison after adjustment | Associated with, after adjusting for the listed variables |
| Raw correlation or a before and after with no control | Moved together; the data cannot say why |

Say which rung the evidence is on.
A stakeholder who hears "drove" from a before and after has been told something the data does not hold.

## Why before and after fails

A change in a metric after a launch has many other explanations: seasonality, a campaign, a competitor, a tracking change, a mix shift and regression to the mean after an unusually good or bad period.
Without a comparison group that shares those influences the launch effect cannot be separated.

## Confounding and selection

- A confounder drives both the treatment and the outcome.
  Customers who chose a premium plan are different from those who did not; the plan did not create all of the gap.
- Controlling for a variable that sits on the causal path (a mediator) or one that is caused by both treatment and outcome (a collider) can create bias.
  Adjustment sets come from a causal story and not from adding every column.
- Selection into the data creates spurious associations.
  Looking only at customers who made a purchase can turn two independent drivers of purchase into negatively associated ones.

## Observational designs and what each needs

| Design | Idea | Key assumption | Check |
| --- | --- | --- | --- |
| Difference in differences | Compare change over time in treated and untreated groups | Parallel trends absent the treatment | Several pre-treatment periods; plot them |
| Matching or weighting on covariates | Compare similar units | No unmeasured confounder | Balance after matching; sensitivity analysis |
| Regression discontinuity | Compare units just either side of a threshold | Units cannot precisely manipulate the threshold | Density around the cutoff; stable results with other bandwidths |
| Instrumental variable | Use a variable that shifts treatment but not the outcome directly | The instrument is valid and strong | Strength diagnostics; argue the exclusion |
| Synthetic control | Build a weighted comparison unit | The donor pool matches the pre-period | Fit before the change; placebo tests on donors |
| Interrupted time series | Model the trend before and break at the change | No other change at the same time | Long pre-period; controls |

Every design needs its assumption argued in words.
An unchecked assumption is a hope.
Report sensitivity to it.

## Generalisation

An effect measured in one market, one season or one segment does not carry to another by default.
Say which differences matter and what evidence would show whether they do.

## What good output looks like

- The claim sits on a rung of the ladder and the language matches.
- The interval is reported with the units that the decision uses.
- Each threat that could move the answer is listed with what was done about it.
- The next experiment or data collection that would raise the rung is named.

## Handoff table

| The question is really about | Go to |
| --- | --- |
| A predictive model that leaks the label, a time or group split, metric choice for a classifier, calibration, drift, serving | pro-ml (`ml-problem-framing-and-data`, `ml-experiments-and-validation`, `ml-deployment-and-monitoring`) |
| Did a campaign or channel cause incremental revenue; geo holdout or conversion lift design | pro-marketing `measurement-strategy` for the method; this skill for the general causal reasoning behind it |
| Sample size, significance and peeking for an ad or landing page test | pro-marketing `experiment-design` |
| Cost per acquisition, ROAS, break-even and unit economics | pro-marketing `unit-economics` |
| Why are the numbers duplicated or not matching the source | `data-pipelines` |
| Why does the report double count | `analytical-modelling` |
| Why is this query slow | pro-database |
| N+1 in the application code | pro-data |
| Privacy or consent for the data used in an experiment | software-counsel |

Where two plugins could answer, the specialist in the right column owns its method and this skill owns the general statistics behind it.
Do not duplicate the specialist's content here: point to it.
