# Checks and verdicts

Each check ends in exactly one verdict.
Pass needs a checked column and no findings.
The script reports findings only and gives no verdict, so the Pass, Fail or Unknown call is the reader's.
When a column is absent the script skips that check and prints a note (for the window check) or reports no finding, so read the mapped columns before calling Pass.
Unknown means the data to decide is missing.

| Check | Script codes | Needs | Fail when |
|---|---|---|---|
| Naming | `naming_convention`, `name_variants`, `missing_event_name` | `event_name` | Two or more spellings normalise to one name (case, separator or a completion suffix such as `_complete`), a name is not snake_case or a row has no name |
| Duplicate ids | `duplicate_event_id` | an id column | The same `event_id` repeats within one source, or the same order id repeats for one conversion event and one source |
| Overlapping attribution | `overlapping_attribution` | id and `source` | One order id is claimed as a conversion by several sources |
| Conversion ids | `missing_id` | id column | A purchase-type event has no `transaction_id` or `order_id` |
| Value and currency | `missing_value`, `missing_currency` | `value`, `currency` | A conversion or any row with a value or currency lacks the value or the currency |
| Window | `window_mismatch` | `attribution_window` and `--window-days` | Sources state different windows or a window differs from the expected one (`--window-days`, default 7) |
| Spec match | `not_in_spec`, `spec_event_unseen`, `missing_required_field` | `--spec` | An event is not in the spec, a spec event never appears or a required field is empty or is not a column |
| Timestamps | `bad_timestamp` | `timestamp` | A timestamp cannot be parsed |

## Spec format

```json
{"events":[{"name":"purchase","required":["transaction_id","value","currency"]}]}
```

Ask the person to write the spec from their tracking plan.
Never infer a spec from the export and then check the export against it.

## Evidence labels

- Observed: a row in the export shows it.
- Reported: the person stated it or typed a platform total.
- Inferred: reasoned from the pattern with no row behind it.
  Use "consistent with" and name what would confirm it.

## Comparability gate before comparing two sources

Line these up first: event definition, value definition, attribution window, click or view scope, counting rule (every or first), dedup key, time zone, currency and modeled-data treatment.
If any differ, compare directionally and state the difference.
Never sum counts across platforms.

Adapted from coreyhaines31/marketingskills skills/conversion-tracking and skills/analytics (52e78c7), MIT, Copyright (c) 2025 Corey Haines.
