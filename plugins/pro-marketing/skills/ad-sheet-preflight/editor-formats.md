# Bulk editor and sheet formats

Platforms offer a bulk editor, a desktop editor and an upload sheet.
Their column names, row types and rules differ by platform and change over time.
This plugin never infers a format from column names and never claims a sheet will import.
Work from the format documentation the person pastes and write a spec from it with [spec-format.md](spec-format.md).

## Shapes you will meet

| Shape | What it looks like | What to check |
|---|---|---|
| One row per entity, a row type column | campaigns, ad groups, ads and keywords in one file, each row naming its type | required columns depend on the row type: a rule that fits ads is wrong for keywords |
| Wide format | one row per ad with headline 1 to 15 and description 1 to 4 columns | length limits per column, duplicate headlines in one row, pinned positions |
| Long format with a key | one row per keyword with campaign and ad group keys | the keys must match across sheets: an ad group name with a trailing space is a new ad group |
| Action column | an action such as add, change or remove per row | an unintended remove, an ambiguous blank |
| Change-only upload | only changed rows with the entity key | a changed row missing its key creates a new entity instead of editing |

## Checks specific to editor files

1. Key integrity: campaign and ad group names match exactly across rows and files.
   Hidden differences are trailing spaces, non-breaking spaces, case and curly quotes.
2. Row type consistency: each row has the columns required for its type and none that its type forbids.
3. Status and action: blank means leave or means default, depending on the editor.
   State which, from the documentation and refuse to guess.
4. Budget and bid cells: units (currency units against micros), decimal separators (comma against dot), a percent sign and the currency of the account.
5. Text limits count characters differently across editors (some count a trailing space, some count wide characters as two).
   Use the documented count and mark the difference as unverified when none is given.
6. Final URLs and tracking templates: a template placed at the wrong level is overridden, a template with a stray space breaks every click.
7. Match type notation: bracket, quote or word forms against a column of values.
8. Encoding and delimiter: UTF-8 with or without a byte order mark, tab or comma, a locale-specific export that uses semicolons.
9. Sheet size: row limits per upload and character limits per cell.
10. Spreadsheet damage: a number turned into a date, leading zeros dropped, a long id shown in scientific notation, a formula-like cell.

## What the checker covers

The script covers duplicates, required fields, lengths, URLs, budget conflicts inside a group, creative references, allowed values and formula-like cells.
It does not know an editor's row types or notation: express what you can in the spec and list the rest as not checked.
`bulk-diff` compares keys and cells exactly as written.
A key that differs only by whitespace (a trailing or non-breaking space) or case shows up as an added row and a missing row for what may be one entity and the script adds a `key_whitespace_or_case` issue that shows both keys with the hidden characters spelled out.

## Hand-off

Name what was checked, what was not and what the documentation said.
State: "platform compatibility: unverified" unless the spec came from that platform's documentation and even then the checker only tests the rules in the spec.
