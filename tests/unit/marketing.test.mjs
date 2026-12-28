import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const CLI = join(ROOT, "plugins", "pro-marketing", "scripts", "marketing.mjs");
const FX = join(ROOT, "tests", "fixtures", "marketing");
const fx = (n) => join(FX, n);
const tmp = () => mkdtempSync(join(tmpdir(), "marketing-test-"));
const sha = (p) => createHash("sha256").update(readFileSync(p)).digest("hex");

function run(args, input) {
  return spawnSync(process.execPath, [CLI, ...args], { encoding: "utf8", input, cwd: ROOT });
}
function json(args, input) {
  const r = run([...args, "--json"], input);
  assert.equal(r.status, 0, r.stderr);
  return JSON.parse(r.stdout);
}
const usd = (d, key) => {
  const c = d.current.currencies.find((x) => x.currency === "USD");
  return key ? c.groups.find((g) => g.key === key) : c.total;
};

// ---------------------------------------------------------------- report
// weekly-current.csv, USD, three dates (Mon-Wed), by hand:
//   Alpha Search: spend 400, impr 10000, clicks 300, conv 50, rev 1900
//     CTR 300/10000 = 0.03 (averaging row CTRs 0.1 and 200/9000 gives 0.0611)
//     CPC 400/300 = 1.333333, CPA 400/50 = 8 (row CPAs 10 and 7.5 average 8.75), ROAS 1900/400 = 4.75, CVR 50/300 = 0.166667
//   Beta Social: spend 200, impr 20000, clicks 300, conv 0, rev 0 -> CPA n/a, ROAS 0
//   Gamma Display: spend 20, impr 4000, clicks 40, conv 2, rev 60
//   Total: spend 620, impr 34000, clicks 640, conv 52, rev 1960
//     CTR 640/34000 = 0.018824, CPC 620/640 = 0.96875, CPA 620/52 = 11.923077, ROAS 1960/620 = 3.16129, CVR 52/640 = 0.08125
test("report sums raw counts and derives ratios", () => {
  const d = json(["report", "--input", fx("weekly-current.csv")]);
  const t = usd(d);
  assert.deepEqual(t.sums, { rows: 5, spend: 620, impressions: 34000, clicks: 640, conversions: 52, revenue: 1960 });
  assert.equal(t.metrics.ctr.value, 0.018824);
  assert.equal(t.metrics.cpc.value, 0.96875);
  assert.equal(t.metrics.cpa.value, 11.923077);
  assert.equal(t.metrics.roas.value, 3.16129);
  assert.equal(t.metrics.cvr.value, 0.08125);
  const a = usd(d, "Alpha Search");
  assert.equal(a.metrics.ctr.value, 0.03);
  assert.equal(a.metrics.cpc.value, 1.333333);
  assert.equal(a.metrics.cpa.value, 8);
  assert.equal(a.metrics.roas.value, 4.75);
  assert.equal(a.metrics.cvr.value, 0.166667);
});

test("report: zero denominator is null with a reason, never Infinity or NaN", () => {
  const r = run(["report", "--input", fx("weekly-current.csv"), "--json"]);
  assert.doesNotMatch(r.stdout, /Infinity|NaN/);
  const d = JSON.parse(r.stdout);
  const b = usd(d, "Beta Social");
  assert.deepEqual(b.metrics.cpa, { value: null, status: "n/a", reason: "zero conversions" });
  assert.equal(b.metrics.roas.value, 0);
  const md = run(["report", "--input", fx("weekly-current.csv")]).stdout;
  assert.match(md, /Beta Social: CPA n\/a \(zero conversions\)/);
});

test("report: low_volume flags groups under the thresholds", () => {
  const d = json(["report", "--input", fx("weekly-current.csv")]);
  assert.deepEqual(usd(d, "Alpha Search").flags, []);
  assert.deepEqual(usd(d, "Beta Social").flags, ["low_volume"]); // 0 conversions < 10
  assert.deepEqual(usd(d, "Gamma Display").flags, ["low_volume"]); // 40 clicks < 100
  const lenient = json(["report", "--input", fx("weekly-current.csv"), "--min-clicks", "10", "--min-conversions", "0"]);
  assert.deepEqual(usd(lenient, "Gamma Display").flags, []);
});

test("report: metadata - dates, columns, group none", () => {
  const d = json(["report", "--input", fx("weekly-current.csv"), "--group", "none"]);
  assert.deepEqual(d.current.meta.date_range, { min: "2025-03-03", max: "2025-03-05" });
  assert.equal(d.current.meta.distinct_dates, 3);
  assert.deepEqual(d.current.meta.weekday_mix, { Mon: 1, Tue: 1, Wed: 1 });
  assert.equal(d.current.meta.rows_read, 5);
  assert.equal(d.current.currencies[0].groups.length, 0);
  const ch = json(["report", "--input", fx("weekly-current.csv"), "--group", "channel"]);
  // google: spend 420 (100 + 300 + 20), meta: 200
  assert.equal(usd(ch, "google").sums.spend, 420);
  assert.equal(usd(ch, "meta").sums.spend, 200);
});

// weekly-previous.csv: Alpha spend 400 impr 16000 clicks 400 conv 40 rev 1400; Beta spend 200 impr 20000 clicks 300 conv 10 rev 300
//   total spend 600, impr 36000, clicks 700, conv 50, rev 1700 -> CPA 12, CTR 700/36000 = 0.019444
test("report --compare: absolute and relative change", () => {
  const d = json(["report", "--input", fx("weekly-current.csv"), "--compare", fx("weekly-previous.csv")]);
  const c = d.comparison[0];
  assert.equal(c.total.sums.spend.previous, 600);
  assert.equal(c.total.sums.spend.abs_change, 20);
  assert.equal(c.total.sums.spend.rel_change, 0.033333);
  assert.equal(c.total.metrics.cpa.previous, 12);
  assert.equal(c.total.metrics.cpa.abs_change, -0.076923); // 11.923077 - 12
  const alpha = c.groups.find((g) => g.key === "Alpha Search");
  assert.equal(alpha.metrics.cpa.abs_change, -2); // 8 vs 10
  assert.equal(alpha.metrics.cpa.rel_change, -0.2);
  assert.equal(alpha.sums.conversions.rel_change, 0.25); // 50 vs 40
  const beta = c.groups.find((g) => g.key === "Beta Social");
  assert.equal(beta.metrics.cpa.abs_change, null); // current is n/a
  assert.equal(c.groups.find((g) => g.key === "Gamma Display").metrics.ctr.status, "no_previous");
  assert.equal(d.flags.some((f) => f.code === "unequal_periods"), false); // both Mon-Wed, 3 dates
});

test("report --compare: unequal_periods when date counts differ", () => {
  const d = json(["report", "--input", fx("weekly-current.csv"), "--compare", fx("weekly-previous-short.csv")]);
  assert.ok(d.flags.some((f) => f.code === "unequal_periods"));
});

test("report: partial_period is a warning within 3 days of the as-of date", () => {
  const near = json(["report", "--input", fx("weekly-current.csv"), "--as-of", "2025-03-07"]);
  const f = near.flags.find((x) => x.code === "partial_period");
  assert.equal(f.severity, "warning");
  const far = json(["report", "--input", fx("weekly-current.csv"), "--as-of", "2025-04-01"]);
  assert.equal(far.flags.some((x) => x.code === "partial_period"), false);
});

// mixed-currency.csv: USD spend 150 (100 + 50), clicks 300, conv 15; EUR spend 80, clicks 160, conv 8
test("report: mixed currencies are reported separately and flagged", () => {
  const d = json(["report", "--input", fx("mixed-currency.csv")]);
  assert.ok(d.flags.some((f) => f.code === "mixed_currency"));
  assert.deepEqual(d.current.meta.currencies, ["EUR", "USD"]);
  const u = d.current.currencies.find((c) => c.currency === "USD").total;
  const e = d.current.currencies.find((c) => c.currency === "EUR").total;
  assert.equal(u.sums.spend, 150);
  assert.equal(u.metrics.cpc.value, 0.5);
  assert.equal(e.sums.spend, 80);
  assert.equal(e.metrics.cpc.value, 0.5);
  assert.deepEqual(d.current.meta.unmapped_columns, ["Notes"]);
  assert.equal(d.current.meta.mapped_columns.campaign, "Campaign Name");
});

// business.csv, group campaign: platform conv 50 vs business 28 -> 1.785714; revenue 5000 vs 2800 -> 1.785714
// by channel: google 30/18 = 1.666667, meta 20/10 = 2
test("report: over-claim ratio against business numbers", () => {
  const d = json(["report", "--input", fx("business.csv")]);
  const g = d.current.currencies[0].groups[0];
  assert.equal(g.metrics.over_claim_conversions.value, 1.785714);
  assert.equal(g.metrics.over_claim_revenue.value, 1.785714);
  assert.match(d.definitions.over_claim_conversions, /platform conversions \/ business conversions/);
  const ch = json(["report", "--input", fx("business.csv"), "--group", "channel"]);
  const by = Object.fromEntries(ch.current.currencies[0].groups.map((x) => [x.key, x.metrics.over_claim_conversions.value]));
  assert.deepEqual(by, { google: 1.666667, meta: 2 });
  assert.match(run(["report", "--input", fx("business.csv")]).stdout, /platform-claimed \/ business/i);
});

// invalid-row.csv: row 3 has spend "abc" -> skipped; remaining spend 200, clicks 200, conv 20
test("report: a non-numeric row is skipped and named", () => {
  const d = json(["report", "--input", fx("invalid-row.csv")]);
  assert.equal(d.current.meta.rows_skipped.length, 1);
  assert.equal(d.current.meta.rows_skipped[0].row, 3);
  assert.match(d.current.meta.rows_skipped[0].reason, /non-numeric spend/);
  const t = d.current.currencies[0].total;
  assert.equal(t.sums.spend, 200);
  assert.equal(t.sums.clicks, 200);
  assert.equal(t.metrics.cpa.value, 10);
});

test("report: missing columns make metrics unsupported and name the column", () => {
  const d = json(["report", "--input", "-"], "date,campaign,spend,clicks\n2025-03-03,A,10,5\n");
  const m = d.current.currencies[0].total.metrics;
  assert.equal(m.ctr.status, "unsupported");
  assert.equal(m.ctr.reason, "missing column: impressions");
  assert.equal(m.cpc.value, 2);
  assert.match(m.cpa.reason, /conversions/);
});

// CRLF + BOM + quoted comma, quotes and a newline in a campaign name
test("CSV parser: BOM, CRLF, quoted commas, quotes and newlines", () => {
  const dir = tmp();
  const p = join(dir, "q.csv");
  writeFileSync(p, '﻿date,campaign,spend,clicks\r\n2025-03-03,"Alpha, ""Brand""",10,5\r\n2025-03-04,"Alpha, ""Brand""",20,5\r\n2025-03-04,"Line\nbreak",1,1\r\n');
  const d = json(["report", "--input", p]);
  const groups = d.current.currencies[0].groups;
  const a = groups.find((g) => g.key === 'Alpha, "Brand"');
  assert.equal(a.sums.spend, 30);
  assert.equal(a.metrics.cpc.value, 3); // 30 / 10
  assert.ok(groups.some((g) => g.key === "Line\nbreak"));
  assert.equal(d.current.meta.rows_read, 3);
  assert.equal(d.current.meta.mapped_columns.date, "date"); // BOM did not break the first header
});

test("stdin input works", () => {
  const d = json(["report", "--input", "-"], "date,campaign,spend,clicks\n2025-03-03,A,10,5\n");
  assert.equal(d.current.currencies[0].total.sums.spend, 10);
});

// ---------------------------------------------------------------- errors and safety

test("exit 2 on a missing file, no recognisable columns and bad usage", () => {
  const missing = run(["report", "--input", join(tmp(), "nope.csv")]);
  assert.equal(missing.status, 2);
  assert.match(missing.stderr, /not found/);
  const none = run(["report", "--input", "-"], "foo,bar\n1,2\n");
  assert.equal(none.status, 2);
  assert.match(none.stderr, /no recognisable columns/);
  assert.equal(run(["utm", "--input", "-"], "foo,bar\n1,2\n").status, 2);
  assert.equal(run(["tracking", "--input", "-"], "foo,bar\n1,2\n").status, 2);
  assert.equal(run(["nope"]).status, 2);
  assert.equal(run(["report"]).status, 2);
  assert.equal(run(["report", "--input", fx("weekly-current.csv"), "--group", "x"]).status, 2);
});

test("--help prints usage and exits 0", () => {
  const r = run(["--help"]);
  assert.equal(r.status, 0);
  for (const w of ["report", "utm", "tracking", "bulk-check", "--input", "--json"]) assert.ok(r.stdout.includes(w), w);
});

test("the input file is byte-identical after every command", () => {
  const cases = [
    ["report", "weekly-current.csv"], ["utm", "utm-batch.csv"], ["tracking", "events.csv"], ["bulk-check", "ad-sheet.csv"],
  ];
  for (const [cmd, f] of cases) {
    const before = sha(fx(f));
    const outArgs = cmd === "utm" ? ["--out", join(tmp(), "o.csv")] : [];
    assert.equal(run([cmd, "--input", fx(f), ...outArgs]).status, 0);
    assert.equal(sha(fx(f)), before, cmd);
  }
});

// ---------------------------------------------------------------- utm
// utm-batch.csv data rows (header is row 1): 2 newsletter, 3 old URL with utm_source, 4 duplicate of 2, 5 malformed,
// 6 ftp, 7 email in URL, 8 missing campaign, 9 encoding, 10 phone in utm_content
test("utm: tagged URLs keep query and fragment, replace only supplied utm values", () => {
  const d = json(["utm", "--input", fx("utm-batch.csv")]);
  const by = Object.fromEntries(d.rows.map((r) => [r.row, r]));
  assert.equal(by[2].tagged_url, "https://shop.example.com/sale?ref=abc&color=red&utm_source=newsletter&utm_medium=email&utm_campaign=spring-sale#reviews");
  assert.equal(by[3].tagged_url, "https://shop.example.com/old?utm_source=facebook&x=1&utm_medium=paid-social&utm_campaign=spring-sale");
  assert.ok(by[3].issues.some((i) => i.code === "overwrote_existing"));
  assert.equal(by[9].tagged_url, "https://shop.example.com/p2?utm_source=google&utm_medium=cpc&utm_campaign=summer-%26-co&utm_content=promo-50%25");
  assert.match(d.convention.description, /lower-cased/);
  assert.deepEqual(d.convention.separator, "-");
});

test("utm: per-row issue codes", () => {
  const d = json(["utm", "--input", fx("utm-batch.csv")]);
  const codes = (row) => d.rows.find((r) => r.row === row).issues.map((i) => i.code);
  assert.ok(codes(4).includes("duplicate"));
  assert.equal(d.rows.find((r) => r.row === 4).issues.find((i) => i.code === "duplicate").of_row, 2);
  assert.deepEqual(codes(5), ["malformed_url"]);
  assert.deepEqual(codes(6), ["not_http"]);
  assert.deepEqual(codes(7), ["personal_data"]);
  assert.deepEqual(codes(8), ["missing_required"]);
  assert.deepEqual(codes(9), []);
  assert.deepEqual(codes(10), ["personal_data"]);
  for (const r of [2, 3, 4]) assert.ok(codes(r).includes("inconsistent_case"), `row ${r}`);
  assert.equal(d.rows.find((r) => r.row === 5).tagged_url, "");
  assert.equal(d.summary.by_code.malformed_url, 1);
});

test("utm --separator and --case", () => {
  const d = json(["utm", "--input", "-", "--separator", "_", "--case", "keep"], "url,utm_source,utm_medium,utm_campaign\nhttps://a.example/,Big News,email,Spring Sale\n");
  assert.equal(d.rows[0].tagged_url, "https://a.example/?utm_source=Big_News&utm_medium=email&utm_campaign=Spring_Sale");
});

test("utm --out writes input columns plus tagged_url and issues, escaping formulas", () => {
  const dir = tmp();
  const input = join(dir, "in.csv");
  writeFileSync(input, 'url,utm_source,utm_medium,utm_campaign,note\r\nhttps://a.example/,s,m,c,"=1+1, ok"\r\nhttps://a.example/x,@evil,m,"+cmd",-5x\r\nnope,s,m,c,\tTAB\r\n');
  const out = join(dir, "out.csv");
  const r = run(["utm", "--input", input, "--out", out]);
  assert.equal(r.status, 0, r.stderr);
  const text = readFileSync(out, "utf8");
  const lines = text.trim().split("\r\n");
  assert.equal(lines[0], "url,utm_source,utm_medium,utm_campaign,note,tagged_url,issues");
  assert.ok(lines[1].includes(`"'=1+1, ok"`), lines[1]); // quoted and escaped
  assert.ok(lines[2].includes(",'@evil,"), lines[2]);
  assert.ok(lines[2].includes(",'+cmd,"), lines[2]);
  assert.ok(lines[2].includes(",'-5x,"), lines[2]);
  assert.ok(lines[3].includes("'\tTAB"), lines[3]);
  assert.match(lines[3], /malformed_url/);
  assert.ok(lines[1].includes("https://a.example/?utm_source=s&utm_medium=m&utm_campaign=c"));
});

test("utm --out refuses to overwrite the input", () => {
  const dir = tmp();
  const input = join(dir, "in.csv");
  writeFileSync(input, "url,utm_source,utm_medium,utm_campaign\nhttps://a.example/,s,m,c\n");
  const before = sha(input);
  for (const out of [input, join(dir, ".", "in.csv"), join(dir, "sub", "..", "in.csv")]) {
    const r = run(["utm", "--input", input, "--out", out]);
    assert.equal(r.status, 2);
    assert.match(r.stderr, /overwrite/);
  }
  assert.equal(sha(input), before);
});

// ---------------------------------------------------------------- tracking
// events.csv rows: 2 purchase T100 ga4 7d, 3 purchase T100 meta 28d, 4 "Purchase" ga4, 5 purchase_complete google_ads,
// 6 purchase e1 again (duplicate id) no currency, 7 purchase no transaction id, 8 add_to_cart, 9 purchase no value, 10 page_view
test("tracking: findings without a spec", () => {
  const d = json(["tracking", "--input", fx("events.csv")]);
  const f = Object.fromEntries(d.findings.map((x) => [x.code, x]));
  assert.deepEqual(f.naming_convention.rows, [4]);
  assert.deepEqual(f.name_variants.details.names.map((n) => n.name).sort(), ["Purchase", "purchase", "purchase_complete"]);
  assert.deepEqual(f.duplicate_event_id.rows, [2, 6]);
  assert.deepEqual(f.overlapping_attribution.details.orders, [{ order_id: "T100", sources: ["ga4", "meta"], rows: [2, 3] }]);
  assert.deepEqual(f.missing_id.rows, [7]);
  assert.deepEqual(f.missing_value.rows, [9]);
  assert.deepEqual(f.missing_currency.rows, [6]);
  assert.deepEqual(f.window_mismatch.details.by_source, { ga4: ["7d"], meta: ["28d"], google_ads: ["7d"] });
  assert.equal(f.not_in_spec, undefined);
});

test("tracking --spec: unknown and unseen events, required fields", () => {
  const d = json(["tracking", "--input", fx("events.csv"), "--spec", fx("events-spec.json")]);
  const by = (code) => d.findings.filter((x) => x.code === code);
  assert.deepEqual(by("not_in_spec")[0].rows, [4, 5, 10]);
  assert.deepEqual(by("spec_event_unseen")[0].details.names, ["checkout_started"]);
  const req = Object.fromEntries(by("missing_required_field").map((x) => [x.details.field, x.rows]));
  assert.deepEqual(req, { transaction_id: [7], value: [9], currency: [6] });
});

test("tracking: --window-days changes the expected window", () => {
  const d = json(["tracking", "--input", fx("events.csv"), "--window-days", "28"]);
  assert.equal(d.expected_window_days, 28);
  assert.deepEqual(d.findings.find((x) => x.code === "window_mismatch").rows, [2, 4, 5, 6, 7, 8, 9, 10]);
});

// ---------------------------------------------------------------- bulk-check
// ad-sheet.csv: 2 and 3 identical, 4 headline 48 chars and budget 25 (Brand else 20), 5 bad URL and empty description,
// 6 empty ad_group and creative not in assets.txt, 7 empty creative and status "live", 8 =HYPERLINK headline
const pairs = (d) => d.findings.map((f) => `${f.code}:${f.row}`).sort();
test("bulk-check with a spec", () => {
  const d = json(["bulk-check", "--input", fx("ad-sheet.csv"), "--spec", fx("ad-spec.json")]);
  assert.deepEqual(pairs(d), [
    "conflicting_budget:2", "conflicting_budget:3", "conflicting_budget:4", "conflicting_budget:5", "conflicting_budget:6",
    "duplicate_key:3", "duplicate_row:3", "formula_like_cell:8", "invalid_value:7", "malformed_url:5",
    "missing_creative:6", "missing_creative:7", "missing_field:6", "too_long:4",
  ].sort());
  assert.equal(d.findings.find((f) => f.code === "duplicate_row").of_row, 2);
  assert.equal(d.findings.find((f) => f.code === "too_long").length, 48);
  assert.match(d.platform_compatibility, /^unverified/);
});

test("bulk-check without a spec runs generic checks", () => {
  const r = run(["bulk-check", "--input", fx("ad-sheet.csv")]);
  assert.equal(r.status, 0);
  assert.match(r.stdout, /platform compatibility: unverified \(no spec supplied\)/);
  const d = json(["bulk-check", "--input", fx("ad-sheet.csv")]);
  assert.deepEqual(pairs(d), [
    "conflicting_budget:2", "conflicting_budget:3", "conflicting_budget:4", "conflicting_budget:5", "conflicting_budget:6",
    "duplicate_row:3", "formula_like_cell:8", "malformed_url:5", "missing_field:5", "missing_field:6", "missing_field:7",
  ].sort());
});

test("bulk-check: negative numbers are not formula-like, a missing spec column is reported", () => {
  const d = json(["bulk-check", "--input", "-"], "a,b\n-5,x\n+3.5,y\n=1+1,z\n");
  assert.deepEqual(pairs(d), ["formula_like_cell:4"]);
  const dir = tmp();
  const spec = join(dir, "s.json");
  writeFileSync(spec, JSON.stringify({ required: ["nope"] }));
  const m = json(["bulk-check", "--input", "-", "--spec", spec], "a,b\n1,2\n");
  assert.deepEqual(pairs(m), ["missing_column:null"]);
  writeFileSync(spec, "{not json");
  assert.equal(run(["bulk-check", "--input", fx("ad-sheet.csv"), "--spec", spec]).status, 2);
});

test("utm: personal data blocks the link and is not echoed in the output", () => {
  const r = run(["utm", "--input", fx("utm-batch.csv"), "--json"]);
  assert.equal(r.status, 0);
  const d = JSON.parse(r.stdout);
  const flagged = d.rows.filter((x) => x.issues.some((i) => i.code === "personal_data"));
  assert.ok(flagged.length >= 1);
  for (const x of flagged) {
    assert.equal(x.tagged_url, "");
    assert.equal(x.url, "(withheld: personal data)");
  }
  assert.ok(!r.stdout.includes("@example.com"), "no email address in the JSON output");
  const md = run(["utm", "--input", fx("utm-batch.csv")]);
  assert.ok(!md.stdout.includes("@example.com"), "no email address in the Markdown output");
});

// ---------------------------------------------------------------- review fixes

const UTM_HEAD = "url,utm_source,utm_medium,utm_campaign,utm_content\n";

test("utm: a scheme-less URL with an email appears nowhere in Markdown or JSON output", () => {
  const csv = UTM_HEAD + "shop.example.com/signup?email=jane@example.com,google,cpc,brand,\n";
  for (const extra of [[], ["--json"]]) {
    const r = run(["utm", "--input", "-", ...extra], csv);
    assert.equal(r.status, 0);
    assert.ok(!r.stdout.includes("jane@example.com"), "no email in output");
    assert.ok(!r.stdout.includes("shop.example.com/signup"), "no raw URL in output");
  }
  const d = json(["utm", "--input", "-"], csv);
  const row = d.rows[0];
  assert.deepEqual(row.issues.map((i) => i.code), ["malformed_url", "personal_data"]);
  assert.match(row.issues[0].message, /value withheld \(personal data\)/);
});

test("utm: inconsistent-case emails in utm_content are not printed", () => {
  const csv = UTM_HEAD + "https://a.example/,google,cpc,brand,Jane@Example.com\nhttps://a.example/x,google,cpc,brand,jane@example.com\n";
  for (const extra of [[], ["--json"]]) {
    const r = run(["utm", "--input", "-", ...extra], csv);
    assert.equal(r.status, 0);
    assert.ok(!/jane@example\.com/i.test(r.stdout), "no email in output");
  }
  const d = json(["utm", "--input", "-"], csv);
  assert.ok(d.rows[0].issues.some((i) => i.code === "inconsistent_case" && /value withheld \(personal data\)/.test(i.message)));
});

test("utm --out does not copy a personal URL into the new file", () => {
  const out = join(tmp(), "out.csv");
  const r = run(["utm", "--input", "-", "--out", out], UTM_HEAD + "https://a.example/?email=jane@example.com,google,cpc,brand,\n");
  assert.equal(r.status, 0);
  assert.ok(!readFileSync(out, "utf8").includes("jane@example.com"));
});

test("utm: product ids and numeric utm_id are not phone numbers", () => {
  const csv = "url,utm_source,utm_medium,utm_campaign,utm_id\n"
    + "https://shop.example.com/products/boots?variant=39812345678901,google,cpc,brand,23851234567890123\n"
    + "https://shop.example.com/p/12345678901234,google,cpc,brand2,\n";
  const d = json(["utm", "--input", "-"], csv);
  for (const r of d.rows) {
    assert.ok(r.tagged_url, `row ${r.row} built`);
    assert.ok(!r.issues.some((i) => i.code === "personal_data"), `row ${r.row}`);
  }
});

test("utm: formatted phone numbers in a phone parameter or in utm_content still block", () => {
  const csv = UTM_HEAD
    + "https://a.example/?phone=+1 415 555 0100,google,cpc,brand,\n"
    + "https://a.example/,google,cpc,brand,+44 20 7946 0958\n"
    + "https://a.example/?contact=(415) 555-0100,google,cpc,brand,\n";
  const r = run(["utm", "--input", "-", "--json"], csv);
  const d = JSON.parse(r.stdout);
  for (const row of d.rows) assert.ok(row.issues.some((i) => i.code === "personal_data"), `row ${row.row}`);
  assert.ok(!r.stdout.includes("7946"));
  assert.ok(!r.stdout.includes("555"));
});

test("utm: a bare id column is not utm_id, and Markdown lists the mapped columns", () => {
  const csv = "id,url,utm_source,utm_medium,utm_campaign\n42,https://a.example/,google,cpc,brand\n";
  const d = json(["utm", "--input", "-"], csv);
  assert.equal(d.rows[0].tagged_url, "https://a.example/?utm_source=google&utm_medium=cpc&utm_campaign=brand");
  assert.ok(!d.rows[0].tagged_url.includes("utm_id"));
  assert.deepEqual(d.unmapped_columns, ["id"]);
  const md = run(["utm", "--input", "-"], csv).stdout;
  assert.match(md, /Mapped columns: url <- url, utm_source <- utm_source, utm_medium <- utm_medium, utm_campaign <- utm_campaign/);
});

test("report --compare: same weekdays in a different order are not unequal_periods", () => {
  const head = "date,campaign,spend,impressions,clicks,conversions,revenue\n";
  const week = (days) => head + days.map((d) => `${d},A,10,100,10,1,20`).join("\n") + "\n";
  const cur = join(tmp(), "cur.csv"), prev = join(tmp(), "prev.csv");
  writeFileSync(cur, week(["2026-12-21", "2026-12-22", "2026-12-23", "2026-12-24", "2026-12-25", "2026-12-26", "2026-12-27"]));
  writeFileSync(prev, week(["2026-12-10", "2026-12-11", "2026-12-12", "2026-12-13", "2026-12-14", "2026-12-15", "2026-12-16"]));
  const d = json(["report", "--input", cur, "--compare", prev, "--as-of", "2027-02-01"]);
  assert.ok(!d.flags.some((f) => f.code === "unequal_periods"));
});

test("bulk-check: a malformed spec exits 2 with a clear message", () => {
  const sheet = fx("ad-sheet.csv");
  const cases = {
    '{"unique": "campaign"}': /"unique" must be an array/,
    '{"unique": ["campaign"]}': /"unique" must be an array/,
    '{"required": "campaign"}': /"required" must be an array/,
    '{"allowed_values": {"status": "paused"}}': /"allowed_values" entry for "status"/,
    '{"allowed_values": ["status"]}': /"allowed_values" must be an object/,
    '{"max_length": {"headline": "30"}}': /"max_length"/,
    '{"url_columns": "final_url"}': /"url_columns"/,
    '{"budget": {"column": "daily_budget"}}': /"budget"/,
  };
  for (const [spec, re] of Object.entries(cases)) {
    const f = join(tmp(), "spec.json");
    writeFileSync(f, spec);
    const r = run(["bulk-check", "--input", sheet, "--spec", f]);
    assert.equal(r.status, 2, spec);
    assert.match(r.stderr, re, spec);
    assert.doesNotMatch(r.stderr, /at .*marketing\.mjs/, "no stack trace");
  }
});

test("report: an empty business cell is not reported, not zero, and the row keeps its platform figures", () => {
  // two platforms each claim 90 purchases, the store recorded 71 once for the campaign
  const csv = "date,campaign,channel,spend,impressions,clicks,conversions,revenue,business_conversions,business_revenue\n"
    + "2026-12-01,Spring,meta,100,10000,300,90,4500,,\n"
    + "2026-12-01,Spring,google,120,12000,320,90,4500,71,3550\n";
  const d = json(["report", "--input", "-", "--group", "none", "--as-of", "2027-02-01"], csv);
  const t = usd0(d);
  assert.equal(d.current.meta.rows_used, 2);
  assert.equal(t.sums.spend, 220);
  assert.equal(t.sums.clicks, 620);
  assert.equal(t.sums.conversions, 180);
  assert.equal(t.sums.business_conversions, 71);
  assert.equal(t.metrics.over_claim_conversions.value, 2.535211);
  assert.deepEqual(d.current.meta.rows_without_business, { business_conversions: 1, business_revenue: 1 });
  const md = run(["report", "--input", "-", "--group", "none", "--as-of", "2027-02-01"], csv).stdout;
  assert.match(md, /Rows with no business figure .*business_conversions 1 of 2, business_revenue 1 of 2/);
});

test("report: a scope where no row reports a business figure shows n/a, not zero", () => {
  const csv = "date,campaign,spend,impressions,clicks,conversions,revenue,business_conversions,business_revenue\n"
    + "2026-12-01,A,10,100,10,5,50,,\n"
    + "2026-12-01,B,10,100,10,5,50,4,40\n";
  const d = json(["report", "--input", "-", "--as-of", "2027-02-01"], csv);
  const g = d.current.currencies[0].groups.find((x) => x.key === "A");
  assert.equal(g.sums.business_conversions, null);
  assert.equal(g.metrics.over_claim_conversions.status, "n/a");
  assert.doesNotMatch(JSON.stringify(d), /Infinity|NaN/);
});

function usd0(d) { return d.current.currencies[0].total; }
