// Reconciliation compares the report with the source through a code path that shares nothing with the loader.
// Equation: source total (deduped) = warehouse fact total + quarantined total, per scope and per slice.
import { allows, regionsFor } from "./rls.mjs";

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
    key, event_id: r.event_id, order_id: r.order_id, amount: Number(r.qty) * Number(r.unit_cents),
    region: regionOn(r.customer_id, r.event_time.slice(0, 10)),
  }));
}

export function reconcile(wh, rep, truth) {
  const regions = regionsFor(rep.role);
  const scoped = truth.filter((t) => allows(regions, t.region));
  const sourceTotal = scoped.reduce((s, t) => s + t.amount, 0);
  const quarantinedIds = new Set(wh.rejects.filter((x) => x.reason === "too_late").map((x) => x.row.event_id));
  const quarantined = scoped.filter((t) => quarantinedIds.has(t.event_id));
  const quarantinedTotal = quarantined.reduce((s, t) => s + t.amount, 0);

  const checks = [];
  const add = (name, expected, actual) => checks.push({ name, expected, actual, ok: expected === actual });

  const keys = wh.fact_order_line.map((f) => `${f.order_id}|${f.line_no}`);
  add("fact grain is unique (rows vs distinct order_id+line_no)", keys.length, new Set(keys).size);
  add("report total = source total - quarantined", sourceTotal - quarantinedTotal, rep.total.revenue_cents);
  if (rep.by === "region") {
    const want = new Map();
    for (const t of scoped.filter((x) => !quarantinedIds.has(x.event_id))) want.set(t.region, (want.get(t.region) ?? 0) + t.amount);
    for (const [region, amount] of [...want].sort()) add(`region ${region}`, amount, rep.rows.find((r) => r.key === region)?.revenue_cents ?? 0);
  }
  const want = sourceTotal - quarantinedTotal;
  let diagnosis = null;
  if (rep.total.revenue_cents > want && want > 0)
    diagnosis = `report is ${(rep.total.revenue_cents / want).toFixed(3)} times the source: a join is multiplying fact rows (many-to-many or a bridge with no allocation)`;
  return { ok: checks.every((c) => c.ok), checks, diagnosis, source_total: sourceTotal, quarantined_total: quarantinedTotal };
}
