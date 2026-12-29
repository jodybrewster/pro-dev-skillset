// Reconciliation compares the report with the source through a code path that shares nothing with the loader.
// Equation: source total (deduped) = warehouse fact total + quarantined total, per scope and per slice.
// Slices checked: region, month and category. The category slice re-derives the allocation from the bridge weights.
import { allows, regionsFor } from "./rls.mjs";
import { allocate } from "./measures.mjs";

const QUARANTINE_REASONS = new Set(["too_late", "future_event_time", "bad_event_time"]);

// Independent truth from the raw files: latest version per line, region as of the event date.
export function sourceTruth({ orderRows, customerSnapshots }) {
  const latest = new Map();
  for (const r of orderRows) {
    const k = `${r.order_id}|${r.line_no}`;
    if (!latest.has(k) || Number(r.version) > Number(latest.get(k).version)) latest.set(k, r);
  }
  const history = customerSnapshots.flat();
  const regionOn = (id, day) => {
    const versions = history.filter((c) => c.customer_id === id && c.effective_date <= day).sort((a, b) => (a.effective_date < b.effective_date ? -1 : 1));
    return versions.length ? versions.at(-1).region : "Unknown";
  };
  return [...latest].map(([key, r]) => ({
    key, event_id: r.event_id, order_id: r.order_id, sku: r.sku, month: r.event_time.slice(0, 7), amount: Number(r.qty) * Number(r.unit_cents),
    region: regionOn(r.customer_id, r.event_time.slice(0, 10)),
  }));
}

export function reconcile(wh, rep, truth) {
  const regions = regionsFor(rep.role);
  const scoped = truth.filter((t) => allows(regions, t.region));
  const sourceTotal = scoped.reduce((s, t) => s + t.amount, 0);
  // Quarantine only subtracts lines that never reached the fact table.
  const loaded = new Set(wh.fact_order_line.map((f) => `${f.order_id}|${f.line_no}`));
  const quarantinedIds = new Set(wh.rejects.filter((x) => QUARANTINE_REASONS.has(x.reason)).map((x) => x.row.event_id));
  const isQuarantined = (t) => quarantinedIds.has(t.event_id) && !loaded.has(t.key);
  const quarantined = scoped.filter(isQuarantined);
  const quarantinedTotal = quarantined.reduce((s, t) => s + t.amount, 0);

  const checks = [];
  const add = (name, expected, actual) => checks.push({ name, expected, actual, ok: expected === actual });

  const keys = wh.fact_order_line.map((f) => `${f.order_id}|${f.line_no}`);
  add("fact grain is unique (rows vs distinct order_id+line_no)", keys.length, new Set(keys).size);
  add("report total = source total - quarantined", sourceTotal - quarantinedTotal, rep.total.revenue_cents);

  const kept = scoped.filter((t) => !isQuarantined(t));
  const want = new Map();
  const bump = (k, v) => want.set(k, (want.get(k) ?? 0) + v);
  if (rep.by === "region") for (const t of kept) bump(t.region, t.amount);
  if (rep.by === "month") for (const t of kept) bump(t.month, t.amount);
  if (rep.by === "category")
    for (const t of kept) {
      const cats = wh.bridge_product_category.filter((b) => b.sku === t.sku);
      allocate(t.amount, cats.map((c) => c.weight_bp)).forEach((part, i) => bump(cats[i].category, part));
    }
  if (["region", "month", "category"].includes(rep.by)) {
    for (const k of new Set([...want.keys(), ...rep.rows.map((r) => r.key)]))
      add(`${rep.by} ${k}`, want.get(k) ?? 0, rep.rows.find((r) => r.key === k)?.revenue_cents ?? 0);
  }
  const wantTotal = sourceTotal - quarantinedTotal;
  let diagnosis = null;
  if (rep.total.revenue_cents > wantTotal && wantTotal > 0)
    diagnosis = `report is ${(rep.total.revenue_cents / wantTotal).toFixed(3)} times the source: a join is multiplying fact rows (many-to-many or a bridge with no allocation)`;
  return { ok: checks.every((c) => c.ok), checks, diagnosis, source_total: sourceTotal, quarantined_total: quarantinedTotal };
}
