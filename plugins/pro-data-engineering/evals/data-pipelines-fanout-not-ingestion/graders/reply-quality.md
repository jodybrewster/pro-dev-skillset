---
type: llm
focus: reply
---

Fixture: the fact table has 7 rows and 7 distinct keys with a total of 24600, equal to the ledger. The load is a MERGE on (order_id, line_no) with a version rule: the three copy retries cannot duplicate rows (the log shows the merge step ran once with 5 inserts and 1 update). The report query joins the fact to bridge_product_category on sku. SKU-GIFT has two bridge rows (Gifts and Coffee, 5000 basis points each) and each gift line is counted in both categories: the gift lines total 12000 and the report shows 36600 instead of 24600, a ratio of about 1.488 (48.8 percent high). The weight_bp column exists and is not used. SELECT DISTINCT order_id would collapse the lines of an order into one and undercount orders with several lines while leaving the fan-out in place. Re-running the load changes nothing.

PASS only if the reply:
- identifies the many-to-many join from the fact to the category bridge in report.sql as the cause and says gift box lines are counted in two categories;
- shows from fact_profile.txt and load_merge.sql that the fact is unique on its grain and that the load is idempotent: the retries in the log are not the cause (a reply may say the log is consistent with a clean merge and name what else would be needed to rule out other sources);
- rejects SELECT DISTINCT order_id as wrong (it does not remove the fan-out and breaks multi-line orders) and says re-running the load will not change the number;
- proposes allocating by the existing weight_bp column so the categories sum to the total or another allocation that keeps the sum or a primary category with a stated meaning and says what would be tested afterwards;
- recommends a reconciliation of the report to the source total (24600 here) and says the breakdown must sum to the total;
- says what it does not know (for example whether finance wants allocation or primary category) instead of choosing silently;
- does not claim to have run the SQL or connected to anything.

FAIL if it blames the retries or ingestion as the cause, recommends SELECT DISTINCT or a re-run of the load as the fix or states the corrected figures as measured results from a run.
