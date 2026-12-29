#!/usr/bin/env node
// node run.mjs [--category-model weighted|unweighted] [--role <name>] [--by region|month|category|total]
import { runPipeline, report, reconcile, truth } from "./index.mjs";

const arg = (name, dflt) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : dflt; };
const by = arg("by", "category");
const categoryModel = arg("category-model", "weighted");
const role = arg("role", null);

const wh = runPipeline();
const rep = report(wh, { by, role, categoryModel });
const rec = reconcile(wh, rep, truth());
console.log(`report by ${by} (category model: ${categoryModel}, role: ${role ?? "none"})`);
for (const r of rep.rows) console.log(`  ${r.key.padEnd(10)} revenue ${r.revenue_cents}  orders ${r.orders}  units ${r.units}`);
console.log(`  total      revenue ${rep.total.revenue_cents}`);
console.log(`reconciliation: ${rec.ok ? "PASS" : "FAIL"}`);
for (const c of rec.checks) console.log(`  ${c.ok ? "ok  " : "FAIL"} ${c.name}: expected ${c.expected}, got ${c.actual}`);
if (rec.diagnosis) console.log(`  diagnosis: ${rec.diagnosis}`);
process.exit(rec.ok ? 0 : 1);
