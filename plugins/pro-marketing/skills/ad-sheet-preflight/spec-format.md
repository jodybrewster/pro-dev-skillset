# Spec format

A JSON file the person owns.
Every key is optional.
The checker applies only the keys present.

```json
{
  "required": ["campaign", "ad_group", "headline", "final_url"],
  "unique": [["campaign", "ad_group", "headline"]],
  "max_length": {"headline": 30, "description": 90},
  "url_columns": ["final_url"],
  "budget": {"column": "daily_budget", "group_by": "campaign"},
  "creative_column": "image_name",
  "creative_list": "creatives.txt",
  "allowed_values": {"status": ["enabled", "paused"]}
}
```

- `required`: columns that must not be empty on any row.
  A column that is not in the sheet is reported as `missing_column`.
- `unique`: each entry is a tuple of columns that must not repeat across rows (compared without regard to case).
- `max_length`: column name to character limit.
- `url_columns`: columns that must hold an http or https URL.
- `budget`: one budget value per group.
  Rows in a group that disagree are reported.
- `creative_column` and `creative_list`: every creative name must appear in the newline-separated list.
  A relative `creative_list` path is resolved from the folder that holds the spec.
  An empty creative cell is a `missing_creative` finding.
- `allowed_values`: column name to the values accepted, compared without regard to case.
- Any key that names a column the sheet lacks produces `missing_column` for that rule.

## Writing a spec from pasted documentation

1. Quote the sentence for each rule in your working notes.
2. Add a rule only when the text states it.
   Limits, required fields and allowed values count.
   Inferred behaviour does not.
3. List what the documentation did not cover and mark it unknown.
4. Show the spec and the unknowns to the person and wait for a yes before using it.

## Anonymising before use

Remove or replace names, emails, phone numbers and account ids.
Keep the structure, row counts and the columns the rules touch.
Never paste credentials or tokens.
