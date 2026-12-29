// The measure layer: measures are defined once over the fact grain and evaluated per group.
// A ratio is a ratio of sums, never an average of row ratios. Distinct counts are not additive.
import { monthOf } from "./warehouse.mjs";
import { allows, regionsFor } from "./rls.mjs";

function dimRow(wh, fact, dimensionJoin) {
  if (dimensionJoin === "current") return wh.dim_customer.find((d) => d.customer_id === fact.customer_id && d.valid_to === null);
  return wh.dim_customer.find((d) => d.customer_key === fact.customer_key);
}

// Largest-remainder allocation so the parts always sum to the whole.
export function allocate(amount, weightsBp) {
  const exact = weightsBp.map((w) => (amount * w) / 10000);
  const parts = exact.map(Math.floor);
  let rest = amount - parts.reduce((a, b) => a + b, 0);
  const order = exact.map((x, i) => [x - Math.floor(x), i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  for (const [, i] of order) { if (rest <= 0) break; parts[i]++; rest--; }
  return parts;
}

function lines(wh, { role, dimensionJoin = "as_of_event" }) {
  const regions = regionsFor(role);
  const out = [];
  for (const f of wh.fact_order_line) {
    const d = dimRow(wh, f, dimensionJoin);
    const region = d ? d.region : "Unknown";
    if (!allows(regions, region)) continue; // the boundary filters before any measure runs
    out.push({ ...f, region, month: monthOf(f.date_key) });
  }
  return out;
}

function evaluate(group) {
  const revenue = group.reduce((s, g) => s + g.amount_cents, 0);
  const orders = new Set(group.map((g) => g.order_id)).size;
  return { revenue_cents: revenue, units: group.reduce((s, g) => s + g.qty, 0), orders, aov_cents: orders ? Math.round(revenue / orders) : null };
}

// categoryModel "weighted" allocates each line across its categories by weight.
// "unweighted" joins the bridge and sums the full line amount in every category, which fans out the grain.
export function report(wh, { by = "total", role = null, categoryModel = "weighted", dimensionJoin = "as_of_event" } = {}) {
  const base = lines(wh, { role, dimensionJoin });
  let expanded = base.map((l) => ({ ...l, group: "all" }));
  if (by === "region" || by === "month") expanded = base.map((l) => ({ ...l, group: l[by] }));
  if (by === "category") {
    expanded = [];
    for (const l of base) {
      const cats = wh.bridge_product_category.filter((b) => b.sku === l.sku);
      const parts = categoryModel === "weighted" ? allocate(l.amount_cents, cats.map((c) => c.weight_bp)) : cats.map(() => l.amount_cents);
      cats.forEach((c, i) => expanded.push({ ...l, amount_cents: parts[i], group: c.category }));
    }
  }
  const groups = new Map();
  for (const l of expanded) groups.set(l.group, [...(groups.get(l.group) ?? []), l]);
  const rows = [...groups].map(([key, g]) => ({ key, ...evaluate(g) })).sort((a, b) => (a.key < b.key ? -1 : 1));
  const total = { revenue_cents: rows.reduce((s, r) => s + r.revenue_cents, 0), orders: new Set(expanded.map((l) => l.order_id)).size };
  return { by, role, rows, total };
}
