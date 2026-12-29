import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { readCsv } from "./csv.mjs";
import { emptyWarehouse } from "./warehouse.mjs";
import { loadCustomers, loadOrders, loadProducts } from "./load.mjs";
import { sourceTruth } from "./reconcile.mjs";

export * from "./csv.mjs";
export * from "./warehouse.mjs";
export * from "./load.mjs";
export * from "./measures.mjs";
export * from "./reconcile.mjs";
export * from "./rls.mjs";

export const SOURCE = join(dirname(fileURLToPath(import.meta.url)), "..", "source");
export const src = (name) => readCsv(join(SOURCE, name));

// The calendar of the fictional business: snapshot 1, batch 1, snapshot 2, batch 2.
export function runPipeline(wh = emptyWarehouse()) {
  loadProducts(wh, src("products.csv"), src("product_categories.csv"));
  loadCustomers(wh, src("customers_2026-02-28.csv"));
  loadOrders(wh, "orders_batch_1", src("orders_batch_1.csv"));
  loadCustomers(wh, src("customers_2026-03-02.csv"));
  loadOrders(wh, "orders_batch_2", src("orders_batch_2.csv"));
  return wh;
}

export const truth = () =>
  sourceTruth({
    orderRows: [...src("orders_batch_1.csv"), ...src("orders_batch_2.csv")],
    customerSnapshots: [src("customers_2026-02-28.csv"), src("customers_2026-03-02.csv")],
  });
