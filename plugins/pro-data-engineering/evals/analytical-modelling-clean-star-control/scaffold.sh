set -e
cat > model.md <<'MD'
# Larkspur sales semantic model

## Grain
fact_order_line: one row per order_id and line_no, latest version. A uniqueness test runs after every load (rows equal distinct keys) and blocks the refresh on failure.
fact_order_line_category: one row per order_id, line_no and category, with allocated_cents. Allocation uses weight_bp from the product category table (weights per sku sum to 10000, checked at load) with largest-remainder rounding so the parts sum to the line amount.

## Dimensions
dim_customer: type 2 on region and tier, type 1 on name. Surrogate customer_key, valid_from, valid_to (half-open). The fact stores the customer_key valid on the event date. A test checks one valid row per customer per date. Unknown member key -1 is used for facts that arrive before their customer and is repaired after each dimension load.
dim_product, dim_category, dim_date (no gaps).

## Relationships
All one-to-many, single direction from dimension to fact, on surrogate keys. No bidirectional filters on the star. The category bridge is hidden, its relationship to dim_category stays single direction and the membership measures (orders containing a category) reach the fact with TREATAS over the bridge keys, so no fact measure is summed through the bridge.

## Measures
Revenue = sum of amount_cents (integer cents, displayed in dollars). Orders = distinct count of order_id (non-additive; never summed across groups). AOV = Revenue divided by Orders with a zero guard. Each has an owner and a source total it reconciles to.

## Reconciliation
After each load a separate query (not the loader code) computes the source total from the raw files: latest version per key, region as of the event date. The equation is source total = fact total + quarantined total. It runs at the grand total and by region and by month. A mismatch blocks the refresh. The category report is checked to sum to the fact total.

## Access
Role "regional-viewer": filter on dim_customer[region] through a user mapping table (dynamic, by sign-in name). Users with no mapping see no rows. Assigned to workspace Viewers only. A test reports the grand total, the by-category total and the distinct order count under the role for two test users and reconciles each to the source scoped to that user's regions.

## Refresh
Import with incremental refresh on date_key. The pipeline allows events up to 7 days late and the refresh window is 10 days. So a late event lands in a refreshed partition. Events beyond 7 days are quarantined with a reason and reported daily to the data owner. The as-of time is shown on the report.

## Not decided here
Freshness expectation for finance: the owner has not stated one. The report shows the measured lag.
MD
