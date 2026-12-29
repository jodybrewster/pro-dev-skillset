#!/usr/bin/env node
// marketing.mjs - deterministic local engine for the pro-marketing plugin.
//
// Zero dependencies, Node 20+, no network. It reads CSV or JSON from a file (or stdin
// with `--input -`) and prints a Markdown summary (default) or JSON (`--json`).
// It never modifies the input file, never uploads anything and treats every cell as data.
//
// Exit codes: 0 success (even when issues are found), 2 unusable input or usage error.
//
// Commands: report, utm, tracking, bulk-check, decompose, economics, pacing, power, ab-test, bulk-diff (see --help).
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
      ambiguous_currency_symbol, currency_unstated, currency_inherited, currency_conflict,
      ambiguous_decimal_separator, low_volume, unequal_periods, partial_period (warning), over-claim
      vs business numbers. Money is never summed across currencies: a currency column, a currency in
      a money column header ("Spend (EUR)"), an ISO code in a value or a symbol that names one
      currency (the euro sign) sets the bucket; "$", yen, pound, kr and the won sign stay "symbol
      only" and are never turned into an ISO code; values with no marker total as an unknown currency
      with a warning. A value such as 1.500 is refused unless the file shows whether a dot is a
      decimal point or a thousands mark (see docs/marketing.md). With more than
      one bucket the grand total is withheld with a remedy. --compare matches currencies by label and
      shows a currency missing from one period as "no observations", never as zero.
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

  decompose --input <recent csv> --compare <prior csv> [--group campaign|channel|none] [--min-step-conversions 30]
      Splits a CPA move into CPM, CTR and CVR terms that add exactly, splits the total into mix
      and rate by group (flags a Simpson reversal), checks platform against business counts over
      the days that report them and finds a step change in conversion rate (a two-proportion z test,
      Bonferroni corrected over the splits tried; the 30 conversions per side is a working default).
  economics [--currency <ISO>] --aov <n> --gross-margin <share> [--variable-cost-pct <share>] [--variable-cost-per-order <n>]
         [--return-rate <share>] [--platform-roas <n>] [--over-claim <n>] [--incrementality <share>]
         [--spend <n>] [--cac <n> | --new-customers <n>] [--ltv <n> | --ltv-revenue <n>] [--monthly-contribution <n>] [--break-even-band 10%]
      Contribution per order, break-even CPA and ROAS, platform ROAS adjusted for over-claim and
      incrementality, LTV:CAC and payback. Every input comes from the owner; none is assumed.
      A margin of safety inside the band is flagged as break-even; the 10% band is a working default.
  pacing [--currency <ISO>] --budget <n> --days-total <n> --days-elapsed <n> --spend-to-date <n> [--recent a,b,c] [--tolerance 10%]
      Straight-line pace, required daily spend and projected end of period. Money inputs are plain
      numbers in one currency (a symbol or code is refused); --currency only names it in the output.
  power --baseline <rate> (--mde-relative <share> | --mde-absolute <share> | --n-per-arm <n>)
         [--alpha 0.05] [--power 0.8] [--comparisons 1] [--arms 2] [--daily-visitors <n>]
      Sample size per arm, detectable lift for a given sample, duration at a given traffic.
  ab-test --control-n <n> --control-conversions <n> --treatment-n <n> --treatment-conversions <n>
         [--alpha 0.05] [--expected-split 50%] [--comparisons 1] [--looks 1] [--planned-n-per-arm <n>]
         [--days <n>] [--guardrail-control <n> --guardrail-treatment <n> [--guardrail-direction higher-is-worse|lower-is-worse]]
      Two-proportion test with a sample ratio check, a peeking and early-stop guard, a multiple
      comparison adjustment, the detectable lift and an optional guardrail metric.
  bulk-diff --input <new sheet> --compare <previous sheet> --key <col[,col]> [--max-change 50%] [--max-share 30%] [--learning-reset-change 20%]
      Change set between two sheet versions: adds, missing rows, changed cells and flags for
      large budget moves, status, bid, URL, tracking template, match type, criterion type and
      negative changes. Keys and cells are compared exactly as written; keys that differ only by
      whitespace or case are flagged. The three limits are working defaults, not platform rules.
      Never uploads.

Exit codes: 0 success (also when issues are found), 2 unusable input or usage error.
`;

// ---------------------------------------------------------------- args

const VALUE_OPTS = {
  report: ["input", "compare", "group", "min-clicks", "min-conversions", "as-of"],
  utm: ["input", "out", "case", "separator"],
  tracking: ["input", "spec", "window-days"],
  "bulk-check": ["input", "spec"],
  decompose: ["input", "compare", "group", "min-step-conversions"],
  economics: ["currency", "aov", "gross-margin", "variable-cost-pct", "variable-cost-per-order", "return-rate", "platform-roas", "over-claim", "incrementality", "spend", "cac", "new-customers", "ltv", "ltv-revenue", "monthly-contribution", "break-even-band"],
  pacing: ["currency", "budget", "days-total", "days-elapsed", "spend-to-date", "recent", "tolerance"],
  power: ["baseline", "mde-relative", "mde-absolute", "n-per-arm", "alpha", "power", "comparisons", "arms", "daily-visitors"],
  "ab-test": ["control-n", "control-conversions", "treatment-n", "treatment-conversions", "alpha", "expected-split", "comparisons", "looks", "planned-n-per-arm", "days", "guardrail-control", "guardrail-treatment", "guardrail-direction"],
  "bulk-diff": ["input", "compare", "key", "max-change", "max-share", "learning-reset-change"],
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
function toTable(text, aliasMap, label, { headerCurrency = false } = {}) {
  const { rows, unterminated } = parseCSV(text);
  if (rows.length === 0) throw new UsageError(`${label} has no header row`);
  const headers = rows[0].map((h) => h.trim());
  const byNorm = new Map();
  headers.forEach((h, i) => { const n = norm(h); if (n && !byNorm.has(n)) byNorm.set(n, i); });
  // "Spend (EUR)" also answers to "spend" when no header is plainly that, and its declared currency is kept
  const declared = headers.map((h) => (headerCurrency ? headerCurrencyMarker(h) : null));
  if (headerCurrency) headers.forEach((h, i) => { if (declared[i]) { const n = norm(h.replace(/\s*([(\[][^()\[\]]*[)\]]|\s[A-Z]{3})\s*$/, "")); if (n && !byNorm.has(n)) byNorm.set(n, i); } });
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
  const headerMarkers = {};
  for (const [canon, i] of Object.entries(col)) if (declared[i]) headerMarkers[canon] = declared[i];
  const records = rows.slice(1).map((cells, i) => ({ row: i + 2, cells }));
  const warnings = [];
  if (unterminated) warnings.push("input ends inside a quoted field; the last cell may be truncated");
  return { headers, col, mapped, unmapped, records, warnings, byNorm, headerCurrency: headerMarkers };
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

// A count or other plain number. It follows the separator rule of parseMoney (a lone "1.500" is ambiguous without a
// convention), and a fractional value such as 12.5 stays valid.
function parseNumber(raw, convention = null) {
  let s = String(raw).trim();
  if (s === "") return { empty: true };
  s = s.replace(/^[$€£¥]\s*/, "");
  return readMoneyNumber(s, convention);
}

// ---------------------------------------------------------------- money and currency
//
// A money cell may carry a currency marker: an ISO 4217 code ("USD 100", "100 eur") or a symbol ("$100", "100 kr").
// A symbol names one currency only when this table lists exactly one code for it. Every other symbol is
// ambiguous and is never turned into an ISO code; it keeps its own bucket labelled "<symbol> (symbol only)".
// The tool never converts between currencies and never sums across them.
//
// A symbol that lists several codes is compatible with a currency cell naming any code on its own list and with any
// code that no symbol in this table claims ("$" with JMD is fine). It conflicts with a code that another symbol
// claims ("$" with EUR or GBP is not). A symbol that lists one code conflicts with every other code.
const SYMBOL_CODES = {
  "€": ["EUR"], "₹": ["INR"], "₪": ["ILS"], "₫": ["VND"], "₺": ["TRY"], "₽": ["RUB"], "₴": ["UAH"],
  "US$": ["USD"], "CA$": ["CAD"], "AU$": ["AUD"], "NZ$": ["NZD"], "HK$": ["HKD"], "R$": ["BRL"],
  "$": ["USD", "CAD", "AUD", "NZD", "HKD", "SGD", "MXN", "ARS", "CLP", "COP", "UYU", "TWD"],
  "¥": ["JPY", "CNY"],
  "£": ["GBP", "EGP", "GIP", "FKP", "SHP", "SSP", "SYP", "LBP"],
  "₩": ["KRW", "KPW"],
  "kr": ["SEK", "NOK", "DKK", "ISK"],
};
const CODES_WITH_A_SYMBOL = new Set(Object.values(SYMBOL_CODES).flat());
// ISO 4217 active currency codes (funds, precious metals and test codes left out). The list below was written by hand and
// checked against Node's Intl.supportedValuesOf("currency") (Node 22.22, ICU) on 2026-12-29: every code here is in Intl except
// VED, which Intl lacks. Intl also lists six codes that are not active (CUC HRK SLL ZWL are retired, XDR and XSU are not currencies),
// so it is not used as the list. It is added only for codes that are not in the hand list and not in NOT_ACTIVE, so a code newer than
// this list still reads as a currency on a newer Node. No offline copy of the ISO table itself was available (babel is not installed).
const ISO_HAND_LIST = new Set(("AED AFN ALL AMD ANG AOA ARS AUD AWG AZN BAM BBD BDT BGN BHD BIF BMD BND BOB BRL BSD BTN BWP BYN BZD CAD CDF CHF CLP CNY COP CRC CUP CVE CZK DJF DKK DOP DZD EGP ERN ETB EUR FJD FKP GBP GEL GHS GIP GMD GNF GTQ GYD HKD HNL HTG HUF IDR ILS INR IQD IRR ISK JMD JOD JPY KES KGS KHR KMF KPW KRW KWD KYD KZT LAK LBP LKR LRD LSL LYD MAD MDL MGA MKD MMK MNT MOP MRU MUR MVR MWK MXN MYR MZN NAD NGN NIO NOK NPR NZD OMR PAB PEN PGK PHP PKR PLN PYG QAR RON RSD RUB RWF SAR SBD SCR SDG SEK SGD SHP SLE SOS SRD SSP STN SVC SYP SZL THB TJS TMT TND TOP TRY TTD TWD TZS UAH UGX USD UYU UZS VED VES VND VUV WST XAF XCD XCG XOF XPF YER ZAR ZMW ZWG").split(" "));
const NOT_ACTIVE = new Set(["CUC", "HRK", "SLL", "XDR", "XSU", "ZWL"]);
let intlCodes = new Set();
try { intlCodes = new Set(Intl.supportedValuesOf("currency")); } catch { /* an older Node: the hand list stands alone */ }
const ISO_CODES = new Set([...ISO_HAND_LIST, ...[...intlCodes].filter((c) => !NOT_ACTIVE.has(c))]);
const CODE_ALIASES = { RMB: "CNY" };
// the ISO code of a three-letter string, or null when it is not an active ISO 4217 code
function normalizeCode(raw) {
  const c = String(raw).trim().toUpperCase();
  const code = CODE_ALIASES[c] || c;
  return ISO_CODES.has(code) ? code : null;
}
// Currency names written as free text in a currency cell. A bare "dollar" or "pound" names no single currency and stays unrecognised.
const CURRENCY_NAMES = {
  euro: "EUR", "us dollar": "USD", "u s dollar": "USD", "american dollar": "USD", "united states dollar": "USD", "canadian dollar": "CAD", "australian dollar": "AUD",
  "new zealand dollar": "NZD", "hong kong dollar": "HKD", "singapore dollar": "SGD", "pound sterling": "GBP", "british pound": "GBP", "sterling": "GBP",
  "japanese yen": "JPY", yen: "JPY", "chinese yuan": "CNY", yuan: "CNY", renminbi: "CNY", "swiss franc": "CHF", "indian rupee": "INR",
  "swedish krona": "SEK", "swedish kronor": "SEK", "norwegian krone": "NOK", "norwegian kroner": "NOK", "danish krone": "DKK", "danish kroner": "DKK",
  "icelandic krona": "ISK", "south korean won": "KRW", "korean won": "KRW", "mexican peso": "MXN", "brazilian real": "BRL", "israeli shekel": "ILS",
  "israeli new shekel": "ILS", "turkish lira": "TRY", "polish zloty": "PLN", "south african rand": "ZAR", "russian ruble": "RUB", "russian rouble": "RUB",
  "ukrainian hryvnia": "UAH", "vietnamese dong": "VND",
};
const currencyNameCode = (raw) => {
  const n = String(raw).toLowerCase().replace(/[^a-z ]+/g, " ").replace(/\s+/g, " ").trim();
  return CURRENCY_NAMES[n] || CURRENCY_NAMES[n.replace(/s$/, "")] || null;
};
const MONEY_COLS = ["spend", "revenue", "business_revenue"];
const ISO_RE = /^[A-Za-z]{3}$/;
const SYMBOL_ALT = "US\\$|CA\\$|AU\\$|NZ\\$|HK\\$|R\\$|[$€£¥₹₪₫₺₽₴₩]|kr(?![A-Za-z])\\.?";
const SYMBOL_PREFIX = new RegExp(`^(${SYMBOL_ALT})\\s*`, "i");
const SYMBOL_SUFFIX = /\s*([€£¥₹₪₫₺₽₴₩$]|kr\.?)$/i;
const SYMBOL_ONLY_RE = new RegExp(`^(${SYMBOL_ALT})$`, "i");
const UNSTATED = "(unspecified)";

function symbolMarker(sym) {
  const key = /^kr\.?$/i.test(sym) ? "kr" : sym.length > 1 ? sym.slice(0, -1).toUpperCase() + "$" : sym;
  const codes = SYMBOL_CODES[key];
  if (!codes) return null;
  if (codes.length === 1) return { label: codes[0], basis: "iso", code: codes[0], codes, symbol: key };
  return { label: `${key} (symbol only)`, basis: "symbol_only", symbol: key, codes };
}
const isoMarker = (code) => ({ label: code.toUpperCase(), basis: "iso", code: code.toUpperCase(), codes: [code.toUpperCase()] });

// The currency cell of a row: an ISO code, a known currency name, a bare symbol, or free text kept as written.
function currencyCellMarker(raw) {
  const s = String(raw).trim();
  if (s === "") return null;
  if (ISO_RE.test(s)) { const code = normalizeCode(s); return code ? isoMarker(code) : { label: s, basis: "label" }; }
  if (SYMBOL_ONLY_RE.test(s)) return symbolMarker(s);
  const named = currencyNameCode(s);
  return named ? isoMarker(named) : { label: s, basis: "label" };
}

// A currency declared in a money column's header: "Spend (EUR)", "Revenue [USD]", "Amount spent ($)" or "Spend USD".
function headerCurrencyMarker(header) {
  const h = String(header).trim();
  let m = /[(\[]\s*([^()\[\]]{1,6}?)\s*[)\]]\s*$/.exec(h);
  if (!m) m = /\s([A-Z]{3})$/.exec(h);
  if (!m) return null;
  const inner = m[1].trim();
  if (ISO_RE.test(inner)) { const code = normalizeCode(inner); return code ? isoMarker(code) : null; }
  return SYMBOL_ONLY_RE.test(inner) ? symbolMarker(inner) : null;
}

// Two markers are compatible when they could name the same currency. See the rule above SYMBOL_CODES.
function markersCompatible(a, b) {
  if (!a || !b) return true;
  if (a.basis === "label" || b.basis === "label") return a.basis === b.basis ? a.label.toLowerCase() === b.label.toLowerCase() : true;
  const aSym = a.basis === "symbol_only", bSym = b.basis === "symbol_only";
  if (aSym && bSym) return a.codes.some((c) => b.codes.includes(c));
  if (aSym || bSym) {
    const [sym, other] = aSym ? [a, b] : [b, a];
    return sym.codes.includes(other.code) || !CODES_WITH_A_SYMBOL.has(other.code);
  }
  return a.code === b.code;
}

// A money value: the number plus the marker written in the cell (null when there is none).
//
// Separators. 1,234.56 and 1.234,56 both read as 1234.56, as do 1,234,567 and 1.234.567. A comma followed by
// one or two digits, or four or more, is a decimal comma (12,5). A single dot followed by exactly three digits
// (1.500) is ambiguous: it is 1500 where the dot groups thousands and 1.5 where it is the decimal point. It reads
// only when "convention" says which: "dot" (decimal point, set by a value such as 12.5 or 1,234.56) or "comma"
// (decimal comma, set by a value such as 1.234,56 or 12,5). Without one it comes back { ambiguous: true } with no value.
// A comma and three digits (1,500) reads as thousands unless the convention is "comma".
// "evidence" is the convention this one value shows, or null when it shows none; moneyConvention() collects it.
function readMoneyNumber(body, convention) {
  const m = /^([+-]?)(.*)$/.exec(body);
  const sign = m[1] === "-" ? -1 : 1, n = m[2];
  const done = (v, evidence) => ({ value: sign * v, evidence });
  if (/^\d*\.?\d*$/.test(n) && /\d/.test(n)) {
    if (/^[1-9]\d{0,2}\.\d{3}$/.test(n)) {
      if (convention === "dot") return done(Number(n), null);
      if (convention === "comma") return done(Number(n.replace(".", "")), null);
      return { ambiguous: true, candidates: [sign * Number(n.replace(".", "")), sign * Number(n)] };
    }
    return done(Number(n), /\.\d/.test(n) ? "dot" : null);
  }
  if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(n)) {
    if (n.includes(".") || n.split(",").length > 2) return done(Number(n.replace(/,/g, "")), "dot");
    return convention === "comma" ? done(Number(n.replace(",", ".")), null) : done(Number(n.replace(",", "")), null);
  }
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(n) || /^\d+,\d+$/.test(n)) return done(Number(n.replace(/\./g, "").replace(",", ".")), "comma");
  return { bad: true };
}

function parseMoney(raw, convention = null) {
  let s = String(raw).trim();
  if (s === "") return { empty: true };
  let marker = null;
  let m = SYMBOL_PREFIX.exec(s);
  const codeAt = (re) => { const x = re.exec(s); return x && normalizeCode(x[1]) ? x : null; };
  if (m) { marker = symbolMarker(m[1]); s = s.slice(m[0].length); }
  else if ((m = codeAt(/^([A-Za-z]{3})\s*(?=[+-]?[\d.])/))) { marker = isoMarker(normalizeCode(m[1])); s = s.slice(m[0].length); }
  else if ((m = codeAt(/(?<=[\d.])\s*([A-Za-z]{3})$/))) { marker = isoMarker(normalizeCode(m[1])); s = s.slice(0, s.length - m[0].length); }
  else if ((m = SYMBOL_SUFFIX.exec(s)) && /\d/.test(s.slice(0, m.index))) { marker = symbolMarker(m[1]); s = s.slice(0, m.index); }
  const r = readMoneyNumber(s.trim(), convention);
  return { ...r, marker };
}

// The separator convention a set of raw money cells establishes: "dot", "comma", "mixed" (both shown) or null (none shown).
function moneyConvention(raws) {
  let dot = false, comma = false;
  for (const raw of raws) {
    const e = parseMoney(raw).evidence;
    if (e === "dot") dot = true;
    else if (e === "comma") comma = true;
  }
  return dot && comma ? "mixed" : dot ? "dot" : comma ? "comma" : null;
}
// The separator convention of a report file, from every numeric column: money and counts show it alike.
const reportConvention = (t) => moneyConvention(t.records.flatMap((rec) => REPORT_NUMERIC.filter((c) => t.col[c] !== undefined).map((c) => cell(t, rec, c))));
const CONVENTION_NAMES = { dot: "dot-decimal", comma: "comma-decimal", mixed: "mixed" };
const ambiguousMessage = (what, raw, p) => `ambiguous decimal separator: ${what} "${String(raw).slice(0, 40)}" is ${p.candidates.map((v) => round6(v)).join(" or ")}, depending on whether the dot groups thousands or marks the decimal; no other value in the file settles it. Write it as 1500.00 or 1.500,00`;

// Decide the currency of one row from its currency cell, its money columns' headers and the markers written in its money cells.
// Returns { conflict } when a value disagrees with the currency cell or its column header; otherwise a bucket key, its basis, the label of each money column
// and the columns whose cell named no currency and took one from another cell in the row ("inherited").
function resolveRowCurrency(t, rec, moneyCols, convention) {
  const explicitRaw = t.col.currency === undefined ? "" : cell(t, rec, "currency");
  const explicit = currencyCellMarker(explicitRaw);
  const cells = {};
  for (const c of moneyCols) {
    const raw = cell(t, rec, c);
    if (raw === "") continue;
    const pm = parseMoney(raw, convention);
    if (pm.bad || pm.empty || pm.ambiguous) continue;
    const head = t.headerCurrency?.[c] || null;
    const written = pm.marker;
    const headerText = t.mapped[c] || c;
    const against = (kind, text) => ({ conflict: { column: c, value: raw, currency: text, reason: `currency conflict: ${c} "${raw.slice(0, 40)}" disagrees with the ${kind} "${text.slice(0, 20)}"` }, cells });
    if (written && head && !markersCompatible(written, head)) return against("column header", headerText);
    if (explicit && head && !markersCompatible(explicit, head)) return against("currency cell", explicitRaw);
    // the more specific marker wins: a code or a one-currency symbol over a header or a many-currency symbol
    const marker = written && written.basis === "iso" ? written : head || written;
    cells[c] = { raw, marker, source: marker === head ? "header" : "cell" };
  }
  const marked = Object.entries(cells).filter(([, v]) => v.marker);
  const allLabelled = (label) => Object.fromEntries(moneyCols.map((c) => [c, label]));
  if (explicit) {
    for (const [c, v] of marked) {
      if (!markersCompatible(explicit, v.marker)) return { conflict: { column: c, value: v.raw, currency: explicitRaw, reason: `currency conflict: ${c} "${v.raw.slice(0, 40)}" disagrees with the currency cell "${explicitRaw.slice(0, 20)}"` }, cells };
    }
    // a bare symbol or an unrecognised name does not settle the currency, so the money cells are still checked against each other
    const apart = explicit.basis !== "iso" && marked.some(([, a]) => marked.some(([, b]) => !markersCompatible(a.marker, b.marker)));
    if (!apart) return { key: explicit.label, basis: explicit.basis, labels: allLabelled(explicit.label), cells, inherited: [], note: explicit.basis === "label" ? explicitRaw : null };
    const labels = Object.fromEntries(moneyCols.map((c) => [c, cells[c]?.marker?.label ?? explicit.label]));
    return { key: Object.keys(cells).map((c) => `${c} ${labels[c]}`).join(", "), basis: "mixed_columns", labels, cells, inherited: [] };
  }
  const best = marked.map(([, v]) => v).find((v) => v.marker.basis === "iso") || marked[0]?.[1] || null;
  if (!best) return { key: UNSTATED, basis: "unstated", labels: allLabelled(UNSTATED), cells, inherited: [] };
  if (marked.every(([, a]) => marked.every(([, b]) => markersCompatible(a.marker, b.marker)))) {
    const from = marked.find(([, v]) => v === best)[0];
    const inherited = Object.keys(cells).filter((c) => !cells[c].marker).map((c) => ({ column: c, from_column: from, label: best.marker.label }));
    const basis = best.source === "header" && best.marker.basis === "iso" ? "header" : best.marker.basis;
    return { key: best.marker.label, basis, labels: allLabelled(best.marker.label), cells, inherited };
  }
  // the money cells of one row name different currencies: keep each column in its own currency
  const labels = Object.fromEntries(moneyCols.map((c) => [c, cells[c]?.marker?.label ?? UNSTATED]));
  const key = Object.keys(cells).map((c) => `${c} ${labels[c]}`).join(", ");
  return { key, basis: "mixed_columns", labels, cells, inherited: [] };
}

const CURRENCY_REMEDY = "Add a currency column with ISO 4217 codes (such as USD or EUR) on every row or write the code in each value (USD 100). To get one total, convert to a single currency outside this tool, state the rate source and date, then run the report on the converted file.";
const CURRENCY_FLAG_CODES = new Set(["mixed_currency", "ambiguous_currency_symbol", "currency_unstated", "currency_conflict", "currency_inherited", "spend_revenue_currency_mismatch", "unrecognised_currency", "ambiguous_decimal_separator"]);
// a bucket whose currency is an ISO code, written in the cell or declared in the column header
const isoBasis = (basis) => basis === "iso" || basis === "header";

// What the grand total across every currency bucket is allowed to be: one bucket totals under its own label, anything else is withheld.
function buildMoney(result, hasMoneyCols, conflicts) {
  if (!hasMoneyCols) return { grand_total: { status: "not_applicable", reason: "no money column (spend, revenue or business_revenue) in the input" } };
  const labels = result.map((r) => r.currency);
  if (conflicts.length || result.length !== 1 || result[0].basis === "mixed_columns") {
    const why = [];
    if (result.length > 1) why.push(`more than one currency (${labels.join(", ")})`);
    if (result.some((r) => r.basis === "mixed_columns")) why.push("spend and revenue are in different currencies on some rows");
    if (conflicts.length) why.push(`${conflicts.length} ${conflicts.length === 1 ? "row has" : "rows have"} a value that disagrees with its currency cell and ${conflicts.length === 1 ? "is" : "are"} left out`);
    if (!why.length) why.push("no usable row");
    return { grand_total: { status: "withheld", reason: why.join("; "), currencies: labels, remedy: CURRENCY_REMEDY } };
  }
  const b = result[0];
  const g = { status: "ok", currency: isoBasis(b.basis) ? b.currency : null, label: b.basis === "unstated" ? "unknown currency" : b.currency, basis: b.basis };
  for (const c of MONEY_COLS) if (c in b.total.sums) g[c] = b.total.sums[c];
  if (!isoBasis(b.basis)) g.warning = b.basis === "unstated" ? "no currency was stated, so these totals are in an unknown currency" : "the currency is not an ISO code, so the label is kept as written and nothing is converted";
  return { grand_total: g };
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

function ratio(sums, cols, [num, den], labels) {
  const missing = [num, den].filter((c) => !cols.has(c));
  if (missing.length) return { value: null, status: "unsupported", reason: `missing column: ${missing.join(", ")}` };
  // a ratio of two money columns only means something in one currency
  if (MONEY_COLS.includes(num) && MONEY_COLS.includes(den) && labels && labels[num] !== labels[den]) {
    return { value: null, status: "n/a", reason: `${num} in ${labels[num]} and ${den} in ${labels[den]} are in different currencies; no ratio across currencies` };
  }
  const unreported = [num, den].filter((c) => sums[c] === null);
  if (unreported.length) return { value: null, status: "n/a", reason: `no ${unreported.join(", ")} reported in these rows` };
  if (sums[den] === 0) return { value: null, status: "n/a", reason: `zero ${den}` };
  return { value: round6(sums[num] / sums[den]), status: "ok" };
}

function computeMetrics(sums, cols, labels) {
  const m = {};
  for (const [k, pair] of Object.entries(RATIOS)) m[k] = ratio(sums, cols, pair, labels);
  for (const [k, pair] of Object.entries(OVERCLAIM)) {
    if (cols.has(pair[0]) && cols.has(pair[1])) m[k] = ratio(sums, cols, pair, labels);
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
  const t = toTable(text, REPORT_ALIASES, label, { headerCurrency: true });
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
  const moneyCols = metricCols.filter((c) => MONEY_COLS.includes(c));
  const conflicts = [];
  const ambiguous = [];
  const inherited = [];
  // the file's own values say whether a dot is a decimal point or a thousands mark
  const convention = reportConvention(t);
  let used = 0;
  for (const rec of t.records) {
    const vals = {};
    let reason = null;
    for (const c of metricCols) {
      const n = MONEY_COLS.includes(c) ? parseMoney(cell(t, rec, c), convention) : parseNumber(cell(t, rec, c), convention);
      if (n.empty && BUSINESS_COLS.includes(c)) continue; // not reported, not zero
      if (n.empty) { reason = `empty ${c}`; break; }
      if (n.ambiguous) { reason = ambiguousMessage(c, cell(t, rec, c), n); ambiguous.push({ row: rec.row, column: c, value: cell(t, rec, c).slice(0, 40) }); break; }
      if (n.bad) { reason = `non-numeric ${c}: "${cell(t, rec, c).slice(0, 40)}"`; break; }
      if (n.value < 0) { reason = `negative ${c}`; break; }
      vals[c] = n.value;
    }
    let date = null;
    if (!reason && t.col.date !== undefined) {
      date = parseDate(cell(t, rec, "date"));
      if (!date) reason = `unparseable date: "${cell(t, rec, "date").slice(0, 40)}"`;
    }
    const rc = reason ? null : resolveRowCurrency(t, rec, moneyCols, convention);
    if (rc?.conflict) {
      reason = rc.conflict.reason;
      conflicts.push({ row: rec.row, column: rc.conflict.column, value: rc.conflict.value, currency_cell: rc.conflict.currency });
    }
    if (reason) { skipped.push({ row: rec.row, reason }); continue; }
    used++;
    for (const c of BUSINESS_COLS) if (metricCols.includes(c) && vals[c] === undefined) noBusiness[c]++;
    if (date) dates.add(date);
    for (const i of rc.inherited) inherited.push({ row: rec.row, ...i, value: rc.cells[i.column].raw.slice(0, 40), from_value: rc.cells[i.from_column].raw.slice(0, 40) });
    const cur = rc.key;
    if (!byCurrency.has(cur)) byCurrency.set(cur, { total: newSums(metricCols), groups: new Map(), basis: rc.basis, labels: rc.labels, raw: {}, rows: 0 });
    const bucket = byCurrency.get(cur);
    bucket.rows++;
    for (const [c, v] of Object.entries(rc.cells)) {
      const set = (bucket.raw[c] ||= []);
      if (set.length < 5 && !set.includes(v.raw)) set.push(v.raw);
    }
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
  const mkEntry = (key, sums, labels) => {
    const rep = reportedRows.get(sums);
    const rounded = Object.fromEntries(Object.entries(sums).map(([k, v]) => [k, k === "rows" ? v : BUSINESS_COLS.includes(k) && rep[k] === 0 ? null : round6(v)]));
    const lv = lowVolume(rounded, cols, opts);
    return { key, sums: rounded, metrics: computeMetrics(rounded, cols, labels), flags: lv.length ? ["low_volume"] : [], low_volume_reasons: lv };
  };
  const result = currencies.map((cur) => {
    const b = byCurrency.get(cur);
    return {
      currency: cur,
      basis: b.basis,
      known: isoBasis(b.basis),
      money_labels: b.labels,
      evidence: { rows: b.rows, raw_samples: b.raw },
      total: mkEntry("(total)", b.total, b.labels),
      groups: [...b.groups.entries()].sort((x, y) => x[0].localeCompare(y[0])).map(([k, s]) => mkEntry(k, s, b.labels)),
    };
  });
  const hasMoneyCols = moneyCols.length > 0;
  if (currencies.length > 1) {
    flags.push({ code: "mixed_currency", severity: "issue", message: `more than one currency (${currencies.join(", ")}); figures are reported per currency and never summed across them, so there is no grand total` });
  }
  const symbolOnly = result.filter((r) => r.basis === "symbol_only");
  if (symbolOnly.length) {
    const lines = symbolOnly.map((r) => `${r.currency.split(" ")[0]} (could be ${SYMBOL_CODES[r.currency.split(" ")[0]].join(", ")})`);
    flags.push({ code: "ambiguous_currency_symbol", severity: "warning", message: `${lines.join("; ")} written without an ISO code; the symbol is not mapped to an ISO code and its rows are kept apart from every other currency marker${currencies.length === 1 ? ", so the total assumes all of them are one currency" : ""}` });
  }
  if (hasMoneyCols && byCurrency.has(UNSTATED)) {
    const why = t.col.currency === undefined ? "no currency column, no currency in a money column header and no symbol or ISO code in the money values" : "the currency cell is blank and no money column header, symbol or ISO code names one";
    flags.push({ code: "currency_unstated", severity: "warning", message: `${byCurrency.get(UNSTATED).rows} rows state no currency (${why}); their totals are in an unknown currency and need the currency stated before they are quoted as money` });
  }
  if (inherited.length) {
    const rowsOf = [...new Set(inherited.map((i) => i.row))];
    flags.push({ code: "currency_inherited", severity: "warning", rows: rowsOf, details: inherited.slice(0, 20), message: `${rowsOf.length} ${rowsOf.length === 1 ? "row has" : "rows have"} a money value with no currency of its own that took the currency written on another value in the same row (${inherited.slice(0, 5).map((i) => `row ${i.row}: ${i.column} "${i.value}" read as ${i.label} from ${i.from_column} "${i.from_value}"`).join("; ")}); confirm the two columns are in one currency or write the code in each value` });
  }
  if (ambiguous.length) {
    flags.push({ code: "ambiguous_decimal_separator", severity: "issue", rows: ambiguous.map((a) => a.row), details: ambiguous.slice(0, 20), message: `${ambiguous.length} ${ambiguous.length === 1 ? "row has a value" : "rows have values"} with a single dot followed by exactly three digits (${ambiguous.slice(0, 5).map((a) => `row ${a.row}: ${a.column} "${a.value}"`).join("; ")}), which is 1500 where the dot groups thousands and 1.5 where it is the decimal point, and no other value in the file shows which; ${ambiguous.length === 1 ? "it is" : "they are"} left out of every total and listed under skipped rows. Write the value as 1500.00 or 1.500,00, or add a value such as 12.5 or 1.234,56 that shows the file's convention` });
  }
  const labelled = result.filter((r) => r.basis === "label");
  if (labelled.length) flags.push({ code: "unrecognised_currency", severity: "warning", message: `currency cell ${labelled.map((r) => `"${r.currency}"`).join(", ")} is not an ISO 4217 code; kept as written and not converted` });
  if (result.some((r) => r.basis === "mixed_columns")) {
    flags.push({ code: "spend_revenue_currency_mismatch", severity: "issue", message: `spend and revenue are in different currencies on some rows (${result.filter((r) => r.basis === "mixed_columns").map((r) => r.currency).join("; ")}); each column is totalled in its own currency and ROAS or any other ratio across them is not computed` });
  }
  if (conflicts.length) {
    flags.push({ code: "currency_conflict", severity: "issue", rows: conflicts.map((c) => c.row), details: conflicts.slice(0, 20), message: `${conflicts.length} ${conflicts.length === 1 ? "row has a value" : "rows have values"} that disagree with the currency cell (${conflicts.slice(0, 5).map((c) => `row ${c.row}: "${c.value.slice(0, 20)}" against ${c.currency_cell}`).join("; ")}); ${conflicts.length === 1 ? "it is" : "they are"} left out of every total and listed under skipped rows` });
  }
  const money = buildMoney(result, hasMoneyCols, conflicts);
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
      decimal_convention: convention ? CONVENTION_NAMES[convention] : "not established",
      mapped_columns: t.mapped,
      unmapped_columns: t.unmapped,
      unsupported_columns: unsupported,
      group: groupCol,
      has_business_columns: cols.has("business_conversions") || cols.has("business_revenue"),
      rows_without_business: Object.fromEntries(BUSINESS_COLS.filter((c) => cols.has(c)).map((c) => [c, noBusiness[c]])),
    },
    warnings,
    flags,
    money,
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
      current_found: true,
      status: p ? "compared" : "no_prior_observations",
      ...(p ? {} : { current_total: c.total.sums }),
      total: compareEntries(c.total, p?.total),
      groups: [...keys].sort((a, b) => a.localeCompare(b)).map((k) => {
        const cg = curGroups.get(k);
        if (cg) return compareEntries(cg, prevGroups.get(k));
        return { key: k, sums: {}, metrics: {}, only_in_previous: true };
      }),
    };
  });
  // A currency present before and absent now has no observations in the current period. That is not a drop to zero.
  for (const p of prev.currencies) {
    if (cur.currencies.some((c) => c.currency === p.currency)) continue;
    comparison.push({ currency: p.currency, previous_found: true, current_found: false, status: "no_current_observations", previous_total: p.total.sums, total: null, groups: [] });
  }
  const summary = { blended_change: null, note: "Changes are computed per currency. A currency with no rows in one period is shown as no observations, not as zero. No blended change across currencies is ever computed." };
  return { flags, previous_meta: prev.meta, comparison, summary };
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
    data.flags.push(...prev.flags.filter((f) => CURRENCY_FLAG_CODES.has(f.code)).map((f) => ({ ...f, period: "previous" })));
    data.previous = { meta: prev.meta, warnings: prev.warnings, flags: prev.flags, money: prev.money };
    data.comparison = c.comparison;
    data.comparison_summary = c.summary;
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

function renderGrandTotal(money, suffix) {
  const g = money.grand_total;
  const sfx = suffix ? ` (${suffix})` : "";
  if (g.status === "not_applicable") return [];
  if (g.status === "withheld") return [`Grand total: withheld${sfx} - ${mdInline(g.reason)}. Figures stay per currency below.`, `Remedy: ${mdInline(g.remedy)}`];
  const amounts = MONEY_COLS.filter((c) => c in g).map((c) => `${c} ${fMoney(g[c])}`).join(", ");
  return [`Grand total${sfx}: ${amounts} in ${mdInline(g.label)}${g.warning ? ` (${mdInline(g.warning)})` : ""}.`];
}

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
    for (const f of d.flags) L.push(`- ${f.period === "previous" ? "previous period: " : ""}${f.code}${f.severity === "warning" ? " (warning)" : ""}: ${mdInline(f.message)}`);
  }
  L.push("", ...renderGrandTotal(d.current.money, ""));
  for (const c of d.current.currencies) {
    L.push("", `## Currency: ${mdInline(c.currency)}`, "");
    const ev = Object.entries(c.evidence.raw_samples).map(([k, v]) => `${k} ${v.map((x) => `\`${mdInline(x)}\``).join(" ")}`);
    if (ev.length) L.push(`Raw values as written (evidence, up to 5 each): ${ev.join("; ")}.`, "");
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
    L.push(d.comparison_summary.note, "");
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
      if (c.status === "no_current_observations") {
        L.push(`Previous period only: no observations in the current period (previous ${Object.entries(c.previous_total).filter(([k]) => k !== "rows" && MONEY_COLS.includes(k)).map(([k, v]) => `${k} ${fMoney(v)}`).join(", ") || `${c.previous_total.rows} rows`}). Absent is not zero, so no change is computed.`);
        continue;
      }
      if (!c.previous_found) L.push(`Current period only: no prior observations (current ${Object.entries(c.current_total).filter(([k]) => k !== "rows" && MONEY_COLS.includes(k)).map(([k, v]) => `${k} ${fMoney(v)}`).join(", ") || `${c.current_total.rows} rows`}). No change is computed.`, "");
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
  const currencyIdx = t.headers.findIndex((h) => /^currency( code)?$/.test(norm(h)));
  const checkBudget = (campaignIdx, budgetIdx) => {
    const convention = moneyConvention(t.records.map((r) => val(r, budgetIdx)));
    const g = groupBy(t.records.filter((r) => val(r, campaignIdx).trim() && val(r, budgetIdx).trim()), (r) => val(r, campaignIdx).trim().toLowerCase());
    for (const [, members] of g) {
      const nums = members.map((r) => { const n = parseMoney(val(r, budgetIdx), convention); return n.value ?? val(r, budgetIdx).trim(); });
      const distinct = [...new Set(nums)];
      // the same number written in two currencies is two different budgets, whether the currency sits in the cell or in a currency column
      const written = members.map((r) => parseMoney(val(r, budgetIdx), convention).marker);
      const column = currencyIdx < 0 ? members.map(() => null) : members.map((r) => currencyCellMarker(val(r, currencyIdx)));
      const marks = [...written, ...column].filter(Boolean);
      const currencyClash = marks.some((a) => marks.some((b) => !markersCompatible(a, b)));
      if (currencyClash) {
        const raws = [...new Set(members.map((r, i) => `${val(r, budgetIdx).trim()}${column[i] && !written[i] ? ` (${val(r, currencyIdx).trim()})` : ""}`))];
        for (const r of members) add("conflicting_budget", r.row, t.headers[budgetIdx], `campaign "${val(r, campaignIdx).trim()}" has budgets in different currencies on different rows: ${raws.join(", ")}; the amounts are not comparable`);
      } else if (distinct.length > 1) {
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
        const convention = moneyConvention(t.records.map((r) => val(r, bi)));
        for (const rec of t.records) {
          const v = val(rec, bi).trim();
          const pm = v ? parseMoney(v, convention) : {};
          if (pm.bad) add("invalid_value", rec.row, t.headers[bi], `budget is not a number: "${v.slice(0, 30)}"`);
          else if (pm.ambiguous) add("invalid_value", rec.row, t.headers[bi], ambiguousMessage("budget", v, pm));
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

// ---------------------------------------------------------------- stats helpers

// Standard normal CDF through erfc (Numerical Recipes Chebyshev fit, fractional error under 1.2e-7).
function erfc(x) {
  const z = Math.abs(x);
  const t = 2 / (2 + z);
  const ty = 4 * t - 2;
  const cof = [-1.3026537197817094, 6.4196979235649026e-1, 1.9476473204185836e-2, -9.561514786808631e-3, -9.46595344482036e-4, 3.66839497852761e-4, 4.2523324806907e-5, -2.0278578112534e-5, -1.624290004647e-6, 1.303655835580e-6, 1.5626441722e-8, -8.5238095915e-8, 6.529054439e-9, 5.059343495e-9, -9.91364156e-10, -2.27365122e-10, 9.6467911e-11, 2.394038e-12, -6.886027e-12, 8.94487e-13, 3.13092e-13, -1.12708e-13, 3.81e-16, 7.106e-15, -1.523e-15, -9.4e-17, 1.21e-16, -2.8e-17];
  let d = 0, dd = 0;
  for (let j = cof.length - 1; j > 0; j--) { const tmp = d; d = ty * d - dd + cof[j]; dd = tmp; }
  const r = t * Math.exp(-z * z + 0.5 * (cof[0] + ty * d) - dd);
  return x >= 0 ? r : 2 - r;
}
const normCdf = (x) => 0.5 * erfc(-x / Math.SQRT2);

// Inverse normal CDF (Acklam, relative error about 1e-9).
function normInv(p) {
  if (!(p > 0 && p < 1)) throw new UsageError("probability must be between 0 and 1");
  const a = [-3.969683028665376e1, 2.209460984245205e2, -2.759285104469687e2, 1.38357751867269e2, -3.066479806614716e1, 2.506628277459239];
  const b = [-5.447609879822406e1, 1.615858368580409e2, -1.556989798598866e2, 6.680131188771972e1, -1.328068155288572e1];
  const c = [-7.784894002430293e-3, -3.223964580411365e-1, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
  const d = [7.784695709041462e-3, 3.224671290700398e-1, 2.445134137142996, 3.754408661907416];
  const lo = 0.02425;
  let q, r;
  if (p < lo) { q = Math.sqrt(-2 * Math.log(p)); return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
  if (p > 1 - lo) { q = Math.sqrt(-2 * Math.log(1 - p)); return -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
  q = p - 0.5; r = q * q;
  return (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
}

// Chi-square survival function for 1 degree of freedom.
const chi2Sf1 = (x) => (x <= 0 ? 1 : erfc(Math.sqrt(x / 2)));

// A share or rate: "0.35", ".35" or "35%". A bare number above 1 is ambiguous and refused.
function parseShare(name, raw) {
  const s = String(raw).trim();
  if (/^\d+(\.\d+)?%$/.test(s)) return Number(s.slice(0, -1)) / 100;
  if (/^(0?\.\d+|0|1|1\.0+)$/.test(s)) return Number(s);
  throw new UsageError(`--${name} must be a fraction between 0 and 1 or a percent such as 35% (got "${s}")`);
}
function parseNum(name, raw, { min = -Infinity, max = Infinity, integer = false, positive = false } = {}) {
  const s = String(raw).trim();
  if (!/^[+-]?(\d+(\.\d*)?|\.\d+)$/.test(s)) {
    const marked = parseMoney(s).marker;
    throw new UsageError(`--${name} must be a number (got "${s}")${marked ? `: give a plain number in one currency, with no symbol or code (the currency, if you want it named, goes in --currency); this tool does not read currency symbols or convert` : ""}`);
  }
  const n = Number(s);
  if (integer && !Number.isInteger(n)) throw new UsageError(`--${name} must be a whole number`);
  if (positive && n <= 0) throw new UsageError(`--${name} must be above zero`);
  if (n < min || n > max) throw new UsageError(`--${name} must be between ${min} and ${max}`);
  return n;
}
const optNum = (o, name, spec) => (o[name] === undefined ? undefined : parseNum(name, o[name], spec));
const optShare = (o, name) => (o[name] === undefined ? undefined : parseShare(name, o[name]));
function needNum(o, name, spec) {
  if (o[name] === undefined) throw new UsageError(`--${name} is required`);
  return parseNum(name, o[name], spec);
}

// ---------------------------------------------------------------- decompose (why did CPA move)

// CPA = CPM / (1000 * CTR * CVR), so ln(CPA1/CPA0) = ln(CPM1/CPM0) - ln(CTR1/CTR0) - ln(CVR1/CVR0).
// The three log terms add exactly, so each factor's share of the move is a share of the log change
// and its currency amount is that share of the CPA change.
function decomposeCpa(p, r) {
  const need = ["spend", "impressions", "clicks", "conversions"];
  const missing = need.filter((k) => !Number.isFinite(p?.[k]) || !Number.isFinite(r?.[k]));
  if (missing.length) return { status: "unsupported", reason: `missing ${missing.join(", ")}` };
  const zero = need.filter((k) => p[k] <= 0 || r[k] <= 0);
  if (zero.length) return { status: "n/a", reason: `zero ${zero.join(", ")} in one of the periods` };
  const f = (s) => ({ cpm: (s.spend / s.impressions) * 1000, ctr: s.clicks / s.impressions, cvr: s.conversions / s.clicks, cpa: s.spend / s.conversions });
  const a = f(p), b = f(r);
  const terms = { cpm: Math.log(b.cpm / a.cpm), ctr: -Math.log(b.ctr / a.ctr), cvr: -Math.log(b.cvr / a.cvr) };
  const total = Math.log(b.cpa / a.cpa);
  const absChange = b.cpa - a.cpa;
  const label = { cpm: "price of reach (CPM: auction, bids, placements, audience)", ctr: "click appeal (CTR: creative, relevance, placement mix)", cvr: "post-click conversion (CVR: page, offer, tracking, audience quality)" };
  const factors = Object.keys(terms).map((k) => ({
    factor: k, meaning: label[k], previous: round6(a[k]), current: round6(b[k]), rel_change: round6(b[k] / a[k] - 1),
    log_contribution: round6(terms[k]),
    share_of_change: Math.abs(total) < 1e-9 ? null : round6(terms[k] / total),
    cpa_contribution: Math.abs(total) < 1e-9 ? null : round6(absChange * terms[k] / total),
  }));
  const dominant = Math.abs(total) < 1e-9 ? null : [...factors].sort((x, y) => Math.abs(y.log_contribution) - Math.abs(x.log_contribution))[0].factor;
  return {
    status: "ok",
    cpa: { previous: round6(a.cpa), current: round6(b.cpa), abs_change: round6(absChange), rel_change: round6(b.cpa / a.cpa - 1) },
    cpc: { previous: round6(p.spend / p.clicks), current: round6(r.spend / r.clicks), rel_change: round6((r.spend / r.clicks) / (p.spend / p.clicks) - 1) },
    factors, dominant,
    identity: "CPA = CPM / (1000 x CTR x CVR); cpc = CPM / (1000 x CTR) so the cpm and ctr rows together are the CPC move",
  };
}

// Mix versus rate for the total conversions per unit of spend, E = sum(w_g * e_g) with w the spend share
// and e = conversions / spend. Midpoint weights make the two effects add exactly to the change in E.
// A group present in only one period takes the other period's e, so its entry or exit is all mix.
function mixRate(prevGroups, curGroups) {
  const keys = [...new Set([...prevGroups.keys(), ...curGroups.keys()])].sort();
  const sp0 = [...prevGroups.values()].reduce((s, g) => s + g.spend, 0);
  const sp1 = [...curGroups.values()].reduce((s, g) => s + g.spend, 0);
  if (!(sp0 > 0) || !(sp1 > 0)) return { status: "n/a", reason: "zero spend in a period" };
  const rows = [];
  let mix = 0, rate = 0, e0tot = 0, e1tot = 0;
  for (const k of keys) {
    const g0 = prevGroups.get(k), g1 = curGroups.get(k);
    const w0 = g0 ? g0.spend / sp0 : 0, w1 = g1 ? g1.spend / sp1 : 0;
    const eOf = (g) => (g && g.spend > 0 ? g.conversions / g.spend : null);
    let e0 = eOf(g0), e1 = eOf(g1);
    if (e0 === null) e0 = e1; if (e1 === null) e1 = e0;
    if (e0 === null) { e0 = 0; e1 = 0; }
    const m = (w1 - w0) * (e0 + e1) / 2, rt = (w0 + w1) / 2 * (e1 - e0);
    mix += m; rate += rt; e0tot += w0 * e0; e1tot += w1 * e1;
    rows.push({ key: k, spend_share_previous: round6(w0), spend_share_current: round6(w1), cpa_previous: g0 && g0.conversions > 0 ? round6(g0.spend / g0.conversions) : null, cpa_current: g1 && g1.conversions > 0 ? round6(g1.spend / g1.conversions) : null, mix_effect: round6(m), rate_effect: round6(rt), only_in: !g0 ? "current" : !g1 ? "previous" : null });
  }
  const cpa0 = e0tot > 0 ? 1 / e0tot : null, cpa1 = e1tot > 0 ? 1 / e1tot : null;
  const dE = e1tot - e0tot;
  return {
    status: "ok", groups: rows,
    efficiency_change: round6(dE),
    mix_share_of_change: Math.abs(dE) < 1e-12 ? null : round6(mix / dE),
    rate_share_of_change: Math.abs(dE) < 1e-12 ? null : round6(rate / dE),
    cpa_previous: round6(cpa0), cpa_current: round6(cpa1),
    cpa_from_mix: cpa0 && Math.abs(dE) > 1e-12 ? round6((cpa1 - cpa0) * mix / dE) : null,
    cpa_from_rate: cpa0 && Math.abs(dE) > 1e-12 ? round6((cpa1 - cpa0) * rate / dE) : null,
    simpsons_paradox: rows.filter((x) => !x.only_in && x.cpa_previous !== null && x.cpa_current !== null).length >= 2 && cpa1 !== null && cpa0 !== null
      && rows.filter((x) => !x.only_in && x.cpa_previous !== null && x.cpa_current !== null).every((x) => x.cpa_current <= x.cpa_previous) && cpa1 > cpa0,
  };
}

// Step in conversion rate (conversions / clicks) between the days before and after a split.
// Every split with enough clicks and conversions on both sides is tried and scored with a two-proportion
// z test (pooled variance, two-sided). The split with the largest |z| is kept and its p value is compared with
// alpha divided by the number of splits tried (Bonferroni), so searching for the best split does not
// manufacture a step out of noise. minConversions is a working default, not a standard.
function cvrStep(days, { minSide = 3, minClicks = 100, minConversions = 30, alpha = 0.05 } = {}) {
  const d = [...days].sort((x, y) => (x.date < y.date ? -1 : 1));
  const tried = [];
  for (let k = minSide; k <= d.length - minSide; k++) {
    const left = d.slice(0, k), right = d.slice(k);
    const L = { c: left.reduce((s, x) => s + x.clicks, 0), v: left.reduce((s, x) => s + x.conversions, 0) };
    const R = { c: right.reduce((s, x) => s + x.clicks, 0), v: right.reduce((s, x) => s + x.conversions, 0) };
    if (L.c < minClicks || R.c < minClicks || L.v < minConversions || R.v < minConversions) continue;
    const before = L.v / L.c, after = R.v / R.c;
    const pooled = (L.v + R.v) / (L.c + R.c);
    const se = Math.sqrt(pooled * (1 - pooled) * (1 / L.c + 1 / R.c));
    const z = se > 0 ? (after - before) / se : 0;
    tried.push({ split_date: right[0].date, cvr_before: round6(before), cvr_after: round6(after), rel_change: round6(after / before - 1), z: round6(z), p_value: round6(2 * (1 - normCdf(Math.abs(z)))), clicks_before: L.c, clicks_after: R.c, conversions_before: L.v, conversions_after: R.v });
  }
  if (!tried.length) return { status: "not_tested", splits_searched: 0, min_conversions_per_side: minConversions, reason: `no split leaves at least ${minConversions} conversions and ${minClicks} clicks on each side` };
  const best = tried.reduce((m, x) => (Math.abs(x.z) > Math.abs(m.z) ? x : m));
  const alphaCorrected = alpha / tried.length;
  return { status: best.p_value < alphaCorrected ? "significant" : "not_significant", splits_searched: tried.length, alpha, alpha_corrected: round6(alphaCorrected), min_conversions_per_side: minConversions, ...best };
}

// One record per usable row: date, currency, clicks, conversions and the business count (null when not reported).
// Rows analyseReport skipped are left out here too, so these figures cover the same rows as the totals.
function reportRows(text, label, skipped = []) {
  const t = toTable(text, REPORT_ALIASES, label, { headerCurrency: true });
  const convention = reportConvention(t);
  if (t.col.clicks === undefined || t.col.conversions === undefined) return [];
  const skip = new Set(skipped.map((x) => x.row));
  const rows = [];
  for (const rec of t.records) {
    if (skip.has(rec.row)) continue;
    const date = t.col.date === undefined ? null : parseDate(cell(t, rec, "date"));
    if (t.col.date !== undefined && !date) continue;
    const clicks = parseNumber(cell(t, rec, "clicks"), convention), conv = parseNumber(cell(t, rec, "conversions"), convention);
    if (clicks.value === undefined || conv.value === undefined) continue;
    let business = null;
    if (t.col.business_conversions !== undefined) {
      const b = parseNumber(cell(t, rec, "business_conversions"), convention);
      if (b.bad || b.ambiguous || (b.value ?? 0) < 0) continue;
      if (!b.empty) business = b.value;
    }
    const rc = resolveRowCurrency(t, rec, MONEY_COLS.filter((c) => t.col[c] !== undefined), convention);
    if (rc.conflict) continue;
    rows.push({ date, currency: rc.key, clicks: clicks.value, conversions: conv.value, business });
  }
  return rows;
}

function dailySeries(rows, currency) {
  const byDate = new Map();
  for (const r of rows) {
    if (r.currency !== currency || r.date === null) continue;
    const e = byDate.get(r.date) || { date: r.date, clicks: 0, conversions: 0 };
    e.clicks += r.clicks; e.conversions += r.conversions; byDate.set(r.date, e);
  }
  return [...byDate.values()];
}

// Platform and business conversions summed over the rows that report a business count only, so a day with no
// business figure never counts as a day with zero orders.
function businessOverlap(rows, currency) {
  const mine = rows.filter((r) => r.currency === currency);
  const used = mine.filter((r) => r.business !== null);
  return {
    platform: used.reduce((s, r) => s + r.conversions, 0),
    business: used.reduce((s, r) => s + r.business, 0),
    days_used: mine.some((r) => r.date === null) ? null : new Set(used.map((r) => r.date)).size,
    days_total: mine.some((r) => r.date === null) ? null : new Set(mine.map((r) => r.date)).size,
    rows_used: used.length,
  };
}

const SUM_KEYS = ["spend", "impressions", "clicks", "conversions", "revenue", "business_conversions", "business_revenue"];
const pickSums = (s) => Object.fromEntries(SUM_KEYS.map((k) => [k, s[k] ?? null]));

function runDecompose(args) {
  const o = args.opts;
  const input = requireInput(o);
  if (!o.compare) throw new UsageError("--compare <prior csv> is required: --input is the recent period");
  if (o.compare === "-" && input === "-") throw new UsageError("only one of --input and --compare can be stdin");
  const group = o.group ?? "campaign";
  if (!["campaign", "channel", "none"].includes(group)) throw new UsageError("--group must be campaign, channel or none");
  const minStepConversions = o["min-step-conversions"] === undefined ? 30 : parseNum("min-step-conversions", o["min-step-conversions"], { min: 1, integer: true });
  const opts = { minClicks: 100, minConversions: 10 };
  const curText = readText(input, "input"), prevText = readText(o.compare, "compare");
  const cur = analyseReport(curText, input, opts, group);
  const prev = analyseReport(prevText, o.compare, opts, group);
  const curRows = reportRows(curText, input, cur.meta.rows_skipped), prevRows = reportRows(prevText, o.compare, prev.meta.rows_skipped);
  const flags = [...cur.flags, ...prev.flags.map((f) => ({ ...f, message: `previous period: ${f.message}` }))];
  const warnings = [...cur.warnings.map((w) => `current period: ${w}`), ...prev.warnings.map((w) => `previous period: ${w}`)];
  const result = { command: "decompose", flags, warnings, money: { current: cur.money, previous: prev.money }, currencies: [] };
  const skippedNow = cur.meta.rows_skipped.length, skippedBefore = prev.meta.rows_skipped.length;
  if (skippedNow || skippedBefore) flags.push({ code: "rows_skipped", severity: "issue", message: `${skippedNow} rows skipped in the current period and ${skippedBefore} in the previous (see meta for row numbers and reasons); every figure here leaves them out, so spend, conversions and CPA can be understated` });
  const sameMix = (m) => Object.entries(m).sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => `${k}:${v}`).join(",");
  if (cur.meta.distinct_dates !== null && prev.meta.distinct_dates !== null && (cur.meta.distinct_dates !== prev.meta.distinct_dates || sameMix(cur.meta.weekday_mix) !== sameMix(prev.meta.weekday_mix))) {
    flags.push({ code: "unequal_periods", severity: "issue", message: "periods differ in length or weekday mix; spend and counts are not like for like but the rate decomposition still holds" });
  }
  for (const c of cur.currencies) {
    const p = prev.currencies.find((x) => x.currency === c.currency);
    if (!p) { flags.push({ code: "currency_missing_in_previous", severity: "issue", message: `${c.currency} has no observations in the previous period (absent is not zero); it is left out of the decomposition` }); continue; }
    const entry = { currency: c.currency, total: decomposeCpa(pickSums(p.total.sums), pickSums(c.total.sums)) };
    const volume = [];
    if (c.total.sums.clicks < 100 || p.total.sums.clicks < 100) volume.push("clicks under 100 in a period");
    if (c.total.sums.conversions < 10 || p.total.sums.conversions < 10) volume.push("conversions under 10 in a period");
    entry.low_volume = volume;
    if (group !== "none" && cur.meta.group !== "none" && prev.meta.group !== "none") {
      const toMap = (cc) => new Map(cc.groups.map((g) => [g.key, { spend: g.sums.spend ?? 0, conversions: g.sums.conversions ?? 0 }]));
      entry.mix_rate = mixRate(toMap(p), toMap(c));
      entry.mix_rate.group_by = group;
      if (entry.mix_rate.status === "ok" && (entry.mix_rate.simpsons_paradox || Math.abs(entry.mix_rate.mix_share_of_change ?? 0) > 0.5)) flags.push({ code: "mix_dominates", severity: "warning", message: `${c.currency}: most of the CPA move is a shift of spend between ${group}s, so the CPM, CTR and CVR rows above describe the blended total and are themselves distorted by mix; read the per-${group} rows first` });
    }
    // platform against business counts, over the rows that report a business count in both periods
    const bn = businessOverlap(curRows, c.currency), bp = businessOverlap(prevRows, c.currency);
    if (bn.rows_used > 0 && bp.rows_used > 0 && bn.platform > 0 && bp.platform > 0 && bn.business > 0 && bp.business > 0) {
      const o0 = bp.platform / bp.business, o1 = bn.platform / bn.business;
      entry.tracking_check = {
        platform_conversions: { previous: bp.platform, current: bn.platform, rel_change: round6(bn.platform / bp.platform - 1) },
        business_conversions: { previous: bp.business, current: bn.business, rel_change: round6(bn.business / bp.business - 1) },
        over_claim: { previous: round6(o0), current: round6(o1) },
        days_used: { previous: bp.days_used, current: bn.days_used },
        days_in_period: { previous: bp.days_total, current: bn.days_total },
      };
      if (bn.days_used !== null && bp.days_used !== null && (bn.days_used < bn.days_total || bp.days_used < bp.days_total)) flags.push({ code: "business_counts_partial", severity: "warning", message: `${c.currency}: business counts exist for ${bn.days_used} of ${bn.days_total} days in the current period and ${bp.days_used} of ${bp.days_total} in the previous; the source check uses only those days` });
      if (Math.abs(o1 / o0 - 1) >= 0.25) flags.push({ code: "platform_business_divergence", severity: "issue", message: `${c.currency}: platform conversions per business conversion moved from ${round6(o0)} to ${round6(o1)} over ${bn.days_used === null ? "the rows" : "the days"} with business counts (${bp.days_used ?? bp.rows_used} previous, ${bn.days_used ?? bn.rows_used} current); the two sources disagree about the change, so a counting or tracking cause is open before any traffic or creative cause` });
    }
    const days = dailySeries(curRows, c.currency);
    if (days.length >= 6) {
      const st = cvrStep(days, { minConversions: minStepConversions });
      entry.cvr_step_check = st.status === "not_tested" ? st : { status: st.status, splits_searched: st.splits_searched, alpha_corrected: st.alpha_corrected, min_conversions_per_side: st.min_conversions_per_side, best_split: st.split_date, best_p_value: st.p_value };
      if (st.status === "significant" && Math.abs(st.rel_change) >= 0.4) {
        entry.cvr_step = st;
        flags.push({ code: "cvr_step_change", severity: "warning", message: `conversion rate stepped from ${st.cvr_before} to ${st.cvr_after} at ${st.split_date} (z ${st.z}, p ${st.p_value === 0 ? "under 0.000001" : st.p_value} against ${st.alpha_corrected} after correcting for ${st.splits_searched} ${st.splits_searched === 1 ? "split" : "splits"} tried); an overnight step fits a tag, page, consent or feed change better than a gradual cause. It is consistent with that, not proof` });
      }
    }
    result.currencies.push(entry);
  }
  for (const p of prev.currencies) {
    if (!cur.currencies.some((c) => c.currency === p.currency)) flags.push({ code: "currency_missing_in_current", severity: "issue", message: `${p.currency} has no observations in the current period (absent is not zero); it is left out of the decomposition` });
  }
  result.meta = {
    current: cur.meta.date_range, previous: prev.meta.date_range, group,
    rows: {
      current: { read: cur.meta.rows_read, used: cur.meta.rows_used, skipped: cur.meta.rows_skipped, without_business: cur.meta.rows_without_business },
      previous: { read: prev.meta.rows_read, used: prev.meta.rows_used, skipped: prev.meta.rows_skipped, without_business: prev.meta.rows_without_business },
    },
  };
  emit(args, result, renderDecompose);
}

const pctS = (n) => (n === null || n === undefined ? "n/a" : (n * 100).toFixed(1) + "%");
const signedPct = (n) => (n === null || n === undefined ? "n/a" : (n >= 0 ? "+" : "") + (n * 100).toFixed(1) + "%");
function renderDecompose(d) {
  const L = ["# CPA decomposition", ""];
  for (const w of d.warnings) L.push(`- Warning: ${mdInline(w)}`);
  for (const [name, r] of Object.entries(d.meta.rows)) {
    L.push(`- ${name} period: ${r.used} of ${r.read} rows used, ${r.skipped.length} skipped${Object.entries(r.without_business).some(([, n]) => n > 0) ? `, rows without a business count: ${Object.entries(r.without_business).map(([k, n]) => `${k} ${n}`).join(", ")}` : ""}`);
    for (const x of r.skipped.slice(0, 10)) L.push(`  - row ${x.row}: ${mdInline(x.reason)}`);
    if (r.skipped.length > 10) L.push(`  - ... and ${r.skipped.length - 10} more`);
  }
  L.push("", ...renderGrandTotal(d.money.current, "current period"), ...renderGrandTotal(d.money.previous, "previous period"), "");
  for (const e of d.currencies) {
    L.push(`## ${e.currency}`, "");
    const t = e.total;
    if (t.status !== "ok") { L.push(`Not computed: ${t.reason}`, ""); continue; }
    L.push(`CPA ${fMoney(t.cpa.previous)} to ${fMoney(t.cpa.current)} (${signedPct(t.cpa.rel_change)}). CPC ${fMoney(t.cpc.previous)} to ${fMoney(t.cpc.current)} (${signedPct(t.cpc.rel_change)}).`, "");
    L.push(mdTable(["factor", "previous", "current", "change", "share of the CPA move", "CPA amount"], t.factors.map((f) => [f.factor, f.previous, f.current, signedPct(f.rel_change), pctS(f.share_of_change), f.cpa_contribution === null ? "n/a" : fMoney(f.cpa_contribution)])), "");
    L.push(`Largest factor: ${t.dominant ?? "none (CPA did not move)"}. ${t.identity}.`, "");
    if (e.low_volume.length) L.push(`Low volume: ${e.low_volume.join("; ")}. Too small to call.`, "");
    if (e.mix_rate?.status === "ok") {
      const m = e.mix_rate;
      L.push(`Mix versus rate by ${m.group_by}: CPA ${fMoney(m.cpa_previous)} to ${fMoney(m.cpa_current)}; mix share ${pctS(m.mix_share_of_change)}, rate share ${pctS(m.rate_share_of_change)}.`);
      if (m.simpsons_paradox) L.push("Every group's CPA held or improved while the total CPA rose: the rise is mix, not performance.");
      L.push("", mdTable([m.group_by, "spend share prev", "spend share now", "CPA prev", "CPA now", "mix effect", "rate effect"], m.groups.map((g) => [g.key, pctS(g.spend_share_previous), pctS(g.spend_share_current), g.cpa_previous ?? "n/a", g.cpa_current ?? "n/a", g.mix_effect, g.rate_effect])), "");
    }
    if (e.tracking_check) L.push(`Source check: platform conversions ${signedPct(e.tracking_check.platform_conversions.rel_change)}, business conversions ${signedPct(e.tracking_check.business_conversions.rel_change)}, platform per business ${e.tracking_check.over_claim.previous} to ${e.tracking_check.over_claim.current}, over ${e.tracking_check.days_used.current === null ? "the rows" : `${e.tracking_check.days_used.current} of ${e.tracking_check.days_in_period.current} current days and ${e.tracking_check.days_used.previous} of ${e.tracking_check.days_in_period.previous} previous days`} that report a business count.`, "");
    if (e.cvr_step_check && !e.cvr_step) L.push(e.cvr_step_check.status === "not_tested" ? `Conversion rate step not tested: ${e.cvr_step_check.reason}.` : e.cvr_step_check.status === "significant" ? "A conversion rate step is significant but under the 40 percent size that is flagged." : `No conversion rate step is significant: the best split (${e.cvr_step_check.best_split}) has p ${e.cvr_step_check.best_p_value} against ${e.cvr_step_check.alpha_corrected} after correcting for ${e.cvr_step_check.splits_searched} ${e.cvr_step_check.splits_searched === 1 ? "split" : "splits"} tried.`, "");
    if (e.cvr_step) L.push(`Conversion rate step at ${e.cvr_step.split_date}: ${e.cvr_step.cvr_before} to ${e.cvr_step.cvr_after} (${e.cvr_step.clicks_before} clicks before, ${e.cvr_step.clicks_after} after).`, "");
  }
  for (const f of d.flags) L.push(`- ${f.severity.toUpperCase()} ${f.code}: ${f.message}`);
  return L.join("\n").trimEnd();
}

// ---------------------------------------------------------------- economics (owner-supplied only)

// Everything comes from the numbers the owner passes in. Nothing is assumed.
function economics(x) {
  const out = { inputs: x, flags: [], notes: [] };
  const netRev = x.aov * (1 - (x.returnRate ?? 0));
  const cmBeforeAds = netRev * ((x.grossMargin ?? 0) - (x.variableCostPct ?? 0)) - (x.variableCostPerOrder ?? 0);
  out.contribution = {
    net_revenue_per_order: round6(netRev),
    contribution_before_ads_per_order: round6(cmBeforeAds),
    contribution_margin_on_booked_revenue: round6(cmBeforeAds / x.aov),
  };
  if (cmBeforeAds <= 0) {
    out.flags.push({ code: "no_contribution", severity: "issue", message: "contribution before ads is zero or negative: no spend level can pay back on a first order" });
    out.break_even = { cpa: null, roas: null, status: "n/a" };
  } else {
    out.break_even = { cpa: round6(cmBeforeAds), roas: round6(x.aov / cmBeforeAds), status: "ok", definition: "break-even CPA = contribution before ads per order; break-even ROAS = booked order value / that contribution, so it is the ROAS at which one order just pays for its own ad cost" };
  }
  const overClaim = x.overClaim ?? 1, incr = x.incrementality ?? 1;
  if (x.platformRoas !== undefined) {
    const adjusted = x.platformRoas / overClaim * incr;
    out.platform = {
      platform_roas: x.platformRoas, over_claim: overClaim, incrementality: incr,
      adjusted_roas: round6(adjusted),
      contribution_per_unit_spend_platform_view: round6(x.platformRoas * (cmBeforeAds / x.aov) - 1),
      contribution_per_unit_spend_adjusted: round6(adjusted * (cmBeforeAds / x.aov) - 1),
    };
    if (out.break_even.status === "ok") {
      const be = out.break_even.roas;
      out.platform.margin_of_safety_platform = round6(x.platformRoas / be - 1);
      out.platform.margin_of_safety_adjusted = round6(adjusted / be - 1);
      out.platform.break_even_band = x.breakEvenBand ?? 0.1;
      if (Math.abs(out.platform.margin_of_safety_adjusted) < out.platform.break_even_band) out.flags.push({ code: "near_break_even", severity: "warning", message: `the margin of safety after the adjustments is ${signedPct(out.platform.margin_of_safety_adjusted)}, inside the plus or minus ${pctS(out.platform.break_even_band)} band that is within the noise of the inputs: call it BREAK-EVEN and not a win or a loss. ${pctS(out.platform.break_even_band)} is a working default set by --break-even-band and not a standard` });
      if (x.platformRoas >= be && adjusted < be) out.flags.push({ code: "platform_roas_misleading", severity: "issue", message: `platform ROAS ${x.platformRoas} clears break-even ${out.break_even.roas} but ROAS after the over-claim and incrementality factors is ${round6(adjusted)}, below it: each unit of spend loses contribution` });
    }
    if (x.spend !== undefined) out.platform.contribution_after_ads_adjusted = round6(x.spend * (adjusted * (cmBeforeAds / x.aov) - 1));
    if (x.overClaim === undefined) out.notes.push("no over-claim ratio supplied: platform ROAS is taken at face value, which is the optimistic case");
    if (x.incrementality === undefined) out.notes.push("no incrementality figure supplied: every attributed order is treated as caused by the ad, which is the optimistic case");
  }
  if (x.cac !== undefined || (x.spend !== undefined && x.newCustomers !== undefined)) {
    const cac = x.cac ?? x.spend / x.newCustomers;
    const ltv = x.ltv ?? (x.ltvRevenue !== undefined ? x.ltvRevenue * (cmBeforeAds / x.aov) : undefined);
    const u = { cac: round6(cac) };
    if (ltv !== undefined) {
      u.ltv_contribution = round6(ltv);
      u.ltv_to_cac = cac > 0 ? round6(ltv / cac) : null;
      if (x.monthlyContribution !== undefined && x.monthlyContribution > 0) u.payback_months = round6(cac / x.monthlyContribution);
      if (x.ltvRevenue !== undefined) out.notes.push("LTV was converted from revenue with the first-order contribution margin; use a lifetime figure if repeat orders have a different margin");
      if (u.ltv_to_cac !== null && u.ltv_to_cac < 1) out.flags.push({ code: "ltv_below_cac", severity: "issue", message: "lifetime contribution is below acquisition cost" });
    } else out.notes.push("no LTV supplied: LTV:CAC and payback not computed");
    if (x.cac !== undefined && x.overClaim !== undefined) out.notes.push("a CAC from platform-reported new customers carries the over-claim; use a backend new-customer count when you have one");
    out.unit = u;
  }
  return out;
}

const MONEY_NOTE = (code) => `every money input is taken to be in one currency (${code ?? "none stated"}); this tool does not convert between currencies, so convert first and state the rate source and date`;
function currencyOpt(o) {
  if (o.currency === undefined) return null;
  if (!ISO_RE.test(o.currency.trim())) throw new UsageError("--currency must be a three-letter ISO 4217 code such as USD or EUR");
  return o.currency.trim().toUpperCase();
}

function runEconomics(args) {
  const o = args.opts;
  const currency = currencyOpt(o);
  const x = {
    aov: needNum(o, "aov", { positive: true }),
    grossMargin: optShare(o, "gross-margin"),
    variableCostPct: optShare(o, "variable-cost-pct"),
    variableCostPerOrder: optNum(o, "variable-cost-per-order", { min: 0 }),
    returnRate: optShare(o, "return-rate"),
    platformRoas: optNum(o, "platform-roas", { positive: true }),
    overClaim: optNum(o, "over-claim", { positive: true }),
    incrementality: optShare(o, "incrementality"),
    spend: optNum(o, "spend", { min: 0 }),
    cac: optNum(o, "cac", { positive: true }),
    newCustomers: optNum(o, "new-customers", { positive: true }),
    ltv: optNum(o, "ltv", { min: 0 }),
    ltvRevenue: optNum(o, "ltv-revenue", { min: 0 }),
    monthlyContribution: optNum(o, "monthly-contribution", { positive: true }),
    breakEvenBand: optShare(o, "break-even-band"),
  };
  if (x.grossMargin === undefined) throw new UsageError("--gross-margin is required: supply the share of revenue left after cost of goods, such as 55% (the plugin never assumes a margin)");
  if (x.ltv !== undefined && x.ltvRevenue !== undefined) throw new UsageError("give --ltv or --ltv-revenue, not both");
  for (const k of Object.keys(x)) if (x[k] === undefined) delete x[k];
  const d = { command: "economics", currency, ...economics(x) };
  d.notes.push(MONEY_NOTE(currency));
  emit(args, d, renderEconomics);
}

function renderEconomics(d) {
  const L = ["# Unit economics", "", `All figures come from the inputs you gave. Nothing here is a benchmark. Currency: ${d.currency ?? "not stated"} (every money input is in one currency).`, ""];
  L.push(mdTable(["measure", "value"], [
    ["net revenue per order (after returns)", fMoney(d.contribution.net_revenue_per_order)],
    ["contribution before ads per order", fMoney(d.contribution.contribution_before_ads_per_order)],
    ["contribution margin on booked revenue", pctS(d.contribution.contribution_margin_on_booked_revenue)],
    ["break-even CPA", d.break_even.cpa === null ? "n/a" : fMoney(d.break_even.cpa)],
    ["break-even ROAS", d.break_even.roas === null ? "n/a" : fX(d.break_even.roas)],
  ]), "");
  if (d.platform) {
    L.push(mdTable(["platform view", "value"], [
      ["platform ROAS", fX(d.platform.platform_roas)], ["over-claim (platform / business conversions)", d.platform.over_claim], ["incrementality", d.platform.incrementality],
      ["ROAS after both factors", fX(d.platform.adjusted_roas)],
      ["contribution per unit of spend, platform view", d.platform.contribution_per_unit_spend_platform_view],
      ["contribution per unit of spend, adjusted", d.platform.contribution_per_unit_spend_adjusted],
      ...(d.platform.margin_of_safety_adjusted === undefined ? [] : [["margin of safety, adjusted", signedPct(d.platform.margin_of_safety_adjusted)]]),
      ...(d.platform.contribution_after_ads_adjusted === undefined ? [] : [["contribution after ads on the given spend, adjusted", fMoney(d.platform.contribution_after_ads_adjusted)]]),
    ]), "");
  }
  if (d.unit) L.push(mdTable(["unit economics", "value"], Object.entries(d.unit).map(([k, v]) => [k, v])), "");
  for (const f of d.flags) L.push(`- ${f.severity.toUpperCase()} ${f.code}: ${f.message}`);
  for (const n of d.notes) L.push(`- NOTE ${n}`);
  return L.join("\n").trimEnd();
}

// ---------------------------------------------------------------- pacing

function pacing(x) {
  const tol = x.tolerance ?? 0.1;
  const remainingDays = x.daysTotal - x.daysElapsed;
  const expected = x.budget * x.daysElapsed / x.daysTotal;
  const out = { budget: x.budget, days_total: x.daysTotal, days_elapsed: x.daysElapsed, spend_to_date: x.spendToDate, tolerance: tol, notes: [], flags: [] };
  out.expected_to_date = round6(expected);
  out.pace_ratio = expected > 0 ? round6(x.spendToDate / expected) : null;
  out.remaining_budget = round6(x.budget - x.spendToDate);
  out.required_daily = remainingDays > 0 ? round6((x.budget - x.spendToDate) / remainingDays) : null;
  out.average_daily = x.daysElapsed > 0 ? round6(x.spendToDate / x.daysElapsed) : null;
  out.projected_at_average = out.average_daily === null ? null : round6(x.spendToDate + out.average_daily * remainingDays);
  if (x.recent && x.recent.length) {
    const r = x.recent.reduce((s, v) => s + v, 0) / x.recent.length;
    out.recent_daily = round6(r);
    out.recent_days = x.recent.length;
    out.projected_at_recent = round6(x.spendToDate + r * remainingDays);
  }
  const proj = out.projected_at_recent ?? out.projected_at_average;
  out.projection_basis = out.projected_at_recent !== undefined ? "recent daily spend" : "average daily spend to date";
  if (proj !== null && proj !== undefined) {
    out.projected_vs_budget = round6(proj / x.budget - 1);
    out.status = proj > x.budget * (1 + tol) ? "over_pacing" : proj < x.budget * (1 - tol) ? "under_pacing" : "on_pace";
  } else out.status = "n/a";
  if (x.spendToDate > x.budget) out.flags.push({ code: "over_budget", severity: "issue", message: "spend to date already exceeds the budget" });
  if (x.daysElapsed < 3) out.notes.push("fewer than 3 days elapsed: a run rate this early is mostly noise");
  if (x.daysElapsed < 7 && x.daysTotal >= 14) out.notes.push("less than one full weekly cycle has elapsed: weekday effects can move the run rate");
  out.notes.push("this is a straight-line projection: it ignores seasonality, scheduled promotions, day-of-week shape, auction changes and platform delivery rules and the platform may not spend evenly");
  return out;
}

function runPacing(args) {
  const o = args.opts;
  const currency = currencyOpt(o);
  const x = {
    budget: needNum(o, "budget", { positive: true }), daysTotal: needNum(o, "days-total", { positive: true, integer: true }),
    daysElapsed: needNum(o, "days-elapsed", { min: 0, integer: true }), spendToDate: needNum(o, "spend-to-date", { min: 0 }),
    tolerance: optShare(o, "tolerance"),
  };
  if (x.daysElapsed > x.daysTotal) throw new UsageError("--days-elapsed cannot exceed --days-total");
  if (o.recent !== undefined) {
    x.recent = o.recent.split(",").map((s) => parseNum("recent", s, { min: 0 }));
    if (x.recent.length > x.daysElapsed) throw new UsageError("--recent lists more days than --days-elapsed");
  }
  const d = { command: "pacing", currency, ...pacing(x) };
  d.notes.push(MONEY_NOTE(currency));
  emit(args, d, renderPacing);
}
function renderPacing(d) {
  const L = ["# Budget pacing", "", `Currency: ${d.currency ?? "not stated"} (every money input is in one currency).`, ""];
  L.push(mdTable(["measure", "value"], [
    ["budget", fMoney(d.budget)], ["days elapsed", `${d.days_elapsed} of ${d.days_total}`], ["spend to date", fMoney(d.spend_to_date)],
    ["expected to date (straight line)", fMoney(d.expected_to_date)], ["pace ratio", d.pace_ratio === null ? "n/a" : d.pace_ratio],
    ["required daily from here", d.required_daily === null ? "n/a" : fMoney(d.required_daily)],
    ["projected end at average", d.projected_at_average === null ? "n/a" : fMoney(d.projected_at_average)],
    ...(d.projected_at_recent !== undefined ? [[`projected end at recent ${d.recent_days}-day average`, fMoney(d.projected_at_recent)]] : []),
    ["status", `${d.status} (tolerance ${pctS(d.tolerance)}, basis: ${d.projection_basis})`],
  ]), "");
  for (const f of d.flags) L.push(`- ${f.severity.toUpperCase()} ${f.code}: ${f.message}`);
  for (const n of d.notes) L.push(`- NOTE ${n}`);
  return L.join("\n").trimEnd();
}

// ---------------------------------------------------------------- power and ab-test

function sampleSizePerArm({ baseline, mdeAbs, alpha, power }) {
  const p1 = baseline, p2 = baseline + mdeAbs;
  if (p2 <= 0 || p2 >= 1) return null;
  const pbar = (p1 + p2) / 2;
  const za = normInv(1 - alpha / 2), zb = normInv(power);
  const n = Math.pow(za * Math.sqrt(2 * pbar * (1 - pbar)) + zb * Math.sqrt(p1 * (1 - p1) + p2 * (1 - p2)), 2) / (mdeAbs * mdeAbs);
  return Math.ceil(n);
}

// Smallest absolute lift detectable at the given power with n per arm (normal approximation, bisection).
function mdeForN({ baseline, n, alpha, power }) {
  let lo = 1e-9, hi = Math.min(1 - baseline - 1e-9, 1);
  if (hi <= lo) return null;
  const need = (d) => sampleSizePerArm({ baseline, mdeAbs: d, alpha, power });
  if (need(hi) > n) return null;
  for (let i = 0; i < 80; i++) { const mid = (lo + hi) / 2; if (need(mid) > n) lo = mid; else hi = mid; }
  return hi;
}

function runPower(args) {
  const o = args.opts;
  const baseline = parseShare("baseline", o.baseline ?? (() => { throw new UsageError("--baseline is required: the current conversion rate of the control, such as 3% (from your own data)"); })());
  if (baseline <= 0 || baseline >= 1) throw new UsageError("--baseline must be above 0 and below 1");
  const alpha = o.alpha === undefined ? 0.05 : parseNum("alpha", o.alpha, { min: 0.0001, max: 0.5 });
  const power = o.power === undefined ? 0.8 : parseNum("power", o.power, { min: 0.5, max: 0.999 });
  const comparisons = o.comparisons === undefined ? 1 : parseNum("comparisons", o.comparisons, { min: 1, integer: true });
  const alphaAdj = alpha / comparisons;
  const arms = o.arms === undefined ? 2 : parseNum("arms", o.arms, { min: 2, integer: true });
  const out = { command: "power", baseline, alpha, alpha_after_bonferroni: round6(alphaAdj), power, comparisons, arms, flags: [], notes: [] };
  if (o["mde-relative"] !== undefined && o["mde-absolute"] !== undefined) throw new UsageError("give --mde-relative or --mde-absolute, not both");
  const dailyVisitors = optNum(o, "daily-visitors", { positive: true });
  if (o["mde-relative"] !== undefined || o["mde-absolute"] !== undefined) {
    const mdeAbs = o["mde-absolute"] !== undefined ? parseShare("mde-absolute", o["mde-absolute"]) : baseline * parseShare("mde-relative", o["mde-relative"]);
    if (!(mdeAbs > 0)) throw new UsageError("the minimum detectable effect must be above zero");
    const n = sampleSizePerArm({ baseline, mdeAbs, alpha: alphaAdj, power });
    if (n === null) throw new UsageError("baseline plus the effect leaves the range 0 to 1");
    out.mde = { absolute: round6(mdeAbs), relative: round6(mdeAbs / baseline), target_rate: round6(baseline + mdeAbs) };
    out.n_per_arm = n; out.n_total = n * arms;
    if (dailyVisitors !== undefined) {
      out.days_needed = Math.ceil(n * arms / dailyVisitors);
      out.full_weeks = Math.ceil(out.days_needed / 7);
      if (out.days_needed < 14) out.notes.push("under 14 days: run at least two full weekly cycles so weekday mix is covered, even if the sample size is reached sooner");
      if (out.days_needed > 56) out.flags.push({ code: "test_too_long", severity: "warning", message: `${out.days_needed} days at this traffic: the effect is probably too small to test, so test a bigger change, a higher-traffic page or a higher-rate metric` });
    }
    out.expected_conversions_per_arm = round6(n * baseline);
  } else if (o["n-per-arm"] !== undefined) {
    const n = needNum(o, "n-per-arm", { positive: true, integer: true });
    const d = mdeForN({ baseline, n, alpha: alphaAdj, power });
    out.n_per_arm = n;
    out.mde = d === null ? null : { absolute: round6(d), relative: round6(d / baseline), target_rate: round6(baseline + d) };
    if (d === null) out.notes.push("no lift up to 100 percent is detectable at this sample size");
  } else throw new UsageError("give --mde-relative or --mde-absolute (the smallest lift worth acting on) or --n-per-arm (to see what the sample can detect)");
  out.notes.push("normal-approximation formula for two proportions, two-sided; it assumes one pre-planned look at the planned sample size and independent visitors");
  if (comparisons > 1) out.notes.push(`Bonferroni: each of ${comparisons} comparisons is tested at alpha ${round6(alphaAdj)}`);
  emit(args, out, (d) => {
    const L = ["# Sample size and power", ""];
    L.push(mdTable(["measure", "value"], [
      ["baseline rate", pctS(d.baseline)], ["alpha (two-sided)", `${d.alpha}${d.comparisons > 1 ? ` -> ${d.alpha_after_bonferroni} per comparison` : ""}`], ["power", d.power],
      ["detectable lift", d.mde ? `${pctS(d.mde.absolute)} absolute (${pctS(d.mde.relative)} relative) to ${pctS(d.mde.target_rate)}` : "none"],
      ["visitors per arm", d.n_per_arm], ...(d.n_total ? [["visitors in total", d.n_total]] : []),
      ...(d.days_needed ? [["days at the stated traffic", `${d.days_needed} (${d.full_weeks} full weeks)`]] : []),
    ]), "");
    for (const f of d.flags) L.push(`- ${f.severity.toUpperCase()} ${f.code}: ${f.message}`);
    for (const n of d.notes) L.push(`- NOTE ${n}`);
    return L.join("\n").trimEnd();
  });
}

// Pocock two-sided critical z for an overall alpha of 0.05 (checked by simulation).
const POCOCK_Z = { 2: 2.178, 3: 2.289, 4: 2.361, 5: 2.413, 10: 2.555 };
// Approximate overall false positive rate when a fixed-horizon test at 0.05 is read at K equal looks.
const PEEK_INFLATION = { 1: 0.05, 2: 0.083, 3: 0.108, 4: 0.126, 5: 0.142, 10: 0.194, 20: 0.247 };

// A p value that is missing or not a number is never below any threshold (null < 0.2 is true in JavaScript).
const isBelow = (p, threshold) => typeof p === "number" && Number.isFinite(p) && p < threshold;

function abTest(x) {
  const out = { control: { n: x.aN, conversions: x.aX }, treatment: { n: x.bN, conversions: x.bX }, flags: [], notes: [] };
  const pa = x.aX / x.aN, pb = x.bX / x.bN;
  out.control.rate = round6(pa); out.treatment.rate = round6(pb);
  out.abs_lift = round6(pb - pa);
  out.rel_lift = pa > 0 ? round6(pb / pa - 1) : null;
  const pooled = (x.aX + x.bX) / (x.aN + x.bN);
  const se0 = Math.sqrt(pooled * (1 - pooled) * (1 / x.aN + 1 / x.bN));
  const z = se0 > 0 ? (pb - pa) / se0 : 0;
  const p = 2 * (1 - normCdf(Math.abs(z)));
  out.z = round6(z); out.p_value = round6(p);
  out.alpha = x.alpha;
  // sample ratio mismatch: the observed split against the planned split
  const total = x.aN + x.bN, expA = total * x.expectedSplit;
  const chi = Math.pow(x.aN - expA, 2) / expA + Math.pow(x.bN - (total - expA), 2) / (total - expA);
  out.srm = { expected_control_share: x.expectedSplit, observed_control_share: round6(x.aN / total), chi_square: round6(chi), p_value: round6(chi2Sf1(chi)) };
  if (out.srm.p_value < 0.001) out.flags.push({ code: "sample_ratio_mismatch", severity: "issue", message: `the split is ${pctS(out.srm.observed_control_share)} against a planned ${pctS(x.expectedSplit)} (p ${out.srm.p_value}): assignment or logging is broken, so the result cannot be read until the cause is found` });
  // multiple comparisons
  const alphaEach = x.alpha / x.comparisons;
  out.alpha_per_comparison = round6(alphaEach);
  // peeking
  const looks = x.looks ?? 1;
  let threshold = alphaEach, rule = "fixed horizon";
  if (looks > 1) {
    if (POCOCK_Z[looks] !== undefined && Math.abs(x.alpha - 0.05) < 1e-12) { threshold = 2 * (1 - normCdf(POCOCK_Z[looks])) / x.comparisons; rule = `Pocock bound for ${looks} planned looks`; }
    else { threshold = alphaEach / looks; rule = `Bonferroni over ${looks} looks`; }
    const keys = Object.keys(PEEK_INFLATION).map(Number).sort((a, b) => a - b);
    const k = keys.filter((v) => v <= looks).pop();
    out.peeking = { looks, rule, nominal_threshold: round6(threshold), approx_false_positive_rate_if_each_look_used_alpha_0_05: PEEK_INFLATION[k] };
    out.flags.push({ code: "peeked", severity: "issue", message: `the result was read ${looks} times: using ${x.alpha} at each look gives roughly ${PEEK_INFLATION[k]} overall false positives. The threshold for this read is ${round6(threshold)} (${rule}) and that only holds when the looks were planned in advance` });
  }
  out.threshold = round6(threshold);
  // the interval uses the same adjusted alpha as the verdict, so it is as wide as the bar the verdict applies
  const se1 = Math.sqrt(pa * (1 - pa) / x.aN + pb * (1 - pb) / x.bN);
  const zc = normInv(1 - threshold / 2);
  out.ci_abs = [round6(pb - pa - zc * se1), round6(pb - pa + zc * se1)];
  out.ci_level = round6(1 - threshold);
  if (x.plannedN !== undefined) {
    out.planned_n_per_arm = x.plannedN;
    out.share_of_planned = round6(Math.min(x.aN, x.bN) / x.plannedN);
    if (Math.min(x.aN, x.bN) < x.plannedN) out.flags.push({ code: "below_planned_sample", severity: "issue", message: `the smaller arm has ${Math.min(x.aN, x.bN)} of the planned ${x.plannedN} visitors (${pctS(out.share_of_planned)}); stopping when the p-value first dips is the peeking trap` });
  }
  if (x.days !== undefined && x.days < 14) out.flags.push({ code: "short_duration", severity: "warning", message: `${x.days} days run: under two full weekly cycles` });
  const mde = mdeForN({ baseline: Math.min(Math.max(pa, 1e-6), 0.999), n: Math.min(x.aN, x.bN), alpha: alphaEach, power: 0.8 });
  out.detectable_at_this_size = mde === null ? null : { absolute: round6(mde), relative: pa > 0 ? round6(mde / pa) : null, power: 0.8 };
  // guardrail
  if (x.gA !== undefined && x.gB !== undefined) {
    const ga = x.gA / x.aN, gb = x.gB / x.bN, gp = (x.gA + x.gB) / total;
    const gse = Math.sqrt(gp * (1 - gp) * (1 / x.aN + 1 / x.bN));
    const gz = gse > 0 ? (gb - ga) / gse : 0;
    const gpv = 2 * (1 - normCdf(Math.abs(gz)));
    out.guardrail = { control_rate: round6(ga), treatment_rate: round6(gb), abs_change: round6(gb - ga), p_value: round6(gpv), higher_is_worse: x.guardrailHigherWorse };
    const worse = x.guardrailHigherWorse ? gb > ga : gb < ga;
    if (worse && isBelow(gpv, 0.2)) out.flags.push({ code: "guardrail_degraded", severity: "issue", message: `the guardrail metric moved the wrong way (${out.guardrail.control_rate} to ${out.guardrail.treatment_rate}, p ${out.guardrail.p_value}); a guardrail is read with a looser bar than a win because missing a harm is the costlier error` });
  }
  // verdict
  const blocked = out.flags.some((f) => ["sample_ratio_mismatch"].includes(f.code));
  const invalid = out.flags.some((f) => ["peeked", "below_planned_sample"].includes(f.code)) && looks > 1 ? "interim" : null;
  if (blocked) out.verdict = "do_not_read";
  else if (isBelow(p, threshold) && !out.flags.some((f) => f.code === "below_planned_sample" && looks <= 1)) out.verdict = invalid ? "significant_at_adjusted_bound_interim" : "significant";
  else if (out.flags.some((f) => f.code === "below_planned_sample")) out.verdict = "keep_running";
  else out.verdict = "not_significant";
  if (out.verdict === "not_significant") out.notes.push("not significant is not no effect: differences up to the detectable size above cannot be ruled out");
  if (out.verdict === "significant" || out.verdict === "significant_at_adjusted_bound_interim") out.notes.push("a significant result tells you the difference is unlikely to be chance, not that it is large or that it lasts: read the interval and check novelty and weekday effects");
  out.notes.push("assumes independent visitors randomised once; repeat visitors, shared devices and clustered assignment make the p-value too small");
  return out;
}

function runAbTest(args) {
  const o = args.opts;
  const x = {
    aN: needNum(o, "control-n", { positive: true, integer: true }), aX: needNum(o, "control-conversions", { min: 0, integer: true }),
    bN: needNum(o, "treatment-n", { positive: true, integer: true }), bX: needNum(o, "treatment-conversions", { min: 0, integer: true }),
    alpha: o.alpha === undefined ? 0.05 : parseNum("alpha", o.alpha, { min: 0.0001, max: 0.5 }),
    expectedSplit: o["expected-split"] === undefined ? 0.5 : parseShare("expected-split", o["expected-split"]),
    comparisons: o.comparisons === undefined ? 1 : parseNum("comparisons", o.comparisons, { min: 1, integer: true }),
    looks: optNum(o, "looks", { min: 1, integer: true }), plannedN: optNum(o, "planned-n-per-arm", { positive: true, integer: true }),
    days: optNum(o, "days", { positive: true, integer: true }),
    gA: optNum(o, "guardrail-control", { min: 0, integer: true }), gB: optNum(o, "guardrail-treatment", { min: 0, integer: true }),
    guardrailHigherWorse: (o["guardrail-direction"] ?? "higher-is-worse") === "higher-is-worse",
  };
  if (x.aX > x.aN || x.bX > x.bN) throw new UsageError("conversions cannot exceed visitors");
  if ((x.gA !== undefined && x.gA > x.aN) || (x.gB !== undefined && x.gB > x.bN)) throw new UsageError("guardrail counts cannot exceed visitors in the same arm");
  if ((x.gA === undefined) !== (x.gB === undefined)) throw new UsageError("give both --guardrail-control and --guardrail-treatment");
  if (o["guardrail-direction"] !== undefined && !["higher-is-worse", "lower-is-worse"].includes(o["guardrail-direction"])) throw new UsageError("--guardrail-direction must be higher-is-worse or lower-is-worse");
  if (x.expectedSplit <= 0 || x.expectedSplit >= 1) throw new UsageError("--expected-split must be between 0 and 1");
  emit(args, { command: "ab-test", ...abTest(x) }, renderAbTest);
}
function renderAbTest(d) {
  const L = ["# A/B test read", ""];
  L.push(mdTable(["arm", "visitors", "conversions", "rate"], [["control", d.control.n, d.control.conversions, pctS(d.control.rate)], ["treatment", d.treatment.n, d.treatment.conversions, pctS(d.treatment.rate)]]), "");
  L.push(`Lift ${signedPct(d.rel_lift)} relative (${d.abs_lift >= 0 ? "+" : ""}${(d.abs_lift * 100).toFixed(2)} points), ${pctS(d.ci_level)} interval on the difference ${(d.ci_abs[0] * 100).toFixed(2)} to ${(d.ci_abs[1] * 100).toFixed(2)} points (same adjusted alpha as the verdict), p ${d.p_value}, threshold used ${d.threshold}.`, "");
  L.push(`Sample ratio check: control share ${pctS(d.srm.observed_control_share)} against ${pctS(d.srm.expected_control_share)} planned, p ${d.srm.p_value}.`, "");
  L.push(`Verdict: ${d.verdict}.`, "");
  if (d.detectable_at_this_size) L.push(`At this size the test could detect about ${pctS(d.detectable_at_this_size.relative)} relative lift at 80 percent power.`, "");
  for (const f of d.flags) L.push(`- ${f.severity.toUpperCase()} ${f.code}: ${f.message}`);
  for (const n of d.notes) L.push(`- NOTE ${n}`);
  return L.join("\n").trimEnd();
}

// ---------------------------------------------------------------- bulk-diff (a safe change set)

const SENSITIVE = [
  ["currency", /(^|\s)currency( code)?$/],
  ["status", /^(status|campaign status|ad group status|state|enabled)$/],
  ["budget_setting", /(^|\s)budget (type|name|id|status|delivery method|period|explicitly shared)(\s|$)|^shared budget( name| id)?$/],
  ["budget", /(budget|daily spend limit)/],
  ["bid", /(^|\s)(max cpc|cpc bid|bid|target cpa|target roas|tcpa|troas|bid strategy|bidding strategy|bid strategy type)(\s|$)/],
  ["url", /(final url|landing page|destination url|^url$)/],
  ["tracking", /(tracking template)/],
  ["match", /(match type|keyword match)/],
  ["criterion", /(criterion type)/],
  ["negative", /(negative)/],
];

// A key is compared exactly as written. Two keys that differ only by whitespace (a trailing or
// non-breaking space, doubled spaces) or case are reported as such, because the editor may treat them
// as one entity or as two and the diff cannot tell which.
const KEY_SPACE = /[\s ​﻿]+/g;
const looseKey = (parts) => parts.map((p) => p.replace(KEY_SPACE, " ").trim().toLowerCase()).join("\u0001");
const visible = (v) => JSON.stringify(String(v)).replace(/[  -​  　﻿]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, "0")}`);

function bulkDiff(newT, oldT, keyNames, opts) {
  const keyIdx = (t) => keyNames.map((k) => t.byNorm.get(norm(k)));
  const nk = keyIdx(newT), ok = keyIdx(oldT);
  const miss = keyNames.filter((k, i) => nk[i] === undefined || ok[i] === undefined);
  if (miss.length) throw new UsageError(`key column not found in both files: ${miss.join(", ")}`);
  const partsOf = (rec, idx) => idx.map((i) => String(rec.cells[i] ?? ""));
  const show = (key) => key.split("\u0001").map((p) => (p !== p.trim() || /[\u00A0\u2000-\u200B\u202F\u205F\u3000\uFEFF]|\s{2}/.test(p) ? visible(p) : p)).join(" / ");
  const build = (t, idx) => {
    const m = new Map(), dup = [];
    for (const rec of t.records) {
      const parts = partsOf(rec, idx);
      if (parts.every((p) => p.trim() === "")) continue; // a blank row, not a key
      const k = parts.join("\u0001");
      if (m.has(k)) dup.push({ row: rec.row, key: show(k) }); else m.set(k, { rec, parts });
    }
    return { m, dup };
  };
  const N = build(newT, nk), O = build(oldT, ok);
  // a column's own values say whether a dot in a budget is a decimal point or a thousands mark
  const conventions = new Map();
  const conventionOf = (h) => {
    if (!conventions.has(h)) {
      const raws = [];
      for (const T of [newT, oldT]) { const i = T.byNorm.get(norm(h)); if (i !== undefined) for (const r of T.records) raws.push(String(r.cells[i] ?? "")); }
      conventions.set(h, moneyConvention(raws));
    }
    return conventions.get(h);
  };
  const isCurrencyColumn = (h) => SENSITIVE.find(([, re]) => re.test(norm(h)))?.[0] === "currency";
  const common = newT.headers.filter((h) => h !== "" && oldT.byNorm.has(norm(h)));
  const out = { adds: [], removes: [], changes: [], unchanged: 0, flags: [], columns_only_in_new: newT.headers.filter((h) => h !== "" && !oldT.byNorm.has(norm(h))), columns_only_in_old: oldT.headers.filter((h) => h !== "" && !newT.byNorm.has(norm(h))) };
  for (const d of N.dup) out.flags.push({ code: "duplicate_key", severity: "issue", row: d.row, message: `key ${d.key} appears more than once in the new sheet; a diff by key is unsafe until the key is unique` });
  for (const d of O.dup) out.flags.push({ code: "duplicate_key_previous", severity: "warning", row: d.row, message: `key ${d.key} appears more than once in the previous sheet` });
  for (const [k, { rec }] of N.m) {
    const prev = O.m.get(k)?.rec;
    if (!prev) { out.adds.push({ row: rec.row, key: show(k) }); continue; }
    const cols = [];
    for (const h of common) {
      const a = String(prev.cells[oldT.byNorm.get(norm(h))] ?? ""), b = String(rec.cells[newT.byNorm.get(norm(h))] ?? "");
      if (a !== b) cols.push({ column: h, from: a, to: b, ...(a.trim() === b.trim() ? { whitespace_only: true } : {}) });
    }
    if (!cols.length) { out.unchanged++; continue; }
    out.changes.push({ row: rec.row, key: show(k), columns: cols });
    const currencyColumnChanged = cols.find((c) => isCurrencyColumn(c.column));
    for (const c of cols) {
      const n = norm(c.column);
      const kind = SENSITIVE.find(([, re]) => re.test(n))?.[0];
      if (!kind) continue;
      if (kind === "currency") {
        out.flags.push({ code: "currency_change", severity: "issue", row: rec.row, column: c.column, message: `${c.column} ${c.from || "(blank)"} to ${c.to || "(blank)"}: every budget and bid on this row now reads in a different currency, so the amounts are not like for like` });
      } else if (kind === "budget") {
        const conv = conventionOf(c.column);
        const a = parseMoney(c.from, conv), b = parseMoney(c.to, conv);
        const ma = a.marker, mb = b.marker;
        if (currencyColumnChanged) {
          out.flags.push({ code: "budget_currency_change", severity: "issue", row: rec.row, column: c.column, message: `${c.column} ${c.from || "(blank)"} to ${c.to || "(blank)"} on a row whose ${currencyColumnChanged.column} changed (${currencyColumnChanged.from || "(blank)"} to ${currencyColumnChanged.to || "(blank)"}); the two amounts are in different currencies and no percentage change is computed` });
          continue;
        }
        if (ma && mb && !markersCompatible(ma, mb)) {
          out.flags.push({ code: "budget_currency_change", severity: "issue", row: rec.row, column: c.column, message: `${c.column} ${c.from} to ${c.to} changes the currency (${ma.label} to ${mb.label}); the two amounts are not comparable and no percentage change is computed` });
          continue;
        }
        const readable = a.value !== undefined && b.value !== undefined;
        if (readable && (!ma !== !mb)) {
          out.flags.push({ code: "budget_currency_unclear", severity: "warning", row: rec.row, column: c.column, message: `${c.column} ${c.from} to ${c.to}: only one side names a currency, so a currency change cannot be ruled out; the size check below still runs on the numbers` });
        }
        if (readable && a.value > 0) {
          const rel = b.value / a.value - 1;
          if (Math.abs(rel) > opts.maxChange) out.flags.push({ code: "large_budget_change", severity: "issue", row: rec.row, column: c.column, message: `${c.column} ${c.from} to ${c.to} (${signedPct(rel)}) is over the ${pctS(opts.maxChange)} limit; confirm it is not a typo or a units slip` });
          if (rel > opts.learningReset) out.flags.push({ code: "learning_reset_risk", severity: "warning", row: rec.row, column: c.column, message: `a budget rise above ${pctS(opts.learningReset)} (this one is ${signedPct(rel)}) may send a smart-bidding campaign back into learning on some platforms; ${pctS(opts.learningReset)} is a working default set by --learning-reset-change and not a platform rule: confirm in the platform's own documentation and stage the change` });
        } else if (!readable) {
          const amb = a.ambiguous ? a : b.ambiguous ? b : null;
          out.flags.push({ code: "budget_unreadable", severity: "issue", row: rec.row, column: c.column, message: amb ? `${c.column} ${visible(c.from)} to ${visible(c.to)}: ${ambiguousMessage("value", amb === a ? c.from : c.to, amb)}; no percentage change is computed` : `${c.column} ${visible(c.from)} to ${visible(c.to)} is not a plain number` });
        }
      } else if (kind === "budget_setting") {
        if (/\btype$/.test(n)) out.flags.push({ code: "budget_type_change", severity: "warning", row: rec.row, column: c.column, message: `${c.column} ${c.from || "(blank)"} to ${c.to || "(blank)"}: a change between a shared and a standard budget changes which campaigns draw on the money` });
      } else if (kind === "status") out.flags.push({ code: "status_change", severity: "warning", row: rec.row, column: c.column, message: `${c.column} ${c.from || "(blank)"} to ${c.to || "(blank)"}` });
      else if (kind === "bid") out.flags.push({ code: "bid_change", severity: "warning", row: rec.row, column: c.column, message: `${c.column} ${c.from || "(blank)"} to ${c.to || "(blank)"}: a change of bid strategy or target can restart learning` });
      else if (kind === "url") out.flags.push({ code: "url_change", severity: "warning", row: rec.row, column: c.column, message: `landing page changed: ${c.from || "(blank)"} to ${c.to || "(blank)"}; check the page loads and keeps its tags` });
      else if (kind === "tracking") out.flags.push({ code: "tracking_template_change", severity: "warning", row: rec.row, column: c.column, message: `tracking template changed: ${visible(c.from)} to ${visible(c.to)}; a template at the wrong level is overridden and a stray space breaks every click: test a click` });
      else if (kind === "match") out.flags.push({ code: "match_type_change", severity: "warning", row: rec.row, column: c.column, message: `${c.from} to ${c.to}: a match type change shifts which queries match` });
      else if (kind === "criterion") out.flags.push({ code: "criterion_type_change", severity: "warning", row: rec.row, column: c.column, message: `${c.column} ${c.from || "(blank)"} to ${c.to || "(blank)"}: the same text as a different criterion type (for example a keyword against a negative keyword) does the opposite job` });
      else if (kind === "negative") out.flags.push({ code: "negative_change", severity: "warning", row: rec.row, column: c.column, message: `a negative changed: ${c.from || "(blank)"} to ${c.to || "(blank)"}; negatives cut traffic quietly` });
    }
  }
  for (const [k, { rec }] of O.m) if (!N.m.has(k)) out.removes.push({ row: rec.row, key: show(k) });
  // keys that differ only by whitespace or case, inside one sheet or across the two
  const loose = new Map();
  for (const [sheet, X] of [["new", N], ["previous", O]]) for (const [k, { rec, parts }] of X.m) {
    const lk = looseKey(parts);
    if (!loose.has(lk)) loose.set(lk, new Map());
    const g = loose.get(lk);
    if (!g.has(k)) g.set(k, []);
    g.get(k).push({ sheet, row: rec.row, parts });
  }
  for (const g of loose.values()) {
    if (g.size < 2) continue;
    const shown = [...g.values()].map((v) => `${v[0].parts.map(visible).join(" / ")} (${v.map((x) => `${x.sheet} row ${x.row}`).join(", ")})`);
    out.flags.push({ code: "key_whitespace_or_case", severity: "issue", row: [...g.values()][0][0].row, message: `keys that differ only by whitespace or case: ${shown.join(" and ")}; they are compared as different keys and the diff shows an added and a missing row for what may be one entity. Fix the key in the sheet or confirm the editor treats them as two` });
  }
  const base = O.m.size || 1;
  out.summary = { new_rows: N.m.size, previous_rows: O.m.size, adds: out.adds.length, removes: out.removes.length, changed: out.changes.length, unchanged: out.unchanged, share_changed: round6((out.adds.length + out.removes.length + out.changes.length) / base) };
  if (out.removes.length) out.flags.push({ code: "rows_removed", severity: "warning", message: `${out.removes.length} rows in the previous sheet are missing from the new one. In most editors a missing row is left alone and not deleted. Confirm the editor's rule before relying on it` });
  if (out.summary.share_changed > opts.maxShare) out.flags.push({ code: "large_change_set", severity: "issue", message: `${pctS(out.summary.share_changed)} of the rows change; stage it in smaller batches so a bad batch is cheap to roll back` });
  if (out.columns_only_in_new.length || out.columns_only_in_old.length) out.flags.push({ code: "columns_differ", severity: "warning", message: `columns only in the new sheet: ${out.columns_only_in_new.join(", ") || "none"}; only in the previous: ${out.columns_only_in_old.join(", ") || "none"}; they are not compared` });
  return out;
}

function runBulkDiff(args) {
  const o = args.opts;
  const input = requireInput(o);
  if (!o.compare) throw new UsageError("--compare <previous sheet> is required: --input is the new sheet");
  if (!o.key) throw new UsageError("--key <column[,column]> is required: the columns that identify a row, such as campaign,ad_group,keyword");
  if (o.compare === "-" && input === "-") throw new UsageError("only one of --input and --compare can be stdin");
  const newT = toTable(readText(input, "input"), {}, "input"), oldT = toTable(readText(o.compare, "compare"), {}, "compare");
  const opts = { maxChange: o["max-change"] === undefined ? 0.5 : parseShare("max-change", o["max-change"]), maxShare: o["max-share"] === undefined ? 0.3 : parseShare("max-share", o["max-share"]), learningReset: o["learning-reset-change"] === undefined ? 0.2 : parseShare("learning-reset-change", o["learning-reset-change"]) };
  const d = { command: "bulk-diff", key: o.key.split(",").map((s) => s.trim()).filter(Boolean), thresholds: { max_budget_change: opts.maxChange, max_share_changed: opts.maxShare, learning_reset_change: opts.learningReset, note: "working defaults, not platform rules" }, ...bulkDiff(newT, oldT, o.key.split(",").map((s) => s.trim()).filter(Boolean), opts) };
  emit(args, d, (x) => {
    const L = ["# Change set against the previous sheet", ""];
    L.push(mdTable(["measure", "count"], Object.entries(x.summary).map(([k, v]) => [k, v])), "");
    if (x.changes.length) L.push(mdTable(["row", "key", "column", "from", "to"], x.changes.flatMap((c) => c.columns.map((col) => [c.row, c.key, col.column, col.whitespace_only ? visible(col.from) : col.from, col.whitespace_only ? visible(col.to) : col.to]))), "");
    if (x.adds.length) L.push(`Added: ${x.adds.map((a) => `row ${a.row}`).join(", ")}`, "");
    if (x.removes.length) L.push(`Missing from the new sheet: ${x.removes.map((a) => a.key).join("; ")}`, "");
    for (const f of x.flags) L.push(`- ${f.severity.toUpperCase()} ${f.code}${f.row ? ` (row ${f.row})` : ""}: ${f.message}`);
    return L.join("\n").trimEnd();
  });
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
    if (!args.command) throw new UsageError("no command given (report, utm, tracking, bulk-check, decompose, economics, pacing, power, ab-test, bulk-diff)");
    ({ report: runReport, utm: runUtm, tracking: runTracking, "bulk-check": runBulk, decompose: runDecompose, economics: runEconomics, pacing: runPacing, power: runPower, "ab-test": runAbTest, "bulk-diff": runBulkDiff })[args.command](args);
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
