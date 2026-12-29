import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  emptyWarehouse, loadProducts, loadCustomers, loadOrders, runPipeline, report, reconcile, truth, src,
  allocate, saveWarehouse, loadWarehouse, regionsFor, sourceTruth,
} from "../fixtures/data-engineering/pipeline/index.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const RUN = join(ROOT, "tests", "fixtures", "data-engineering", "pipeline", "run.mjs");
const rev = (rep, key) => rep.rows.find((r) => r.key === key)?.revenue_cents;
const sourceTruthWith = (extra) => sourceTruth({
  orderRows: [...src("orders_batch_1.csv"), ...src("orders_batch_2.csv"), ...extra],
  customerSnapshots: [src("customers_2026-02-28.csv"), src("customers_2026-03-02.csv")],
});
const factsOnly = (wh) => JSON.stringify({ f: wh.fact_order_line, d: wh.dim_customer, r: wh.rejects });

// Hand-computed expectations (cents), after dedup, latest version and quarantine:
//   O-1001 4200, O-1002 1500, O-1003 8000 (version 2, qty 2), O-1004 4500, O-1005 2400, O-1006 4000 = 24600
//   region as of the event date: North 9700 (O-1001, O-1002, O-1006), South 12500, East 2400
//   month: 2026-02 17700, 2026-03 6900
//   categories: Gifts is half of SKU-GIFT revenue (12000) = 6000, Coffee 9000 + 6000 = 15000, Merch 3600
//   the quarantined line O-0900 is 1500 and is in the source (26100 deduped) but not in the warehouse

test("a duplicate delivered by a retry is dropped and counted, not summed", () => {
  const wh = emptyWarehouse();
  loadProducts(wh, src("products.csv"), src("product_categories.csv"));
  loadCustomers(wh, src("customers_2026-02-28.csv"));
  loadOrders(wh, "orders_batch_1", src("orders_batch_1.csv"));
  loadCustomers(wh, src("customers_2026-03-02.csv"));
  const s = loadOrders(wh, "orders_batch_2", src("orders_batch_2.csv"));
  assert.equal(s.duplicates_dropped, 1);
  assert.equal(wh.fact_order_line.filter((f) => f.order_id === "O-1002").length, 1);
  assert.equal(report(wh).total.revenue_cents, 24600);
});

test("replaying a batch or the whole calendar changes nothing", () => {
  const wh = runPipeline();
  const before = JSON.stringify(wh);
  assert.deepEqual(loadOrders(wh, "orders_batch_1", src("orders_batch_1.csv")), { skipped: true });
  assert.deepEqual(loadOrders(wh, "orders_batch_2", src("orders_batch_2.csv")), { skipped: true });
  assert.equal(JSON.stringify(wh), before);
});

test("row-level idempotency holds even when the load log is lost", () => {
  const wh = runPipeline();
  const before = factsOnly(wh);
  wh.load_log = [];
  loadOrders(wh, "orders_batch_1", src("orders_batch_1.csv"));
  loadOrders(wh, "orders_batch_2", src("orders_batch_2.csv"));
  assert.equal(factsOnly(wh), before);
  assert.equal(wh.rejects.filter((r) => r.reason === "too_late").length, 1);
});

test("the same batch id with different content is refused", () => {
  const wh = runPipeline();
  const changed = src("orders_batch_1.csv").map((r) => ({ ...r, qty: "9" }));
  assert.throws(() => loadOrders(wh, "orders_batch_1", changed), /different content/);
});

test("a same-version row with different content is quarantined as a conflict", () => {
  const wh = runPipeline();
  const bad = [{ ...src("orders_batch_1.csv")[0], event_id: "E1b", qty: "5" }];
  const s = loadOrders(wh, "orders_batch_3", bad);
  assert.equal(s.rejected, 1);
  assert.equal(wh.rejects.at(-1).reason, "conflicting_duplicate");
  assert.equal(report(wh).total.revenue_cents, 24600);
});

test("a late event lands in the right month and the closed period is restated", () => {
  const wh = emptyWarehouse();
  loadProducts(wh, src("products.csv"), src("product_categories.csv"));
  loadCustomers(wh, src("customers_2026-02-28.csv"));
  loadOrders(wh, "orders_batch_1", src("orders_batch_1.csv"));
  assert.equal(rev(report(wh, { by: "month" }), "2026-02"), 9700); // what was published after batch 1
  loadCustomers(wh, src("customers_2026-03-02.csv"));
  const s = loadOrders(wh, "orders_batch_2", src("orders_batch_2.csv"));
  assert.ok(s.late >= 1);
  const late = wh.fact_order_line.find((f) => f.order_id === "O-1006");
  assert.equal(late.is_late, true);
  const m = report(wh, { by: "month" });
  assert.equal(rev(m, "2026-02"), 17700); // restated: the late line and the corrected quantity
  assert.equal(rev(m, "2026-03"), 6900);
});

test("a late event is attributed to the region the customer had when it happened", () => {
  const wh = runPipeline();
  const north = wh.dim_customer.find((d) => d.customer_id === "C002" && d.region === "North");
  assert.equal(wh.fact_order_line.find((f) => f.order_id === "O-1006").customer_key, north.customer_key);
  const r = report(wh, { by: "region" });
  assert.equal(rev(r, "North"), 9700);
  assert.equal(rev(r, "South"), 12500);
  assert.equal(rev(r, "East"), 2400);
});

test("an event older than the allowed lateness is quarantined, not dropped", () => {
  const wh = runPipeline();
  const q = wh.rejects.filter((r) => r.reason === "too_late");
  assert.deepEqual(q.map((r) => r.row.order_id), ["O-0900"]);
  assert.equal(wh.fact_order_line.some((f) => f.order_id === "O-0900"), false);
});

test("a corrected version replaces the old one and an older version never overwrites a newer one", () => {
  const wh = runPipeline();
  assert.equal(wh.fact_order_line.find((f) => f.order_id === "O-1003").amount_cents, 8000);
  const reversed = emptyWarehouse();
  loadProducts(reversed, src("products.csv"), src("product_categories.csv"));
  loadCustomers(reversed, src("customers_2026-02-28.csv"));
  loadCustomers(reversed, src("customers_2026-03-02.csv"));
  loadOrders(reversed, "orders_batch_2", src("orders_batch_2.csv"));
  const s = loadOrders(reversed, "orders_batch_1", src("orders_batch_1.csv"));
  assert.equal(s.stale_version_dropped, 1);
  assert.equal(reversed.fact_order_line.find((f) => f.order_id === "O-1003").amount_cents, 8000);
  assert.equal(report(reversed).total.revenue_cents, 24600);
});

test("SCD2 keeps both versions of a changed customer and a stale snapshot is ignored", () => {
  const wh = runPipeline();
  const c2 = wh.dim_customer.filter((d) => d.customer_id === "C002");
  assert.deepEqual(c2.map((d) => [d.region, d.valid_from, d.valid_to]), [["North", "2025-01-01", "2026-03-01"], ["South", "2026-03-01", null]]);
  const stale = loadCustomers(wh, src("customers_2026-02-28.csv"));
  assert.equal(stale.stale, 1);
  assert.equal(wh.dim_customer.filter((d) => d.customer_id === "C002").length, 2);
});

test("a fact that arrives before its customer points at the unknown member and is repaired by the dimension load", () => {
  const wh = emptyWarehouse();
  loadProducts(wh, src("products.csv"), src("product_categories.csv"));
  loadOrders(wh, "orders_batch_1", src("orders_batch_1.csv"));
  assert.ok(wh.fact_order_line.every((f) => f.customer_key === -1));
  assert.equal(rev(report(wh, { by: "region" }), "Unknown"), 9700);
  loadCustomers(wh, src("customers_2026-02-28.csv"));
  assert.ok(wh.fact_order_line.every((f) => f.customer_key > 0));
});

test("reconciliation passes on the weighted model", () => {
  const wh = runPipeline();
  for (const by of ["total", "region", "month", "category"]) {
    const rep = report(wh, { by });
    const rec = reconcile(wh, rep, truth());
    assert.equal(rec.ok, true, `${by}: ${JSON.stringify(rec.checks.filter((c) => !c.ok))}`);
  }
  assert.equal(rev(report(wh, { by: "category" }), "Gifts"), 6000);
  assert.equal(rev(report(wh, { by: "category" }), "Coffee"), 15000);
});

test("reconciliation catches a many-to-many join that doubles revenue", () => {
  const wh = runPipeline();
  const rep = report(wh, { by: "category", categoryModel: "unweighted" });
  assert.equal(rep.total.revenue_cents, 36600);
  const rec = reconcile(wh, rep, truth());
  assert.equal(rec.ok, false);
  const total = rec.checks.find((c) => c.name.startsWith("report total"));
  assert.deepEqual([total.expected, total.actual], [24600, 36600]);
  assert.match(rec.diagnosis, /multiplying fact rows/);
  // The fact table itself is fine: the fault is in the join. So the grain check alone would not see it.
  assert.equal(rec.checks.find((c) => c.name.startsWith("fact grain")).ok, true);
});

test("a total can reconcile while a slice is wrong: join the current dimension row and only the slice check fails", () => {
  const wh = runPipeline();
  const rep = report(wh, { by: "region", dimensionJoin: "current" });
  const rec = reconcile(wh, rep, truth());
  assert.equal(rec.checks.find((c) => c.name.startsWith("report total")).ok, true);
  assert.equal(rec.ok, false);
  assert.equal(rec.checks.find((c) => c.name === "region North").ok, false);
  assert.equal(rev(rep, "North"), 4200); // history rewritten: O-1002 and O-1006 moved to South
});

test("a non-additive measure is not summed across groups and a ratio is a ratio of sums", () => {
  const wh = runPipeline();
  const rep = report(wh, { by: "category" });
  assert.equal(rep.rows.reduce((s, r) => s + r.orders, 0), 9); // 5 + 2 + 2
  assert.equal(rep.total.orders, 6); // distinct orders
  const region = report(wh, { by: "region" });
  const north = region.rows.find((r) => r.key === "North");
  assert.equal(north.aov_cents, Math.round(9700 / 3));
  const avgOfRowRatios = Math.round(region.rows.reduce((s, r) => s + r.aov_cents, 0) / region.rows.length);
  assert.notEqual(avgOfRowRatios, Math.round(region.total.revenue_cents / region.total.orders));
});

test("an access boundary filters a region before any measure runs", () => {
  const wh = runPipeline();
  const north = report(wh, { by: "region", role: "north-manager" });
  assert.deepEqual(north.rows.map((r) => r.key), ["North"]);
  assert.equal(north.total.revenue_cents, 9700);
  assert.equal(report(wh, { by: "month", role: "north-manager" }).rows.length, 1);
  assert.equal(report(wh, { by: "category", role: "north-manager" }).total.revenue_cents, 9700); // the filter follows every path
  assert.equal(report(wh, { by: "region", role: "finance" }).total.revenue_cents, 24600);
  assert.equal(report(wh, { by: "region" }).total.revenue_cents, 24600);
});

test("an unknown role is default-deny and a scoped report reconciles to scoped source totals only", () => {
  const wh = runPipeline();
  assert.deepEqual(regionsFor("not-a-role"), []);
  assert.equal(report(wh, { by: "region", role: "not-a-role" }).total.revenue_cents, 0);
  const north = report(wh, { by: "region", role: "north-manager" });
  assert.equal(reconcile(wh, north, truth()).ok, true);
  // Comparing the scoped report with the unscoped source is the wrong test and fails for the right reason.
  assert.notEqual(north.total.revenue_cents, truth().reduce((s, t) => s + t.amount, 0));
});

test("allocation always sums to the whole", () => {
  for (let amount = 0; amount < 400; amount += 7)
    for (const w of [[5000, 5000], [3333, 3333, 3334], [1, 9999], [10000]])
      assert.equal(allocate(amount, w).reduce((a, b) => a + b, 0), amount);
});

test("category weights that do not sum to 10000 are refused at load", () => {
  const bad = [{ sku: "SKU-GIFT", category: "Gifts", weight_bp: "5000" }, { sku: "SKU-GIFT", category: "Coffee", weight_bp: "4000" }];
  assert.throws(() => loadProducts(emptyWarehouse(), src("products.csv"), bad), /sum to 9000/);
});

test("a stopped and restarted load from the saved JSON matches a straight run", () => {
  const dir = mkdtempSync(join(tmpdir(), "de-test-"));
  try {
    const path = join(dir, "warehouse.json");
    const wh = emptyWarehouse();
    loadProducts(wh, src("products.csv"), src("product_categories.csv"));
    loadCustomers(wh, src("customers_2026-02-28.csv"));
    loadOrders(wh, "orders_batch_1", src("orders_batch_1.csv"));
    saveWarehouse(wh, path);
    const resumed = loadWarehouse(path);
    loadCustomers(resumed, src("customers_2026-03-02.csv"));
    loadOrders(resumed, "orders_batch_2", src("orders_batch_2.csv"));
    assert.equal(JSON.stringify(resumed), JSON.stringify(runPipeline()));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("the runner exits 0 on the fixed model and 1 on the doubled one", () => {
  const ok = spawnSync(process.execPath, [RUN], { encoding: "utf8" });
  assert.equal(ok.status, 0, ok.stdout);
  assert.match(ok.stdout, /reconciliation: PASS/);
  const bad = spawnSync(process.execPath, [RUN, "--category-model", "unweighted"], { encoding: "utf8" });
  assert.equal(bad.status, 1);
  assert.match(bad.stdout, /expected 24600, got 36600/);
});

// Hardening: the watermark only moves on rows that passed validation and are not from the future.
const orderRow = (over) => ({
  event_id: "EX", order_id: "O-2001", line_no: "1", version: "1", customer_id: "C001", sku: "SKU-ESP", qty: "1",
  unit_cents: "1500", event_time: "2026-03-03T09:00:00Z", ingested_at: "2026-03-04T01:00:00Z", ...over,
});

test("an unparseable event_time is rejected and does not poison the watermark", () => {
  const wh = runPipeline();
  const before = wh.watermark;
  const s = loadOrders(wh, "orders_batch_bad_time", [orderRow({ event_id: "EBAD", event_time: "n/a" })]);
  assert.equal(s.rejected, 1);
  assert.equal(wh.rejects.at(-1).reason, "bad_event_time");
  assert.equal(wh.watermark, before);
  const ok = loadOrders(wh, "orders_batch_ok", [orderRow({ event_id: "EOK", order_id: "O-2002", event_time: "2026-03-02T09:00:00Z" })]);
  assert.equal(ok.inserted, 1);
  assert.equal(ok.quarantined, 0);
});

test("an event_time far ahead of load time is quarantined and does not move the watermark", () => {
  const wh = runPipeline();
  const before = wh.watermark;
  const s = loadOrders(wh, "orders_batch_typo", [orderRow({ event_id: "ETYPO", event_time: "2062-03-03T09:00:00Z" })]);
  assert.equal(s.future, 1);
  assert.equal(wh.rejects.at(-1).reason, "future_event_time");
  assert.equal(wh.fact_order_line.some((f) => f.order_id === "O-2001"), false);
  assert.equal(wh.watermark, before);
  const ok = loadOrders(wh, "orders_batch_ok", [orderRow({ event_id: "EOK", order_id: "O-2002", event_time: "2026-03-03T20:00:00Z" })]);
  assert.equal(ok.inserted, 1);
  assert.equal(ok.quarantined, 0);
});

test("replaying an old batch after the watermark moved is a no-op and reconciliation still passes", () => {
  const wh = runPipeline();
  const batch3 = [orderRow({ event_id: "E10", order_id: "O-1007", event_time: "2026-03-12T10:00:00Z", ingested_at: "2026-03-13T01:00:00Z" })];
  loadOrders(wh, "orders_batch_3", batch3);
  const before = JSON.stringify({ f: wh.fact_order_line, d: wh.dim_customer, r: wh.rejects, w: wh.watermark });
  wh.load_log = [];
  const s = loadOrders(wh, "orders_batch_1", src("orders_batch_1.csv"));
  assert.equal(s.quarantined, 0);
  assert.equal(s.duplicates_dropped, 3);
  assert.equal(s.stale_version_dropped, 1);
  assert.equal(JSON.stringify({ f: wh.fact_order_line, d: wh.dim_customer, r: wh.rejects, w: wh.watermark }), before);
  const t = sourceTruthWith(batch3);
  assert.equal(reconcile(wh, report(wh, { by: "total" }), t).ok, true);
  assert.equal(report(wh).total.revenue_cents, 24600 + 1500);
});

test("reconcile does not subtract a quarantine record whose line is in the fact table", () => {
  const wh = runPipeline();
  const loaded = wh.fact_order_line.find((f) => f.event_id === "E1");
  wh.rejects.push({ batch_id: "x", reason: "too_late", row: { event_id: loaded.event_id } });
  assert.equal(reconcile(wh, report(wh), truth()).ok, true);
});

test("reconciliation checks month and category slices, not only the total", () => {
  const wh = runPipeline();
  const month = reconcile(wh, report(wh, { by: "month" }), truth());
  assert.ok(month.checks.some((c) => c.name === "month 2026-02" && c.ok));
  const cat = reconcile(wh, report(wh, { by: "category" }), truth());
  assert.ok(cat.checks.some((c) => c.name === "category Gifts" && c.ok));
  const broken = report(wh, { by: "category" });
  broken.rows.find((r) => r.key === "Gifts").revenue_cents += 100;
  assert.equal(reconcile(wh, broken, truth()).checks.find((c) => c.name === "category Gifts").ok, false);
});

test("SCD type 1 name change overwrites every version of the natural key", () => {
  const wh = runPipeline();
  const rows = src("customers_2026-03-02.csv").map((r) => (r.customer_id === "C002" ? { ...r, name: "Renamed Co" } : r));
  loadCustomers(wh, rows);
  const c2 = wh.dim_customer.filter((d) => d.customer_id === "C002");
  assert.equal(c2.length, 2);
  assert.ok(c2.every((d) => d.name === "Renamed Co"));
  // A rename that arrives together with a region change also reaches the old version.
  const wh2 = emptyWarehouse();
  loadCustomers(wh2, src("customers_2026-02-28.csv"));
  loadCustomers(wh2, rows);
  assert.ok(wh2.dim_customer.filter((d) => d.customer_id === "C002").every((d) => d.name === "Renamed Co"));
});
