// The pro-testing worked example (tests/fixtures/testing). A weak existing suite
// passes on a service with three defects; the regression suite fails on that
// service for the stated reasons and passes on the fixed one.
import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const FIXTURE = join(dirname(fileURLToPath(import.meta.url)), "..", "fixtures", "testing");

// Runs one fixture test file against one variant in a child process and returns
// each top-level test as { name, ok }, parsed from TAP.
function run(file, variant) {
  // A child launched from inside node --test inherits NODE_TEST_CONTEXT and then
  // reports through the parent instead of printing TAP, so drop it.
  const env = { ...process.env, FIXTURE_VARIANT: variant };
  delete env.NODE_TEST_CONTEXT;
  const r = spawnSync(
    process.execPath,
    ["--test", "--test-reporter=tap", join(FIXTURE, file)],
    { env, encoding: "utf8", timeout: 60_000 },
  );
  const results = [];
  for (const line of r.stdout.split("\n")) {
    const m = /^(not ok|ok) \d+ - (.*)$/.exec(line);
    if (m) results.push({ name: m[2], ok: m[1] === "ok" });
  }
  return { results, output: r.stdout };
}

const existingBuggy = run("existing.test.mjs", "buggy");
const existingFixed = run("existing.test.mjs", "fixed");
const regressionBuggy = run("regression.test.mjs", "buggy");
const regressionFixed = run("regression.test.mjs", "fixed");

test("the existing suite is not empty and runs the same tests on both variants", () => {
  assert.ok(existingBuggy.results.length >= 5);
  assert.equal(existingBuggy.results.length, existingFixed.results.length);
});

test("the weak existing suite passes on the buggy service", () => {
  const failed = existingBuggy.results.filter((t) => !t.ok).map((t) => t.name);
  assert.deepEqual(failed, [], "the point of the fixture is that nothing here notices the defects");
});

test("the weak existing suite also passes on the fixed service", () => {
  assert.deepEqual(existingFixed.results.filter((t) => !t.ok), []);
});

test("every regression test fails on the buggy service", () => {
  assert.equal(regressionBuggy.results.length, 5);
  const passed = regressionBuggy.results.filter((t) => t.ok).map((t) => t.name);
  assert.deepEqual(passed, [], "a regression test that passes on the buggy service proves nothing");
});

test("every regression test passes on the fixed service", () => {
  assert.equal(regressionFixed.results.length, 5);
  assert.deepEqual(regressionFixed.results.filter((t) => !t.ok), []);
});

test("each defect is caught for its own reason", () => {
  const out = regressionBuggy.output;
  assert.match(out, /one logical order must be one stored order/, "retry duplicate");
  assert.match(out, /oversold: both concurrent orders for the last unit succeeded/, "oversold last unit");
  assert.match(out, /seed 1: sold 5 of 4/, "property run names the seed that fails");
  assert.match(out, /missing field "totalCents"/, "renamed field");
  assert.match(out, /order\.placed has no integer totalCents/, "consumer reads the renamed field");
});

test("the fixture is deterministic: a second run gives the same verdicts", () => {
  const again = run("regression.test.mjs", "buggy");
  assert.deepEqual(again.results, regressionBuggy.results);
});

test("the fixture needs no install and makes no network call", () => {
  const files = [];
  const walk = (d) => {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      const p = join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.name.endsWith(".mjs")) files.push(p);
    }
  };
  walk(FIXTURE);
  assert.ok(files.length >= 10);
  for (const f of files) {
    const src = readFileSync(f, "utf8");
    for (const m of src.matchAll(/(?:from|import\()\s*["'`]([^"'`]+)["'`]/g)) {
      assert.ok(
        m[1].startsWith("./") || m[1].startsWith("../") || m[1].startsWith("node:"),
        `${f} imports "${m[1]}", which is neither relative nor a node: builtin`,
      );
    }
    assert.doesNotMatch(src, /\bfetch\(|node:https?|node:net|setTimeout|Math\.random|Date\.now/, `${f} uses the network, a timer or an unseeded source`);
  }
});
