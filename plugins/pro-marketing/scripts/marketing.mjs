#!/usr/bin/env node
// marketing.mjs - deterministic local engine for the pro-marketing plugin.
//
// Zero dependencies, Node 20+, no network. It reads CSV or JSON from a file (or stdin
// with `--input -`) and prints a Markdown summary (default) or JSON (`--json`).
// It never modifies the input file, never uploads anything and treats every cell as data.
//
// Exit codes: 0 success (even when issues are found), 2 unusable input or usage error.
//
// Commands: report, utm, tracking, bulk-check (see --help).
//
// bulk-check spec (JSON, every key optional):
//   {
//     "required":      ["campaign", "ad_group", "headline", "final_url", "daily_budget"],
//     "unique":        [["campaign", "ad_group", "headline"]],
//     "max_length":    {"headline": 30, "description": 90},
//     "url_columns":   ["final_url"],
//     "budget":        {"column": "daily_budget", "group_by": "campaign"},
//     "creative_column": "image_ref",
//     "creative_list": "assets.txt",     // newline list of asset names, relative to the spec file
//     "allowed_values": {"status": ["paused", "enabled"]}
//   }
// Column names in a spec match headers case-insensitively, with space, hyphen and underscore alike.
//
// tracking spec (JSON): {"events":[{"name":"purchase","required":["transaction_id","value","currency"]}]}
//
// Extra option beyond the documented contract: `report --as-of YYYY-MM-DD` sets the date the
// partial_period warning measures against (default: today, UTC). It exists so runs are repeatable.

import fs from "node:fs";
import path from "node:path";

class UsageError extends Error {}

// ---------------------------------------------------------------- help

const HELP = `marketing.mjs - deterministic local checks for marketing data (no network, never edits the input)

Usage:
  node marketing.mjs <command> --input <file> [options]
  --input -    read the input from stdin
  --json       print JSON instead of a Markdown summary
  --help       show this text (also: <command> --help)

Commands:
  report --input <csv> [--compare <csv>] [--group campaign|channel|none]
         [--min-clicks 100] [--min-conversions 10] [--as-of YYYY-MM-DD]
      Totals by summing raw counts, then CTR, CPC, CPA, ROAS and CVR. Flags: mixed_currency,
      low_volume, unequal_periods, partial_period (warning), over-claim vs business numbers.
  utm --input <csv> [--out <csv>] [--case lower|upper|keep] [--separator -|_|.]
      Builds tagged URLs (WHATWG URL) and checks each row. --out writes the input columns
      plus tagged_url and issues.
  tracking --input <events.csv> [--spec <events.json>] [--window-days 7]
      Event naming, duplicate ids, overlapping attribution, missing ids, values and
      currencies, attribution window mismatches, events against a spec.
  bulk-check --input <sheet.csv> [--spec <spec.json>]
      Pre-upload sheet checks: duplicates, missing fields, lengths, URLs, budgets,
      creatives, allowed values, formula-like cells. Never uploads and never claims
      platform compatibility.

Exit codes: 0 success (also when issues are found), 2 unusable input or usage error.
`;

// ---------------------------------------------------------------- args

const VALUE_OPTS = {
  report: ["input", "compare", "group", "min-clicks", "min-conversions", "as-of"],
  utm: ["input", "out", "case", "separator"],
  tracking: ["input", "spec", "window-days"],
  "bulk-check": ["input", "spec"],
};
const COMMANDS = Object.keys(VALUE_OPTS);

function parseArgs(argv) {
  const out = { command: null, opts: {}, json: false, help: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--help" || a === "-h") { out.help = true; continue; }
    if (a === "--json") { out.json = true; continue; }
    if (a.startsWith("--")) {
      let key = a.slice(2);
      let val;
      const eq = key.indexOf("=");
      if (eq >= 0) { val = key.slice(eq + 1); key = key.slice(0, eq); }
      if (!out.command) throw new UsageError(`option --${key} before a command`);
      if (!VALUE_OPTS[out.command]?.includes(key)) throw new UsageError(`unknown option --${key} for ${out.command}`);
      if (val === undefined) {
        val = argv[++i];
        if (val === undefined) throw new UsageError(`option --${key} needs a value`);
      }
      out.opts[key] = val;
      continue;
    }
    if (!out.command) {
      if (!COMMANDS.includes(a)) throw new UsageError(`unknown command ${a}`);
      out.command = a;
      continue;
    }
    throw new UsageError(`unexpected argument ${a}`);
  }
  return out;
}

// ---------------------------------------------------------------- IO

function readText(p, label) {
  if (p === "-") {
    try { return fs.readFileSync(0, "utf8"); } catch { throw new UsageError(`cannot read ${label} from stdin`); }
  }
  if (!fs.existsSync(p)) throw new UsageError(`${label} file not found: ${p}`);
  try { return fs.readFileSync(p, "utf8"); } catch (e) { throw new UsageError(`cannot read ${label} file ${p}: ${e.code || e.message}`); }
}

function readJsonFile(p, label) {
  const text = readText(p, label);
  try { return JSON.parse(text.replace(/^﻿/, "")); } catch (e) { throw new UsageError(`${label} file ${p} is not valid JSON: ${e.message}`); }
}

function requireInput(opts) {
  if (!opts.input) throw new UsageError("--input <file> is required (use --input - for stdin)");
  return opts.input;
}

// ---------------------------------------------------------------- CSV

function parseCSV(text) {
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
  const rows = [];
  let row = [], field = "", inQ = false, unterminated = false;
  const endRow = () => {
    row.push(field); field = "";
    if (!(row.length === 1 && row[0] === "")) rows.push(row);
    row = [];
  };
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQ) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; } else inQ = false;
      } else field += c;
      continue;
    }
    if (c === '"' && field === "") { inQ = true; continue; }
    if (c === ",") { row.push(field); field = ""; continue; }
    if (c === "\r") { if (text[i + 1] === "\n") i++; endRow(); continue; }
    if (c === "\n") { endRow(); continue; }
    field += c;
  }
  if (inQ) unterminated = true;
  if (field !== "" || row.length) endRow();
  return { rows, unterminated };
}

const norm = (h) => String(h).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

// aliasMap: canonical -> [aliases]; returns table with canonical index map.
function toTable(text, aliasMap, label) {
  const { rows, unterminated } = parseCSV(text);
  if (rows.length === 0) throw new UsageError(`${label} has no header row`);
  const headers = rows[0].map((h) => h.trim());
  const byNorm = new Map();
  headers.forEach((h, i) => { const n = norm(h); if (n && !byNorm.has(n)) byNorm.set(n, i); });
  const col = {}; // canonical -> index
  const mapped = {}; // canonical -> header text
  const used = new Set();
  for (const [canon, aliases] of Object.entries(aliasMap)) {
    for (const a of [canon, ...aliases]) {
      const i = byNorm.get(norm(a));
      if (i !== undefined && !used.has(i)) { col[canon] = i; mapped[canon] = headers[i]; used.add(i); break; }
    }
  }
  const unmapped = headers.filter((h, i) => h !== "" && !used.has(i));
  const records = rows.slice(1).map((cells, i) => ({ row: i + 2, cells }));
  const warnings = [];
  if (unterminated) warnings.push("input ends inside a quoted field; the last cell may be truncated");
  return { headers, col, mapped, unmapped, records, warnings, byNorm };
}

const cell = (t, rec, canon) => {
  const i = t.col[canon];
  return i === undefined ? "" : String(rec.cells[i] ?? "").trim();
};

const FORMULA_START = /^[=+\-@\t\r]/;
const NUMERIC_CELL = /^[+-]?(\d+(\.\d*)?|\.\d+)$/;
const looksLikeFormula = (s) => FORMULA_START.test(s) && !NUMERIC_CELL.test(s.trim());

function csvCell(v) {
  let s = v === null || v === undefined ? "" : String(v);
  if (FORMULA_START.test(s)) s = "'" + s;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
const csvLine = (arr) => arr.map(csvCell).join(",");

function writeCsvSafely(outPath, inputPath, lines) {
  if (!outPath) return;
  if (inputPath !== "-") {
    const a = path.resolve(outPath), b = path.resolve(inputPath);
    let same = a === b;
    try {
      if (!same && fs.existsSync(outPath) && fs.existsSync(inputPath)) {
        same = fs.realpathSync(outPath) === fs.realpathSync(inputPath);
        if (!same) {
          const s1 = fs.statSync(outPath), s2 = fs.statSync(inputPath);
          same = s1.ino === s2.ino && s1.dev === s2.dev;
        }
      }
    } catch { /* fall through */ }
    if (same) throw new UsageError("--out must not be the input file; refusing to overwrite it");
  }
  try { fs.writeFileSync(outPath, lines.join("\r\n") + "\r\n"); } catch (e) { throw new UsageError(`cannot write ${outPath}: ${e.code || e.message}`); }
}

// ---------------------------------------------------------------- shared helpers

const round6 = (n) => (n === null || n === undefined || !Number.isFinite(n) ? null : Math.round(n * 1e6) / 1e6);

function parseNumber(raw) {
  let s = String(raw).trim();
  if (s === "") return { empty: true };
  s = s.replace(/^[$€£¥]\s*/, "");
  if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) s = s.replace(/,/g, "");
  if (!NUMERIC_CELL.test(s)) return { bad: true };
  return { value: Number(s) };
}

function parseDate(raw) {
  const m = /^(\d{4})[-/](\d{2})[-/](\d{2})(?:[T\s].*)?$/.exec(String(raw).trim());
  if (!m) return null;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  if (d.getUTCFullYear() !== +m[1] || d.getUTCMonth() !== +m[2] - 1 || d.getUTCDate() !== +m[3]) return null;
  return d.toISOString().slice(0, 10);
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const weekdayOf = (iso) => new Date(iso + "T00:00:00Z").getUTCDay();
const dayDiff = (a, b) => Math.round((Date.parse(a + "T00:00:00Z") - Date.parse(b + "T00:00:00Z")) / 86400000);

const mdCell = (v) => String(v ?? "").replace(/\r?\n|\r/g, " ").replace(/\\/g, "\\\\").replace(/\|/g, "\\|");
function mdTable(headers, rows) {
  const l = [`| ${headers.map(mdCell).join(" | ")} |`, `| ${headers.map(() => "---").join(" | ")} |`];
  for (const r of rows) l.push(`| ${r.map(mdCell).join(" | ")} |`);
  return l.join("\n");
}
const mdInline = (v) => mdCell(v).replace(/`/g, "'");

function groupBy(list, keyFn) {
  const m = new Map();
  for (const x of list) { const k = keyFn(x); if (!m.has(k)) m.set(k, []); m.get(k).push(x); }
  return m;
}

function countByCode(items) {
  const o = {};
  for (const f of items) o[f.code] = (o[f.code] || 0) + 1;
  return o;
}

function emit(args, data, render) {
  process.stdout.write(args.json ? JSON.stringify(data, null, 2) + "\n" : render(data) + "\n");
}

// ---------------------------------------------------------------- report

const REPORT_ALIASES = {
  date: ["day", "report date", "reporting starts", "date start", "week"],
  campaign: ["campaign name", "campaign id"],
  channel: ["platform", "source", "network", "ad network", "media"],
  spend: ["cost", "amount spent", "amount spent usd", "ad spend", "total spend"],
  impressions: ["impr", "impr.", "impression"],
  clicks: ["link clicks", "click"],
  conversions: ["conv", "conv.", "purchases", "results", "conversion"],
  revenue: ["conversion value", "conv value", "conv. value", "value", "purchase value", "total conversion value"],
  currency: ["currency code"],
  business_conversions: ["business conversions", "backend conversions"],
  business_revenue: ["business revenue", "backend revenue"],
};
const REPORT_NUMERIC = ["spend", "impressions", "clicks", "conversions", "revenue", "business_conversions", "business_revenue"];
const RATIOS = {
  ctr: ["clicks", "impressions"],
  cpc: ["spend", "clicks"],
  cpa: ["spend", "conversions"],
  roas: ["revenue", "spend"],
  cvr: ["conversions", "clicks"],
};
const OVERCLAIM = {
  over_claim_conversions: ["conversions", "business_conversions"],
  over_claim_revenue: ["revenue", "business_revenue"],
};

function ratio(sums, cols, [num, den]) {
  const missing = [num, den].filter((c) => !cols.has(c));
  if (missing.length) return { value: null, status: "unsupported", reason: `missing column: ${missing.join(", ")}` };
  const unreported = [num, den].filter((c) => sums[c] === null);
  if (unreported.length) return { value: null, status: "n/a", reason: `no ${unreported.join(", ")} reported in these rows` };
  if (sums[den] === 0) return { value: null, status: "n/a", reason: `zero ${den}` };
  return { value: round6(sums[num] / sums[den]), status: "ok" };
}

function computeMetrics(sums, cols) {
  const m = {};
  for (const [k, pair] of Object.entries(RATIOS)) m[k] = ratio(sums, cols, pair);
  for (const [k, pair] of Object.entries(OVERCLAIM)) {
    if (cols.has(pair[0]) && cols.has(pair[1])) m[k] = ratio(sums, cols, pair);
  }
  return m;
}

function lowVolume(sums, cols, opts) {
  const reasons = [];
  if (cols.has("clicks") && sums.clicks < opts.minClicks) reasons.push(`clicks ${sums.clicks} < ${opts.minClicks}`);
  if (cols.has("conversions") && sums.conversions < opts.minConversions) reasons.push(`conversions ${sums.conversions} < ${opts.minConversions}`);
  return reasons;
}

function analyseReport(text, label, opts, group) {
  const t = toTable(text, REPORT_ALIASES, label);
  const metricCols = REPORT_NUMERIC.filter((c) => t.col[c] !== undefined);
  if (!["spend", "impressions", "clicks", "conversions", "revenue"].some((c) => t.col[c] !== undefined)) {
    throw new UsageError(`${label}: no recognisable columns (need at least one of spend, impressions, clicks, conversions, revenue; found: ${t.headers.join(", ") || "none"})`);
  }
  if (t.records.length === 0) throw new UsageError(`${label}: no data rows`);
  const cols = new Set(metricCols);
  const warnings = [...t.warnings];
  let groupCol = group;
  if (group !== "none" && t.col[group] === undefined) {
    warnings.push(`group column "${group}" not found; showing totals only`);
    groupCol = "none";
  }
  const skipped = [];
  const noBusiness = { business_conversions: 0, business_revenue: 0 };
  const dates = new Set();
  const byCurrency = new Map();
  let used = 0;
  for (const rec of t.records) {
    const vals = {};
    let reason = null;
    for (const c of metricCols) {
      const n = parseNumber(cell(t, rec, c));
      if (n.empty && BUSINESS_COLS.includes(c)) continue; // not reported, not zero
      if (n.empty) { reason = `empty ${c}`; break; }
      if (n.bad) { reason = `non-numeric ${c}: "${cell(t, rec, c).slice(0, 40)}"`; break; }
      if (n.value < 0) { reason = `negative ${c}`; break; }
      vals[c] = n.value;
    }
    let date = null;
    if (!reason && t.col.date !== undefined) {
      date = parseDate(cell(t, rec, "date"));
      if (!date) reason = `unparseable date: "${cell(t, rec, "date").slice(0, 40)}"`;
    }
    if (reason) { skipped.push({ row: rec.row, reason }); continue; }
    used++;
    for (const c of BUSINESS_COLS) if (metricCols.includes(c) && vals[c] === undefined) noBusiness[c]++;
    if (date) dates.add(date);
    const cur = cell(t, rec, "currency") || "(unspecified)";
    if (!byCurrency.has(cur)) byCurrency.set(cur, { total: newSums(metricCols), groups: new Map() });
    const bucket = byCurrency.get(cur);
    addSums(bucket.total, vals);
    if (groupCol !== "none") {
      const k = cell(t, rec, groupCol) || "(none)";
      if (!bucket.groups.has(k)) bucket.groups.set(k, newSums(metricCols));
      addSums(bucket.groups.get(k), vals);
    }
  }
  const sortedDates = [...dates].sort();
  const weekdayMix = {};
  for (const d of sortedDates) { const w = WEEKDAYS[weekdayOf(d)]; weekdayMix[w] = (weekdayMix[w] || 0) + 1; }
  const flags = [];
  const currencies = [...byCurrency.keys()].sort();
  if (currencies.length > 1) {
    flags.push({ code: "mixed_currency", severity: "issue", message: `more than one currency (${currencies.join(", ")}); figures are reported per currency and never summed across them` });
  }
  const mkEntry = (key, sums) => {
    const rep = reportedRows.get(sums);
    const rounded = Object.fromEntries(Object.entries(sums).map(([k, v]) => [k, k === "rows" ? v : BUSINESS_COLS.includes(k) && rep[k] === 0 ? null : round6(v)]));
    const lv = lowVolume(rounded, cols, opts);
    return { key, sums: rounded, metrics: computeMetrics(rounded, cols), flags: lv.length ? ["low_volume"] : [], low_volume_reasons: lv };
  };
  const result = currencies.map((cur) => {
    const b = byCurrency.get(cur);
    return {
      currency: cur,
      total: mkEntry("(total)", b.total),
      groups: [...b.groups.entries()].sort((x, y) => x[0].localeCompare(y[0])).map(([k, s]) => mkEntry(k, s)),
    };
  });
  const unsupported = Object.keys(REPORT_ALIASES).filter((c) => REPORT_NUMERIC.includes(c) && t.col[c] === undefined && !["business_conversions", "business_revenue"].includes(c));
  return {
    meta: {
      file: label,
      rows_read: t.records.length,
      rows_used: used,
      rows_skipped: skipped,
      date_range: sortedDates.length ? { min: sortedDates[0], max: sortedDates[sortedDates.length - 1] } : null,
      distinct_dates: t.col.date === undefined ? null : sortedDates.length,
      weekday_mix: weekdayMix,
      currencies,
      mapped_columns: t.mapped,
      unmapped_columns: t.unmapped,
      unsupported_columns: unsupported,
      group: groupCol,
      has_business_columns: cols.has("business_conversions") || cols.has("business_revenue"),
      rows_without_business: Object.fromEntries(BUSINESS_COLS.filter((c) => cols.has(c)).map((c) => [c, noBusiness[c]])),
    },
    warnings,
    flags,
    currencies: result,
    dates: sortedDates,
  };
}

const BUSINESS_COLS = ["business_conversions", "business_revenue"];
// how many rows put a figure into each business column; an empty cell is "not reported", never zero
const reportedRows = new WeakMap();
function newSums(cols) { const s = { rows: 0 }; for (const c of cols) s[c] = 0; reportedRows.set(s, { business_conversions: 0, business_revenue: 0 }); return s; }
function addSums(s, vals) {
  s.rows++;
  for (const [k, v] of Object.entries(vals)) { s[k] += v; if (BUSINESS_COLS.includes(k)) reportedRows.get(s)[k]++; }
}

function change(cur, prev) {
  if (cur.value === null || prev === undefined || prev.value === null) {
    return { current: cur.value, previous: prev?.value ?? null, abs_change: null, rel_change: null, status: prev ? "n/a" : "no_previous" };
  }
  const abs = round6(cur.value - prev.value);
  return { current: cur.value, previous: prev.value, abs_change: abs, rel_change: prev.value === 0 ? null : round6(abs / prev.value), status: "ok" };
}

function compareEntries(cur, prev) {
  const out = { key: cur.key, sums: {}, metrics: {} };
  for (const [k, v] of Object.entries(cur.sums)) {
    if (k === "rows") continue;
    out.sums[k] = change({ value: v }, prev ? { value: prev.sums[k] ?? null } : undefined);
  }
  for (const [k, m] of Object.entries(cur.metrics)) out.metrics[k] = change(m, prev?.metrics[k]);
  return out;
}

function buildComparison(cur, prev) {
  const flags = [];
  const mixKey = (m) => Object.entries(m).sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => `${k}:${v}`).join(",");
  const same = cur.meta.distinct_dates === prev.meta.distinct_dates && mixKey(cur.meta.weekday_mix) === mixKey(prev.meta.weekday_mix);
  if (cur.meta.distinct_dates !== null && prev.meta.distinct_dates !== null && !same) {
    flags.push({
      code: "unequal_periods", severity: "issue",
      message: `periods differ: current has ${cur.meta.distinct_dates} distinct dates (${fmtMix(cur.meta.weekday_mix)}), previous has ${prev.meta.distinct_dates} (${fmtMix(prev.meta.weekday_mix)}); changes in raw counts and spend are not like for like`,
    });
  }
  const comparison = cur.currencies.map((c) => {
    const p = prev.currencies.find((x) => x.currency === c.currency);
    const prevGroups = new Map((p?.groups || []).map((g) => [g.key, g]));
    const keys = new Set([...c.groups.map((g) => g.key), ...(p?.groups || []).map((g) => g.key)]);
    const curGroups = new Map(c.groups.map((g) => [g.key, g]));
    return {
      currency: c.currency,
      previous_found: !!p,
      total: compareEntries(c.total, p?.total),
      groups: [...keys].sort((a, b) => a.localeCompare(b)).map((k) => {
        const cg = curGroups.get(k);
        if (cg) return compareEntries(cg, prevGroups.get(k));
        return { key: k, sums: {}, metrics: {}, only_in_previous: true };
      }),
    };
  });
  return { flags, previous_meta: prev.meta, comparison };
}
const fmtMix = (mix) => Object.entries(mix).map(([k, v]) => `${k}:${v}`).join(" ") || "none";

function runReport(args) {
  const o = args.opts;
  const input = requireInput(o);
  const group = o.group ?? "campaign";
  if (!["campaign", "channel", "none"].includes(group)) throw new UsageError("--group must be campaign, channel or none");
  const intOpt = (name, def) => {
    if (o[name] === undefined) return def;
    if (!/^\d+$/.test(o[name])) throw new UsageError(`--${name} must be a non-negative integer`);
    return Number(o[name]);
  };
  const opts = { minClicks: intOpt("min-clicks", 100), minConversions: intOpt("min-conversions", 10) };
  let asOf = new Date().toISOString().slice(0, 10);
  if (o["as-of"] !== undefined) { asOf = parseDate(o["as-of"]); if (!asOf) throw new UsageError("--as-of must be YYYY-MM-DD"); }
  if (o.compare === "-" && input === "-") throw new UsageError("only one of --input and --compare can be stdin");
  const cur = analyseReport(readText(input, "input"), input, opts, group);
  const flags = [...cur.flags];
  if (cur.meta.date_range) {
    const gap = dayDiff(asOf, cur.meta.date_range.max);
    if (gap >= 0 && gap <= 3) {
      flags.push({ code: "partial_period", severity: "warning", message: `the latest date in the input (${cur.meta.date_range.max}) is within 3 days of ${asOf}; conversions are often still arriving for recent days (conversion lag), so recent figures may rise` });
    }
  }
  const data = { command: "report", as_of: asOf, thresholds: { min_clicks: opts.minClicks, min_conversions: opts.minConversions }, definitions: DEFINITIONS, current: cur, flags };
  if (o.compare) {
    const prev = analyseReport(readText(o.compare, "compare"), o.compare, opts, group);
    const c = buildComparison(cur, prev);
    data.flags.push(...c.flags);
    data.previous = { meta: prev.meta, warnings: prev.warnings };
    data.comparison = c.comparison;
  }
  data.summary = { flags: countByCode(data.flags), rows_skipped: cur.meta.rows_skipped.length };
  emit(args, data, renderReport);
}

const DEFINITIONS = {
  totals: "Totals sum the raw counts of the rows; ratios are derived from those sums. Row ratios are never averaged.",
  ctr: "clicks / impressions",
  cpc: "spend / clicks",
  cpa: "spend / conversions",
  roas: "revenue / spend",
  cvr: "conversions / clicks",
  over_claim_conversions: "platform conversions / business conversions (above 1 means the platform claims more than the deduplicated backend counts)",
  over_claim_revenue: "platform revenue / business revenue",
  n_a: "n/a means the denominator is zero (or a column is missing); the reason is given",
};

const fInt = (n) => (n === null || n === undefined ? "n/a" : Number(n).toLocaleString("en-US", { maximumFractionDigits: 2 }));
const fMoney = (n) => (n === null || n === undefined ? "n/a" : Number(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
const fPct = (n) => (n === null || n === undefined ? "n/a" : (n * 100).toFixed(2) + "%");
const fX = (n) => (n === null || n === undefined ? "n/a" : n.toFixed(2) + "x");
const METRIC_FMT = { ctr: fPct, cvr: fPct, cpc: fMoney, cpa: fMoney, roas: fX, over_claim_conversions: fX, over_claim_revenue: fX };
const metricText = (k, m) => (m.status === "ok" ? METRIC_FMT[k](m.value) : m.status === "unsupported" ? "unsupported" : "n/a");

function renderReport(d) {
  const L = [];
  const m = d.current.meta;
  L.push("# Marketing report", "");
  L.push(`- Input: \`${mdInline(m.file)}\``);
  L.push(`- Rows read: ${m.rows_read}, used: ${m.rows_used}, skipped: ${m.rows_skipped.length}`);
  L.push(`- Date range: ${m.date_range ? `${m.date_range.min} to ${m.date_range.max}` : "n/a (no date column)"}; distinct dates: ${m.distinct_dates ?? "n/a"}`);
  L.push(`- Currencies seen: ${m.currencies.join(", ") || "none"}`);
  L.push(`- Grouped by: ${m.group}`);
  L.push(`- Mapped columns: ${Object.entries(m.mapped_columns).map(([k, v]) => `${k} <- ${mdInline(v)}`).join(", ")}`);
  if (m.unmapped_columns.length) L.push(`- Unmapped columns (ignored): ${m.unmapped_columns.map(mdInline).join(", ")}`);
  if (m.unsupported_columns.length) L.push(`- Missing columns: ${m.unsupported_columns.join(", ")} (metrics that need them are unsupported)`);
  for (const w of d.current.warnings) L.push(`- Warning: ${mdInline(w)}`);
  L.push("", "Totals sum the raw counts, then ratios are derived from the sums (row ratios are never averaged).");
  L.push("CTR = clicks / impressions, CPC = spend / clicks, CPA = spend / conversions, ROAS = revenue / spend, CVR = conversions / clicks.");
  if (m.has_business_columns) {
    L.push("Over-claim = platform-claimed / business (deduplicated backend) numbers.");
    const nb = Object.entries(m.rows_without_business).map(([c, n]) => `${c} ${n} of ${m.rows_used}`).join(", ");
    L.push(`Rows with no business figure (an empty cell is "not reported", not zero; the row still counts for spend, clicks and platform figures): ${nb}.`);
  }
  if (m.rows_skipped.length) {
    L.push("", "## Skipped rows", "", "Row 1 is the header.", "");
    for (const s of m.rows_skipped.slice(0, 50)) L.push(`- row ${s.row}: ${mdInline(s.reason)}`);
    if (m.rows_skipped.length > 50) L.push(`- ... and ${m.rows_skipped.length - 50} more`);
  }
  if (d.flags.length) {
    L.push("", "## Flags", "");
    for (const f of d.flags) L.push(`- ${f.code}${f.severity === "warning" ? " (warning)" : ""}: ${mdInline(f.message)}`);
  }
  for (const c of d.current.currencies) {
    L.push("", `## Currency: ${mdInline(c.currency)}`, "");
    const entries = [c.total, ...c.groups];
    const cols = Object.keys(c.total.sums).filter((k) => k !== "rows");
    const hasMetric = (k) => k in c.total.metrics;
    const mk = ["ctr", "cpc", "cpa", "roas", "cvr"];
    const heads = [m.group === "none" ? "Scope" : m.group, ...cols, ...mk.map((x) => x.toUpperCase()), "Flags"];
    L.push(mdTable(heads, entries.map((e) => [
      e.key,
      ...cols.map((k) => (["spend", "revenue", "business_revenue"].includes(k) ? fMoney(e.sums[k]) : fInt(e.sums[k]))),
      ...mk.map((k) => metricText(k, e.metrics[k])),
      e.flags.join(", ") || "",
    ])));
    const notes = [];
    for (const e of entries) {
      for (const [k, mm] of Object.entries(e.metrics)) if (mm.status !== "ok") notes.push(`- ${mdInline(e.key)}: ${k.toUpperCase()} ${mm.status === "unsupported" ? "unsupported" : "n/a"} (${mm.reason})`);
      if (e.low_volume_reasons.length) notes.push(`- ${mdInline(e.key)}: low_volume (${e.low_volume_reasons.join("; ")}); thresholds are min clicks ${d.thresholds.min_clicks}, min conversions ${d.thresholds.min_conversions}`);
    }
    if (notes.length) L.push("", ...notes);
    if (hasMetric("over_claim_conversions") || hasMetric("over_claim_revenue")) {
      L.push("", "Platform-claimed vs business numbers:", "");
      const oc = ["over_claim_conversions", "over_claim_revenue"].filter(hasMetric);
      L.push(mdTable([m.group === "none" ? "Scope" : m.group, "platform conv", "business conv", "platform rev", "business rev", ...oc], entries.map((e) => [
        e.key, fInt(e.sums.conversions), fInt(e.sums.business_conversions), fMoney(e.sums.revenue), fMoney(e.sums.business_revenue), ...oc.map((k) => metricText(k, e.metrics[k])),
      ])));
    }
  }
  if (d.comparison) {
    L.push("", "## Comparison with previous period", "");
    L.push(`Previous: \`${mdInline(d.previous.meta.file)}\`, ${d.previous.meta.date_range ? `${d.previous.meta.date_range.min} to ${d.previous.meta.date_range.max}` : "no dates"}, ${d.previous.meta.distinct_dates ?? "n/a"} distinct dates, ${d.previous.meta.rows_skipped.length} rows skipped.`);
    const cell2 = (ch, k) => {
      if (ch.status === "no_previous") return "n/a (no previous)";
      if (ch.status !== "ok") {
        const f0 = METRIC_FMT[k] || fInt;
        return `${ch.previous === null ? "n/a" : f0(ch.previous)} -> ${ch.current === null ? "n/a" : f0(ch.current)} (change n/a)`;
      }
      const f = METRIC_FMT[k] || (k === "spend" || k === "revenue" ? fMoney : fInt);
      const rel = ch.rel_change === null ? "n/a" : `${ch.rel_change >= 0 ? "+" : ""}${(ch.rel_change * 100).toFixed(1)}%`;
      return `${f(ch.previous)} -> ${f(ch.current)} (${ch.abs_change >= 0 ? "+" : ""}${f(ch.abs_change)}, ${rel})`;
    };
    for (const c of d.comparison) {
      L.push("", `### ${mdInline(c.currency)}`, "");
      if (!c.previous_found) L.push("No rows for this currency in the previous period.", "");
      const keys = ["spend", "impressions", "clicks", "conversions", "revenue", "ctr", "cpc", "cpa", "roas", "cvr"].filter((k) => k in c.total.sums || k in c.total.metrics);
      const rows = [c.total, ...c.groups].filter((e) => !e.only_in_previous).map((e) => [e.key, ...keys.map((k) => cell2(e.sums[k] || e.metrics[k], k))]);
      L.push(mdTable(["Scope", ...keys.map((k) => k.toUpperCase())], rows));
      const gone = c.groups.filter((g) => g.only_in_previous).map((g) => g.key);
      if (gone.length) L.push("", `Only in the previous period: ${gone.map(mdInline).join(", ")}`);
    }
  }
  return L.join("\n");
}

// ---------------------------------------------------------------- utm

const UTM_ALIASES = {
  url: ["final url", "landing page", "destination url", "destination", "link", "page url"],
  utm_source: ["utm source", "source"],
  utm_medium: ["utm medium", "medium"],
  utm_campaign: ["utm campaign", "campaign", "campaign name"],
  utm_content: ["utm content", "content"],
  utm_term: ["utm term", "term"],
  utm_id: ["utm id"],
};
const UTM_FIELDS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "utm_id"];
const UTM_FIELD_AND_URL = ["url", ...UTM_FIELDS];
const EMAIL_RE = /[^\s@/?&=#]+@[^\s@/?&=#]+\.[A-Za-z]{2,}/;
const PERSONAL_PARAM = /^(e-?mail|email_?address|name|first_?name|last_?name|full_?name|surname|phone|phone_?number|mobile|tel|telephone)$/i;

function safeDecode(s) {
  try { return decodeURIComponent(s.replace(/\+/g, " ")); } catch { return s; }
}

const PHONE_PARAM_NAME = /phone|^tel(ephone)?$|mobile|msisdn|whatsapp|(^|[^a-z])sms([^a-z]|$)/i;
const digitCount = (s) => s.replace(/\D/g, "").length;

// A value that is shaped like a phone number: a leading + or separators (space, dash, dot,
// parentheses) between digit groups, 10 to 15 digits in all. A bare run of digits is an ID, not a phone.
function phoneShaped(v) {
  const s = v.trim();
  const n = digitCount(s);
  if (n < 10 || n > 15) return false;
  if (!/^\+?\s*\(?\d{1,4}\)?([\s.-]+\(?\d{1,5}\)?){1,5}$/.test(s)) return false;
  const plain = !s.startsWith("+") && !s.includes("(");
  if (plain && /^(19|20)\d{2}[\s.-]/.test(s)) return false; // looks like a date or timestamp
  return true;
}

function phoneLikeValue(v) {
  return phoneShaped(v) || phoneShaped(safeDecode(v));
}

// Query parameters of a raw URL string as [name, rawValue] pairs; works on scheme-less text too.
function queryPairs(urlRaw) {
  const q = urlRaw.includes("?") ? urlRaw.slice(urlRaw.indexOf("?") + 1).split("#")[0] : "";
  return q.split("&").filter(Boolean).map((seg) => {
    const eq = seg.indexOf("=");
    return [safeDecode(eq < 0 ? seg : seg.slice(0, eq)), eq < 0 ? "" : seg.slice(eq + 1)];
  });
}

function personalFindings(urlRaw, utmValues) {
  const found = [];
  const decoded = safeDecode(urlRaw);
  if (EMAIL_RE.test(decoded)) found.push("email address in destination URL");
  for (const [k, v] of queryPairs(urlRaw)) {
    if (k) {
      if (PERSONAL_PARAM.test(k)) found.push(`parameter name "${k}" in destination URL`);
      if (k.toLowerCase() === "utm_id") continue;
      if (PHONE_PARAM_NAME.test(k) && digitCount(safeDecode(v)) >= 7) found.push("phone-number-like digits in destination URL");
    }
    if (v && phoneLikeValue(v)) found.push("phone-number-like digits in destination URL");
  }
  for (const [f, v] of Object.entries(utmValues)) {
    if (!v) continue;
    const dv = safeDecode(v);
    if (EMAIL_RE.test(dv)) found.push(`email address in ${f}`);
    if (f !== "utm_id" && phoneLikeValue(v)) found.push(`phone-number-like digits in ${f}`);
    if (/(^|[?&;\s])(e-?mail|name|phone)=/i.test(dv)) found.push(`personal parameter name in ${f}`);
  }
  return [...new Set(found)];
}

function normalizeUtm(v, conv) {
  let s = v.trim();
  if (conv.case === "lower") s = s.toLowerCase();
  else if (conv.case === "upper") s = s.toUpperCase();
  return s.replace(/\s+/g, conv.separator);
}

function buildTagged(urlRaw, supplied) {
  const u = new URL(urlRaw);
  const existing = u.search ? u.search.slice(1).split("&").filter((s) => s !== "") : [];
  const out = [];
  const used = new Set();
  const overwrote = [];
  for (const seg of existing) {
    const eq = seg.indexOf("=");
    const k = safeDecode(eq < 0 ? seg : seg.slice(0, eq));
    if (Object.prototype.hasOwnProperty.call(supplied, k)) {
      if (used.has(k)) continue;
      used.add(k);
      const old = eq < 0 ? "" : safeDecode(seg.slice(eq + 1));
      if (old !== supplied[k]) overwrote.push(k);
      out.push(`${encodeURIComponent(k)}=${encodeURIComponent(supplied[k])}`);
    } else out.push(seg);
  }
  for (const f of UTM_FIELDS) if (supplied[f] !== undefined && !used.has(f)) out.push(`${f}=${encodeURIComponent(supplied[f])}`);
  u.search = out.length ? "?" + out.join("&") : "";
  return { href: u.href, overwrote };
}

function runUtm(args) {
  const o = args.opts;
  const input = requireInput(o);
  const conv = { case: o.case ?? "lower", separator: o.separator ?? "-" };
  if (!["lower", "upper", "keep"].includes(conv.case)) throw new UsageError("--case must be lower, upper or keep");
  if (!["-", "_", "."].includes(conv.separator)) throw new UsageError("--separator must be -, _ or .");
  const t = toTable(readText(input, "input"), UTM_ALIASES, "input");
  if (t.col.url === undefined) throw new UsageError(`input: no recognisable url column (found: ${t.headers.join(", ") || "none"})`);
  if (t.records.length === 0) throw new UsageError("input: no data rows");
  if (o.out && o.out === "-") throw new UsageError("--out needs a file path");
  const rows = t.records.map((rec) => ({ rec, row: rec.row, url: cell(t, rec, "url"), raw: Object.fromEntries(UTM_FIELDS.map((f) => [f, cell(t, rec, f)])), issues: [], tagged_url: "" }));
  const add = (r, code, message, extra = {}) => r.issues.push({ code, message, ...extra });
  // Personal data first: any value that is personal, or that sits in a row that holds personal data,
  // is withheld from every message, field and output of this run.
  const WITHHELD = "value withheld (personal data)";
  const withheldValues = new Set();
  for (const r of rows) {
    r.pf = personalFindings(r.url, r.raw);
    if (r.pf.length) { r.withheld = true; for (const v of Object.values(r.raw)) if (v) withheldValues.add(v); }
    for (const v of Object.values(r.raw)) if (v && personalFindings("", { x: v }).length) withheldValues.add(v);
  }
  const show = (v) => (withheldValues.has(v) ? WITHHELD : `"${v}"`);
  // inconsistent_case across rows, before normalisation
  const caseVariants = {};
  for (const f of UTM_FIELDS) {
    const g = groupBy(rows.filter((r) => r.raw[f]), (r) => r.raw[f].toLowerCase());
    for (const [, members] of g) {
      const spellings = [...new Set(members.map((r) => r.raw[f]))];
      if (spellings.length > 1) {
        for (const r of members) add(r, "inconsistent_case", `${f} ${show(r.raw[f])} also appears as ${spellings.filter((s) => s !== r.raw[f]).map(show).join(", ")} (rows ${members.map((x) => x.row).join(", ")})`, { field: f });
        caseVariants[f] = [...(caseVariants[f] || []), spellings.map((x) => (withheldValues.has(x) ? WITHHELD : x))];
      }
    }
  }
  const seen = new Map();
  for (const r of rows) {
    let ok = true;
    let parsed = null;
    if (!r.url) { add(r, "malformed_url", "url is empty"); ok = false; }
    else {
      try { parsed = new URL(r.url); } catch { add(r, "malformed_url", r.withheld ? `not a valid absolute URL (${WITHHELD})` : `not a valid absolute URL: "${r.url.slice(0, 80)}"`); ok = false; }
      if (parsed && !/^https?:$/.test(parsed.protocol)) { add(r, "not_http", `scheme ${parsed.protocol} is not http or https`); ok = false; }
    }
    const missing = ["utm_source", "utm_medium", "utm_campaign"].filter((f) => !r.raw[f]);
    if (missing.length) { add(r, "missing_required", `missing ${missing.join(", ")}`); ok = false; }
    // personal data blocks the row: no tagged link is built and neither the URL nor the value is echoed
    if (r.pf.length) { add(r, "personal_data", r.pf.join("; ")); ok = false; }
    if (!ok) continue;
    const supplied = {};
    for (const f of UTM_FIELDS) if (r.raw[f]) supplied[f] = normalizeUtm(r.raw[f], conv);
    const { href, overwrote } = buildTagged(r.url, supplied);
    r.tagged_url = href;
    if (overwrote.length) add(r, "overwrote_existing", `replaced existing ${overwrote.join(", ")} in the destination URL`, { fields: overwrote });
    if (seen.has(href)) add(r, "duplicate", `same final URL as row ${seen.get(href)}`, { of_row: seen.get(href) });
    else seen.set(href, r.row);
  }
  for (const r of rows) r.issues.sort((a, b) => a.code.localeCompare(b.code));
  const all = rows.flatMap((r) => r.issues);
  const data = {
    command: "utm",
    convention: { case: conv.case, separator: conv.separator, description: `values are trimmed${conv.case === "keep" ? "" : ` and ${conv.case}-cased`}; runs of whitespace become "${conv.separator}"; values are percent-encoded` },
    mapped_columns: t.mapped,
    unmapped_columns: t.unmapped,
    warnings: t.warnings,
    rows: rows.map((r) => ({ row: r.row, url: r.withheld ? "(withheld: personal data)" : r.url, tagged_url: r.tagged_url, issues: r.issues })),
    summary: { rows: rows.length, tagged: rows.filter((r) => r.tagged_url).length, rows_with_issues: rows.filter((r) => r.issues.length).length, by_code: countByCode(all) },
  };
  if (o.out) {
    const lines = [csvLine([...t.headers, "tagged_url", "issues"])];
    for (const r of rows) {
      const cells = t.headers.map((_, i) => r.rec.cells[i] ?? "");
      // a personal value is not copied into the new file either
      if (r.withheld) UTM_FIELD_AND_URL.forEach((f) => { if (t.col[f] !== undefined && cells[t.col[f]]) cells[t.col[f]] = "(withheld: personal data)"; });
      lines.push(csvLine([...cells, r.tagged_url, r.issues.map((i) => `${i.code}: ${i.message}`).join(" | ")]));
    }
    writeCsvSafely(o.out, input, lines);
    data.out = o.out;
  }
  emit(args, data, renderUtm);
}

function renderUtm(d) {
  const L = ["# UTM check", ""];
  L.push(`- Convention: ${d.convention.description}`);
  L.push(`- Rows: ${d.summary.rows}, tagged: ${d.summary.tagged}, with issues: ${d.summary.rows_with_issues}`);
  L.push("- Row numbers: the header is row 1, the first data row is row 2");
  L.push(`- Mapped columns: ${Object.entries(d.mapped_columns).map(([k, v]) => `${k} <- ${mdInline(v)}`).join(", ") || "none"}`);
  if (d.unmapped_columns.length) L.push(`- Unmapped columns (kept in --out, not used): ${d.unmapped_columns.map(mdInline).join(", ")}`);
  for (const w of d.warnings) L.push(`- Warning: ${mdInline(w)}`);
  if (d.out) L.push(`- Wrote: \`${mdInline(d.out)}\``);
  L.push("", "## Tagged URLs", "");
  L.push(mdTable(["Row", "Tagged URL", "Issues"], d.rows.map((r) => [r.row, r.tagged_url || "(not built)", r.issues.map((i) => i.code).join(", ")])));
  const withIssues = d.rows.filter((r) => r.issues.length);
  if (withIssues.length) {
    L.push("", "## Issues", "");
    for (const r of withIssues) for (const i of r.issues) L.push(`- row ${r.row}: ${i.code} - ${mdInline(i.message)}`);
  } else L.push("", "No issues found.");
  return L.join("\n");
}

// ---------------------------------------------------------------- tracking

const TRACK_ALIASES = {
  event_name: ["event name", "event", "name", "event type"],
  timestamp: ["time", "date", "event time", "datetime", "event timestamp"],
  event_id: ["event id", "eventid"],
  transaction_id: ["transaction id", "transactionid"],
  order_id: ["order id", "orderid"],
  source: ["platform", "tool", "system"],
  value: ["event value", "revenue", "amount"],
  currency: ["currency code"],
  attribution_window: ["attribution window", "window", "lookback window"],
};
const SNAKE = /^[a-z][a-z0-9]*(_[a-z0-9]+)*$/;
const SUFFIX = /(completed|complete|successful|success|confirmed|done)$/;
const CONVERSION_NAME = /purchase|order|transaction|conversion|subscri/;

function eventKey(n) {
  const k = n.toLowerCase().replace(/[^a-z0-9]/g, "");
  const s = k.replace(SUFFIX, "");
  return s || k;
}

function windowDays(raw) {
  const s = raw.toLowerCase();
  let m = /(\d+(?:\.\d+)?)\s*(h|hr|hrs|hour|hours)\b/.exec(s);
  if (m) return Number(m[1]) / 24;
  m = /(\d+(?:\.\d+)?)/.exec(s);
  return m ? Number(m[1]) : null;
}

function runTracking(args) {
  const o = args.opts;
  const input = requireInput(o);
  let windowExpected = 7;
  if (o["window-days"] !== undefined) {
    if (!/^\d+(\.\d+)?$/.test(o["window-days"]) || Number(o["window-days"]) <= 0) throw new UsageError("--window-days must be a positive number");
    windowExpected = Number(o["window-days"]);
  }
  const t = toTable(readText(input, "input"), TRACK_ALIASES, "input");
  if (t.col.event_name === undefined) throw new UsageError(`input: no recognisable event_name column (found: ${t.headers.join(", ") || "none"})`);
  if (t.records.length === 0) throw new UsageError("input: no data rows");
  let spec = null;
  if (o.spec) {
    spec = readJsonFile(o.spec, "spec");
    if (!spec || !Array.isArray(spec.events)) throw new UsageError('spec: expected {"events":[{"name":..., "required":[...]}]}');
  }
  const ev = t.records.map((rec) => ({
    row: rec.row, rec,
    name: cell(t, rec, "event_name"), ts: cell(t, rec, "timestamp"),
    eventId: cell(t, rec, "event_id"), orderKey: cell(t, rec, "transaction_id") || cell(t, rec, "order_id"),
    source: cell(t, rec, "source") || "(unknown)",
    value: cell(t, rec, "value"), currency: cell(t, rec, "currency"), window: cell(t, rec, "attribution_window"),
  }));
  const specByName = new Map((spec?.events || []).map((e) => [e.name, e]));
  const isConversion = (e) => CONVERSION_NAME.test(e.name.toLowerCase()) || (specByName.get(e.name)?.required || []).some((f) => ["transaction_id", "order_id"].includes(norm(f).replace(/ /g, "_")));
  const findings = [];
  const add = (code, message, rows = [], details = {}, severity = "issue") => findings.push({ code, severity, message, rows, details });
  const notes = [];

  ev.filter((e) => !e.name).forEach((e) => add("missing_event_name", `row ${e.row} has no event name`, [e.row]));
  const named = ev.filter((e) => e.name);
  // naming
  const bad = named.filter((e) => !SNAKE.test(e.name));
  if (bad.length) {
    const names = [...new Set(bad.map((e) => e.name))];
    add("naming_convention", `event names that are not snake_case: ${names.map((n) => `"${n}"`).join(", ")}`, bad.map((e) => e.row), { names });
  }
  const variantGroups = groupBy(named, (e) => eventKey(e.name));
  for (const [, members] of variantGroups) {
    const names = [...groupBy(members, (e) => e.name).entries()].map(([name, ms]) => ({ name, count: ms.length }));
    if (names.length > 1) {
      add("name_variants", `possible variants of one event: ${names.map((n) => `"${n.name}" (${n.count})`).join(", ")} (they differ only by case, separator or a completion suffix)`, members.map((e) => e.row), { names });
    }
  }
  // timestamps
  if (t.col.timestamp !== undefined) {
    const badTs = named.filter((e) => e.ts && Number.isNaN(Date.parse(e.ts)));
    if (badTs.length) add("bad_timestamp", `${badTs.length} rows have an unparseable timestamp`, badTs.map((e) => e.row));
  }
  // duplicate ids within a source
  const dupRows = [];
  const dupDetails = [];
  for (const [, members] of groupBy(named.filter((e) => e.eventId), (e) => `${e.source}\u0000${e.eventId}`)) {
    if (members.length > 1) { dupRows.push(...members.map((e) => e.row)); dupDetails.push({ source: members[0].source, id: members[0].eventId, kind: "event_id", rows: members.map((e) => e.row) }); }
  }
  for (const [, members] of groupBy(named.filter((e) => isConversion(e) && e.orderKey), (e) => `${e.source}\u0000${eventKey(e.name)}\u0000${e.orderKey}`)) {
    if (members.length > 1) { dupRows.push(...members.map((e) => e.row)); dupDetails.push({ source: members[0].source, id: members[0].orderKey, kind: "order_id", rows: members.map((e) => e.row) }); }
  }
  if (dupDetails.length) add("duplicate_event_id", `${dupDetails.length} ids repeat within one source: ${dupDetails.map((d) => `${d.source} ${d.kind} ${d.id} (rows ${d.rows.join(", ")})`).join("; ")}`, [...new Set(dupRows)].sort((a, b) => a - b), { duplicates: dupDetails });
  // overlapping attribution
  const overlaps = [];
  for (const [id, members] of groupBy(named.filter((e) => isConversion(e) && e.orderKey), (e) => e.orderKey)) {
    const sources = [...new Set(members.map((e) => e.source))].sort();
    if (sources.length > 1) overlaps.push({ order_id: id, sources, rows: members.map((e) => e.row) });
  }
  if (overlaps.length) add("overlapping_attribution", `${overlaps.length} orders are claimed as a conversion by more than one source: ${overlaps.map((x) => `${x.order_id} (${x.sources.join(", ")})`).join("; ")}`, overlaps.flatMap((x) => x.rows).sort((a, b) => a - b), { orders: overlaps });
  // missing ids
  const noId = named.filter((e) => isConversion(e) && !e.orderKey);
  if (noId.length) add("missing_id", `${noId.length} conversion events have no transaction_id or order_id`, noId.map((e) => e.row), { event_names: [...new Set(noId.map((e) => e.name))] });
  // value events
  const valueEvents = named.filter((e) => isConversion(e) || e.value || e.currency);
  const noValue = valueEvents.filter((e) => !e.value);
  const noCur = valueEvents.filter((e) => !e.currency);
  if (noValue.length) add("missing_value", `${noValue.length} value events have no value`, noValue.map((e) => e.row));
  if (noCur.length) add("missing_currency", `${noCur.length} value events have no currency`, noCur.map((e) => e.row));
  // attribution windows
  if (t.col.attribution_window === undefined) {
    notes.push("no attribution_window column; the window check was skipped");
  } else {
    const perSource = new Map();
    for (const e of named.filter((x) => x.window)) {
      const d = windowDays(e.window);
      const label = d === null ? e.window : `${d}d`;
      if (!perSource.has(e.source)) perSource.set(e.source, new Map());
      const m = perSource.get(e.source);
      m.set(label, [...(m.get(label) || []), e.row]);
    }
    const distinct = new Set([...perSource.values()].flatMap((m) => [...m.keys()]));
    const expectedLabel = `${windowExpected}d`;
    const off = [...distinct].filter((w) => w !== expectedLabel);
    if (distinct.size > 1 || off.length) {
      const desc = [...perSource.entries()].map(([s, m]) => `${s}: ${[...m.keys()].join("/")}`).join("; ");
      const rows = [...perSource.values()].flatMap((m) => [...m.entries()].filter(([w]) => distinct.size > 1 ? w !== expectedLabel : true).flatMap(([, r]) => r)).sort((a, b) => a - b);
      add("window_mismatch", `attribution windows ${distinct.size > 1 ? "differ across sources" : "differ from the expected window"} (${desc}); expected ${expectedLabel}. Counts from different windows are not comparable`, rows, { by_source: Object.fromEntries([...perSource.entries()].map(([s, m]) => [s, [...m.keys()]])), expected: expectedLabel });
    }
  }
  // spec
  if (spec) {
    const seenNames = new Set(named.map((e) => e.name));
    const outside = [...groupBy(named.filter((e) => !specByName.has(e.name)), (e) => e.name).entries()];
    if (outside.length) add("not_in_spec", `events not in the spec: ${outside.map(([n, m]) => `"${n}" (${m.length})`).join(", ")}`, outside.flatMap(([, m]) => m.map((e) => e.row)).sort((a, b) => a - b), { names: outside.map(([n]) => n) });
    const unseen = [...specByName.keys()].filter((n) => !seenNames.has(n));
    if (unseen.length) add("spec_event_unseen", `spec events never seen: ${unseen.map((n) => `"${n}"`).join(", ")}`, [], { names: unseen });
    for (const [name, def] of specByName) {
      for (const field of def.required || []) {
        const idx = t.byNorm.get(norm(field));
        const rows = named.filter((e) => e.name === name && (idx === undefined || String(e.rec.cells[idx] ?? "").trim() === "")).map((e) => e.row);
        if (rows.length) add("missing_required_field", `${name}: required field ${field} is ${idx === undefined ? "not a column in the input" : "empty"} on ${rows.length} rows`, rows, { event: name, field, column_present: idx !== undefined });
      }
    }
  }
  const data = {
    command: "tracking",
    expected_window_days: windowExpected,
    rows_read: ev.length,
    sources: [...new Set(ev.map((e) => e.source))].sort(),
    event_names: Object.fromEntries([...groupBy(named, (e) => e.name).entries()].map(([n, m]) => [n, m.length])),
    mapped_columns: t.mapped,
    unmapped_columns: t.unmapped,
    warnings: t.warnings,
    notes,
    spec: spec ? o.spec : null,
    findings,
    summary: { by_code: countByCode(findings) },
  };
  emit(args, data, renderTracking);
}

function renderTracking(d) {
  const L = ["# Tracking check", ""];
  L.push(`- Events read: ${d.rows_read}; sources: ${d.sources.map(mdInline).join(", ")}`);
  L.push(`- Event names: ${Object.entries(d.event_names).map(([n, c]) => `${mdInline(n)} (${c})`).join(", ")}`);
  L.push(`- Expected attribution window: ${d.expected_window_days} days`);
  L.push("- Row numbers: the header is row 1");
  if (d.unmapped_columns.length) L.push(`- Unmapped columns (ignored): ${d.unmapped_columns.map(mdInline).join(", ")}`);
  for (const n of d.notes) L.push(`- Note: ${n}`);
  for (const w of d.warnings) L.push(`- Warning: ${mdInline(w)}`);
  L.push("");
  if (!d.findings.length) L.push("No issues found.");
  else {
    L.push("## Findings", "");
    for (const f of d.findings) L.push(`- ${f.code}: ${mdInline(f.message)}${f.rows.length ? ` [rows ${f.rows.slice(0, 30).join(", ")}${f.rows.length > 30 ? ", ..." : ""}]` : ""}`);
  }
  return L.join("\n");
}

// ---------------------------------------------------------------- bulk-check

function validateBulkSpec(spec) {
  const bad = (msg) => { throw new UsageError(`spec: ${msg}`); };
  const isStr = (v) => typeof v === "string" && v.trim() !== "";
  const strList = (v) => Array.isArray(v) && v.every(isStr);
  const isObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
  if (spec.required !== undefined && !strList(spec.required)) bad('"required" must be an array of column names');
  if (spec.unique !== undefined && !(Array.isArray(spec.unique) && spec.unique.every((k) => strList(k) && k.length > 0))) bad('"unique" must be an array of column-name arrays, for example [["campaign", "headline"]]');
  if (spec.max_length !== undefined && !(isObj(spec.max_length) && Object.values(spec.max_length).every((n) => typeof n === "number" && Number.isFinite(n) && n >= 0))) bad('"max_length" must be an object that maps a column name to a non-negative number');
  if (spec.url_columns !== undefined && !strList(spec.url_columns)) bad('"url_columns" must be an array of column names');
  if (spec.budget !== undefined && !(isObj(spec.budget) && isStr(spec.budget.column) && isStr(spec.budget.group_by))) bad('"budget" must be an object with string "column" and "group_by"');
  if (spec.creative_column !== undefined && !isStr(spec.creative_column)) bad('"creative_column" must be a column name');
  if (spec.creative_list !== undefined && !isStr(spec.creative_list)) bad('"creative_list" must be a file path');
  if (spec.allowed_values !== undefined) {
    if (!isObj(spec.allowed_values)) bad('"allowed_values" must be an object that maps a column name to an array of values');
    for (const [c, list] of Object.entries(spec.allowed_values)) {
      if (!Array.isArray(list) || !list.every((x) => ["string", "number", "boolean"].includes(typeof x))) bad(`"allowed_values" entry for "${c}" must be an array of strings or numbers`);
    }
  }
}

function runBulk(args) {
  const o = args.opts;
  const input = requireInput(o);
  const t = toTable(readText(input, "input"), {}, "input");
  if (!t.headers.some((h) => h !== "")) throw new UsageError("input: no header row");
  if (t.records.length === 0) throw new UsageError("input: no data rows");
  let spec = null;
  let creativeList = null;
  if (o.spec) {
    spec = readJsonFile(o.spec, "spec");
    if (!spec || typeof spec !== "object" || Array.isArray(spec)) throw new UsageError("spec: expected a JSON object");
    validateBulkSpec(spec);
    if (spec.creative_list) {
      const lp = path.isAbsolute(spec.creative_list) ? spec.creative_list : path.resolve(path.dirname(path.resolve(o.spec)), spec.creative_list);
      creativeList = new Set(readText(lp, "creative_list").split(/\r?\n/).map((s) => s.trim()).filter(Boolean));
    }
  }
  const findings = [];
  const add = (code, row, column, message, extra = {}) => findings.push({ code, row, column: column ?? null, message, ...extra });
  const colIdx = (name) => t.byNorm.get(norm(name));
  const val = (rec, i) => String(rec.cells[i] ?? "");
  const nCols = t.headers.length;

  // exact duplicate rows
  const seenRow = new Map();
  for (const rec of t.records) {
    const key = t.headers.map((_, i) => val(rec, i)).join("\u0000");
    if (seenRow.has(key)) add("duplicate_row", rec.row, null, `exact duplicate of row ${seenRow.get(key)}`, { of_row: seenRow.get(key) });
    else seenRow.set(key, rec.row);
  }
  // formula-like cells
  for (const rec of t.records) for (let i = 0; i < nCols; i++) {
    const v = val(rec, i);
    if (looksLikeFormula(v)) add("formula_like_cell", rec.row, t.headers[i], `cell would execute as a formula in a spreadsheet: "${v.slice(0, 40)}"`);
  }
  const checkUrl = (rec, i) => {
    const v = val(rec, i).trim();
    if (!v) return;
    let ok = true;
    try { ok = /^https?:$/.test(new URL(v).protocol); } catch { ok = false; }
    if (!ok) add("malformed_url", rec.row, t.headers[i], `not a valid http(s) URL: "${v.slice(0, 60)}"`);
  };
  const checkBudget = (campaignIdx, budgetIdx) => {
    const g = groupBy(t.records.filter((r) => val(r, campaignIdx).trim() && val(r, budgetIdx).trim()), (r) => val(r, campaignIdx).trim().toLowerCase());
    for (const [, members] of g) {
      const nums = members.map((r) => { const n = parseNumber(val(r, budgetIdx)); return n.value ?? val(r, budgetIdx).trim(); });
      const distinct = [...new Set(nums)];
      if (distinct.length > 1) {
        for (const r of members) add("conflicting_budget", r.row, t.headers[budgetIdx], `campaign "${val(r, campaignIdx).trim()}" has different budgets on different rows: ${distinct.join(", ")}`);
      }
    }
  };

  if (spec) {
    for (const c of spec.required || []) {
      const i = colIdx(c);
      if (i === undefined) { add("missing_column", null, c, `required column "${c}" is not in the sheet`); continue; }
      for (const rec of t.records) if (!val(rec, i).trim()) add("missing_field", rec.row, t.headers[i], `required field ${t.headers[i]} is empty`);
    }
    for (const keyCols of spec.unique || []) {
      const idx = keyCols.map(colIdx);
      if (idx.some((i) => i === undefined)) { add("missing_column", null, keyCols.join("+"), `unique key column missing: ${keyCols.filter((c, k) => idx[k] === undefined).join(", ")}`); continue; }
      const seen = new Map();
      for (const rec of t.records) {
        const parts = idx.map((i) => val(rec, i).trim().toLowerCase());
        if (parts.every((p) => p === "")) continue;
        const k = parts.join("\u0000");
        if (seen.has(k)) add("duplicate_key", rec.row, keyCols.join("+"), `same ${keyCols.join(" + ")} as row ${seen.get(k)}`, { of_row: seen.get(k) });
        else seen.set(k, rec.row);
      }
    }
    for (const [c, max] of Object.entries(spec.max_length || {})) {
      const i = colIdx(c);
      if (i === undefined) { add("missing_column", null, c, `max_length column "${c}" is not in the sheet`); continue; }
      for (const rec of t.records) {
        const len = [...val(rec, i)].length;
        if (len > max) add("too_long", rec.row, t.headers[i], `${t.headers[i]} is ${len} characters, the limit is ${max}`, { length: len, max });
      }
    }
    for (const c of spec.url_columns || []) {
      const i = colIdx(c);
      if (i === undefined) { add("missing_column", null, c, `url column "${c}" is not in the sheet`); continue; }
      for (const rec of t.records) checkUrl(rec, i);
    }
    if (spec.budget) {
      const bi = colIdx(spec.budget.column), gi = colIdx(spec.budget.group_by);
      if (bi === undefined || gi === undefined) add("missing_column", null, spec.budget.column, `budget check needs columns "${spec.budget.column}" and "${spec.budget.group_by}"`);
      else {
        for (const rec of t.records) {
          const v = val(rec, bi).trim();
          if (v && parseNumber(v).bad) add("invalid_value", rec.row, t.headers[bi], `budget is not a number: "${v.slice(0, 30)}"`);
        }
        checkBudget(gi, bi);
      }
    }
    if (spec.creative_column) {
      const ci = colIdx(spec.creative_column);
      if (ci === undefined) add("missing_column", null, spec.creative_column, `creative column "${spec.creative_column}" is not in the sheet`);
      else for (const rec of t.records) {
        const v = val(rec, ci).trim();
        if (!v) add("missing_creative", rec.row, t.headers[ci], "creative reference is empty");
        else if (creativeList && !creativeList.has(v) && !creativeList.has(path.basename(v))) add("missing_creative", rec.row, t.headers[ci], `"${v.slice(0, 60)}" is not in the creative list`);
      }
    }
    for (const [c, allowed] of Object.entries(spec.allowed_values || {})) {
      const i = colIdx(c);
      if (i === undefined) { add("missing_column", null, c, `allowed_values column "${c}" is not in the sheet`); continue; }
      const ok = new Set(allowed.map((a) => String(a).toLowerCase()));
      for (const rec of t.records) {
        const v = val(rec, i).trim();
        if (v && !ok.has(v.toLowerCase())) add("invalid_value", rec.row, t.headers[i], `"${v.slice(0, 40)}" is not one of: ${allowed.join(", ")}`);
      }
    }
  } else {
    // generic checks
    if (t.records.length >= 3) {
      for (let i = 0; i < nCols; i++) {
        if (!t.headers[i]) continue;
        const empties = t.records.filter((r) => !val(r, i).trim());
        if (empties.length && (t.records.length - empties.length) / t.records.length >= 0.8) {
          for (const rec of empties) add("missing_field", rec.row, t.headers[i], `empty cell in ${t.headers[i]}, a column that is filled in ${t.records.length - empties.length} of ${t.records.length} rows`);
        }
      }
    }
    t.headers.forEach((h, i) => { if (norm(h).split(" ").some((w) => w.includes("url"))) for (const rec of t.records) checkUrl(rec, i); });
    const bi = t.headers.findIndex((h) => /budget/i.test(h));
    let ci = t.headers.findIndex((h) => norm(h) === "campaign");
    if (ci < 0) ci = t.headers.findIndex((h) => /campaign/i.test(h));
    if (bi >= 0 && ci >= 0) checkBudget(ci, bi);
  }
  findings.sort((a, b) => (a.row ?? 0) - (b.row ?? 0) || a.code.localeCompare(b.code));
  const data = {
    command: "bulk-check",
    rows_read: t.records.length,
    columns: t.headers,
    spec: o.spec ?? null,
    mode: spec ? "spec" : "generic",
    platform_compatibility: spec ? "unverified (checked against the supplied spec only)" : "unverified (no spec supplied)",
    warnings: t.warnings,
    findings,
    summary: { by_code: countByCode(findings) },
  };
  emit(args, data, renderBulk);
}

function renderBulk(d) {
  const L = ["# Bulk sheet check", ""];
  L.push(`- Rows read: ${d.rows_read}; columns: ${d.columns.map(mdInline).join(", ")}`);
  L.push(`- Mode: ${d.mode === "spec" ? `spec \`${mdInline(d.spec)}\`` : "generic checks only"}`);
  L.push("- Row numbers: the header is row 1");
  for (const w of d.warnings) L.push(`- Warning: ${mdInline(w)}`);
  L.push("", `platform compatibility: ${d.platform_compatibility}`, "");
  if (!d.findings.length) L.push("No findings.");
  else {
    for (const [code, items] of groupBy(d.findings, (f) => f.code)) {
      L.push(`## ${code} (${items.length})`, "");
      for (const f of items.slice(0, 50)) L.push(`- ${f.row === null ? "sheet" : `row ${f.row}`}${f.column ? `, ${mdInline(f.column)}` : ""}: ${mdInline(f.message)}`);
      if (items.length > 50) L.push(`- ... and ${items.length - 50} more`);
      L.push("");
    }
  }
  return L.join("\n").trimEnd();
}

// ---------------------------------------------------------------- main

function main(argv) {
  let args;
  try {
    args = parseArgs(argv);
    if (args.help || argv.length === 0) {
      (argv.length === 0 ? process.stderr : process.stdout).write(HELP);
      process.exitCode = argv.length === 0 ? 2 : 0;
      return;
    }
    if (!args.command) throw new UsageError("no command given (report, utm, tracking, bulk-check)");
    ({ report: runReport, utm: runUtm, tracking: runTracking, "bulk-check": runBulk })[args.command](args);
  } catch (e) {
    if (e instanceof UsageError) {
      process.stderr.write(`marketing: ${e.message}\n`);
      process.exitCode = 2;
      return;
    }
    throw e;
  }
}

main(process.argv.slice(2));
