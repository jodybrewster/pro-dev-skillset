# Safe change sets

A change set is the difference between the sheet in the account and the sheet about to be imported.
Review the change set, not the whole sheet: the person approving needs to see only what moves.

## Procedure

1. Get the previous sheet: an export of the current account state taken as close to the planned import as possible.
   A stale export makes the diff wrong.
2. Run `bulk-diff` with `--input` the new sheet, `--compare` the previous sheet and `--key` the columns that identify a row (for example campaign and ad group, or campaign, ad group and keyword).
3. Read the summary: adds, missing rows, changed rows and the share of rows changed.
4. Read each flag with its row number.
5. Group the changes by risk and recommend order and staging.

## Risk classes

| Change | Risk | Why |
|---|---|---|
| Budget up or down by a large share | high | money moves at once and large moves can restart learning on automated bidding |
| Status change from paused to enabled | high | spend starts: confirm the ad and page are ready |
| Bid strategy or target change | high | restarts learning, changes delivery and cost |
| Match type change | medium | changes which queries match |
| Negative keyword added or removed | medium | traffic changes quietly and an account-level negative reaches many campaigns |
| Final URL change | medium | a broken page or lost tag costs every click |
| Ad copy change | low to medium | resets ad-level history and may need review |
| Rows missing from the new sheet | check | depends on the editor: a missing row may be ignored or removed |
| New rows | low if paused | review before enabling |

## Staging

- Import new entities paused, review, then enable.
- Change money and bidding in a separate batch from copy and URLs, so the effect of each can be told apart.
- Keep a batch small enough that the owner can name what each row did: the script flags a change set that touches more than a set share of rows (default 30 percent).
- Avoid combining a bidding change and a budget change in one batch on the same campaign.
- Do not change a campaign twice in the learning window unless it is a fix.
- Keep the previous export as the rollback file: restoring means importing it and that is only true if the editor accepts the same columns.

## Draft the change record

For each batch, current state, proposed change, expected effect, check after import and rollback.
Hand it to the account owner to approve.
This skill never imports and never recommends running the import: the owner does that in their own tool.

## Checks after the owner imports

- Re-export and diff against the intended new sheet: the diff should be empty.
- Check delivery on the changed campaigns after the platform has had time to start serving.
- Check spend against the new budgets after a full day.
- Check conversion tracking on changed final URLs with a test conversion.

## Failure modes

- Diffing against a stale export.
- A key that is not unique: duplicates make a diff unsafe.
- Treating a whitespace change as an unchanged row.
- Bundling bidding, budget and URL changes in one import.
- Skipping the post-import diff.
