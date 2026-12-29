# Sampling, bias and distributions

## Who is in the data

- The frame is the list the sample was drawn from.
  The population is who you want to talk about.
  The gap between them is the first threat.
- A convenience sample (people who answered, users who opened the app, customers who stayed) describes itself.
  Generalising needs an argument for why the missing differ little on the quantity of interest.
- Self-selection, non-response and survivorship all remove people for reasons that are tied to the outcome.
- Weighting to known population margins can reduce a measured imbalance.
  It cannot fix a group that is absent or a reason for non-response that is not in the weights.

## Unit of analysis and aggregation

- Analyse at the level where observations are independent or randomised.
  Users, not sessions, if users repeat.
- A pattern in group averages need not hold for individuals (the ecological fallacy) and the reverse holds too.
- Simpson's paradox: a trend that holds in every subgroup can reverse in the pooled data when group sizes differ.
  When a pooled result and a subgroup result disagree, find the variable that explains the mix and decide which level answers the question.
- Mix shift: a metric can fall because the composition moved to a lower-rate group while every group's rate improved.
  Decompose a change into rate and mix before telling a story.

## Distributions

| Shape | Typical data | Report | Watch |
| --- | --- | --- | --- |
| Roughly symmetric | Heights, many measurement errors | Mean and standard deviation | Outliers |
| Right skewed | Revenue per user, time on task, basket size | Median with quartiles and the mean with an interval | The mean is dragged by a few large values |
| Heavy tailed | Sizes, claims, popularity | Percentiles; consider the share of the total from the top few percent | A new maximum can move any average |
| Bounded counts or proportions | Conversions, clicks | Proportion with an interval from the counts | Small counts make intervals wide and asymmetric |
| Multimodal | Mixed populations | Split by the mixing variable | A single mean describes nobody |

- Always put the mean and the median of a business metric side by side.
  A large gap says skew.
- A log scale or a log transform helps with multiplicative data.
  State the transform and report results back on a scale people read.
- Percentiles need enough data in the tail.
  A 99th percentile from 200 rows is a handful of points.

## Outliers

1. Find them with a rule stated in advance, such as beyond a multiple of the interquartile range from the quartiles.
2. Find out what they are: errors, a different population or real extremes.
3. Errors: fix or remove with a note.
   A different population: analyse separately.
   Real extremes: keep them and use summaries that handle them, such as the median or a trimmed mean, alongside the full mean.
4. Never remove a point because it spoils the result.
5. Report the analysis with and without them when they move the answer.

## Time

- Weekday patterns and holidays dominate many series.
  Compare like with like: same weekdays, same position in the month, full periods.
- A trend line fitted to a short window extrapolates noise.
- Partial periods at the edge of the data make the latest point look low.
  Drop or mark them.
- A change at a known date (a release, a tracking change, a price change) is a candidate cause and also a candidate measurement break.
  Check the measurement before the product.

## Ratios

- A ratio's denominator is the first question: users, sessions or orders.
- Compute a ratio over a group from the group's sums.
  Averaging group ratios gives each group the same weight.
- A ratio with a small denominator has an unstable value.
  Show the counts beside it.
