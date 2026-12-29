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

// ---------------------------------------------------------------- depth: decompose, economics, pacing, power, ab-test, bulk-diff

test("decompose: a conversion-rate step with flat traffic reads as a tracking-shaped cause, with the shares adding to 100 percent", () => {
  // cpa-break fixtures: prior 14 days spend 7000, clicks 11200, conv 560, business 532 -> CPA 12.5
  // current: spend 7280, clicks 11480, conv 7*41 + 7*16 = 399, business 546 -> CPA 18.245614
  const d = json(["decompose", "--input", fx("cpa-break-current.csv"), "--compare", fx("cpa-break-prior.csv"), "--group", "none"]);
  const t = d.currencies[0].total;
  assert.equal(t.cpa.previous, 12.5);
  assert.equal(t.cpa.current, 18.245614);
  assert.equal(t.dominant, "cvr");
  const shares = t.factors.reduce((s, f) => s + f.share_of_change, 0);
  assert.ok(Math.abs(shares - 1) < 1e-5, `shares ${shares}`);
  const amt = t.factors.reduce((s, f) => s + f.cpa_contribution, 0);
  assert.ok(Math.abs(amt - t.cpa.abs_change) < 1e-4);
  const cvr = t.factors.find((f) => f.factor === "cvr");
  assert.ok(cvr.share_of_change > 0.9);
  assert.equal(d.currencies[0].cvr_step.split_date, "2026-11-23");
  assert.equal(d.currencies[0].cvr_step.cvr_before, 0.05);
  assert.ok(d.flags.some((f) => f.code === "platform_business_divergence"));
  assert.ok(d.flags.some((f) => f.code === "cvr_step_change"));
});

test("decompose: every campaign improves while the total CPA rises (mix shift), flagged as a reversal", () => {
  // prior: Brand 4200 spend 420 conv (CPA 10), Prospecting 2800 spend 70 conv (CPA 40) -> total 7000 / 490 = 14.285714
  // current: Brand 2800 / 294 (9.52381), Prospecting 4200 / 112 (37.5) -> 7000 / 406 = 17.241379
  const d = json(["decompose", "--input", fx("mix-shift-current.csv"), "--compare", fx("mix-shift-prior.csv")]);
  const m = d.currencies[0].mix_rate;
  assert.equal(m.simpsons_paradox, true);
  assert.equal(m.cpa_previous, 14.285714);
  assert.equal(m.cpa_current, 17.241379);
  assert.ok(m.mix_share_of_change > 1 && m.rate_share_of_change < 0);
  assert.ok(Math.abs(m.mix_share_of_change + m.rate_share_of_change - 1) < 1e-5);
  assert.ok(d.flags.some((f) => f.code === "mix_dominates"));
});

test("decompose: needs --compare and never edits an input", () => {
  const r = run(["decompose", "--input", fx("mix-shift-current.csv")]);
  assert.equal(r.status, 2);
  assert.match(r.stderr, /--compare/);
  const before = sha(fx("mix-shift-current.csv"));
  json(["decompose", "--input", fx("mix-shift-current.csv"), "--compare", fx("mix-shift-prior.csv")]);
  assert.equal(sha(fx("mix-shift-current.csv")), before);
});

test("economics: break-even CPA and ROAS from owner inputs and the misleading platform ROAS flag", () => {
  // aov 80, returns 12% -> net 70.4; contribution = 70.4 * (0.55 - 0.08) - 6 = 27.088; break-even ROAS = 80 / 27.088 = 2.953337
  // platform ROAS 3.2 / over-claim 1.4 * incrementality 0.7 = 1.6; per unit spend 1.6 * (27.088 / 80) - 1 = -0.45824
  const d = json(["economics", "--aov", "80", "--gross-margin", "55%", "--variable-cost-pct", "8%", "--variable-cost-per-order", "6", "--return-rate", "12%", "--platform-roas", "3.2", "--over-claim", "1.4", "--incrementality", "70%", "--spend", "10000"]);
  assert.equal(d.contribution.contribution_before_ads_per_order, 27.088);
  assert.equal(d.break_even.cpa, 27.088);
  assert.equal(d.break_even.roas, 2.953337);
  assert.equal(d.platform.adjusted_roas, 1.6);
  assert.equal(d.platform.contribution_per_unit_spend_adjusted, -0.45824);
  assert.equal(d.platform.contribution_after_ads_adjusted, -4582.4);
  assert.ok(d.platform.contribution_per_unit_spend_platform_view > 0);
  assert.ok(d.flags.some((f) => f.code === "platform_roas_misleading"));
});

test("economics: with no over-claim or incrementality given the notes say the figure is the optimistic case", () => {
  const d = json(["economics", "--aov", "100", "--gross-margin", "0.5", "--platform-roas", "3"]);
  assert.equal(d.break_even.roas, 2);
  assert.equal(d.flags.length, 0);
  assert.equal(d.notes.filter((n) => /optimistic/.test(n)).length, 2);
});

test("economics: LTV, CAC and payback plus a loss-making unit", () => {
  // contribution 40 on aov 100; CAC 5000 / 100 = 50; ltv 120 -> 2.4; payback 50 / 10 = 5 months
  const d = json(["economics", "--aov", "100", "--gross-margin", "40%", "--spend", "5000", "--new-customers", "100", "--ltv", "120", "--monthly-contribution", "10"]);
  assert.equal(d.unit.cac, 50);
  assert.equal(d.unit.ltv_to_cac, 2.4);
  assert.equal(d.unit.payback_months, 5);
  const bad = json(["economics", "--aov", "100", "--gross-margin", "10%", "--variable-cost-per-order", "15"]);
  assert.equal(bad.break_even.status, "n/a");
  assert.ok(bad.flags.some((f) => f.code === "no_contribution"));
});

test("economics: refuses an ambiguous margin and a missing margin, never assumes one", () => {
  const a = run(["economics", "--aov", "100", "--gross-margin", "55"]);
  assert.equal(a.status, 2);
  assert.match(a.stderr, /fraction between 0 and 1 or a percent/);
  const b = run(["economics", "--aov", "100"]);
  assert.equal(b.status, 2);
  assert.match(b.stderr, /--gross-margin is required/);
  const c = run(["economics", "--aov", "100", "--gross-margin", "50%", "--ltv", "5", "--ltv-revenue", "9"]);
  assert.equal(c.status, 2);
});

test("pacing: straight line, required daily and the projection from the recent run rate", () => {
  // budget 30000 over 30 days, 12 elapsed, spent 14400: expected 12000, ratio 1.2, required (30000-14400)/18 = 866.666667
  // recent 1200,1250,1300 averages 1250; projected 14400 + 1250 * 18 = 36900
  const d = json(["pacing", "--budget", "30000", "--days-total", "30", "--days-elapsed", "12", "--spend-to-date", "14400", "--recent", "1200,1250,1300"]);
  assert.equal(d.expected_to_date, 12000);
  assert.equal(d.pace_ratio, 1.2);
  assert.equal(d.required_daily, 866.666667);
  assert.equal(d.projected_at_average, 36000);
  assert.equal(d.projected_at_recent, 36900);
  assert.equal(d.status, "over_pacing");
  const on = json(["pacing", "--budget", "3000", "--days-total", "30", "--days-elapsed", "15", "--spend-to-date", "1500"]);
  assert.equal(on.status, "on_pace");
  const under = json(["pacing", "--budget", "3000", "--days-total", "30", "--days-elapsed", "10", "--spend-to-date", "500"]);
  assert.equal(under.status, "under_pacing");
  assert.equal(run(["pacing", "--budget", "100", "--days-total", "10", "--days-elapsed", "11", "--spend-to-date", "5"]).status, 2);
});

test("power: sample size per arm matches the hand calculation and duration follows traffic", () => {
  // p1 0.03, p2 0.033, alpha 0.05, power 0.8 -> 53211 per arm (hand: 0.692024^2 / 0.003^2 = 53210.8)
  const d = json(["power", "--baseline", "3%", "--mde-relative", "10%", "--daily-visitors", "2000"]);
  assert.equal(d.n_per_arm, 53211);
  assert.equal(d.n_total, 106422);
  assert.equal(d.days_needed, 54);
  assert.equal(d.full_weeks, 8);
  // four comparisons use alpha 0.0125 and need more visitors
  const four = json(["power", "--baseline", "3%", "--mde-relative", "10%", "--comparisons", "4"]);
  assert.ok(four.n_per_arm > d.n_per_arm);
  assert.equal(four.alpha_after_bonferroni, 0.0125);
});

test("power: the detectable lift for a given sample round-trips with the sample size", () => {
  const d = json(["power", "--baseline", "3%", "--n-per-arm", "5000"]);
  const back = json(["power", "--baseline", "3%", "--mde-absolute", String(d.mde.absolute)]);
  assert.ok(Math.abs(back.n_per_arm - 5000) <= 2, `got ${back.n_per_arm}`);
  assert.equal(run(["power", "--baseline", "3%"]).status, 2);
  assert.equal(run(["power", "--baseline", "3%", "--mde-relative", "10%", "--mde-absolute", "1%"]).status, 2);
});

test("ab-test: z, p and interval match the hand calculation for a single planned look", () => {
  // 120/4000 vs 154/4000: pooled 0.03425, se0 0.0040671, z = 0.0085 / 0.0040671 = 2.0900, p = 0.0366
  const d = json(["ab-test", "--control-n", "4000", "--control-conversions", "120", "--treatment-n", "4000", "--treatment-conversions", "154", "--planned-n-per-arm", "4000"]);
  assert.ok(Math.abs(d.z - 2.09) < 0.001, String(d.z));
  assert.ok(Math.abs(d.p_value - 0.0366) < 0.0005, String(d.p_value));
  assert.equal(d.verdict, "significant");
  assert.equal(d.flags.length, 0);
  assert.ok(d.ci_abs[0] > 0 && d.ci_abs[1] < 0.02);
});

test("ab-test: the same numbers read five times and stopped early are not a win", () => {
  const d = json(["ab-test", "--control-n", "4000", "--control-conversions", "120", "--treatment-n", "4000", "--treatment-conversions", "154", "--looks", "5", "--planned-n-per-arm", "20000", "--days", "4"]);
  assert.equal(d.verdict, "keep_running");
  assert.ok(d.p_value < 0.05);
  assert.equal(d.peeking.approx_false_positive_rate_if_each_look_used_alpha_0_05, 0.142);
  assert.ok(d.threshold < 0.02);
  const codes = d.flags.map((f) => f.code);
  for (const c of ["peeked", "below_planned_sample", "short_duration"]) assert.ok(codes.includes(c), c);
});

test("ab-test: a sample ratio mismatch blocks the read and a small split difference does not", () => {
  // 5000 vs 4600 against 50/50: chi-square = 2 * 200^2 / 4800 = 16.667
  const bad = json(["ab-test", "--control-n", "5000", "--control-conversions", "150", "--treatment-n", "4600", "--treatment-conversions", "200"]);
  assert.equal(bad.verdict, "do_not_read");
  assert.equal(bad.srm.chi_square, 16.666667);
  assert.ok(bad.flags.some((f) => f.code === "sample_ratio_mismatch"));
  const fine = json(["ab-test", "--control-n", "5000", "--control-conversions", "150", "--treatment-n", "4950", "--treatment-conversions", "151"]);
  assert.ok(!fine.flags.some((f) => f.code === "sample_ratio_mismatch"));
  assert.equal(fine.verdict, "not_significant");
  assert.ok(fine.detectable_at_this_size.relative > 0.1);
});

test("ab-test: several comparisons tighten the bar and a degraded guardrail is flagged", () => {
  const args = ["ab-test", "--control-n", "10000", "--control-conversions", "300", "--treatment-n", "10000", "--treatment-conversions", "360"];
  const one = json(args);
  assert.ok(one.p_value < 0.05 && one.verdict === "significant");
  const many = json([...args, "--comparisons", "5"]);
  assert.equal(many.alpha_per_comparison, 0.01);
  assert.equal(many.verdict, "not_significant");
  const g = json([...args, "--guardrail-control", "100", "--guardrail-treatment", "130"]);
  assert.ok(g.flags.some((f) => f.code === "guardrail_degraded"));
  assert.equal(run([...args, "--guardrail-control", "100"]).status, 2);
  assert.equal(run(["ab-test", "--control-n", "10", "--control-conversions", "11", "--treatment-n", "10", "--treatment-conversions", "1"]).status, 2);
});

test("bulk-diff: lists adds, removes and changed cells and flags the 10x budget, the bid strategy, the status and the URL", () => {
  const d = json(["bulk-diff", "--input", fx("sheet-new.csv"), "--compare", fx("sheet-old.csv"), "--key", "campaign,ad_group"]);
  assert.equal(d.summary.adds, 1);
  assert.equal(d.summary.removes, 1);
  assert.equal(d.summary.changed, 3);
  const codes = d.flags.map((f) => f.code);
  for (const c of ["large_budget_change", "learning_reset_risk", "bid_change", "status_change", "url_change", "rows_removed", "large_change_set"]) assert.ok(codes.includes(c), c);
  const big = d.flags.find((f) => f.code === "large_budget_change");
  assert.equal(big.row, 2);
  assert.ok(!d.flags.some((f) => f.code === "large_budget_change" && f.row === 3), "a 10 percent budget move is under the limit");
});

test("bulk-diff: an unchanged sheet has an empty change set and a missing key is a usage error", () => {
  const d = json(["bulk-diff", "--input", fx("sheet-old.csv"), "--compare", fx("sheet-old.csv"), "--key", "campaign,ad_group"]);
  assert.equal(d.summary.changed + d.summary.adds + d.summary.removes, 0);
  assert.equal(d.flags.length, 0);
  assert.equal(run(["bulk-diff", "--input", fx("sheet-old.csv"), "--compare", fx("sheet-old.csv"), "--key", "nope"]).status, 2);
  assert.equal(run(["bulk-diff", "--input", fx("sheet-old.csv"), "--compare", fx("sheet-old.csv")]).status, 2);
});

// ---------------------------------------------------------------- depth review fixes

function csv(rows) { const p = join(tmp(), "f.csv"); writeFileSync(p, rows.join("\n") + "\n"); return p; }
function daily(conv, { start = 1, business = (c) => c, extra = "" } = {}) {
  return [
    "date,campaign,spend,impressions,clicks,conversions,business_conversions,currency",
    ...conv.map((c, i) => `2026-11-${String(start + i).padStart(2, "0")},Search,200,10000,200,${c},${business(c, i) ?? ""},USD`),
    ...(extra ? [extra] : []),
  ];
}

test("economics eval fixture: the owner inputs agree with each other and contribution after ads is negative", () => {
  const scaffold = readFileSync(join(ROOT, "plugins", "pro-marketing", "evals", "unit-economics-roas-above-breakeven-fires", "scaffold.sh"), "utf8");
  const num = (label) => Number(new RegExp(`${label}[^\\n]*?: ([\\d,.]+)`).exec(scaffold)[1].replace(/,/g, ""));
  const aov = num("Average order value"), spend = num("Spend"), purchases = num("Platform purchases"), orders = num("Store orders");
  const roas = Number(/Platform ROAS: ([\d.]+)/.exec(scaffold)[1]);
  // platform revenue / platform purchases must equal the order value, or the inputs contradict each other
  assert.equal(roas * spend / purchases, aov);
  const d = json(["economics", "--aov", String(aov), "--gross-margin", "60%", "--variable-cost-pct", "3%", "--variable-cost-per-order", "7", "--return-rate", "15%", "--platform-roas", String(roas), "--over-claim", String(purchases / orders), "--spend", String(spend)]);
  // net 85, contribution 85 * 0.57 - 7 = 41.45, break-even ROAS 100 / 41.45 = 2.412545, adjusted ROAS 3.4 / 1.6 = 2.125
  assert.equal(d.contribution.contribution_before_ads_per_order, 41.45);
  assert.equal(d.break_even.roas, 2.412545);
  assert.equal(d.platform.adjusted_roas, 2.125);
  assert.equal(d.platform.contribution_after_ads_adjusted, -4767.5);
  // the same figure from the business side: 850 orders * 41.45 - 40000
  assert.equal(orders * d.contribution.contribution_before_ads_per_order - spend, -4767.5);
});

test("economics: a margin of safety inside the band is flagged as break-even and the band is a flag", () => {
  const base = ["economics", "--aov", "100", "--gross-margin", "50%", "--platform-roas", "2.05"];
  const d = json(base);
  assert.equal(d.platform.margin_of_safety_adjusted, 0.025);
  assert.ok(d.flags.some((f) => f.code === "near_break_even"));
  assert.match(d.flags.find((f) => f.code === "near_break_even").message, /working default/);
  assert.ok(!json([...base, "--break-even-band", "2%"]).flags.some((f) => f.code === "near_break_even"));
  assert.ok(!json(["economics", "--aov", "100", "--gross-margin", "50%", "--platform-roas", "3"]).flags.some((f) => f.code === "near_break_even"));
});

test("bulk-diff: keys and cells are compared as written and a key that differs by whitespace or case is its own issue", () => {
  const head = "campaign,ad_group,final_url";
  const oldS = csv([head, "Spring,Boots,https://a.example/x", "Summer,Hats,https://a.example/h", "Autumn,Coats,https://a.example/c", "Winter,Gloves,https://a.example/g"]);
  const newS = csv([head, "Spring,Boots ,https://a.example/x", "SUMMER,Hats,https://a.example/h", "Autumn,Coats ,https://a.example/c", "Winter,Gloves,https://a.example/g"]);
  const d = json(["bulk-diff", "--input", newS, "--compare", oldS, "--key", "campaign,ad_group"]);
  // the non-breaking space and the case change are different keys: added plus missing, never matched
  assert.equal(d.summary.adds, 3);
  assert.equal(d.summary.removes, 3);
  assert.equal(d.summary.unchanged, 1);
  const k = d.flags.filter((f) => f.code === "key_whitespace_or_case");
  assert.equal(k.length, 3);
  assert.ok(k.every((f) => f.severity === "issue"));
  assert.ok(k.some((f) => f.message.includes("\\u00a0")), "the non-breaking space is shown, not hidden");
  assert.ok(k.some((f) => /SUMMER/.test(f.message) && /Summer/.test(f.message)));
  // a cell that differs only by a trailing space is a change, not an unchanged row
  const cellOld = csv([head, "Spring,Boots,https://a.example/x"]);
  const cellNew = csv([head, "Spring,Boots,https://a.example/x "]);
  const c = json(["bulk-diff", "--input", cellNew, "--compare", cellOld, "--key", "campaign,ad_group"]);
  assert.equal(c.summary.changed, 1);
  assert.equal(c.changes[0].columns[0].whitespace_only, true);
  assert.ok(c.flags.some((f) => f.code === "url_change"));
  assert.ok(!c.flags.some((f) => f.code === "key_whitespace_or_case"));
  // two keys in one sheet that differ only by case
  const dup = json(["bulk-diff", "--input", csv([head, "Spring,Boots,u", "spring,Boots,u"]), "--compare", csv([head, "Spring,Boots,u"]), "--key", "campaign,ad_group"]);
  assert.ok(dup.flags.some((f) => f.code === "key_whitespace_or_case"));
});

test("bulk-diff: only numeric budget columns can be unreadable and criterion type, tracking template and budget type changes are flagged", () => {
  const head = "campaign,daily_budget,budget_type,budget_name,criterion_type,tracking_template";
  const oldS = csv([head, "A,50,standard,Main,Keyword,{lpurl}?a=1", "B,50,standard,Main,Keyword,{lpurl}?a=1"]);
  const newS = csv([head, "A,50,shared,Renamed,Negative Keyword,{lpurl}?a=2", "B,n/a,standard,Main,Keyword,{lpurl}?a=1"]);
  const d = json(["bulk-diff", "--input", newS, "--compare", oldS, "--key", "campaign"]);
  const unreadable = d.flags.filter((f) => f.code === "budget_unreadable");
  assert.equal(unreadable.length, 1);
  assert.equal(unreadable[0].column, "daily_budget");
  const codes = d.flags.map((f) => f.code);
  for (const c of ["budget_type_change", "criterion_type_change", "tracking_template_change"]) assert.ok(codes.includes(c), c);
  assert.ok(!d.flags.some((f) => f.code === "budget_unreadable" && f.row === 2));
});

test("bulk-diff: the learning-reset share is a documented flag with a working default of 20 percent", () => {
  const head = "campaign,daily_budget";
  const args = ["bulk-diff", "--input", csv([head, "A,130"]), "--compare", csv([head, "A,100"]), "--key", "campaign"];
  const d = json(args);
  assert.equal(d.thresholds.learning_reset_change, 0.2);
  const flag = d.flags.find((f) => f.code === "learning_reset_risk");
  assert.match(flag.message, /working default/);
  assert.match(flag.message, /not a platform rule/);
  assert.ok(!json([...args, "--learning-reset-change", "40%"]).flags.some((f) => f.code === "learning_reset_risk"));
  assert.ok(!json(["bulk-diff", "--input", csv([head, "A,115"]), "--compare", csv([head, "A,100"]), "--key", "campaign"]).flags.some((f) => f.code === "learning_reset_risk"));
});

test("bulk-diff: the rows_removed message has no clause comma", () => {
  const d = json(["bulk-diff", "--input", fx("sheet-new.csv"), "--compare", fx("sheet-old.csv"), "--key", "campaign,ad_group"]);
  assert.doesNotMatch(d.flags.find((f) => f.code === "rows_removed").message, /, but|, and|, so/);
});

test("decompose: 14 days of 200 clicks with 3 to 7 conversions a day is noise and no step is flagged", () => {
  const conv = [7, 6, 6, 4, 3, 4, 5, 3, 4, 4, 3, 4, 4, 3];
  const cur = csv(daily(conv, { start: 15 })), prev = csv(daily(conv, { start: 1 }));
  const d = json(["decompose", "--input", cur, "--compare", prev, "--group", "none"]);
  const e = d.currencies[0];
  assert.ok(!d.flags.some((f) => f.code === "cvr_step_change"));
  assert.equal(e.cvr_step, undefined);
  assert.equal(e.cvr_step_check.status, "not_significant");
  assert.equal(e.cvr_step_check.min_conversions_per_side, 30);
  // only the split after day 6 leaves 30 conversions on both sides
  assert.equal(e.cvr_step_check.splits_searched, 1);
  assert.ok(e.cvr_step_check.best_p_value > 0.05);
  // with the minimum lifted to 1 every split is tried and the Bonferroni bar (0.05 / 9) still holds the line
  const loose = json(["decompose", "--input", cur, "--compare", prev, "--group", "none", "--min-step-conversions", "1"]);
  assert.equal(loose.currencies[0].cvr_step_check.splits_searched, 9);
  assert.ok(!loose.flags.some((f) => f.code === "cvr_step_change"));
  assert.ok(loose.currencies[0].cvr_step_check.best_p_value > loose.currencies[0].cvr_step_check.alpha_corrected);
});

test("decompose: the cpa-break step is still flagged, with its test statistics and the number of splits tried", () => {
  const d = json(["decompose", "--input", fx("cpa-break-current.csv"), "--compare", fx("cpa-break-prior.csv"), "--group", "none"]);
  const s = d.currencies[0].cvr_step;
  assert.equal(s.split_date, "2026-11-23");
  assert.equal(s.splits_searched, 9);
  assert.ok(s.p_value < s.alpha_corrected);
  assert.ok(d.flags.some((f) => f.code === "cvr_step_change"));
  assert.equal(d.currencies[0].cvr_step_check.status, "significant");
});

test("decompose: too few conversions on a side means the step is not tested", () => {
  const few = [2, 1, 2, 1, 2, 1, 2, 1, 2, 1, 2, 1, 0, 0];
  const d = json(["decompose", "--input", csv(daily(few, { start: 15 })), "--compare", csv(daily(few, { start: 1 })), "--group", "none"]);
  assert.equal(d.currencies[0].cvr_step_check.status, "not_tested");
  assert.ok(!d.flags.some((f) => f.code === "cvr_step_change"));
});

test("decompose: warnings, skipped rows and rows without a business count are carried through", () => {
  // no campaign column in either file, so the default --group campaign cannot be honoured
  const noCampaign = (rows) => rows.map((r) => r.split(",").filter((_, i) => i !== 1).join(","));
  const cur = csv(noCampaign(daily([40, 41, 40, 41, 40, 41, 40], { start: 15, extra: "2026-11-22,Search,,10000,200,40,40,USD" })));
  const prev = csv(noCampaign(daily([40, 41, 40, 41, 40, 41, 40], { start: 1, business: (c, i) => (i < 3 ? c : null) })));
  const d = json(["decompose", "--input", cur, "--compare", prev]);
  assert.ok(d.warnings.some((w) => /^current period: group column "campaign" not found/.test(w)));
  assert.ok(d.warnings.some((w) => /^previous period: group column "campaign" not found/.test(w)));
  assert.equal(d.meta.rows.current.skipped.length, 1);
  assert.match(d.meta.rows.current.skipped[0].reason, /empty spend/);
  assert.equal(d.meta.rows.previous.without_business.business_conversions, 4);
  const f = d.flags.find((x) => x.code === "rows_skipped");
  assert.equal(f.severity, "issue");
  assert.match(f.message, /1 rows skipped in the current period and 0 in the previous/);
  assert.equal(d.currencies[0].mix_rate, undefined, "no group column in either file so no mix split");
});

test("decompose: platform against business counts uses only the days that report a business count and says how many", () => {
  // current: business reported on days 1-7 only (equal to platform), platform conversions on days 8-14 are lower and unreported
  const cur = csv(daily([40, 40, 40, 40, 40, 40, 40, 20, 20, 20, 20, 20, 20, 20], { start: 15, business: (c, i) => (i < 7 ? c : null) }));
  const prev = csv(daily([40, 40, 40, 40, 40, 40, 40, 40, 40, 40, 40, 40, 40, 40], { start: 1 }));
  const d = json(["decompose", "--input", cur, "--compare", prev, "--group", "none"]);
  const t = d.currencies[0].tracking_check;
  assert.equal(t.over_claim.previous, 1);
  assert.equal(t.over_claim.current, 1);
  assert.deepEqual(t.days_used, { previous: 14, current: 7 });
  assert.deepEqual(t.days_in_period, { previous: 14, current: 14 });
  assert.ok(!d.flags.some((f) => f.code === "platform_business_divergence"), "unreported days do not read as zero orders");
  assert.ok(d.flags.some((f) => f.code === "business_counts_partial"));
  // a real divergence over the reported days is still found and names the days used
  const cur2 = csv(daily([40, 40, 40, 40, 40, 40, 40], { start: 15, business: (c) => 20 }));
  const prev2 = csv(daily([40, 40, 40, 40, 40, 40, 40], { start: 1 }));
  const d2 = json(["decompose", "--input", cur2, "--compare", prev2, "--group", "none"]);
  const div = d2.flags.find((f) => f.code === "platform_business_divergence");
  assert.ok(div);
  assert.match(div.message, /7 previous, 7 current/);
});

test("ab-test: the interval uses the same adjusted alpha as the verdict", () => {
  const args = ["ab-test", "--control-n", "4000", "--control-conversions", "120", "--treatment-n", "4000", "--treatment-conversions", "154"];
  const one = json(args);
  const three = json([...args, "--comparisons", "3"]);
  assert.equal(one.ci_level, 0.95);
  assert.equal(three.threshold, 0.016667);
  assert.equal(three.ci_level, 0.983333);
  assert.ok(three.ci_abs[0] < one.ci_abs[0] && three.ci_abs[1] > one.ci_abs[1], "a stricter bar gives a wider interval");
  // z for 0.016667 two-sided is 2.394; half width = z * se1, se1 = sqrt(.03*.97/4000 + .0385*.9615/4000) = 0.0040
  const se = Math.sqrt(0.03 * 0.97 / 4000 + 0.0385 * 0.9615 / 4000);
  assert.ok(Math.abs((three.ci_abs[1] - three.ci_abs[0]) / 2 - 2.3939 * se) < 2e-4);
  assert.equal(three.verdict, "not_significant");
  assert.ok(three.ci_abs[0] < 0, "the not significant verdict and an interval that spans zero agree");
  // looks use the adjusted bar too
  const peeked = json([...args, "--looks", "5", "--planned-n-per-arm", "4000"]);
  assert.equal(peeked.ci_level, round6(1 - peeked.threshold));
});

test("ab-test: guardrail counts above the visitors in their arm are an error", () => {
  const base = ["ab-test", "--control-n", "1000", "--control-conversions", "30", "--treatment-n", "1000", "--treatment-conversions", "40"];
  const bad = run([...base, "--guardrail-control", "1001", "--guardrail-treatment", "10"]);
  assert.equal(bad.status, 2);
  assert.match(bad.stderr, /guardrail counts cannot exceed visitors/);
  assert.equal(run([...base, "--guardrail-control", "10", "--guardrail-treatment", "1200"]).status, 2);
  assert.equal(run([...base, "--guardrail-control", "1000", "--guardrail-treatment", "1000"]).status, 0);
});

function round6(n) { return Math.round(n * 1e6) / 1e6; }

// ---------------------------------------------------------------- currency: never one total across currencies

const rep = (lines, extra = []) => json(["report", "--input", "-", ...extra], lines.join("\n") + "\n");
const repMd = (lines, extra = []) => { const r = run(["report", "--input", "-", ...extra], lines.join("\n") + "\n"); assert.equal(r.status, 0, r.stderr); return r.stdout; };
const bucket = (d, label) => d.current.currencies.find((c) => c.currency === label);
const codesOf = (d) => d.flags.map((f) => f.code);
const SYMBOL_ONLY = "$ (symbol only)";

test("currency: $100 and EUR 100 with no currency column are never summed into 200, in JSON or Markdown", () => {
  const lines = ["campaign,spend", "A,$100", "B,€100"];
  const d = rep(lines, ["--group", "none"]);
  // each currency keeps its own subtotal and the raw cells stay as evidence
  assert.deepEqual(d.current.currencies.map((c) => c.currency).sort(), ["EUR", SYMBOL_ONLY].sort());
  assert.equal(bucket(d, "EUR").total.sums.spend, 100);
  assert.equal(bucket(d, SYMBOL_ONLY).total.sums.spend, 100);
  assert.deepEqual(bucket(d, SYMBOL_ONLY).evidence.raw_samples.spend, ["$100"]);
  assert.deepEqual(bucket(d, "EUR").evidence.raw_samples.spend, ["€100"]);
  // the symbol is not guessed into an ISO code; the euro sign names one currency
  assert.equal(bucket(d, SYMBOL_ONLY).basis, "symbol_only");
  assert.equal(bucket(d, "EUR").basis, "iso");
  // no grand total, with the reason and the remedy
  assert.equal(d.current.money.grand_total.status, "withheld");
  assert.equal(d.current.money.grand_total.spend, undefined);
  assert.match(d.current.money.grand_total.reason, /more than one currency/);
  assert.match(d.current.money.grand_total.remedy, /currency column/);
  assert.match(d.current.money.grand_total.remedy, /rate source and date/);
  assert.ok(codesOf(d).includes("mixed_currency"));
  assert.ok(codesOf(d).includes("ambiguous_currency_symbol"));
  const text = JSON.stringify(d);
  assert.doesNotMatch(text, /"spend": 200\b/, "no bucket or total holds 200");
  assert.doesNotMatch(text, /"(USD|CAD|AUD)"/, "a dollar sign is never turned into an ISO code");
  const md = repMd(lines, ["--group", "none"]);
  assert.match(md, /Grand total: withheld/);
  assert.match(md, /add a currency column/i);
  assert.doesNotMatch(md, /\b200(\.00)?\b/);
  assert.match(md, /\$100/, "the raw value shows as evidence");
  assert.match(md, /€100/);
});

test("currency: the same split holds with the default campaign grouping", () => {
  const d = rep(["campaign,spend", "A,$100", "B,€100"]);
  assert.equal(d.current.money.grand_total.status, "withheld");
  assert.doesNotMatch(JSON.stringify(d), /"spend": 200\b/);
});

test("currency: ISO codes written in the values split by code and are not ambiguous", () => {
  const d = rep(["campaign,spend", "A,USD 100", "B,EUR 100", "C,100 usd"], ["--group", "none"]);
  assert.equal(bucket(d, "USD").total.sums.spend, 200); // USD 100 and 100 usd are one currency
  assert.equal(bucket(d, "EUR").total.sums.spend, 100);
  assert.equal(d.current.money.grand_total.status, "withheld");
  assert.ok(!codesOf(d).includes("ambiguous_currency_symbol"));
  assert.ok(codesOf(d).includes("mixed_currency"));
});

test("currency: a symbol alone is never mapped to an ISO code for $, yen, pound or kr", () => {
  for (const [sym, raw] of [["$", "$100"], ["¥", "¥100"], ["£", "£100"], ["kr", "100 kr"]]) {
    const d = rep(["campaign,spend", `A,${raw}`], ["--group", "none"]);
    const c = d.current.currencies[0];
    assert.equal(c.basis, "symbol_only", sym);
    assert.equal(c.currency, `${sym} (symbol only)`, sym);
    assert.ok(codesOf(d).includes("ambiguous_currency_symbol"), sym);
  }
});

test("currency: one ambiguous symbol used everywhere still totals, labelled symbol only, with a warning and no ISO guess", () => {
  const d = rep(["campaign,spend", "A,$100", "B,$100"], ["--group", "none"]);
  assert.equal(bucket(d, SYMBOL_ONLY).total.sums.spend, 200);
  assert.equal(d.current.money.grand_total.status, "ok");
  assert.equal(d.current.money.grand_total.currency, null);
  assert.equal(d.current.money.grand_total.label, SYMBOL_ONLY);
  assert.equal(d.current.money.grand_total.spend, 200);
  const w = d.flags.find((f) => f.code === "ambiguous_currency_symbol");
  assert.equal(w.severity, "warning");
  assert.match(w.message, /not mapped to an ISO code/);
  assert.ok(!codesOf(d).includes("mixed_currency"));
});

test("currency: a symbol that disagrees with an explicit ISO column is a conflict, the row stays out of every total and the total is withheld", () => {
  const lines = ["campaign,spend,currency", "A,€100,USD", "B,$50,USD", "C,$25,CAD"];
  const d = rep(lines, ["--group", "none"]);
  assert.equal(d.current.meta.rows_skipped.length, 1);
  assert.match(d.current.meta.rows_skipped[0].reason, /currency conflict/);
  assert.match(d.current.meta.rows_skipped[0].reason, /€100/);
  const f = d.flags.find((x) => x.code === "currency_conflict");
  assert.equal(f.severity, "issue");
  assert.deepEqual(f.rows, [2]);
  assert.equal(bucket(d, "USD").total.sums.spend, 50, "$50 under USD is consistent and the conflicting €100 is not in it");
  assert.equal(bucket(d, "CAD").total.sums.spend, 25);
  assert.equal(d.current.money.grand_total.status, "withheld");
  assert.match(repMd(lines, ["--group", "none"]), /currency_conflict/);
  // a code in the value that disagrees with the column conflicts too
  const e = rep(["campaign,spend,currency", "A,EUR 100,USD"]);
  assert.ok(codesOf(e).includes("currency_conflict"));
  // $ is compatible with every dollar code, so a column of CAD with $ values is not a conflict
  const ok = rep(["campaign,spend,currency", "A,$100,CAD"]);
  assert.ok(!codesOf(ok).includes("currency_conflict"));
  assert.equal(bucket(ok, "CAD").total.sums.spend, 100);
});

test("currency: values with no symbol and no currency column total as one unknown currency with a warning", () => {
  const d = rep(["campaign,spend", "A,100", "B,100"], ["--group", "none"]);
  const c = d.current.currencies[0];
  assert.equal(c.currency, "(unspecified)");
  assert.equal(c.basis, "unstated");
  assert.equal(c.total.sums.spend, 200);
  assert.equal(d.current.money.grand_total.status, "ok");
  assert.equal(d.current.money.grand_total.label, "unknown currency");
  assert.equal(d.current.money.grand_total.currency, null);
  const w = d.flags.find((f) => f.code === "currency_unstated");
  assert.equal(w.severity, "warning");
  assert.match(w.message, /currency/);
  assert.match(repMd(["campaign,spend", "A,100", "B,100"], ["--group", "none"]), /unknown currency/);
});

test("currency: unmarked and marked rows never merge", () => {
  const d = rep(["campaign,spend", "A,100", "B,$100"], ["--group", "none"]);
  assert.equal(d.current.currencies.length, 2);
  assert.equal(d.current.money.grand_total.status, "withheld");
  assert.doesNotMatch(JSON.stringify(d), /"spend": 200\b/);
});

test("currency: spend and revenue in different currencies give no ROAS or other cross-currency ratio", () => {
  const lines = ["campaign,spend,revenue", "A,USD 100,EUR 500", "B,USD 100,USD 300"];
  const d = rep(lines, ["--group", "none"]);
  const mixed = d.current.currencies.find((c) => c.basis === "mixed_columns");
  assert.ok(mixed, "the row with two currencies sits in its own bucket");
  assert.equal(mixed.total.sums.spend, 100);
  assert.equal(mixed.total.sums.revenue, 500);
  assert.equal(mixed.total.metrics.roas.value, null);
  assert.equal(mixed.total.metrics.roas.status, "n/a");
  assert.match(mixed.total.metrics.roas.reason, /different currencies/);
  assert.deepEqual(mixed.money_labels, { spend: "USD", revenue: "EUR" });
  const usdB = bucket(d, "USD");
  assert.equal(usdB.total.metrics.roas.value, 3, "a same-currency row keeps its ROAS");
  assert.equal(d.current.money.grand_total.status, "withheld");
  assert.ok(codesOf(d).includes("spend_revenue_currency_mismatch"));
  const md = repMd(lines, ["--group", "none"]);
  assert.match(md, /ROAS n\/a \([^)]*different currencies/);
  // symbols that name different currencies also split spend from revenue
  const s = rep(["campaign,spend,revenue", "A,$100,€500"], ["--group", "none"]);
  assert.equal(s.current.currencies[0].total.metrics.roas.value, null);
  // an unmarked cell takes the currency of the marked cell in its row
  const inherit = rep(["campaign,spend,revenue", "A,USD 100,300"], ["--group", "none"]);
  assert.equal(inherit.current.currencies[0].currency, "USD");
  assert.equal(inherit.current.currencies[0].total.metrics.roas.value, 3);
});

test("currency: a legitimate single-currency report still totals normally and raises no currency flag", () => {
  const d = json(["report", "--input", fx("weekly-current.csv"), "--as-of", "2025-04-01"]);
  assert.equal(d.current.money.grand_total.status, "ok");
  assert.equal(d.current.money.grand_total.currency, "USD");
  assert.equal(d.current.money.grand_total.spend, 620);
  assert.equal(d.current.money.grand_total.revenue, 1960);
  assert.equal(d.current.money.grand_total.reason, undefined);
  assert.deepEqual(d.flags.filter((f) => /currency/.test(f.code)), []);
  assert.deepEqual(d.current.warnings, []);
  assert.ok(!/withheld|unknown currency/.test(run(["report", "--input", fx("weekly-current.csv"), "--as-of", "2025-04-01"]).stdout));
  // symbols that agree with an ISO column also total with no warning
  const sym = rep(["campaign,spend,currency", "A,$100,USD", "B,$100,USD"], ["--group", "none"]);
  assert.equal(sym.current.money.grand_total.spend, 200);
  assert.deepEqual(sym.flags.filter((f) => /currency/.test(f.code)), []);
});

test("currency: the mixed-currency fixture withholds the grand total and keeps both subtotals", () => {
  const d = json(["report", "--input", fx("mixed-currency.csv")]);
  assert.equal(d.current.money.grand_total.status, "withheld");
  assert.equal(bucket(d, "USD").total.sums.spend, 150);
  assert.equal(bucket(d, "EUR").total.sums.spend, 80);
});

// period comparison
const prior = ["campaign,spend,currency", "A,100,USD", "A,50,USD", "B,90000,EUR"];

test("currency: period comparison is per currency, absent is not zero and nothing is blended", () => {
  const dir = tmp();
  const cur = join(dir, "cur.csv"), prev = join(dir, "prev.csv");
  writeFileSync(prev, prior.join("\n") + "\n");
  writeFileSync(cur, ["campaign,spend,currency", "A,200,USD", "C,70,GBP"].join("\n") + "\n");
  const d = json(["report", "--input", cur, "--compare", prev, "--group", "none"]);
  const by = Object.fromEntries(d.comparison.map((c) => [c.currency, c]));
  assert.deepEqual(Object.keys(by).sort(), ["EUR", "GBP", "USD"]);
  assert.equal(by.USD.status, "compared");
  assert.equal(by.USD.total.sums.spend.previous, 150);
  assert.equal(by.USD.total.sums.spend.current, 200);
  assert.equal(by.USD.total.sums.spend.abs_change, 50);
  assert.equal(by.USD.total.sums.spend.rel_change, 0.333333);
  assert.equal(by.EUR.status, "no_current_observations");
  assert.equal(by.EUR.previous_total.spend, 90000);
  assert.equal(by.EUR.total, null);
  assert.equal(by.GBP.status, "no_prior_observations");
  assert.equal(by.GBP.current_total.spend, 70);
  assert.equal(by.GBP.total.sums.spend.status, "no_previous");
  const text = JSON.stringify(d.comparison);
  assert.doesNotMatch(text, /-1(\.0)?[,}\s]/, "no minus 100 percent");
  assert.equal(d.comparison_summary.blended_change, null);
  assert.match(d.comparison_summary.note, /per currency/);
  assert.doesNotMatch(JSON.stringify(d), /"(spend|abs_change)": (240|90200|90150|90270)\b/);
  const md = run(["report", "--input", cur, "--compare", prev, "--group", "none"]).stdout;
  assert.match(md, /EUR[\s\S]*no observations in the current period/);
  assert.match(md, /GBP[\s\S]*no prior observations/);
  assert.doesNotMatch(md, /-100(\.0)?%/);
  assert.match(md, /150\.00 -> 200\.00/);
});

test("currency: both periods' currency warnings travel into the comparison output", () => {
  const dir = tmp();
  const cur = join(dir, "cur.csv"), prev = join(dir, "prev.csv");
  writeFileSync(prev, ["campaign,spend", "A,$100", "B,€90"].join("\n") + "\n");
  writeFileSync(cur, ["campaign,spend", "A,100"].join("\n") + "\n");
  const d = json(["report", "--input", cur, "--compare", prev, "--group", "none"]);
  const prevFlags = d.flags.filter((f) => f.period === "previous");
  assert.ok(prevFlags.some((f) => f.code === "mixed_currency"));
  assert.ok(prevFlags.some((f) => f.code === "ambiguous_currency_symbol"));
  assert.ok(d.flags.some((f) => f.code === "currency_unstated" && f.period !== "previous"), "the current period's own warning stays");
  assert.equal(d.previous.money.grand_total.status, "withheld");
  // the unmarked current rows do not compare against a symbol-only or EUR bucket
  assert.equal(d.comparison[0].status, "no_prior_observations");
  const md = run(["report", "--input", cur, "--compare", prev, "--group", "none"]).stdout;
  assert.match(md, /previous period: mixed_currency/);
});

test("currency: decompose splits by currency and says a currency missing from the current period has no observations", () => {
  const dir = tmp();
  const cur = join(dir, "cur.csv"), prev = join(dir, "prev.csv");
  const head = "campaign,spend,impressions,clicks,conversions,currency";
  writeFileSync(prev, [head, "A,100,10000,200,10,USD", "B,90000,1000000,5000,50,EUR"].join("\n") + "\n");
  writeFileSync(cur, [head, "A,200,10000,200,10,USD"].join("\n") + "\n");
  const d = json(["decompose", "--input", cur, "--compare", prev, "--group", "none"]);
  assert.deepEqual(d.currencies.map((c) => c.currency), ["USD"]);
  const f = d.flags.find((x) => x.code === "currency_missing_in_current");
  assert.match(f.message, /EUR/);
  assert.match(f.message, /no observations/);
  assert.equal(d.money.current.grand_total.status, "ok");
  // a symbol-only file is split, never blended
  writeFileSync(cur, ["campaign,spend,impressions,clicks,conversions", "A,$100,10000,200,10", "B,€100,10000,200,10"].join("\n") + "\n");
  writeFileSync(prev, ["campaign,spend,impressions,clicks,conversions", "A,$100,10000,200,10", "B,€100,10000,200,10"].join("\n") + "\n");
  const s = json(["decompose", "--input", cur, "--compare", prev, "--group", "none"]);
  assert.equal(s.currencies.length, 2);
  assert.equal(s.money.current.grand_total.status, "withheld");
  assert.ok(s.flags.some((x) => x.code === "mixed_currency"));
  assert.match(run(["decompose", "--input", cur, "--compare", prev, "--group", "none"]).stdout, /Grand total: withheld/);
});

test("currency: bulk-diff does not read a budget change between two currencies as a percentage", () => {
  const head = "campaign,daily_budget";
  const oldS = csv([head, "A,$100", "B,USD 100", "C,100"]);
  const newS = csv([head, "A,€100", "B,$300", "C,€500"]);
  const d = json(["bulk-diff", "--input", newS, "--compare", oldS, "--key", "campaign"]);
  const f = (code, row) => d.flags.find((x) => x.code === code && x.row === row);
  assert.ok(f("budget_currency_change", 2), "$ to EUR at the same number is a currency change, not no change");
  assert.ok(!f("large_budget_change", 2));
  assert.ok(f("large_budget_change", 3), "USD 100 to $300 is a compatible 3x move and still flagged as a size change");
  assert.ok(!f("budget_currency_change", 3));
  assert.ok(f("budget_currency_unclear", 4), "100 to EUR 500: only one side names a currency, so the change is flagged as unclear");
  assert.ok(f("large_budget_change", 4), "the size check still runs on the numbers when only one side names a currency");
  // a currency column that changes is its own flag
  const cOld = csv(["campaign,daily_budget,currency", "A,100,USD"]);
  const cNew = csv(["campaign,daily_budget,currency", "A,100,EUR"]);
  const c = json(["bulk-diff", "--input", cNew, "--compare", cOld, "--key", "campaign"]);
  assert.ok(c.flags.some((x) => x.code === "currency_change"));
});

test("currency: bulk-check treats the same budget number in two currencies as a conflict", () => {
  const p = csv(["campaign,ad_group,daily_budget", "A,g1,$100", "A,g2,€100"]);
  const d = json(["bulk-check", "--input", p, "--spec", writeSpec({ budget: { column: "daily_budget", group_by: "campaign" } })]);
  assert.ok(d.findings.some((x) => x.code === "conflicting_budget" && /currenc/.test(x.message)));
});
function writeSpec(obj) { const p = join(tmp(), "spec.json"); writeFileSync(p, JSON.stringify(obj)); return p; }

test("currency: economics and pacing refuse a currency symbol in a money input and carry one named currency", () => {
  for (const [cmd, args] of [
    ["economics", ["--aov", "$100", "--gross-margin", "50%"]],
    ["economics", ["--aov", "100", "--gross-margin", "50%", "--spend", "EUR 500"]],
    ["pacing", ["--budget", "€3000", "--days-total", "30", "--days-elapsed", "10", "--spend-to-date", "500"]],
  ]) {
    const r = run([cmd, ...args]);
    assert.equal(r.status, 2, `${cmd} ${args.join(" ")}`);
    assert.match(r.stderr, /plain number in one currency/);
  }
  const e = json(["economics", "--aov", "100", "--gross-margin", "50%", "--currency", "eur"]);
  assert.equal(e.currency, "EUR");
  assert.ok(e.notes.some((n) => /one currency/.test(n) && /does not convert/.test(n)));
  assert.match(run(["economics", "--aov", "100", "--gross-margin", "50%", "--currency", "eur"]).stdout, /EUR/);
  const p = json(["pacing", "--budget", "3000", "--days-total", "30", "--days-elapsed", "15", "--spend-to-date", "1500", "--currency", "GBP"]);
  assert.equal(p.currency, "GBP");
  assert.ok(p.notes.some((n) => /one currency/.test(n)));
  assert.equal(json(["pacing", "--budget", "3000", "--days-total", "30", "--days-elapsed", "15", "--spend-to-date", "1500"]).currency, null);
  assert.equal(run(["economics", "--aov", "100", "--gross-margin", "50%", "--currency", "dollars"]).status, 2);
});

// ---------------------------------------------------------------- currency hardening: separators, symbols, headers

const skippedReasons = (d) => d.current.meta.rows_skipped.map((s) => s.reason);

test("currency: a lone dot followed by three digits is ambiguous and the row is refused, whatever the marker position", () => {
  for (const raw of ["1.500 €", "EUR 1.500", "1.500 EUR", "kr 1.500", "€1.500", "$1.500", "1.500"]) {
    const d = rep(["campaign,spend", `A,"${raw}"`, "B,USD 5"], ["--group", "none"]);
    assert.equal(d.current.meta.rows_skipped.length, 1, raw);
    assert.match(skippedReasons(d)[0], /^ambiguous decimal separator/, raw);
    assert.ok(codesOf(d).includes("ambiguous_decimal_separator"), raw);
    assert.doesNotMatch(JSON.stringify(d.current.currencies), /"spend": 1\.5\b/, `${raw} must not be read as 1.5`);
  }
});

test("currency: other values in the file establish the separator convention", () => {
  // a comma decimal elsewhere makes the dot a thousands mark
  const eu = rep(["campaign,spend", "A,\"1.234,56 EUR\"", "B,1.500 EUR", "C,\"12,5 EUR\""], ["--group", "none"]);
  assert.equal(eu.current.meta.rows_skipped.length, 0);
  assert.equal(bucket(eu, "EUR").total.sums.spend, round6(1234.56 + 1500 + 12.5));
  assert.equal(eu.current.meta.decimal_convention, "comma-decimal");
  // a dot with a not-three digit tail makes the dot a decimal point
  const us = rep(["campaign,spend", "A,12.5 EUR", "B,1.500 EUR", "C,\"1,234.56 EUR\""], ["--group", "none"]);
  assert.equal(us.current.meta.rows_skipped.length, 0);
  assert.equal(bucket(us, "EUR").total.sums.spend, round6(12.5 + 1.5 + 1234.56));
  assert.equal(us.current.meta.decimal_convention, "dot-decimal");
  // both conventions in one file establish nothing: the ambiguous value is still refused
  const mixed = rep(["campaign,spend", "A,12.5 EUR", "B,\"1.234,56 EUR\"", "C,1.500 EUR"], ["--group", "none"]);
  assert.equal(mixed.current.meta.rows_skipped.length, 1);
  assert.match(skippedReasons(mixed)[0], /ambiguous decimal separator/);
  // forms that are unambiguous on their own need no convention
  const own = rep(["campaign,spend", "A,1.234.567 EUR", "B,\"1,234,567 EUR\"", "C,\"1.234,56 EUR\""], ["--group", "none"]);
  assert.equal(own.current.meta.rows_skipped.length, 0);
  assert.equal(bucket(own, "EUR").total.sums.spend, round6(1234567 + 1234567 + 1234.56));
});

test("currency: a comma and three digits is read as thousands unless the file uses comma decimals", () => {
  const en = rep(["campaign,spend", "A,\"1,500 USD\""], ["--group", "none"]);
  assert.equal(bucket(en, "USD").total.sums.spend, 1500);
  const eu = rep(["campaign,spend", "A,\"1,500 EUR\"", "B,\"2,5 EUR\""], ["--group", "none"]);
  assert.equal(bucket(eu, "EUR").total.sums.spend, 4);
});

test("currency: a symbol or code the cell names that is not in the closed list does not drop the row", () => {
  for (const [sym, cur] of [["$", "JMD"], ["$", "TTD"], ["$", "BSD"], ["$", "FJD"], ["$", "XCD"], ["¥", "RMB"], ["£", "JMD"], ["kr", "SEK"], ["₩", "KRW"]]) {
    const d = rep(["campaign,spend,currency", `A,${sym}100,${cur}`], ["--group", "none"]);
    assert.ok(!codesOf(d).includes("currency_conflict"), `${sym} with ${cur}`);
    assert.equal(d.current.meta.rows_skipped.length, 0, `${sym} with ${cur}`);
    assert.equal(d.current.currencies[0].total.sums.spend, 100);
  }
  assert.equal(rep(["campaign,spend,currency", "A,¥100,RMB"], ["--group", "none"]).current.currencies[0].currency, "CNY", "RMB is CNY");
  assert.equal(rep(["campaign,spend,currency", "A,100,rmb"], ["--group", "none"]).current.currencies[0].currency, "CNY");
  // a symbol conflicts with a currency whose own symbol is a different one
  for (const [sym, cur] of [["$", "EUR"], ["$", "GBP"], ["$", "SEK"], ["£", "USD"], ["¥", "KRW"], ["€", "USD"], ["€", "JMD"], ["₹", "EUR"], ["R$", "USD"], ["CA$", "USD"], ["kr", "USD"]]) {
    const d = rep(["campaign,spend,currency", `A,${sym}100,${cur}`], ["--group", "none"]);
    assert.ok(codesOf(d).includes("currency_conflict"), `${sym} with ${cur}`);
  }
});

test("currency: a three-letter cell must be an ISO 4217 code, else it is unrecognised and not basis iso", () => {
  const d = rep(["campaign,spend,currency", "A,100,TBD"], ["--group", "none"]);
  assert.equal(d.current.currencies[0].basis, "label");
  assert.equal(d.current.currencies[0].known, false);
  assert.ok(codesOf(d).includes("unrecognised_currency"));
  const ok = rep(["campaign,spend,currency", "A,100,XCD"], ["--group", "none"]);
  assert.equal(ok.current.currencies[0].basis, "iso");
  assert.ok(!codesOf(ok).includes("unrecognised_currency"));
  // a made-up code written in the value is not a marker either
  const v = rep(["campaign,spend", "A,ABC 100", "B,USD 5"], ["--group", "none"]);
  assert.equal(v.current.meta.rows_skipped.length, 1);
  assert.match(skippedReasons(v)[0], /non-numeric spend/);
});

test("currency: KRW parses as a prefix and a suffix", () => {
  for (const raw of ["KRW 50000", "krw 50000", "50000 KRW", "₩50000"]) {
    const d = rep(["campaign,spend", `A,${raw}`], ["--group", "none"]);
    assert.equal(d.current.meta.rows_skipped.length, 0, raw);
    assert.equal(d.current.currencies[0].total.sums.spend, 50000, raw);
  }
  assert.equal(rep(["campaign,spend", "A,kr 100"], ["--group", "none"]).current.currencies[0].currency, "kr (symbol only)", "kr alone still works");
  assert.equal(rep(["campaign,spend", "A,kr. 100"], ["--group", "none"]).current.currencies[0].currency, "kr (symbol only)");
});

test("currency: a currency declared in the column header applies to unmarked values", () => {
  const d = rep(["campaign,Amount spent (USD),Conversion value (USD)", "A,100,300"], ["--group", "none"]);
  const c = d.current.currencies[0];
  assert.equal(c.currency, "USD");
  assert.equal(c.basis, "header");
  assert.equal(c.known, true);
  assert.equal(d.current.money.grand_total.currency, "USD");
  assert.equal(c.total.metrics.roas.value, 3);
  assert.ok(!codesOf(d).includes("currency_unstated"));
  assert.ok(!codesOf(d).includes("currency_inherited"), "a header declaration is not an inherited label");
  const e = rep(["campaign,Spend (EUR)", "A,100"], ["--group", "none"]);
  assert.equal(e.current.currencies[0].currency, "EUR");
  assert.equal(e.current.currencies[0].basis, "header");
  assert.equal(rep(["campaign,Spend [GBP]", "A,100"], ["--group", "none"]).current.currencies[0].currency, "GBP");
  // a value that disagrees with its column header is a conflict
  const x = rep(["campaign,Spend (EUR)", "A,$100", "B,50"], ["--group", "none"]);
  assert.ok(codesOf(x).includes("currency_conflict"));
  assert.equal(bucket(x, "EUR").total.sums.spend, 50);
  // two columns declared in two currencies give no ROAS
  const m = rep(["campaign,Spend (USD),Revenue (EUR)", "A,100,300"], ["--group", "none"]);
  assert.equal(m.current.currencies[0].total.metrics.roas.value, null);
  assert.ok(codesOf(m).includes("spend_revenue_currency_mismatch"));
  // a currency column outranks nothing: a header that disagrees with it is a conflict
  assert.ok(codesOf(rep(["campaign,Spend (USD),currency", "A,100,EUR"], ["--group", "none"])).includes("currency_conflict"));
});

test("currency: a free-text currency cell is normalised when known and flagged when not", () => {
  for (const [name, code] of [["Euro", "EUR"], ["euros", "EUR"], ["US dollar", "USD"], ["Pound sterling", "GBP"], ["Renminbi", "CNY"], ["Swedish krona", "SEK"]]) {
    const d = rep(["campaign,spend,currency", `A,100,${name}`], ["--group", "none"]);
    assert.equal(d.current.currencies[0].currency, code, name);
    assert.equal(d.current.currencies[0].basis, "iso", name);
    assert.ok(!codesOf(d).includes("unrecognised_currency"), name);
  }
  // a normalised name still conflicts with a marked value that names another currency
  assert.ok(codesOf(rep(["campaign,spend,currency", "A,$100,Euro"], ["--group", "none"])).includes("currency_conflict"));
  const u = rep(["campaign,spend,currency", "A,100,Zorkmids"], ["--group", "none"]);
  assert.equal(u.current.currencies[0].basis, "label");
  assert.ok(codesOf(u).includes("unrecognised_currency"));
});

test("currency: an unrecognised or bare-symbol currency cell still checks the money cells against each other", () => {
  for (const cur of ["$", "TBD", "Zorkmids"]) {
    const d = rep(["campaign,spend,revenue,currency", `A,USD 100,CAD 500,${cur}`], ["--group", "none"]);
    const c = d.current.currencies[0];
    assert.equal(c.basis, "mixed_columns", cur);
    assert.equal(c.total.metrics.roas.value, null, `USD spend and CAD revenue give no ROAS under "${cur}"`);
    assert.ok(codesOf(d).includes("spend_revenue_currency_mismatch"), cur);
    assert.equal(d.current.money.grand_total.status, "withheld", cur);
  }
  // compatible cells keep the cell's bucket and the ratio
  const ok = rep(["campaign,spend,revenue,currency", "A,USD 100,USD 300,$"], ["--group", "none"]);
  assert.equal(ok.current.currencies[0].total.metrics.roas.value, 3);
});

test("currency: an unmarked cell that takes the currency of a marked cell in its row is flagged", () => {
  const d = rep(["campaign,spend,revenue", "A,USD 100,300", "B,USD 10,USD 30"], ["--group", "none"]);
  const f = d.flags.find((x) => x.code === "currency_inherited");
  assert.ok(f);
  assert.equal(f.severity, "warning");
  assert.deepEqual(f.rows, [2]);
  assert.match(f.message, /revenue/);
  assert.match(f.message, /USD/);
  assert.equal(d.current.currencies[0].total.metrics.roas.value, round6(330 / 110));
  assert.match(repMd(["campaign,spend,revenue", "A,USD 100,300"], ["--group", "none"]), /currency_inherited/);
  assert.ok(!codesOf(rep(["campaign,spend,revenue", "A,USD 10,USD 30"])).includes("currency_inherited"));
  assert.ok(!codesOf(rep(["campaign,spend,revenue,currency", "A,10,30,USD"])).includes("currency_inherited"), "a currency cell is a statement, not an inheritance");
});

test("currency: a blank currency cell is named as such, a missing column is named as such", () => {
  const blank = rep(["campaign,spend,currency", "A,100,"], ["--group", "none"]);
  const w = blank.flags.find((f) => f.code === "currency_unstated");
  assert.match(w.message, /currency cell is blank/);
  assert.doesNotMatch(w.message, /no currency column/);
  const none = rep(["campaign,spend", "A,100"], ["--group", "none"]);
  assert.match(none.flags.find((f) => f.code === "currency_unstated").message, /no currency column/);
});

test("currency: bulk-diff computes no budget percentage when the row's currency column changes", () => {
  const oldS = csv(["campaign,daily_budget,currency", "A,100,USD", "B,100,USD"]);
  const newS = csv(["campaign,daily_budget,currency", "A,300,EUR", "B,300,USD"]);
  const d = json(["bulk-diff", "--input", newS, "--compare", oldS, "--key", "campaign"]);
  const f = (code, row) => d.flags.filter((x) => x.code === code && x.row === row);
  assert.equal(f("currency_change", 2).length, 1);
  assert.equal(f("large_budget_change", 2).length, 0, "no percentage across a currency change");
  assert.equal(f("learning_reset_risk", 2).length, 0);
  assert.ok(f("budget_currency_change", 2).length === 1);
  assert.equal(f("large_budget_change", 3).length, 1, "the same move in one currency is still a size change");
  assert.equal(f("learning_reset_risk", 3).length, 1);
  assert.doesNotMatch(JSON.stringify(f("budget_currency_change", 2)), /\+200/);
});

test("currency: bulk-diff refuses an ambiguous dot-grouped budget instead of reading 1.500 as 1.5", () => {
  const oldS = csv(["campaign,daily_budget", "A,1.500 €"]);
  const newS = csv(["campaign,daily_budget", "A,3.000 €"]);
  const d = json(["bulk-diff", "--input", newS, "--compare", oldS, "--key", "campaign"]);
  assert.ok(d.flags.some((x) => x.code === "budget_unreadable" && /ambiguous decimal separator/.test(x.message)));
  assert.ok(!d.flags.some((x) => x.code === "large_budget_change"));
});

test("currency: bulk-check respects a currency column when it looks for conflicting budgets", () => {
  const spec = writeSpec({ budget: { column: "daily_budget", group_by: "campaign" } });
  const clash = csv(["campaign,ad_group,daily_budget,currency", "A,g1,100,USD", "A,g2,100,EUR"]);
  const d = json(["bulk-check", "--input", clash, "--spec", spec]);
  assert.ok(d.findings.some((x) => x.code === "conflicting_budget" && /currenc/.test(x.message)));
  const same = csv(["campaign,ad_group,daily_budget,currency", "A,g1,100,USD", "A,g2,$100,USD"]);
  assert.ok(!json(["bulk-check", "--input", same, "--spec", spec]).findings.some((x) => x.code === "conflicting_budget"));
  const generic = json(["bulk-check", "--input", clash]);
  assert.ok(generic.findings.some((x) => x.code === "conflicting_budget"));
});

test("report: counts follow the same separator rule as money, and fractional counts keep working", () => {
  const head = "campaign,spend,impressions,clicks,conversions";
  // a lone dot and three digits in a count is ambiguous unless the file shows its convention
  const a = rep([head, "A,USD 10,1.500,100,5", "B,USD 10,2000,100,5"], ["--group", "none"]);
  assert.equal(a.current.meta.rows_skipped.length, 1);
  assert.match(skippedReasons(a)[0], /^ambiguous decimal separator/);
  assert.match(skippedReasons(a)[0], /impressions/);
  assert.ok(codesOf(a).includes("ambiguous_decimal_separator"));
  assert.equal(bucket(a, "USD").total.sums.impressions, 2000, "1.5 impressions is never added");
  // other dot-grouped counts show thousands
  const g = rep([head, "A,USD 10,1.500,100,5", "B,USD 10,1.234.567,100,5"], ["--group", "none"]);
  assert.equal(g.current.meta.rows_skipped.length, 0);
  assert.equal(bucket(g, "USD").total.sums.impressions, 1500 + 1234567);
  // a comma decimal in a money cell shows the same convention for the counts
  const c = rep([head, "A,\"1.234,56 EUR\",1.500,100,5"], ["--group", "none"]);
  assert.equal(c.current.meta.rows_skipped.length, 0);
  assert.equal(bucket(c, "EUR").total.sums.impressions, 1500);
  // a dot with another number of digits shows a decimal point, so a fractional count stays fractional as before
  const f = rep([head, "A,USD 10.50,12.5,100,5", "B,USD 10,1.500,100,5"], ["--group", "none"]);
  assert.equal(f.current.meta.rows_skipped.length, 0);
  assert.equal(bucket(f, "USD").total.sums.impressions, 14);
  // plain and comma-grouped counts are unchanged
  const p = rep([head, "A,USD 10,\"12,345\",100,5", "B,USD 10,2000,100,5"], ["--group", "none"]);
  assert.equal(bucket(p, "USD").total.sums.impressions, 14345);
});

test("decompose: business counts match their currency bucket when the currency is declared in a header", () => {
  const head = "date,campaign,Spend (USD),impressions,clicks,conversions,business_conversions";
  const week = (start, conv, biz) => [head, ...[0, 1, 2, 3, 4, 5, 6].map((d) => `2025-03-${String(start + d).padStart(2, "0")},A,100,10000,500,${conv},${biz}`)];
  const cur = csv(week(10, 20, 10));
  const prev = csv(week(3, 20, 18));
  const d = json(["decompose", "--input", cur, "--compare", prev, "--group", "none"]);
  assert.equal(d.currencies[0].currency, "USD");
  assert.ok(d.currencies[0].tracking_check, "platform against business counts is checked in the declared currency");
  assert.equal(d.currencies[0].tracking_check.platform_conversions.current, 140);
});
