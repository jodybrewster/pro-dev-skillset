// Idempotent loaders. Replaying any batch, in any number of copies, leaves the warehouse unchanged.
import { createHash } from "node:crypto";
import { dateKey } from "./warehouse.mjs";

const DAY_MS = 86_400_000;
const keyOf = (r) => `${r.order_id}|${r.line_no}`;
const checksum = (rows) => createHash("sha256").update(JSON.stringify(rows)).digest("hex");

export function loadProducts(wh, products, categories) {
  const bySku = new Map();
  for (const c of categories) bySku.set(c.sku, (bySku.get(c.sku) ?? 0) + Number(c.weight_bp));
  for (const [sku, total] of bySku)
    if (total !== 10000) throw new Error(`category weights for ${sku} sum to ${total}, not 10000`);
  wh.dim_product = products.map((p) => ({ sku: p.sku, name: p.name }));
  wh.bridge_product_category = categories.map((c) => ({ sku: c.sku, category: c.category, weight_bp: Number(c.weight_bp) }));
}

// SCD type 2 on region and tier; the name is type 1 and is overwritten in place.
// Snapshots must arrive in order: a row older than the current version is counted and ignored.
export function loadCustomers(wh, rows) {
  const stats = { inserted: 0, versioned: 0, unchanged: 0, stale: 0 };
  for (const r of rows) {
    const current = wh.dim_customer.find((d) => d.customer_id === r.customer_id && d.valid_to === null);
    if (!current) {
      wh.dim_customer.push(newVersion(wh, r));
      stats.inserted++;
    } else if (r.effective_date < current.valid_from) {
      stats.stale++;
    } else if (r.region !== current.region || r.tier !== current.tier) {
      current.valid_to = r.effective_date;
      wh.dim_customer.push(newVersion(wh, r));
      stats.versioned++;
    } else {
      if (current.name !== r.name) current.name = r.name;
      stats.unchanged++;
    }
  }
  relinkFacts(wh);
  return stats;
}

function newVersion(wh, r) {
  const key = wh.dim_customer.reduce((m, d) => Math.max(m, d.customer_key), 0) + 1;
  return { customer_key: key, customer_id: r.customer_id, name: r.name, region: r.region, tier: r.tier, valid_from: r.effective_date, valid_to: null };
}

// Resolve each fact to the dimension row valid on the event date; -1 is the unknown member.
export function relinkFacts(wh) {
  for (const f of wh.fact_order_line) {
    const day = f.event_time.slice(0, 10);
    const hit = wh.dim_customer.find(
      (d) => d.customer_id === f.customer_id && d.valid_from <= day && (d.valid_to === null || day < d.valid_to)
    );
    f.customer_key = hit ? hit.customer_key : -1;
  }
}

export function loadOrders(wh, batchId, rows, { allowedLatenessDays = 7 } = {}) {
  const sum = checksum(rows);
  const seen = wh.load_log.find((l) => l.batch_id === batchId);
  if (seen) {
    if (seen.checksum !== sum) throw new Error(`batch ${batchId} was loaded before with different content`);
    return { skipped: true };
  }
  const stats = { inserted: 0, updated: 0, duplicates_dropped: 0, stale_version_dropped: 0, late: 0, quarantined: 0, rejected: 0 };
  const batchMax = rows.reduce((m, r) => (r.event_time > m ? r.event_time : m), "");
  const priorWatermark = wh.watermark;
  const horizon = [wh.watermark ?? "", batchMax].sort().at(-1);

  for (const r of rows) {
    const row = { ...r, version: Number(r.version), line_no: Number(r.line_no), qty: Number(r.qty), unit_cents: Number(r.unit_cents) };
    const bad = invalid(row);
    if (bad) { wh.rejects.push({ batch_id: batchId, reason: bad, row: r }); stats.rejected++; continue; }

    const behindDays = (Date.parse(horizon) - Date.parse(row.event_time)) / DAY_MS;
    if (behindDays > allowedLatenessDays) {
      if (!wh.rejects.some((x) => x.reason === "too_late" && x.row.event_id === r.event_id)) wh.rejects.push({ batch_id: batchId, reason: "too_late", row: r });
      stats.quarantined++;
      continue;
    }

    const existing = wh.fact_order_line.find((f) => keyOf(f) === keyOf(row));
    if (existing && existing.version === row.version) {
      if (existing.qty !== row.qty || existing.unit_cents !== row.unit_cents || existing.customer_id !== row.customer_id || existing.sku !== row.sku) {
        wh.rejects.push({ batch_id: batchId, reason: "conflicting_duplicate", row: r });
        stats.rejected++;
      } else stats.duplicates_dropped++;
      continue;
    }
    if (existing && existing.version > row.version) { stats.stale_version_dropped++; continue; }

    const late = priorWatermark !== null && row.event_time < priorWatermark;
    const fact = {
      order_id: row.order_id, line_no: row.line_no, version: row.version, event_id: row.event_id,
      customer_id: row.customer_id, customer_key: -1, sku: row.sku, qty: row.qty, unit_cents: row.unit_cents,
      amount_cents: row.qty * row.unit_cents, event_time: row.event_time, date_key: dateKey(row.event_time),
      ingested_at: row.ingested_at, is_late: late,
    };
    if (existing) { Object.assign(existing, fact); stats.updated++; }
    else { wh.fact_order_line.push(fact); stats.inserted++; }
    if (late) stats.late++;
  }

  wh.watermark = horizon;
  relinkFacts(wh);
  wh.load_log.push({ batch_id: batchId, checksum: sum, rows: rows.length, ...stats });
  return stats;
}

function invalid(r) {
  if (!r.order_id || !r.customer_id || !r.sku) return "missing_key";
  if (!Number.isInteger(r.qty) || r.qty <= 0) return "bad_qty";
  if (!Number.isInteger(r.unit_cents) || r.unit_cents < 0) return "bad_price";
  if (Number.isNaN(Date.parse(r.event_time))) return "bad_event_time";
  return null;
}
