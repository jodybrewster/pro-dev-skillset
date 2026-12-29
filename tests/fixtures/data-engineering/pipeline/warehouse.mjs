// A local star schema held as plain JSON. Nothing here talks to a service.
import { readFileSync, writeFileSync } from "node:fs";

export function emptyWarehouse() {
  return {
    load_log: [],
    watermark: null, // max event_time seen so far
    dim_customer: [], // SCD type 2 on region and tier, type 1 on name
    dim_product: [],
    bridge_product_category: [], // many-to-many with an allocation weight in basis points
    fact_order_line: [], // grain: one row per order_id and line_no (latest version)
    rejects: [], // quarantine: nothing is dropped without a record
  };
}

export const saveWarehouse = (wh, path) => writeFileSync(path, JSON.stringify(wh, null, 2));
export const loadWarehouse = (path) => JSON.parse(readFileSync(path, "utf8"));

export const dateKey = (iso) => Number(iso.slice(0, 10).replaceAll("-", ""));
export const monthOf = (key) => `${String(key).slice(0, 4)}-${String(key).slice(4, 6)}`;
