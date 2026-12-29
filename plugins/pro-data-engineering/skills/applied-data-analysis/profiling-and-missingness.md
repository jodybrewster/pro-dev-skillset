# Profiling and missingness

## A first profile

Before any analysis, answer these from the data and write the answers down.

1. Rows and columns and the grain: one row per what.
2. Key uniqueness: do the rows equal the distinct keys.
3. Time coverage: first and last event, gaps, days of week covered, partial periods at the edges.
4. Per column: type, null count, distinct count, minimum, maximum, a few percentiles and the most frequent values.
5. Suspicious values: zero, negative, sentinel values (-1, 9999, "N/A"), future dates, placeholder text.
6. Duplicates: exact and by key.
7. Join integrity: for each foreign key, the share of rows with no match.
8. Distribution shape for numeric columns: symmetric, skewed or heavy-tailed; the mean against the median.

Reading a profile is a skill: a null rate of 3 percent can be harmless or can be the whole outcome column for one segment.
Cross-tabulate nulls against the segments that matter.

## Null, zero, blank and unknown

They mean different things and a pipeline often turns one into another.

- Null: not recorded.
- Zero: recorded as none.
- Blank string: recorded as empty.
- Sentinel: a placeholder someone chose.

Ask what each means in the source before averaging, summing or filtering.
An average that counts nulls as zero understates; one that drops them overstates if the missing are the non-purchasers.

## Missingness mechanisms

| Mechanism | Meaning | Consequence |
| --- | --- | --- |
| Missing completely at random | Unrelated to anything | Dropping rows loses power and does not bias |
| Missing at random | Depends on observed variables | Dropping rows biases unless you condition on those variables or model it |
| Missing not at random | Depends on the missing value itself | Neither dropping nor simple filling fixes it; say the answer is conditional on an assumption |

You can test some patterns (does missingness differ by segment?) but you can never prove that a value is missing at random from the data alone.
Say which mechanism you assume and why.

## What to do about it

1. Find out why: a form field optional, a tracking gap, a join that lost rows, a system outage.
2. Quantify: how much and in which groups.
3. Choose and state a treatment: restrict the claim to complete cases, impute with a stated method, add a missing indicator or collect more.
4. Run the analysis with and without the treatment as a sensitivity check.
   If the answer flips, report that.
5. Never impute silently and never impute the outcome you are studying.

## Survivorship and silent exclusion

- A dataset of current customers cannot say why customers leave.
- A dataset of completed orders cannot say why carts were abandoned.
- A filter in a view or a join type can remove a group before the analysis starts.
  Compare the row count at each step from source to analysis table.

## Profile output

Grain, key check, coverage, columns of concern with the reason, join losses, treatment decisions and the sensitivity checks planned.
