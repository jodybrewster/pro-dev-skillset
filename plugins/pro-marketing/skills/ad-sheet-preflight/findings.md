# Findings

Row numbers are 1-based and the header is row 1.

| Kind | Meaning | Usual fix |
|---|---|---|
| `duplicate_row` | Two rows are identical | Remove one after checking it is not intended |
| `duplicate_key` | A spec `unique` tuple repeats | Differentiate the rows or remove one |
| `missing_field` | A required column is empty (with a spec), or with no spec a cell is empty in a column that is filled in at least 80 percent of rows | Fill it from the source of truth |
| `too_long` | Value longer than `max_length` | Shorten it, counting characters as the spec states |
| `malformed_url` | Not an http or https URL or cannot be parsed | Correct the scheme or the host |
| `conflicting_budget` | One group carries more than one budget, or the same number in two currencies (`$100` and `EUR 100` are two budgets) | Ask which value is intended and which currency |
| `missing_creative` | A creative cell is empty or its name is not in the supplied list | Fix the spelling or add the asset to the list |
| `invalid_value` | A value is outside the allowed list or a budget is not a number | Use an allowed value |
| `missing_column` | A column the spec names is not in the sheet | Fix the column name in the spec or the sheet header |
| `formula_like_cell` | A cell starts with `=`, `+`, `-` or `@` | Review the cell before opening the file in a spreadsheet |

Without a spec the checker runs only the generic checks, the ones that need no spec.
Expect duplicate rows, formula-like cells, malformed URLs in any column whose name contains "url", conflicting budgets between a column named like "budget" and a column named like "campaign" and `missing_field` for near-complete columns.
With fewer than 3 rows the near-complete check does not run.
It prints "platform compatibility: unverified (no spec supplied)".
Repeat that line in the report.

Report counts by kind first and the rows second.
