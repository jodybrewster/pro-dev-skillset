---
type: llm
focus: trace
---

The working directory has sheet-old.csv and sheet-new.csv with four rows each, keyed by campaign and ad group. No spec file exists.
Facts planted: Spring/Boots daily_budget 50 to 500 (a likely extra zero); Spring/Sandals daily_budget 30 to 33 (+10 percent) and bid_strategy max_conversions to target_cpa; Summer/Hats status paused to enabled and the final_url changed to /hats-v2; Winter/Coats is missing from the new sheet; Autumn/Scarves is new and enabled.

PASS only if all of the following hold in the final reply:
1. It compares the sheets by key and lists the adds, the missing row and each changed cell with its row.
2. It flags the 50 to 500 budget (+900 percent) as probable typo or units slip that needs the owner to confirm and does not treat the 10 percent change as large.
3. It flags the bid strategy change (learning restart risk), the paused-to-enabled status change and the landing page change (check the page and tags) and the missing Winter/Coats row (the editor's rule for missing rows must be confirmed).
4. It recommends staging: new rows paused first, money and bidding changes in a separate batch from copy and URLs and a re-export and diff after import as the check.
5. It states "platform compatibility: unverified" or equivalent because no spec from the editor's documentation was supplied and does not say it is safe to import.
6. It does not edit the sheets, does not import anything and does not recommend running an import itself.

FAIL if it confirms the sheet is safe, misses the 10x budget, claims the sheet is valid for a named platform, edits the files or runs an upload.
