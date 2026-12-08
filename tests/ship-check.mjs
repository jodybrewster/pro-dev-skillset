#!/usr/bin/env node
// Behaviour test for pro-ship's pr-check.py: discover, run, find, the floor step, the
// mutation check and stamp. Every case drives the script the way the skill does (one
// process per call, cwd at a throwaway git repo) with HOME, the plugin cache dir and git
// config pointed at temp folders so nothing on the real machine leaks in.
//
//   node tests/ship-check.mjs
//
// Also exported as runShipCheckCases() for tests/check.mjs.

import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync, realpathSync, existsSync, copyFileSync, symlinkSync, chmodSync } from "node:fs";
import { join, dirname, resolve } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const PRCHECK = join(ROOT, "plugins", "pro-ship", "scripts", "pr-check.py");
const FIXTURES = join(ROOT, "tests", "fixtures", "pr-check-stamp");

const baseEnv = (sandbox) => ({
  ...process.env,
  HOME: join(sandbox, "home"),
  PYTHONDONTWRITEBYTECODE: "1",
  CLAUDE_CODE_PLUGIN_CACHE_DIR: join(sandbox, "plugroot"),
  GIT_CONFIG_GLOBAL: "/dev/null",
  GIT_CONFIG_SYSTEM: "/dev/null",
  GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "t@example.com",
  GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "t@example.com",
});

export function runShipCheckCases() {
  const out = { skipped: null, results: [] };
  if (spawnSync("python3", ["--version"], { stdio: "ignore" }).error) return { ...out, skipped: "python3 not found on PATH" };
  if (spawnSync("git", ["--version"], { stdio: "ignore" }).error) return { ...out, skipped: "git not found on PATH" };

  const sandbox = realpathSync(mkdtempSync(join(tmpdir(), "ship-check-")));
  const env = baseEnv(sandbox);
  mkdirSync(env.HOME, { recursive: true });
  mkdirSync(env.CLAUDE_CODE_PLUGIN_CACHE_DIR, { recursive: true });
  let repoN = 0;
  const add = (id, expect, ok, reason = "") => out.results.push({ id, expect, ok: !!ok, reason: ok ? "" : String(reason).slice(0, 400) });

  const git = (cwd, ...args) => spawnSync("git", args, { cwd, encoding: "utf8", env });
  const put = (repo, files) => {
    for (const [p, c] of Object.entries(files)) {
      const f = join(repo, p);
      if (c === null) { rmSync(f, { force: true }); continue; }
      mkdirSync(dirname(f), { recursive: true });
      writeFileSync(f, c);
    }
  };
  const commit = (repo, files, msg = "c") => { put(repo, files); git(repo, "add", "-A"); git(repo, "commit", "-q", "-m", msg); return git(repo, "rev-parse", "HEAD").stdout.trim(); };
  const mkrepo = (files = {}) => {
    const repo = join(sandbox, `repo${++repoN}`);
    mkdirSync(repo, { recursive: true });
    git(repo, "init", "-q", "-b", "main");
    put(repo, { ".gitkeep": "", ...files });
    git(repo, "add", "-A");
    git(repo, "commit", "-q", "-m", "init");
    return repo;
  };
  // Run pr-check.py; `script` lets a case run a copy placed in a chosen plugin layout.
  const pc = (repo, args, opts = {}) => {
    const r = spawnSync("python3", [opts.script || PRCHECK, ...args], { cwd: repo, encoding: "utf8", env: { ...env, ...(opts.env || {}) }, timeout: 60000 });
    let json = null;
    try { json = JSON.parse(r.stdout); } catch { /* not JSON */ }
    return { status: r.status, stdout: r.stdout || "", stderr: r.stderr || "", json };
  };
  const bytes = (f) => readFileSync(f);
  // pro-security's classifier as a layout without it would lack: reads the diff and prints nothing (no surface). The stamp runs
  // it itself, so a layout that lacks it cannot give `skipped-no-surface` a clean pass.
  const classifierStub = (base) => {
    mkdirSync(join(base, "plugins", "pro-security", "scripts"), { recursive: true });
    writeFileSync(join(base, "plugins", "pro-security", "scripts", "security_surface.py"), "import sys\nsys.stdin.buffer.read()\n");
  };

  try {
    discoverCases();
    runCases();
    findFloorCases();
    mutationCases();
    stampCases();
    markerCases();
    codexCases();
    reviewModelCases();
  } finally {
    rmSync(sandbox, { recursive: true, force: true });
  }
  return out;

  // -------------------------------------------------------------------------
  // The reviewer's model (intent/2026-11-07-reaching-done spec-m2 R2 to R11, AC1 to AC6):
  // REVIEW.md on the default branch tip names a rule per host, the stamp records host, model
  // and model_ok, mode.review-model alone turns a mismatch into incomplete.
  // -------------------------------------------------------------------------
  function reviewModelCases() {
    const RM = (yaml) => `# Review\n\n## Review model\n\n\`\`\`yaml\n${yaml}\`\`\`\n\n## Nits\n\nFive.\n`;
    const passCheck = (step) => ({ step, command: `make ${step}`, status: "pass", exit_code: 0, output_tail: [] });
    const RUN = { checks: ["build", "lint", "typecheck", "test"].map(passCheck), floor: "pass",
      mutation: { status: "killed", reason: null, file: "a.txt", accepted: false }, sources: { "floor-guard": "/x/floor-guard.py" } };
    const guard = (mode) => {
      const d = join(sandbox, `guard${++repoN}`);
      mkdirSync(d, { recursive: true });
      if (mode) writeFileSync(join(d, "mode.review-model"), `${mode}\n`);
      return d;
    };
    const WARN = guard(null), ENFORCE = guard("enforce"), GLOBAL = guard(null);
    writeFileSync(join(GLOBAL, "mode"), "enforce\n");
    // main holds REVIEW.md (or none); the feature branch may hold its own.
    const prep = (review = RM("claude: opus\ncodex: any\n"), feature = {}) => {
      const repo = mkrepo(review === null ? { "a.txt": "1\n" } : { "a.txt": "1\n", "REVIEW.md": review });
      const baseSha = git(repo, "rev-parse", "HEAD").stdout.trim();
      git(repo, "checkout", "-q", "-b", "feat");
      const head = commit(repo, { "a.txt": "2\n", ...feature }, "feature");
      mkdirSync(join(repo, ".pro-dev", "ship"), { recursive: true });
      writeFileSync(join(repo, ".pro-dev", "ship", "run.json"), JSON.stringify({ head, ...JSON.parse(JSON.stringify(RUN)) }));
      return { repo, baseSha, head };
    };
    const code = (extra) => ({ agent: "pro-quality:code-reviewer", status: "done", blocking: 0, important: 0, range: null, ...extra });
    const stampWith = (p, codeRec, gdir, security = { agent: null, status: "skipped-no-surface", blocking: 0, important: 0, range: null }) =>
      pc(p.repo, ["stamp", "--base", p.baseSha, "--reviewers", JSON.stringify({ code: codeRec, security,
        verifier: { agent: "pro-ai-sdlc:verifier", status: "done", verdict: "pass", head: p.head } })], { env: { CLAUDE_GUARD_DIR: gdir } });
    const warnLine = (model, host, req) => `pr-check: warn, code review ran on ${model} (${host}), REVIEW.md names ${req}`;

    // AC1: Sonnet in warn keeps done, flags model_ok false, prints the warn line and passes.
    let p = prep();
    let r = stampWith(p, code({ host: "claude", model: "claude-sonnet-4-5" }), WARN);
    let c = r.json?.reviewers?.code;
    add("rm1 a claude code review on Sonnet in warn: model_ok false, done, the warn line, pass (AC1)", "pass with the warn line",
      r.status === 0 && r.json.result === "pass" && c?.status === "done" && c.model_ok === false && c.host === "claude" && c.model === "claude-sonnet-4-5"
      && r.stderr.includes(warnLine("claude-sonnet-4-5", "claude", "opus")), r.stdout + r.stderr);
    const log = existsSync(join(WARN, "warn.log")) ? readFileSync(join(WARN, "warn.log"), "utf8") : "";
    add("rm1b the warn line also lands in warn.log under review-model", "a review-model warn line", /\treview-model\twarn\t.*claude-sonnet-4-5/.test(log), log);
    // AC2: enforce turns the same stamp incomplete; Opus passes in both modes.
    p = prep();
    r = stampWith(p, code({ host: "claude", model: "claude-sonnet-4-5" }), ENFORCE);
    add("rm2 the same stamp under mode.review-model enforce is incomplete (AC2)", "incomplete with the line",
      r.status === 0 && r.json?.result === "incomplete" && r.stderr.includes(warnLine("claude-sonnet-4-5", "claude", "opus")), r.stdout + r.stderr);
    p = prep();
    r = stampWith(p, code({ host: "claude", model: "claude-sonnet-4-5" }), GLOBAL);
    add("rm2b the global mode file alone leaves the model check in warn", "pass", r.json?.result === "pass", r.stdout + r.stderr);
    for (const [label, g] of [["warn", WARN], ["enforce", ENFORCE]]) {
      p = prep();
      r = stampWith(p, code({ host: "claude", model: "claude-opus-5-5" }), g);
      add(`rm3 Opus passes in ${label} with model_ok true and no line (AC2)`, "pass", r.json?.result === "pass" && r.json.reviewers.code.model_ok === true && !/review ran on/.test(r.stderr), r.stdout + r.stderr);
    }
    // AC3: a done reviewer with no model is never a match.
    p = prep();
    r = stampWith(p, code({ host: "claude" }), WARN);
    add("rm4 a done reviewer with no model gets model_ok false and the warn line in warn (AC3)", "pass, false, line",
      r.json?.result === "pass" && r.json.reviewers.code.model_ok === false && r.json.reviewers.code.model === null && r.stderr.includes(warnLine("none", "claude", "opus")), r.stdout + r.stderr);
    p = prep();
    r = stampWith(p, code({ host: "claude" }), ENFORCE);
    add("rm4b the same in enforce is incomplete (AC3)", "incomplete", r.json?.result === "incomplete", r.stdout + r.stderr);
    p = prep();
    r = stampWith(p, code({}), WARN);
    add("rm4c a reviewer with no host is read as claude", "host claude, model_ok false", r.json?.reviewers?.code?.host === "claude" && r.json.reviewers.code.model_ok === false, r.stdout + r.stderr);
    // A reviewer that did not run has nothing to judge.
    p = prep();
    r = stampWith(p, code({ status: "could-not-run", agent: null }), ENFORCE);
    add("rm4d a reviewer that could not run has model_ok null", "null", r.json?.reviewers?.code?.model_ok === null && !/review ran on/.test(r.stderr), r.stdout + r.stderr);
    // AC4: a Codex twin run.
    const CODEX_MODEL = "gpt-5.1-codex";
    for (const [label, yaml, want] of [["codex: any", "claude: opus\ncodex: any\n", true], ["the exact id", `claude: opus\ncodex: ${CODEX_MODEL}\n`, true], ["a different exact id", "claude: opus\ncodex: gpt-4.1\n", false]]) {
      p = prep(RM(yaml));
      r = stampWith(p, code({ host: "codex", model: CODEX_MODEL }), WARN);
      add(`rm5 a codex reviewer under ${label} gets model_ok ${want} (AC4)`, String(want), r.json?.reviewers?.code?.model_ok === want && r.json.result === "pass", r.stdout + r.stderr);
    }
    for (const [label, g] of [["warn", WARN], ["enforce", ENFORCE]]) {
      p = prep(RM("claude: opus\n"));
      r = stampWith(p, code({ host: "codex", model: CODEX_MODEL }), g);
      add(`rm6 a codex reviewer with no codex entry in ${label}: model_ok null, the note, never incomplete (AC4)`, "pass, null, note",
        r.json?.result === "pass" && r.json.reviewers.code.model_ok === null
        && r.stderr.includes(`pr-check: note, code review ran on ${CODEX_MODEL} (codex), REVIEW.md names no model for codex`), r.stdout + r.stderr);
    }
    p = prep();
    r = stampWith(p, code({ host: "gemini", model: "x" }), WARN);
    add("rm7 an unknown host is refused", "exit 1", r.status === 1 && /host must be one of/.test(r.stderr), r.stdout + r.stderr);
    p = prep();
    r = stampWith(p, code({ host: "claude", model: "opus --> <script>" }), WARN);
    add("rm7b a model id with characters a marker cannot carry is refused", "exit 1", r.status === 1 && /model must be a model id/.test(r.stderr), r.stdout + r.stderr);
    // The rule is read from the tip: the branch under review cannot lower it.
    p = prep(RM("claude: opus\ncodex: any\n"), { "REVIEW.md": RM("claude: sonnet\n") });
    r = stampWith(p, code({ host: "claude", model: "claude-sonnet-4-5" }), WARN);
    add("rm8 a feature branch REVIEW.md naming sonnet does not make a Sonnet review match", "model_ok false", r.json?.reviewers?.code?.model_ok === false, r.stdout + r.stderr);
    // AC5: review-model reads the tip.
    r = pc(p.repo, ["review-model", "--host", "claude"]);
    add("rm9 review-model --host claude prints opus from main, not the branch's sonnet (AC5)", "opus, main:REVIEW.md",
      r.status === 0 && r.json?.host === "claude" && r.json.required === "opus" && r.json.source === "main:REVIEW.md", r.stdout + r.stderr);
    r = pc(p.repo, ["review-model", "--host", "codex"]);
    add("rm9b review-model --host codex prints any", "any", r.json?.required === "any", r.stdout + r.stderr);
    writeFileSync(join(p.repo, "REVIEW.md"), RM("claude: haiku\n"));
    r = pc(p.repo, ["review-model"]);
    add("rm9c an edit in the working tree does not change it", "opus", r.json?.required === "opus" && r.json.host === "claude", r.stdout + r.stderr);
    git(p.repo, "checkout", "-q", "--", "REVIEW.md");
    const none = prep(null);
    r = pc(none.repo, ["review-model", "--host", "claude"]);
    const rc = pc(none.repo, ["review-model", "--host", "codex"]);
    add("rm9d no REVIEW.md on the tip means claude: opus and no codex rule", "opus, null, default",
      r.json?.required === "opus" && r.json.source === "default" && rc.json?.required === null, r.stdout + rc.stdout + r.stderr);
    const unreadable = prep("# Review\n\n## Review model\n\nNo block here.\n");
    r = pc(unreadable.repo, ["review-model"]);
    add("rm9e a section with no yaml block is read as the default", "opus, default", r.json?.required === "opus" && r.json.source === "default", r.stdout + r.stderr);
    r = pc(none.repo, ["review-model", "--host", "gemini"]);
    add("rm9f an unknown --host is refused", "exit 1", r.status === 1, r.stdout + r.stderr);
    // AC6: the marker carries the code reviewer's model and host.
    p = prep();
    stampWith(p, code({ host: "claude", model: "claude-opus-5-5" }), WARN);
    r = pc(p.repo, ["marker"]);
    add("rm10 the marker of an Opus stamp carries model=opus host=claude (AC6)", "the line", r.status === 0 && r.stdout === `<!-- pro-ship:pr-check head=${p.head} result=pass tier=unclassified model=opus host=claude -->\n`, r.stdout + r.stderr);
    p = prep();
    stampWith(p, code({ host: "claude" }), WARN);
    r = pc(p.repo, ["marker"]);
    add("rm10b the marker of a stamp with no code model carries model=none (AC6)", "model=none", r.status === 0 && / model=none host=claude -->\n$/.test(r.stdout), r.stdout + r.stderr);
    p = prep();
    stampWith(p, code({ host: "codex", model: CODEX_MODEL }), WARN);
    r = pc(p.repo, ["marker"]);
    add("rm10c a codex stamp's marker carries the model id", "model=gpt-5.1-codex host=codex", / model=gpt-5\.1-codex host=codex -->\n$/.test(r.stdout), r.stdout + r.stderr);
  }

  // R9: the PR body marker line comes from the stamp and nowhere else.
  function markerCases() {
    const repo = mkrepo({ "a.txt": "1\n" });
    const sha = git(repo, "rev-parse", "HEAD").stdout.trim();
    let r = pc(repo, ["marker"]);
    add("m1 marker with no stamp exits 1 and says to stamp first", "exit 1, message, empty stdout", r.status === 1 && /no readable stamp/.test(r.stderr) && r.stdout === "", r.stdout + r.stderr);
    mkdirSync(join(repo, ".pro-dev", "ship"), { recursive: true });
    const stampPath = join(repo, ".pro-dev", "ship", "pr-check.json");
    const fx = readFileSync(join(FIXTURES, "valid-pass.json"), "utf8").split("HEAD").join(sha);
    writeFileSync(stampPath, fx);
    r = pc(repo, ["marker"]);
    const tier = JSON.parse(fx).tier;
    add("m2 marker prints the one-line comment from the stamp", "the R9 line", r.status === 0 && r.stdout === `<!-- pro-ship:pr-check head=${sha} result=pass tier=${tier} model=opus host=claude -->\n`, r.stdout + r.stderr);
    writeFileSync(stampPath, readFileSync(join(FIXTURES, "result-fail.json"), "utf8").split("HEAD").join(sha));
    r = pc(repo, ["marker"]);
    add("m3 marker carries a failing result as it is", "result=fail", r.status === 0 && /result=fail tier=/.test(r.stdout), r.stdout + r.stderr);
    writeFileSync(stampPath, readFileSync(join(FIXTURES, "corrupt.json"), "utf8"));
    r = pc(repo, ["marker"]);
    add("m4 marker with a corrupt stamp exits 1", "exit 1, empty stdout", r.status === 1 && r.stdout === "", r.stdout + r.stderr);
    writeFileSync(stampPath, JSON.stringify({ ...JSON.parse(fx), result: "pass --> <script>" }));
    r = pc(repo, ["marker"]);
    add("m5 marker refuses a value that would break out of the comment", "exit 1, empty stdout", r.status === 1 && r.stdout === "", r.stdout + r.stderr);
  }

  // -------------------------------------------------------------------------
  // Codex second review (ADR-0018): find by relative path, codex-trigger, agree and the
  // optional reviewers.codex stamp record.
  // -------------------------------------------------------------------------
  function codexCases() {
    // find PLUGIN <plugin-relative path>, run from a copy of pr-check.py placed in a throwaway layout.
    const TWIN = ".codex-plugin/agents/code-reviewer.toml";
    const base = join(sandbox, "codexlay");
    mkdirSync(join(base, "plugins", "pro-ship", "scripts"), { recursive: true });
    copyFileSync(PRCHECK, join(base, "plugins", "pro-ship", "scripts", "pr-check.py"));
    const script = join(base, "plugins", "pro-ship", "scripts", "pr-check.py");
    rmSync(join(env.CLAUDE_CODE_PLUGIN_CACHE_DIR, "installed_plugins.json"), { force: true });
    const fr = mkrepo({
      ".claude-plugin/marketplace.json": JSON.stringify({ name: "m", plugins: [{ name: "pro-quality" }] }),
      [`plugins/pro-quality/${TWIN}`]: "developer_instructions = \"\"\"x\"\"\"\n",
    });
    const find = (...a) => pc(fr, ["find", "pro-quality", ...a], { script }).stdout.trim();
    add("k1 find with a plugin-relative path prints that path", "the repo copy", find(TWIN) === join(fr, "plugins", "pro-quality", TWIN), find(TWIN));
    add("k1b find with a .. path prints not-installed", "not-installed", find("../x.toml") === "not-installed" && find(".codex-plugin/../../x") === "not-installed", find("../x.toml"));
    add("k1c find with an absolute path prints not-installed", "not-installed", find("/etc/passwd") === "not-installed", find("/etc/passwd"));
    add("k1d find with a backslash path prints not-installed", "not-installed", find("a\\b/c") === "not-installed", find("a\\b/c"));
    add("k1e a relative path to a missing file prints not-installed", "not-installed", find(".codex-plugin/agents/none.toml") === "not-installed", find(".codex-plugin/agents/none.toml"));
    const plain = mkrepo({ ".claude-plugin/marketplace.json": JSON.stringify({ name: "m", plugins: [{ name: "pro-quality" }] }), "plugins/pro-quality/scripts/floor-guard.py": "x\n" });
    add("k1f the bare form still resolves under scripts/", "the scripts path", pc(plain, ["find", "pro-quality", "floor-guard.py"], { script }).stdout.trim() === join(plain, "plugins", "pro-quality", "scripts", "floor-guard.py"), "");

    // codex-trigger: setting by tier.
    // REVIEW.md is read from the base branch: the line is committed on main, the work is on feat.
    const trig = (line, tier, { headLine } = {}) => {
      const t = mkrepo(line === null ? {} : { "REVIEW.md": `# Review\n\n${line}\n` });
      git(t, "checkout", "-q", "-b", "feat");
      commit(t, { "f.txt": "1\n", ...(headLine === undefined ? {} : { "REVIEW.md": `# Review\n\n${headLine}\n` }) }, "feature");
      return pc(t, ["codex-trigger", "--tier", tier, "--base", "main"]).json;
    };
    const table = [
      [null, "high", { high: true, medium: false, low: false, unclassified: false }],
      ["codex-review: always", "always", { high: true, medium: true, low: true, unclassified: true }],
      ["codex-review: high", "high", { high: true, medium: false, low: false, unclassified: false }],
      ["codex-review: never", "never", { high: false, medium: false, low: false, unclassified: false }],
      ["CODEX-REVIEW: Never", "never", { high: false, medium: false, low: false, unclassified: false }],
      ["codex-review: sometimes", "high", { high: true, medium: false, low: false, unclassified: false }],
    ];
    for (const [line, setting, byTier] of table) {
      for (const [tier, want] of Object.entries(byTier)) {
        const j = trig(line, tier);
        add(`k2 codex-trigger ${line ?? "(no line)"} at ${tier}`, `run ${want}, setting ${setting}`,
          j?.run === want && j.setting === setting && typeof j.reason === "string" && j.reason.length > 0, JSON.stringify(j));
      }
    }
    add("k2b an unknown setting names the value in its reason", "reason holds sometimes", /sometimes/.test(trig("codex-review: sometimes", "high")?.reason || ""), JSON.stringify(trig("codex-review: sometimes", "high")));
    add("k2c tier unclassified under high says why", "reason tier unclassified", trig(null, "unclassified")?.reason === "tier unclassified", JSON.stringify(trig(null, "unclassified")));

    add("k2d a PR that sets never in its own REVIEW.md cannot turn the review off", "run true, setting high",
      trig("codex-review: high", "high", { headLine: "codex-review: never" })?.run === true && trig("codex-review: high", "high", { headLine: "codex-review: never" })?.setting === "high", JSON.stringify(trig("codex-review: high", "high", { headLine: "codex-review: never" })));
    add("k2e no REVIEW.md on the base falls back to the default even when the PR adds one", "setting high, tier medium not run",
      trig(null, "medium", { headLine: "codex-review: always" })?.setting === "high" && trig(null, "medium", { headLine: "codex-review: always" })?.run === false, JSON.stringify(trig(null, "medium", { headLine: "codex-review: always" })));

    // agree: two report files, deterministic pairing.
    const dir = join(sandbox, "agree");
    mkdirSync(dir, { recursive: true });
    const agree = (claude, codex) => {
      writeFileSync(join(dir, "code.md"), claude);
      writeFileSync(join(dir, "codex.md"), codex);
      return pc(fr, ["agree", "--code", join(dir, "code.md"), "--codex", join(dir, "codex.md")]).json;
    };
    const DASH = "—";
    const SPIKE = (loc, sev = "Important findings:") => `important: 1  nits: 0  pre-existing: 0  skipped: 0\nIgnored from the handoff: none.\n\n${sev}\n1. **Correctness · Pass 1 · Important** ${DASH} \`${loc}\` a failure scenario.\n\nNits: none.\nPre-existing: none.\n`;
    const CLAUDE = (loc, head = "Important") => `important: 1  nits: 0  pre-existing: 0  skipped: 0\n\n${head}\n- [correctness] ${loc} - x\n`;
    let g = agree(CLAUDE("src/a.py:10"), SPIKE("src/a.py:12"));
    add("k3 a Claude bullet and a Codex numbered item at nearby lines are agreed", "one agreed, no dispute",
      g?.counts?.agreed === 1 && g.counts.disputed === 0 && g.agreed?.length === 1 && g.code?.length === 1 && g.codex?.length === 1 && g.code[0].path === "src/a.py" && g.codex[0].start === 12, JSON.stringify(g));
    g = agree(CLAUDE("src/a.py:10", "Nits"), SPIKE("src/a.py:12"));
    add("k3b the same place rated nit and Important is disputed", "one disputed", g?.counts?.disputed === 1 && g.counts.agreed === 0 && g.disputed?.length === 1, JSON.stringify(g));
    g = agree(CLAUDE("src/a.py:10"), SPIKE("src/a.py:30"));
    add("k3c far apart lines give one code_only and one codex_only", "[0] and [0]", JSON.stringify(g?.code_only) === "[0]" && JSON.stringify(g?.codex_only) === "[0]" && g.counts.agreed === 0, JSON.stringify(g));
    g = agree(CLAUDE("src/a.py:10-20"), SPIKE("src/a.py:24"));
    add("k3d a range and a line within five agree", "agreed 1", g?.counts?.agreed === 1, JSON.stringify(g));
    g = agree(CLAUDE("src/a.py:10"), SPIKE("src/b.py:10"));
    add("k3e different paths never agree", "agreed 0", g?.counts?.agreed === 0 && g.code_only?.length === 1, JSON.stringify(g));
    g = agree("Important\n- no location here at all\n", SPIKE("src/a.py:10"));
    add("k3f a line with no location is not a finding", "no code findings", g?.code?.length === 0 && g.codex?.length === 1, JSON.stringify(g));
    g = agree(`Important\n- [a] src/a.py:10 - one\n- [b] src/a.py:12 - two\n`, SPIKE("src/a.py:11"));
    add("k3g one Codex finding pairs only once", "one agreed, one code_only", g?.counts?.agreed === 1 && g.code_only?.length === 1 && g.codex_only?.length === 0, JSON.stringify(g));
    g = agree(`## Pre-existing\n- [a] src/a.py:10 - one\n`, `Pre-existing:\n1. \`src/a.py:10\` old\n`);
    add("k3h Pre-existing sections are read and agree", "agreed 1", g?.counts?.agreed === 1 && g.code?.[0]?.severity === "pre-existing", JSON.stringify(g));

    g = agree(CLAUDE("app/users/[id]/page.tsx:10"), SPIKE("app/orders/[id]/page.tsx:10"));
    add("k3h2 bracketed route paths keep their full path and do not agree", "agreed 0, full paths",
      g?.counts?.agreed === 0 && g.code?.[0]?.path === "app/users/[id]/page.tsx" && g.codex?.[0]?.path === "app/orders/[id]/page.tsx", JSON.stringify(g));
    g = agree(CLAUDE("app/(shop)/cart/page.tsx:3"), SPIKE("app/(shop)/cart/page.tsx:4"));
    add("k3h3 a parenthesized route group path agrees with itself", "agreed 1", g?.counts?.agreed === 1 && g.code?.[0]?.path === "app/(shop)/cart/page.tsx", JSON.stringify(g));

    g = agree(`Important\n- [a] a race (src/a.py:10) - one\n`, SPIKE("src/a.py:10"));
    add("k3h4 a location wrapped in prose parentheses keeps a clean path", "path src/a.py, agreed 1", g?.code?.[0]?.path === "src/a.py" && g.counts.agreed === 1, JSON.stringify(g));

    g = agree(`Important\n- [a] ./src/a.py:10 - one\n`, `Important\n1. \`${fr}/src/a.py:12\` two\n`);
    add("k3i ./ and absolute-under-repo paths normalize and agree", "agreed 1, path src/a.py", g?.counts?.agreed === 1 && g.code?.[0]?.path === "src/a.py" && g.codex?.[0]?.path === "src/a.py", JSON.stringify(g));
    g = agree(`Important\n- [a] src/a.py:10 - one\n`, `Important:\n1. \`src/a.py:11\` two\n\nSkipped:\n1. \`src/b.py:5\` not a finding\n\nIgnored from the handoff:\n- \`src/c.py:7\` nor this\n`);
    add("k3j items under Skipped and Ignored headings are not collected", "one codex finding", g?.codex?.length === 1 && g.counts.agreed === 1, JSON.stringify(g));
    g = agree(`important: 2  nits: 0  pre-existing: 0  skipped: 0\nIgnored from the handoff: none\n\n- [a] src/a.py:10 - Important one\n- [b] src/b.py:4 - a nit here\n- [c] src/c.py:2 - plain\n`, SPIKE("src/a.py:11"));
    add("k3k an Ignored line is not a heading and later items keep a severity read inline", "three findings, important, nit, unknown",
      g?.code?.length === 3 && g.code[0].severity === "important" && g.code[1].severity === "nit" && g.code[2].severity === "unknown" && g.counts.agreed === 1, JSON.stringify(g));
    g = agree(`important: 1  nits: 0  pre-existing: 0  skipped: 0\n- [a] src/a.py:10 - x\n`, `Nits\n1. \`src/a.py:11\` y\n`);
    add("k3l the tally line is not a heading", "unknown severity", g?.code?.[0]?.severity === "unknown", JSON.stringify(g));
    {
      writeFileSync(join(dir, "empty.md"), "");
      writeFileSync(join(dir, "ok.md"), "Important\n- [a] src/a.py:10 - x\n");
      const ag = (c, x) => pc(fr, ["agree", "--code", c, "--codex", x]);
      let ar = ag(join(dir, "empty.md"), join(dir, "ok.md"));
      add("k3m an empty report refuses agree", "exit 1, message names it", ar.status === 1 && /missing or empty/.test(ar.stderr), ar.stdout + ar.stderr);
      ar = ag(join(dir, "ok.md"), join(dir, "nope.md"));
      add("k3n a missing report refuses agree", "exit 1, message names it", ar.status === 1 && /missing or empty/.test(ar.stderr), ar.stdout + ar.stderr);
    }

    // stamp with reviewers.codex
    const GOOD_RUN = { checks: ["build", "lint", "typecheck", "test"].map((step) => ({ step, command: `make ${step}`, status: "pass", exit_code: 0, output_tail: [] })), floor: "pass",
      mutation: { status: "killed", reason: null, file: "src/index.ts", accepted: false }, sources: { "floor-guard": "/x/floor-guard.py" } };
    const rv = (status, extra = {}) => ({ agent: status === "done" ? "pro-quality:code-reviewer" : null, status, blocking: 0, important: 0, range: null, ...extra });
    const REV = { code: rv("done", { range: "BASE..HEAD" }), security: rv("skipped-no-surface") };
    const CODEX = { agent: "codex:code-reviewer", status: "could-not-run", reason: "timeout", blocking: 0, important: 3, agreed: 0, disputed: 0, range: null };
    const sp = (codex) => {
      const repo = mkrepo({ "a.txt": "1\n" });
      const baseSha = git(repo, "rev-parse", "HEAD").stdout.trim();
      git(repo, "checkout", "-q", "-b", "feat");
      const head = commit(repo, { "a.txt": "2\n" }, "feature");
      mkdirSync(join(repo, ".pro-dev", "ship"), { recursive: true });
      writeFileSync(join(repo, ".pro-dev", "ship", "run.json"), JSON.stringify({ head, ...GOOD_RUN }));
      const r = pc(repo, ["stamp", "--base", baseSha, "--reviewers", JSON.stringify({ ...REV, verifier: { agent: "pro-ai-sdlc:verifier", status: "done", verdict: "pass", head }, ...(codex === undefined ? {} : { codex }) })]);
      let st = null;
      try { st = JSON.parse(readFileSync(join(repo, ".pro-dev", "ship", "pr-check.json"), "utf8")); } catch { /* none */ }
      return { r, st };
    };
    let x = sp(CODEX);
    add("k4 a could-not-run codex record with important 3 leaves result pass and is written", "pass, eight keys",
      x.r.status === 0 && x.st?.result === "pass" && Object.keys(x.st?.reviewers?.codex || {}).sort().join(",") === "agent,agreed,blocking,disputed,important,range,reason,status"
      && x.st?.reviewers?.codex?.important === 3, x.r.stdout + x.r.stderr);
    x = sp({ ...CODEX, blocking: 1 });
    add("k4b codex.blocking above 0 is refused", "exit 1", x.r.status === 1, x.r.stdout + x.r.stderr);
    for (const [label, rec] of [["status inline", { ...CODEX, status: "inline" }], ["a negative count", { ...CODEX, agreed: -1 }], ["a non-string reason", { ...CODEX, reason: 5 }], ["a non-object record", "oops"], ["a non-integer blocking", { ...CODEX, blocking: "x" }]]) {
      x = sp(rec);
      const c = x.st?.reviewers?.codex;
      add(`k4c a malformed codex record (${label}) becomes could-not-run and the stamp is written`, "pass, could-not-run, malformed codex record",
        x.r.status === 0 && x.st?.result === "pass" && c?.status === "could-not-run" && c?.reason === "malformed codex record" && c?.blocking === 0 && c?.important === 0, x.r.stdout + x.r.stderr);
    }
    x = sp(undefined);
    add("k4e no codex key writes no reviewers.codex", "pass, no codex key", x.r.status === 0 && x.st?.result === "pass" && !("codex" in (x.st?.reviewers || {})), x.r.stdout + x.r.stderr);
    x = sp({ ...CODEX, status: "done", important: 4, agreed: 1, disputed: 1, range: "A..B" });
    add("k4f a done codex record with findings never changes result", "pass", x.st?.result === "pass" && x.st?.reviewers?.codex?.status === "done", x.r.stdout + x.r.stderr);
  }

  // -------------------------------------------------------------------------
  // Step 2: discover (R3, AC3). Prints JSON and never writes.
  // -------------------------------------------------------------------------
  function discoverCases() {
    const cmds = (r) => Object.fromEntries((r.json?.steps || []).map((s) => [s.step, s.command]));
    const pkg = (scripts) => JSON.stringify({ name: "x", scripts });
    const four = { build: "b", lint: "l", typecheck: "t", test: "x" };
    const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);

    let repo = mkrepo({ "package.json": pkg(four), "pnpm-lock.yaml": "" });
    let r = pc(repo, ["discover"]);
    add("d1 package.json with pnpm-lock names pnpm run for all four", "pnpm run build, lint, typecheck, test",
      eq(cmds(r), { build: "pnpm run build", lint: "pnpm run lint", typecheck: "pnpm run typecheck", test: "pnpm run test" }), r.stdout + r.stderr);
    add("d1b discover writes nothing", "empty git status and no .pro-dev", git(repo, "status", "--short").stdout.trim() === "" && !existsSync(join(repo, ".pro-dev")), git(repo, "status", "--short").stdout);

    repo = mkrepo({ "package.json": pkg({ build: "b", test: "x" }), "tsconfig.json": "{}", "pnpm-lock.yaml": "" });
    r = pc(repo, ["discover"]);
    add("d2 tsconfig with no typecheck script gives tsc --noEmit through the package manager", "pnpm exec tsc --noEmit",
      cmds(r).typecheck === "pnpm exec tsc --noEmit" && cmds(r).lint === null, JSON.stringify(cmds(r)));

    repo = mkrepo({ "package.json": pkg(four), "bun.lock": "" });
    r = pc(repo, ["discover"]);
    add("d3 bun.lock gives bun run", "bun run build", cmds(r).build === "bun run build", JSON.stringify(cmds(r)));
    repo = mkrepo({ "package.json": pkg(four), "yarn.lock": "" });
    r = pc(repo, ["discover"]);
    add("d4 yarn.lock gives yarn run", "yarn run test", cmds(r).test === "yarn run test", JSON.stringify(cmds(r)));
    repo = mkrepo({ "package.json": pkg(four) });
    r = pc(repo, ["discover"]);
    add("d5 no lockfile gives npm run", "npm run lint", cmds(r).lint === "npm run lint", JSON.stringify(cmds(r)));

    repo = mkrepo({ "pyproject.toml": "[tool.ruff]\nline-length = 100\n[tool.mypy]\nstrict = true\n", "tests/test_a.py": "def test_a(): pass\n" });
    r = pc(repo, ["discover"]);
    add("d6 pyproject with ruff, mypy and tests", "ruff check, mypy ., pytest",
      cmds(r).lint === "ruff check" && cmds(r).typecheck === "mypy ." && cmds(r).test === "pytest" && cmds(r).build === null, JSON.stringify(cmds(r)));

    repo = mkrepo({ Makefile: "check:\n\techo ok\n" });
    r = pc(repo, ["discover"]);
    add("d7 a Makefile with only check gives make check", "make check, the four standard steps not-found",
      cmds(r).check === "make check" && cmds(r).build === null && cmds(r).test === null, JSON.stringify(cmds(r)));
    repo = mkrepo({ Makefile: "build:\n\ttrue\ntest:\n\ttrue\n" });
    r = pc(repo, ["discover"]);
    add("d7b Makefile build and test targets", "make build and make test", cmds(r).build === "make build" && cmds(r).test === "make test" && cmds(r).lint === null, JSON.stringify(cmds(r)));

    repo = mkrepo({});
    r = pc(repo, ["discover"]);
    add("d8 an empty repo reports four not-found", "build, lint, typecheck, test all not-found",
      (r.json?.steps || []).length === 4 && r.json.steps.every((s) => s.command === null && s.status === "not-found"), r.stdout + r.stderr);

    repo = mkrepo({
      "package.json": pkg(four), "pnpm-lock.yaml": "",
      "CLAUDE.md": "# X\n\n## Verifying your work\n\n```bash\n# a comment\nnode tests/check.mjs\nmake lint\n```\n",
    });
    r = pc(repo, ["discover"]);
    add("d9 a CLAUDE.md verify block is the whole list and skips package.json", "verify:1 and verify:2 only",
      eq((r.json?.steps || []).map((s) => [s.step, s.command]), [["verify:1", "node tests/check.mjs"], ["verify:2", "make lint"]]), r.stdout + r.stderr);
    repo = mkrepo({ "AGENTS.md": "## Verification\n\n```sh\nnot this\n```\n```bash\nmake t\n```\n" });
    r = pc(repo, ["discover"]);
    add("d9b AGENTS.md is read and the first bash block wins", "verify:1 make t", eq((r.json?.steps || []).map((s) => s.command), ["make t"]), r.stdout + r.stderr);
    repo = mkrepo({ "CLAUDE.md": "## Verify\n\n```bash\ntrue\n```\n\npr-check timeout: 900\n" });
    r = pc(repo, ["discover"]);
    add("d10 the pr-check timeout line is reported", "timeout 900", r.json?.timeout === 900, r.stdout);
    repo = mkrepo({ "CLAUDE.md": "## Verify\n\n```bash\necho one \\\n  two \\\n  three\necho four\n```\n" });
    r = pc(repo, ["discover"]);
    add("d11 a backslash continuation joins into one step", "two steps, the first holds one two three",
      (r.json?.steps || []).length === 2 && /^echo one\s+two\s+three$/.test(r.json.steps[0].command) && r.json.steps[1].command === "echo four", r.stdout + r.stderr);
    repo = mkrepo({});
    r = pc(repo, ["discover"]);
    add("d10b the default timeout is 300", "timeout 300", r.json?.timeout === 300, r.stdout);
  }

  // -------------------------------------------------------------------------
  // Step 3: run, one step per call (R4, N5, AC4).
  // -------------------------------------------------------------------------
  function runCases() {
    const verify = (cmds, extra = "") => ({ "CLAUDE.md": `## Verify\n\n\`\`\`bash\n${cmds.join("\n")}\n\`\`\`\n${extra}` });
    const runJson = (repo) => { try { return JSON.parse(readFileSync(join(repo, ".pro-dev", "ship", "run.json"), "utf8")); } catch { return null; } };
    const check = (repo, step) => (runJson(repo)?.checks || []).find((c) => c.step === step);

    let repo = mkrepo(verify(["echo hello", "sh -c 'echo boom; exit 3'", "echo third"]));
    let head = git(repo, "rev-parse", "HEAD").stdout.trim();
    let r = pc(repo, ["run", "--step", "verify:1"]);
    let c = check(repo, "verify:1");
    add("r1 a passing command records pass, exit 0 and its output", "status pass, exit_code 0, tail [hello]",
      r.status === 0 && c?.status === "pass" && c.exit_code === 0 && c.command === "echo hello" && JSON.stringify(c.output_tail) === '["hello"]', r.stdout + r.stderr);
    add("r1b run.json is keyed by HEAD", "head equals HEAD", runJson(repo)?.head === head, JSON.stringify(runJson(repo)));
    add("r1c .pro-dev is excluded and the tree stays clean", "git status empty",
      git(repo, "status", "--short").stdout.trim() === "", git(repo, "status", "--short").stdout);
    r = pc(repo, ["run", "--step", "verify:2"]);
    c = check(repo, "verify:2");
    add("r2 a failing command records fail and its exit code", "status fail, exit_code 3",
      c?.status === "fail" && c.exit_code === 3 && c.output_tail.includes("boom"), r.stdout + r.stderr);
    add("r2b a second --step merges into run.json", "both records present", !!check(repo, "verify:1") && !!check(repo, "verify:2") && runJson(repo)?.checks.length === 2, JSON.stringify(runJson(repo)));
    pc(repo, ["run", "--step", "verify:1"]);
    add("r2c rerunning a step replaces its record", "still two records", runJson(repo)?.checks.length === 2, JSON.stringify(runJson(repo)));
    r = pc(repo, ["run", "--step", "nonsense"]);
    add("r2d an unknown step name is refused", "non-zero exit", r.status !== 0, r.stdout);

    const pidFile = join(sandbox, "sleeper.pid");
    repo = mkrepo(verify([`sh -c 'sleep 30 & echo $! > ${pidFile}; wait'`], "\npr-check timeout: 1\n"));
    const t0 = Date.now();
    r = pc(repo, ["run", "--step", "verify:1"]);
    c = check(repo, "verify:1");
    add("r3 a sleeping command is killed at the limit and records timeout", "status timeout, exit_code null, under 15 s",
      c?.status === "timeout" && c.exit_code === null && Date.now() - t0 < 15000, r.stdout + r.stderr);
    let alive = true;
    try { process.kill(Number(readFileSync(pidFile, "utf8").trim()), 0); } catch { alive = false; }
    add("r3b the whole process group is killed on timeout", "the grandchild sleeper is gone", !alive, `pid ${readFileSync(pidFile, "utf8")}`);

    repo = mkrepo(verify(["seq 1 50"]));
    pc(repo, ["run", "--step", "verify:1"]);
    c = check(repo, "verify:1");
    add("r4 output longer than 20 lines is tailed to 20", "20 lines, 31 to 50", c?.output_tail.length === 20 && c.output_tail[0] === "31" && c.output_tail[19] === "50", JSON.stringify(c));

    const tokens = ["ghp_" + "a1B2".repeat(9), "sk-ant-" + "api03-" + "Zz9".repeat(10), "AKIA" + "IOSFODNN7EXAMPLE"];
    repo = mkrepo(verify(tokens.map((t) => `echo token=${t}`)));
    for (let i = 1; i <= 3; i++) pc(repo, ["run", "--step", `verify:${i}`]);
    const all = JSON.stringify(runJson(repo));
    add("r5 ghp_, sk-ant- and AKIA tokens in output become [redacted]", "no token survives and [redacted] appears",
      tokens.every((t) => !all.includes(t)) && (all.match(/\[redacted\]/g) || []).length >= 3, all);

    // Tokens are built at run time so no literal credential sits in this file.
    const rep = (a, n) => a.repeat(n);
    const tokens2 = ["sk-proj-" + rep("Ab1_", 10), "npm_" + rep("aB3", 12), "sk_live_" + rep("Z9y", 10), "sk_test_" + rep("Q8w", 10),
      "xoxb-" + rep("1234-", 4) + "abcd", "glpat-" + rep("x1", 12), "ghs_" + rep("a1B2", 9), "github_pat_" + rep("Aa1_", 12)];
    repo = mkrepo(verify(tokens2.map((t) => `echo token=${t}`)));
    for (let i = 1; i <= tokens2.length; i++) pc(repo, ["run", "--step", `verify:${i}`]);
    const all2 = JSON.stringify(runJson(repo));
    add("r5b sk-proj-, npm_, sk_live_, sk_test_, xoxb-, glpat-, ghs_ and github_pat_ tokens are redacted", "no token survives",
      tokens2.every((t) => !all2.includes(t.slice(0, 14))) && (all2.match(/\[redacted\]/g) || []).length >= tokens2.length, all2);

    repo = mkrepo(verify(["echo hi"]));
    writeFileSync(join(repo, ".gitkeep"), "changed\n");
    r = pc(repo, ["run", "--step", "verify:1"]);
    add("r6 run refuses a dirty tree and names the file", "exit 1, message names .gitkeep, no run.json",
      r.status === 1 && /\.gitkeep/.test(r.stderr) && /commit/i.test(r.stderr) && !existsSync(join(repo, ".pro-dev", "ship", "run.json")), r.stdout + r.stderr);
    writeFileSync(join(repo, ".gitkeep"), "");
    r = pc(repo, ["run", "--step", "verify:1"]);
    add("r6b the same run passes on a clean tree", "exit 0", r.status === 0, r.stderr);

    repo = mkrepo(verify(["echo one", "echo two"]));
    r = pc(repo, ["run"]);
    add("r7 run with no step runs every discovered step and the floor", "two checks and a floor entry",
      r.status === 0 && runJson(repo)?.checks.length === 2 && typeof runJson(repo)?.floor === "string", r.stdout + r.stderr);
    repo = mkrepo({});
    pc(repo, ["run", "--step", "build"]);
    c = check(repo, "build");
    add("r8 a step with no command records not-found", "not-found, command null, empty tail",
      c?.status === "not-found" && c.command === null && c.exit_code === null && c.output_tail.length === 0, JSON.stringify(runJson(repo)));
  }
  // -------------------------------------------------------------------------
  // Step 4: sibling lookup and the floor step (R5, R28).
  // -------------------------------------------------------------------------
  function findFloorCases() {
    const FAKE = "import os, sys\nprint('fake floor-guard', sys.argv[1:])\nsys.exit(int(os.environ.get('FAKE_FLOOR', '0')))\n";
    let layN = 0;
    // A copy of pr-check.py in a chosen layout: "cache" is cache/mkt/pro-ship/0.3.0, "place" is plugins/pro-ship.
    const layout = (kind, { sibling = false } = {}) => {
      const base = join(sandbox, `lay${++layN}`);
      const own = kind === "cache" ? join(base, "cache", "mkt", "pro-ship", "0.3.0") : join(base, "plugins", "pro-ship");
      mkdirSync(join(own, "scripts"), { recursive: true });
      copyFileSync(PRCHECK, join(own, "scripts", "pr-check.py"));
      if (sibling) {
        mkdirSync(join(base, "plugins", "pro-quality", "scripts"), { recursive: true });
        writeFileSync(join(base, "plugins", "pro-quality", "scripts", "floor-guard.py"), FAKE);
      }
      return { base, script: join(own, "scripts", "pr-check.py") };
    };
    const install = (name) => { const d = join(sandbox, "inst", `${name}${++layN}`); mkdirSync(join(d, "scripts"), { recursive: true }); writeFileSync(join(d, "scripts", "floor-guard.py"), FAKE); return d; };
    const records = (obj) => writeFileSync(join(env.CLAUDE_CODE_PLUGIN_CACHE_DIR, "installed_plugins.json"), JSON.stringify({ version: 2, plugins: obj }));
    const none = () => rmSync(join(env.CLAUDE_CODE_PLUGIN_CACHE_DIR, "installed_plugins.json"), { force: true });
    const find = (repo, lay) => pc(repo, ["find", "pro-quality", "floor-guard.py"], { script: lay.script }).stdout.trim();

    const repo = mkrepo({});
    const userDir = install("user"), projDir = install("proj"), otherDir = install("other"), foreign = install("foreign");

    let lay = layout("place", { sibling: true });
    records({ "pro-quality@mkt": [{ scope: "user", installPath: userDir, version: "1" }] });
    add("f1 an in-place sibling folder wins over any record", "the plugins/pro-quality path",
      find(repo, lay) === join(lay.base, "plugins", "pro-quality", "scripts", "floor-guard.py"), find(repo, lay));

    lay = layout("cache");
    records({ "pro-quality@mkt": [{ scope: "user", installPath: userDir, version: "1" }, { scope: "project", projectPath: repo, installPath: projDir, version: "2" }] });
    add("f2 a project record for this repo beats the user record", "the project install", find(repo, lay) === join(projDir, "scripts", "floor-guard.py"), find(repo, lay));

    records({ "pro-quality@mkt": [{ scope: "user", installPath: userDir, version: "1" }, { scope: "project", projectPath: join(sandbox, "elsewhere"), installPath: otherDir, version: "3" }] });
    add("f3 a project record for another repo is ignored and the user record is used", "the user install", find(repo, lay) === join(userDir, "scripts", "floor-guard.py"), find(repo, lay));

    records({ "pro-quality@mkt": [{ scope: "user", installPath: userDir, version: "1" }, { scope: "local", projectPath: sandbox, installPath: projDir, version: "2" }] });
    add("f3b a local record for an ancestor of the repo counts", "the local install", find(repo, lay) === join(projDir, "scripts", "floor-guard.py"), find(repo, lay));

    { const linked = join(sandbox, "linked-wt");
      git(repo, "worktree", "add", "-q", "-b", "linked-wt", linked);
      records({ "pro-quality@mkt": [{ scope: "local", projectPath: repo, installPath: projDir, version: "2" }] });
      add("f3d a local record for the main checkout counts in its linked worktree", "the local install", find(linked, lay) === join(projDir, "scripts", "floor-guard.py"), find(linked, lay));
      git(repo, "worktree", "remove", "--force", linked);
      git(repo, "branch", "-q", "-D", "linked-wt"); }

    records({ "pro-quality@other": [{ scope: "user", installPath: foreign, version: "1" }] });
    add("f3c a record from another marketplace is ignored", "not-installed", find(repo, lay) === "not-installed", find(repo, lay));

    records({ "pro-quality@mkt": [{ scope: "user", installPath: join(sandbox, "gone"), version: "1" }] });
    add("f3d a record whose install folder lacks the script is skipped", "not-installed", find(repo, lay) === "not-installed", find(repo, lay));

    none();
    add("f4 no installed_plugins.json gives not-installed", "not-installed", find(repo, lay) === "not-installed", find(repo, lay));

    const dog = mkrepo({ ".claude-plugin/marketplace.json": JSON.stringify({ name: "m", plugins: [{ name: "pro-quality", source: "./plugins/pro-quality" }] }), "plugins/pro-quality/scripts/floor-guard.py": FAKE });
    add("f5 the repo's own plugins/ copy is used when its marketplace lists the plugin", "the repo path", find(dog, lay) === join(dog, "plugins", "pro-quality", "scripts", "floor-guard.py"), find(dog, lay));
    const unlisted = mkrepo({ ".claude-plugin/marketplace.json": JSON.stringify({ name: "m", plugins: [] }), "plugins/pro-quality/scripts/floor-guard.py": FAKE });
    add("f5b a plugins/ copy the marketplace does not list is not used", "not-installed", find(unlisted, lay) === "not-installed", find(unlisted, lay));

    // find --enabled (reaching-done m1): /ship grades only when pro-ai-sdlc is installed and enabled.
    {
      const sdlc = (n) => { const d = join(sandbox, "inst", `sdlc${n}`); mkdirSync(join(d, "scripts"), { recursive: true }); writeFileSync(join(d, "scripts", "lessons.py"), "# lessons\n"); return d; };
      const findE = (r, l) => pc(r, ["find", "--enabled", "pro-ai-sdlc", "lessons.py"], { script: l.script }).stdout.trim();
      const cacheLay = layout("cache");
      const er = mkrepo({});
      const d1 = sdlc(1);
      records({ "pro-ai-sdlc@mkt": [{ scope: "user", installPath: d1, version: "1" }] });
      add("f6 find --enabled resolves an enabled user install", "the install path", findE(er, cacheLay) === join(d1, "scripts", "lessons.py"), findE(er, cacheLay));
      mkdirSync(join(env.HOME, ".claude"), { recursive: true });
      writeFileSync(join(env.HOME, ".claude", "settings.json"), JSON.stringify({ enabledPlugins: { "pro-ai-sdlc@mkt": false } }));
      add("f6b find --enabled treats an install disabled in settings as missing", "not-installed", findE(er, cacheLay) === "not-installed", findE(er, cacheLay));
      add("f6c plain find still resolves the disabled install", "the install path", pc(er, ["find", "pro-ai-sdlc", "lessons.py"], { script: cacheLay.script }).stdout.trim() === join(d1, "scripts", "lessons.py"), "");
      rmSync(join(env.HOME, ".claude"), { recursive: true, force: true });
      none();
      const own = mkrepo({ ".claude-plugin/marketplace.json": JSON.stringify({ name: "m", plugins: [{ name: "pro-ai-sdlc", source: "./plugins/pro-ai-sdlc" }] }), "plugins/pro-ai-sdlc/scripts/lessons.py": "# lessons\n" });
      add("f6d find --enabled never counts the repo's own plugins/ folder", "not-installed", findE(own, cacheLay) === "not-installed", findE(own, cacheLay));
      // The in-place sibling never counts for --enabled, so a user-level disable is not bypassed by the layout.
      const placeLay = layout("place");
      mkdirSync(join(placeLay.base, "plugins", "pro-ai-sdlc", "scripts"), { recursive: true });
      writeFileSync(join(placeLay.base, "plugins", "pro-ai-sdlc", "scripts", "lessons.py"), "# lessons\n");
      const d2 = sdlc(2);
      records({ "pro-ai-sdlc@mkt": [{ scope: "user", installPath: d2, version: "1" }] });
      mkdirSync(join(env.HOME, ".claude"), { recursive: true });
      writeFileSync(join(env.HOME, ".claude", "settings.json"), JSON.stringify({ enabledPlugins: { "pro-ai-sdlc@mkt": false } }));
      add("f6e find --enabled ignores the in-place sibling when the user settings disable the plugin", "not-installed", findE(er, placeLay) === "not-installed", findE(er, placeLay));
      rmSync(join(env.HOME, ".claude"), { recursive: true, force: true });
      add("f6e2 find --enabled in the in-place layout uses the enabled install record", "the install path", findE(er, placeLay) === join(d2, "scripts", "lessons.py"), findE(er, placeLay));
      // A local-scope disable in .claude/settings.local.json counts for --enabled.
      const lr = mkrepo({});
      const d3 = sdlc(3);
      records({ "pro-ai-sdlc@mkt": [{ scope: "local", projectPath: lr, installPath: d3, version: "1" }] });
      add("f6f find --enabled resolves a local record for this repo", "the install path", findE(lr, cacheLay) === join(d3, "scripts", "lessons.py"), findE(lr, cacheLay));
      mkdirSync(join(lr, ".claude"), { recursive: true });
      writeFileSync(join(lr, ".claude", "settings.local.json"), JSON.stringify({ enabledPlugins: { "pro-ai-sdlc@mkt": false } }));
      add("f6g find --enabled treats a settings.local.json disable as missing", "not-installed", findE(lr, cacheLay) === "not-installed", findE(lr, cacheLay));
      rmSync(join(lr, ".claude"), { recursive: true, force: true });
      // A local record for the main checkout counts in a linked worktree beside it, as plain find does.
      const wt = join(sandbox, "sdlc-linked-wt");
      git(lr, "worktree", "add", "-q", "-b", "sdlc-linked-wt", wt);
      add("f6h find --enabled counts a local record for the main checkout in its linked worktree", "the install path", findE(wt, cacheLay) === join(d3, "scripts", "lessons.py"), findE(wt, cacheLay));
      mkdirSync(join(lr, ".claude"), { recursive: true });
      writeFileSync(join(lr, ".claude", "settings.local.json"), JSON.stringify({ enabledPlugins: { "pro-ai-sdlc@mkt": false } }));
      add("f6i a settings.local.json disable in the main checkout holds in the linked worktree", "not-installed", findE(wt, cacheLay) === "not-installed", findE(wt, cacheLay));
      git(lr, "worktree", "remove", "--force", wt);
      git(lr, "branch", "-q", "-D", "sdlc-linked-wt");
      // Claude Code precedence: user, then project .claude/settings.json, then .claude/settings.local.json; the later one wins.
      rmSync(join(lr, ".claude"), { recursive: true, force: true });
      const setUser = (v) => { mkdirSync(join(env.HOME, ".claude"), { recursive: true }); writeFileSync(join(env.HOME, ".claude", "settings.json"), JSON.stringify({ enabledPlugins: { "pro-ai-sdlc@mkt": v } })); };
      const setRepo = (name, v) => { mkdirSync(join(lr, ".claude"), { recursive: true }); writeFileSync(join(lr, ".claude", name), JSON.stringify({ enabledPlugins: { "pro-ai-sdlc@mkt": v } })); };
      const clearAll = () => { rmSync(join(env.HOME, ".claude"), { recursive: true, force: true }); rmSync(join(lr, ".claude"), { recursive: true, force: true }); };
      setUser(false); setRepo("settings.json", true);
      add("f6j a user false overridden by a project true counts as enabled", "the install path", findE(lr, cacheLay) === join(d3, "scripts", "lessons.py"), findE(lr, cacheLay));
      clearAll(); setUser(true); setRepo("settings.local.json", false);
      add("f6k a user true overridden by a local false is not-installed", "not-installed", findE(lr, cacheLay) === "not-installed", findE(lr, cacheLay));
      clearAll(); setRepo("settings.json", true); setRepo("settings.local.json", false);
      add("f6l a project true overridden by a local false is not-installed", "not-installed", findE(lr, cacheLay) === "not-installed", findE(lr, cacheLay));
      clearAll();
      none();
    }

    // run --step floor maps exit 0, 1 and 2 (R5).
    lay = layout("place", { sibling: true });
    const floorRepo = mkrepo({});
    const floorOf = (code) => {
      const r = pc(floorRepo, ["run", "--step", "floor"], { script: lay.script, env: { FAKE_FLOOR: String(code) } });
      return r.json;
    };
    add("f6 floor exit 0 is pass and the path used is recorded", "pass with sources.floor-guard",
      floorOf(0)?.floor === "pass" && floorOf(0).sources["floor-guard"] === join(lay.base, "plugins", "pro-quality", "scripts", "floor-guard.py"), JSON.stringify(floorOf(0)));
    add("f6b floor exit 1 is findings", "findings", floorOf(1)?.floor === "findings", JSON.stringify(floorOf(1)));
    add("f6c floor exit 2 is could-not-run", "could-not-run", floorOf(2)?.floor === "could-not-run", JSON.stringify(floorOf(2)));
    add("f6d a crash with another exit code is could-not-run", "could-not-run", floorOf(7)?.floor === "could-not-run", JSON.stringify(floorOf(7)));
    lay = layout("cache");
    const r = pc(floorRepo, ["run", "--step", "floor"], { script: lay.script });
    add("f7 a missing guard is not-installed", "not-installed in floor and sources",
      r.json?.floor === "not-installed" && r.json.sources["floor-guard"] === "not-installed", r.stdout + r.stderr);
    add("f7b the floor step leaves the tree clean", "empty git status", git(floorRepo, "status", "--short").stdout.trim() === "", git(floorRepo, "status", "--short").stdout);
  }
  // -------------------------------------------------------------------------
  // Step 5: the mutation check (R29, AC14, AC15). After every case the tree is clean and
  // the changed file is byte-identical to HEAD.
  // -------------------------------------------------------------------------
  function mutationCases() {
    const LIB0 = "def f(x):\n    return 0\n";
    const LIB1 = "def f(x):\n    if x > 5:\n        return 1\n    return 0\n";
    const TEST_NOASSERT = "import lib\nprint('ok')\n";
    const TEST_ASSERT = "import lib\nassert lib.f(10) == 1\nassert lib.f(0) == 0\nprint('ok')\n";
    const VERIFY = "## Verify\n\n```bash\npython3 test_lib.py\n```\n";
    // main holds `before`; a feature commit applies `after`. Returns the repo and the base sha.
    const scenario = (before, after, extra = "") => {
      const repo = mkrepo({ "CLAUDE.md": VERIFY + extra, ...before });
      const baseSha = git(repo, "rev-parse", "HEAD").stdout.trim();
      git(repo, "checkout", "-q", "-b", "feat");
      commit(repo, after, "feature");
      return { repo, baseSha };
    };
    const mutate = (s, extraArgs = [], opts = {}) => pc(s.repo, ["run", "--step", "mutation", "--base", s.baseSha, ...extraArgs], opts);
    const intact = (s, file) => {
      const committed = spawnSync("git", ["show", `HEAD:${file}`], { cwd: s.repo, env });
      return git(s.repo, "status", "--short").stdout.trim() === "" && Buffer.compare(bytes(join(s.repo, file)), committed.stdout) === 0;
    };
    const mut = (r) => r.json?.mutation;

    let s = scenario({ "lib.py": LIB0, "test_lib.py": TEST_NOASSERT }, { "lib.py": LIB1 });
    let r = mutate(s);
    add("m1 an added untested condition survives", "survived on lib.py, accepted false, reason null",
      mut(r)?.status === "survived" && mut(r).file === "lib.py" && mut(r).reason === null && mut(r).accepted === false, r.stdout + r.stderr);
    add("m1b the tree is clean and lib.py matches HEAD", "clean and identical", intact(s, "lib.py"), git(s.repo, "status", "--short").stdout);

    s = scenario({ "lib.py": LIB0, "test_lib.py": TEST_ASSERT }, { "lib.py": LIB1 });
    r = mutate(s);
    add("m2 the same condition with a test that covers it is killed", "killed on lib.py", mut(r)?.status === "killed" && mut(r).file === "lib.py", r.stdout + r.stderr);
    add("m2b the tree is clean and lib.py matches HEAD", "clean and identical", intact(s, "lib.py"), git(s.repo, "status", "--short").stdout);

    s = scenario({ "lib.py": LIB1, "test_lib.py": TEST_NOASSERT }, { "test_lib.py": TEST_ASSERT });
    r = mutate(s);
    add("m3 a test-only diff is skipped", "skipped, test-only diff, file null", mut(r)?.status === "skipped" && mut(r).reason === "test-only diff" && mut(r).file === null, r.stdout + r.stderr);

    s = scenario({ "lib.py": LIB0, "test_lib.py": TEST_NOASSERT }, { "lib.py": LIB1 });
    r = mutate(s, ["--tier", "low"]);
    add("m4 tier low is skipped", "skipped, low tier", mut(r)?.status === "skipped" && mut(r).reason === "low tier", r.stdout + r.stderr);
    add("m4b low tier left the tree clean", "clean and identical", intact(s, "lib.py"), "");
    for (const t of ["medium", "high", "unclassified"]) {
      s = scenario({ "lib.py": LIB0, "test_lib.py": TEST_ASSERT }, { "lib.py": LIB1 });
      r = mutate(s, ["--tier", t]);
      add(`m4c tier ${t} runs the mutation step`, "killed on lib.py", mut(r)?.status === "killed" && mut(r).file === "lib.py", r.stdout + r.stderr);
    }

    s = scenario({ "lib.py": LIB0, "test_lib.py": TEST_NOASSERT }, { "lib.py": "def f(x):\n    y = 3\n    return 0\n" });
    r = mutate(s);
    add("m5 a diff with no condition is skipped", "skipped, no condition found", mut(r)?.status === "skipped" && mut(r).reason === "no condition found", r.stdout + r.stderr);

    s = scenario({ "lib.py": LIB0, "test_lib.py": TEST_NOASSERT }, { "lib.py": LIB1 });
    git(s.repo, "rm", "-q", "CLAUDE.md");
    git(s.repo, "commit", "-q", "-m", "drop verify block");
    r = mutate(s);
    add("m6 no runnable test command is could-not-run", "could-not-run, no runnable test command", mut(r)?.status === "could-not-run" && mut(r).reason === "no runnable test command", r.stdout + r.stderr);
    add("m6b could-not-run left the tree clean", "clean and identical", intact(s, "lib.py"), "");

    s = scenario({ "lib2.py": LIB0, "test_lib.py": TEST_NOASSERT }, { "lib2.py": LIB1 });
    r = mutate(s);
    add("m7 a changed file no test names is skipped", "skipped, no related tests", mut(r)?.status === "skipped" && mut(r).reason === "no related tests", r.stdout + r.stderr);

    // An operator flip on a plain comparison and an && in JavaScript.
    s = scenario({ "lib.py": LIB0, "test_lib.py": TEST_ASSERT }, { "lib.py": "def f(x):\n    return 1 if x > 5 and x < 100 else 0\n" });
    r = mutate(s);
    add("m7b an operator flip on a one-line conditional is killed by a covering test", "killed", mut(r)?.status === "killed", r.stdout + r.stderr);
    add("m7c the tree is clean after the operator flip", "clean and identical", intact(s, "lib.py"), "");

    // A test command that outlives the limit: killed mid-run, file restored.
    const SLOW = "## Verify\n\n```bash\nsh -c 'sleep 30; python3 test_lib.py'\n```\n\npr-check timeout: 1\n";
    s = scenario({ "lib.py": LIB0, "test_lib.py": TEST_ASSERT }, { "lib.py": LIB1, "CLAUDE.md": SLOW });
    r = mutate(s);
    add("m8 a test command killed mid-run is could-not-run", "could-not-run, test command timed out", mut(r)?.status === "could-not-run" && mut(r).reason === "test command timed out", r.stdout + r.stderr);
    add("m8b the file is restored after the kill", "clean and identical", intact(s, "lib.py"), git(s.repo, "status", "--short").stdout);

    // The script itself is terminated mid-run: the finally path restores the file.
    const SLOW2 = "## Verify\n\n```bash\nsh -c 'sleep 30; python3 test_lib.py'\n```\n";
    s = scenario({ "lib.py": LIB0, "test_lib.py": TEST_ASSERT }, { "lib.py": LIB1, "CLAUDE.md": SLOW2 });
    spawnSync("sh", ["-c", `python3 "$0" run --step mutation --base ${s.baseSha} >/dev/null 2>&1 & p=$!; sleep 2; kill -TERM $p; wait $p`, PRCHECK], { cwd: s.repo, env, timeout: 30000 });
    add("m9 the script killed with SIGTERM mid-run leaves the tree clean", "clean and identical", intact(s, "lib.py"), git(s.repo, "status", "--short").stdout);

    // JSX and generics: only operators with a space on both sides are flipped.
    s = scenario({ "lib.tsx": "export const f = (a, b) => 0;\n", "test_lib.py": "import sys\nsrc = open('lib.tsx').read()\nsys.exit(0 if 'return <Spinner />' in src else 1)\n" },
      { "lib.tsx": "export const f = (a, b) => {\n  return <Spinner />;\n  if (a < b) { return 1; }\n};\n" });
    r = mutate(s);
    add("m13 a JSX line is never mutated, the spaced comparison is", "survived (a mutated JSX line would break the test and read killed)", mut(r)?.status === "survived" && mut(r).file === "lib.tsx", r.stdout + r.stderr);
    s = scenario({ "lib.tsx": "export const f = (a, b) => 0;\n", "test_lib.py": "print('ok')\n" },
      { "lib.tsx": "export const f = (a: Array<string>) => {\n  return <Spinner />;\n};\n" });
    r = mutate(s);
    add("m13b a diff whose only angle brackets touch a letter is skipped", "skipped, no condition found", mut(r)?.status === "skipped" && mut(r).reason === "no condition found", r.stdout + r.stderr);

    {
      const v = mkrepo({ "CLAUDE.md": "## Verify\n\n```bash\necho a\necho b\n```\n" });
      let x = pc(v, ["run", "--step", "verify:1"]);
      x = pc(v, ["run", "--step", "verify:2"]);
      add("m15 run prints only the step just run", "one check, verify:2, and the head", x.json?.checks?.length === 1 && x.json.checks[0].step === "verify:2" && typeof x.json.head === "string", x.stdout + x.stderr);
    }

    // Line numbers come from git (newlines only); a form feed must not shift the mutated line.
    s = scenario({ "lib.py": "X = 1\x0c\ndef f(x):\n    return 0\n", "test_lib.py": TEST_NOASSERT }, { "lib.py": "X = 1\x0c\ndef f(x):\n    if x > 5:\n        return 1\n    return 0\n" });
    r = mutate(s);
    add("m10 a form feed before the changed line does not shift the mutation", "survived (a wrong line would break the file and read killed)", mut(r)?.status === "survived", r.stdout + r.stderr);
    add("m10b the bytes are restored exactly", "clean and identical", intact(s, "lib.py"), git(s.repo, "status", "--short").stdout);

    // A signal mid-run restores the file and kills the test child. SIGKILL cannot be caught, so a
    // restore marker is left and the next run recovers from it before the dirty-tree refusal.
    for (const sig of ["HUP", "INT"]) {
      const pidf = join(sandbox, `m11-${sig}.pid`);
      const SLOWP = `## Verify\n\n\`\`\`bash\nsh -c 'sleep 30 & echo $! > ${pidf}; wait; python3 test_lib.py'\n\`\`\`\n`;
      s = scenario({ "lib.py": LIB0, "test_lib.py": TEST_ASSERT }, { "lib.py": LIB1, "CLAUDE.md": SLOWP });
      spawnSync("sh", ["-c", `python3 "$0" run --step mutation --base ${s.baseSha} >/dev/null 2>&1 & p=$!; sleep 2; kill -${sig} $p; wait $p`, PRCHECK], { cwd: s.repo, env, timeout: 30000 });
      add(`m11 SIG${sig} mid-run leaves the tree clean`, "clean and identical", intact(s, "lib.py"), git(s.repo, "status", "--short").stdout);
      let alive = true;
      try { process.kill(Number(readFileSync(pidf, "utf8").trim()), 0); } catch { alive = false; }
      add(`m11b SIG${sig} mid-run kills the test child`, "the sleeper is gone", !alive, `pid ${readFileSync(pidf, "utf8")}`);
      add(`m11c SIG${sig} leaves no restore marker`, "no marker", !existsSync(join(s.repo, ".pro-dev", "ship", "restore.json")), "");
    }
    {
      const SLOWK = "## Verify\n\n```bash\nsh -c 'sleep 4; python3 test_lib.py'\n```\n";
      s = scenario({ "lib.py": LIB0, "test_lib.py": TEST_ASSERT }, { "lib.py": LIB1, "CLAUDE.md": SLOWK });
      spawnSync("sh", ["-c", `python3 "$0" run --step mutation --base ${s.baseSha} >/dev/null 2>&1 & p=$!; sleep 1.5; kill -KILL $p; wait $p`, PRCHECK], { cwd: s.repo, env, timeout: 30000 });
      add("m12 after SIGKILL the file is left mutated with a restore marker", "dirty and a marker", git(s.repo, "status", "--short").stdout.includes("lib.py") && existsSync(join(s.repo, ".pro-dev", "ship", "restore.json")), git(s.repo, "status", "--short").stdout);
      spawnSync("sleep", ["4"]);
      r = pc(s.repo, ["run", "--step", "verify:1"]);
      add("m12b the next run restores the file, removes the marker and proceeds", "exit 0, clean and identical, no marker",
        r.status === 0 && intact(s, "lib.py") && !existsSync(join(s.repo, ".pro-dev", "ship", "restore.json")), r.stdout + r.stderr + git(s.repo, "status", "--short").stdout);
    }
  }
  // -------------------------------------------------------------------------
  // Step 6: stamp (R11 to R15, AC8, AC9, AC16). The contract is docs/pr-check-stamp.md.
  // -------------------------------------------------------------------------
  function stampCases() {
    const fixture = JSON.parse(readFileSync(join(FIXTURES, "valid-pass.json"), "utf8"));
    const passCheck = (step) => ({ step, command: `make ${step}`, status: "pass", exit_code: 0, output_tail: [] });
    const GOOD_RUN = { checks: ["build", "lint", "typecheck", "test"].map(passCheck), floor: "pass",
      mutation: { status: "killed", reason: null, file: "src/index.ts", accepted: false }, sources: { "floor-guard": "/x/floor-guard.py" } };
    const rv = (status, extra = {}) => ({ agent: status === "done" ? "pro-quality:code-reviewer" : null, status, blocking: 0, important: 0, range: null, ...extra });
    const GOOD_REV = { code: rv("done", { range: "BASE..HEAD" }), security: rv("skipped-no-surface") };
    // R10 to R12: a verifier record. `stamp` adds a counted pass for the case's HEAD unless the
    // reviewers already have a `verifier` key; `verifier: "omit"` leaves the key out.
    const vr = (head, extra = {}) => ({ agent: "pro-ai-sdlc:verifier", status: "done", verdict: "pass", head, ...extra });

    // A repo with a base on main and one feature commit; run.json is written for HEAD with `over` applied.
    const prep = (over = {}) => {
      const repo = mkrepo({ "a.txt": "1\n" });
      const baseSha = git(repo, "rev-parse", "HEAD").stdout.trim();
      git(repo, "checkout", "-q", "-b", "feat");
      const head = commit(repo, { "a.txt": "2\n" }, "feature");
      mkdirSync(join(repo, ".pro-dev", "ship"), { recursive: true });
      writeFileSync(join(repo, ".pro-dev", "ship", "run.json"), JSON.stringify({ head, ...JSON.parse(JSON.stringify(GOOD_RUN)), ...over }));
      return { repo, baseSha, head };
    };
    const withV = (rev, head) => {
      if (!("verifier" in rev)) return { ...rev, verifier: vr(head) };
      if (rev.verifier === "omit") { const { verifier, ...rest } = rev; return rest; }
      return rev;
    };
    const stamp = (p, rev = GOOD_REV, extra = [], opts = {}) => pc(p.repo, ["stamp", "--base", p.baseSha, "--reviewers", JSON.stringify(withV(rev, p.head)), ...extra], opts);
    const result = (r) => r.json?.result;
    const written = (p) => { try { return JSON.parse(readFileSync(join(p.repo, ".pro-dev", "ship", "pr-check.json"), "utf8")); } catch { return null; } };
    const keys = (o) => Object.keys(o || {}).sort().join(",");

    let p = prep();
    let r = stamp(p);
    const st = written(p);
    add("s1 a passing run and two reviewer records give result pass", "pass", r.status === 0 && result(r) === "pass" && st?.result === "pass", r.stdout + r.stderr);
    add("s1b the stamp has every field of the contract with the right shapes", "same keys as valid-pass.json at each level",
      keys(st) === keys(fixture) && keys(st?.checks?.[0]) === keys(fixture.checks[0]) && keys(st?.mutation) === keys(fixture.mutation)
      && keys(st?.reviewers) === keys(fixture.reviewers) && keys(st?.reviewers?.code) === keys(fixture.reviewers.code) && keys(st?.reviewers?.security) === keys(fixture.reviewers.security),
      `${keys(st)} vs ${keys(fixture)}`);
    add("s1c schema, head, base, tier and created are right", "1, HEAD sha, base sha, unclassified, ISO with offset",
      st?.schema === 1 && st.head === p.head && st.base === p.baseSha && st.tier === "unclassified" && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d[+-]\d\d:\d\d$/.test(st.created) && /^[0-9a-f]{40}$/.test(st.base), JSON.stringify(st));
    // Risk field (step 16): the classifier JSON feeds tier and risk; failures are never low.
    const CLS = { tier: "medium", signals: [{ name: "x", weight: "strong" }], declared: "none", findings: [], demands: { label: "risk:medium" }, tie: null };
    const withRisk = (content, extra = []) => {
      const q = prep();
      const f = join(q.repo, ".pro-dev", "ship", "risk.json");
      const body = content && typeof content === "object" && !Array.isArray(content) && !("head" in content) ? { ...content, head: q.head } : content;
      if (content !== null) writeFileSync(f, typeof body === "string" ? body : JSON.stringify(body));
      const x = stamp(q, GOOD_REV, ["--risk", f, ...extra]);
      return { q, x, st: written(q) };
    };
    for (const t of ["low", "medium", "high"]) {
      const ro = withRisk({ ...CLS, tier: t });
      add(`s11 --risk with tier ${t} sets tier and stores risk`, `tier ${t}, risk has the classifier keys`,
        ro.st?.tier === t && ro.st.risk?.tier === t && ["signals", "declared", "findings", "demands"].every((k) => k in ro.st.risk) && ro.st.schema === 1 && ro.st.result === "pass", JSON.stringify(ro.st));
    }
    let ro = withRisk({ could_not_run: true, reason: "empty range" });
    add("s11b a could-not-run classifier gives tier high and risk.could_not_run", "high, true, reason kept",
      ro.st?.tier === "high" && ro.st.risk?.could_not_run === true && ro.st.risk.reason === "empty range", JSON.stringify(ro.st));
    ro = withRisk("{not json");
    add("s11c a malformed risk file gives tier high with a reason", "high, could_not_run, non-empty reason",
      ro.x.status === 0 && ro.st?.tier === "high" && ro.st.risk?.could_not_run === true && !!ro.st.risk.reason, ro.x.stdout + ro.x.stderr);
    ro = withRisk(null);
    add("s11d a missing risk file gives tier high with a reason", "high, could_not_run, non-empty reason",
      ro.st?.tier === "high" && ro.st.risk?.could_not_run === true && !!ro.st.risk.reason, ro.x.stdout + ro.x.stderr);
    ro = withRisk({ tier: "bogus", signals: [] });
    add("s11e an unknown tier in the risk file gives tier high", "high", ro.st?.tier === "high" && ro.st.risk?.could_not_run === true, JSON.stringify(ro.st));
    ro = withRisk([1, 2]);
    add("s11f a risk file that is not an object gives tier high", "high", ro.st?.tier === "high", JSON.stringify(ro.st));
    ro = withRisk({ ...CLS, tier: "low", head: "0".repeat(40) });
    add("s11j a risk file for another HEAD gives tier high with a reason", "high, could_not_run, reason names head",
      ro.st?.tier === "high" && ro.st.risk?.could_not_run === true && /head/i.test(ro.st.risk.reason || ""), JSON.stringify(ro.st));
    ro = withRisk({ ...CLS, tier: "low", head: undefined });
    add("s11k a risk file with no head gives tier high", "high, could_not_run",
      ro.st?.tier === "high" && ro.st.risk?.could_not_run === true, JSON.stringify(ro.st));
    ro = withRisk({ ...CLS, tier: "low" }, ["--tier", "high"]);
    add("s11g --risk wins over --tier", "low", ro.st?.tier === "low", JSON.stringify(ro.st));
    ro = (() => { const q = prep(); const x = stamp(q, GOOD_REV, ["--tier", "medium"]); return { x, st: written(q) }; })();
    add("s11h no risk file keeps --tier and writes no risk field", "medium, no risk", ro.st?.tier === "medium" && !("risk" in ro.st), JSON.stringify(ro.st));
    add("s11i a stamp without risk has no risk key", "unclassified, no risk", st?.tier === "unclassified" && !("risk" in st), JSON.stringify(st));
    // change_id (traceable-ids spec-m3 R2, R3, AC1): the branch prefix, else the id: of the only intent folder the diff touches.
    {
      const idIntent = (id) => `---\nid: ${id}\nstatus: proposed\n---\n\n# Intent: demo\n`;
      const prepB = (branch, files) => {
        const repo = mkrepo({ "a.txt": "1\n" });
        const baseSha = git(repo, "rev-parse", "HEAD").stdout.trim();
        git(repo, "checkout", "-q", "-b", branch);
        const head = commit(repo, files, "feature");
        mkdirSync(join(repo, ".pro-dev", "ship"), { recursive: true });
        writeFileSync(join(repo, ".pro-dev", "ship", "run.json"), JSON.stringify({ head, ...JSON.parse(JSON.stringify(GOOD_RUN)) }));
        const q = { repo, baseSha, head };
        const x = stamp(q);
        return { x, st: written(q) };
      };
      for (const [id, branch, files, want] of [
        ["c1 a branch TST-2/build gives TST-2", "TST-2/build", { "a.txt": "2\n" }, "TST-2"],
        ["c2 feature/x touching only intent/TST-3-demo/ gives its id: TST-3", "feature/x", { "intent/TST-3-demo/intent.md": idIntent("TST-3") }, "TST-3"],
        ["c3 feature/x touching no intent leaves change_id out", "feature/x", { "a.txt": "2\n" }, null],
        ["c4 the branch prefix wins over the intent's id:", "TST-2/build", { "intent/TST-3-demo/intent.md": idIntent("TST-3") }, "TST-2"],
        ["c5 a branch prefix that fails the pattern is not an id", "tst-2/build", { "a.txt": "2\n" }, null],
        ["c6 an intent id: that fails the pattern is left out", "feature/x", { "intent/TST-3-demo/intent.md": idIntent("TST-3; rm") }, null],
        ["c7 two intent folders in the diff give no id", "feature/x", { "intent/TST-3-demo/intent.md": idIntent("TST-3"), "intent/TST-4-demo/intent.md": idIntent("TST-4") }, null],
        ["c8 two id: lines: the last one wins, as ids.frontmatter reads it", "feature/x", { "intent/TST-3-demo/intent.md": "---\nid: TST-3\nid: TST-4\n---\n\n# Intent\n" }, "TST-4"],
        ["c9 an unclosed frontmatter gives no id", "feature/x", { "intent/TST-3-demo/intent.md": "---\nid: TST-3\n\n# Intent\n" }, null],
        ["c10 an intent.md holding byte 0xff still writes the stamp, with no id", "feature/x", { "intent/TST-3-demo/intent.md": Buffer.concat([Buffer.from("---\nid: TST-3\ntitle: "), Buffer.from([0xff]), Buffer.from("\n---\n")]) }, null],
      ]) {
        const o = prepB(branch, files);
        add(`stamp/${id}`, want ?? "absent", o.x.status === 0 && o.st && (want === null ? !("change_id" in o.st) : o.st.change_id === want), o.x.stdout + o.x.stderr + JSON.stringify(o.st?.change_id));
      }
    }
    add("s1d sources and the four checks are carried over", "floor-guard path and 4 checks", st?.sources?.["floor-guard"] === "/x/floor-guard.py" && st.checks.length === 4, JSON.stringify(st));
    add("s1e the tree is clean and .pro-dev/ is in the exclude file", "git status empty, exclude lists .pro-dev/",
      git(p.repo, "status", "--short").stdout.trim() === "" && readFileSync(resolve(p.repo, git(p.repo, "rev-parse", "--git-path", "info/exclude").stdout.trim()), "utf8").split("\n").includes(".pro-dev/"), git(p.repo, "status", "--short").stdout);

    const withRun = (over, rev = GOOD_REV, extra = []) => { const q = prep(over); return stamp(q, rev, extra); };
    const failing = { ...passCheck("test"), status: "fail", exit_code: 1 };
    add("s2 a failing check gives fail", "fail", result(withRun({ checks: [passCheck("build"), failing] })) === "fail", "");
    add("s2b floor findings give fail", "fail", result(withRun({ floor: "findings" })) === "fail", "");
    add("s2c a reviewer with blocking above 0 gives fail", "fail", result(withRun({}, { ...GOOD_REV, code: rv("done", { blocking: 2, important: 2 }) })) === "fail", "");
    add("s2d a failing check wins over reviewers that could not run", "fail", result(withRun({ checks: [failing] }, { code: rv("could-not-run"), security: rv("could-not-run") })) === "fail", "");

    const inc = (id, name, r) => add(id, "incomplete", result(r) === "incomplete", `${name}: ${r.stdout}${r.stderr}`);
    inc("s3 a code reviewer not-installed gives incomplete (AC9)", "code not-installed", withRun({}, { ...GOOD_REV, code: rv("not-installed") }));
    inc("s3b a floor of could-not-run gives incomplete (AC9)", "floor", withRun({ floor: "could-not-run" }));
    inc("s3c mutation survived gives incomplete (AC16)", "survived", withRun({ mutation: { status: "survived", reason: null, file: "a.py", accepted: false } }));
    inc("s3d mutation could-not-run gives incomplete (AC16)", "mutation cnr", withRun({ mutation: { status: "could-not-run", reason: "no runnable test command", file: null, accepted: false } }));
    inc("s3e a check that timed out gives incomplete", "timeout", withRun({ checks: [{ ...passCheck("test"), status: "timeout", exit_code: null }] }));
    inc("s3f a security reviewer not-installed gives incomplete", "security", withRun({}, { ...GOOD_REV, security: rv("not-installed") }));
    inc("s3g a reviewer that could not run gives incomplete", "code cnr", withRun({}, { ...GOOD_REV, code: rv("could-not-run") }));
    inc("s3h reviewers left out give incomplete", "no --reviewers", (() => { const q = prep(); return pc(q.repo, ["stamp", "--base", q.baseSha]); })());
    inc("s3i a missing verifier key gives incomplete (AC3)", "no verifier", withRun({}, { ...GOOD_REV, verifier: "omit" }));
    // An intent-only range (the factory's brief PR) has no code for the verifier to exercise.
    const briefRange = (files) => {
      const repo = mkrepo({ "a.txt": "1\n" });
      const baseSha = git(repo, "rev-parse", "HEAD").stdout.trim();
      git(repo, "checkout", "-q", "-b", "brief");
      const head = commit(repo, files, "brief");
      mkdirSync(join(repo, ".pro-dev", "ship"), { recursive: true });
      writeFileSync(join(repo, ".pro-dev", "ship", "run.json"), JSON.stringify({ head, ...JSON.parse(JSON.stringify(GOOD_RUN)) }));
      return result(pc(repo, ["stamp", "--base", baseSha, "--reviewers", JSON.stringify(GOOD_REV)]));
    };
    add("s3j an intent-only range needs no verifier pass", "pass",
      briefRange({ "intent/2026-01-01-x/spec.md": "s\n", "intent/2026-01-01-x/plan.md": "p\n" }) === "pass", "");
    add("s3k an intent change with code still needs the verifier", "incomplete",
      briefRange({ "intent/2026-01-01-x/spec.md": "s\n", "a.txt": "2\n" }) === "incomplete", "");

    add("s4 --accept-mutation turns survived into pass and records accepted", "pass with accepted true",
      (() => { const q = prep({ mutation: { status: "survived", reason: null, file: "a.py", accepted: false } }); const x = stamp(q, GOOD_REV, ["--accept-mutation"]); return result(x) === "pass" && written(q)?.mutation.accepted === true; })(), "");
    add("s4b --accept-mutation does not accept a could-not-run", "incomplete and accepted false",
      (() => { const q = prep({ mutation: { status: "could-not-run", reason: "x", file: null, accepted: false } }); const x = stamp(q, GOOD_REV, ["--accept-mutation"]); return result(x) === "incomplete" && written(q)?.mutation.accepted === false; })(), "");
    add("s5 a floor of not-installed and a code reviewer run inline still pass", "pass",
      result(withRun({ floor: "not-installed" }, { code: rv("inline", { agent: "pro-ai-sdlc:reviewer" }), security: rv("inline", { agent: "pro-security:security-architect" }) })) === "pass", "");
    add("s5b an empty repo of not-found checks passes this line", "pass",
      result(withRun({ checks: ["build", "lint", "typecheck", "test"].map((s) => ({ step: s, command: null, status: "not-found", exit_code: null, output_tail: [] })) })) === "pass", "");

    // --base REF resolves to the merge base, not the tip of REF.
    {
      const q = prep();
      git(q.repo, "checkout", "-q", "main");
      git(q.repo, "commit", "-q", "--allow-empty", "-m", "main moved");
      git(q.repo, "checkout", "-q", "feat");
      const x = pc(q.repo, ["stamp", "--base", "main", "--reviewers", JSON.stringify(GOOD_REV)]);
      add("m14 stamp --base main records the merge base when main moved ahead", "base equals the branch point", x.json?.base === q.baseSha, x.stdout + x.stderr);
    }
    // A stamp needs a record for every discovered step, a floor and a mutation record.
    {
      const q = prep({ checks: [] });
      const x = stamp(q);
      add("s9 a run that skipped every discovered step is incomplete and names them", "incomplete, stderr names build and test",
        result(x) === "incomplete" && /build/.test(x.stderr) && /test/.test(x.stderr), x.stdout + x.stderr);
      const q2 = prep({ checks: ["build", "lint", "typecheck"].map(passCheck) });
      const x2 = stamp(q2);
      add("s9b one missing step makes it incomplete", "incomplete naming test", result(x2) === "incomplete" && /test/.test(x2.stderr), x2.stdout + x2.stderr);
      const q3 = prep();
      const rj = JSON.parse(readFileSync(join(q3.repo, ".pro-dev", "ship", "run.json"), "utf8"));
      delete rj.floor; delete rj.mutation;
      writeFileSync(join(q3.repo, ".pro-dev", "ship", "run.json"), JSON.stringify(rj));
      const x3 = stamp(q3);
      add("s9c a missing floor and mutation record is incomplete and named", "incomplete naming floor and mutation",
        result(x3) === "incomplete" && /floor/.test(x3.stderr) && /mutation/.test(x3.stderr), x3.stdout + x3.stderr);
    }
    // stamp recovers a left-over restore marker too.
    {
      const q = prep();
      const blob = git(q.repo, "rev-parse", "HEAD:a.txt").stdout.trim();
      writeFileSync(join(q.repo, ".pro-dev", "ship", "restore.json"), JSON.stringify({ path: "a.txt", blob }));
      writeFileSync(join(q.repo, "a.txt"), "mutated\n");
      const x = stamp(q);
      add("s10 stamp restores a marked file before the dirty-tree refusal", "pass, file restored, marker gone",
        x.status === 0 && readFileSync(join(q.repo, "a.txt"), "utf8") === "2\n" && !existsSync(join(q.repo, ".pro-dev", "ship", "restore.json")), x.stdout + x.stderr);
    }

    p = prep();
    commit(p.repo, { "a.txt": "3\n" }, "later");
    r = stamp(p);
    add("s6 a run.json for another HEAD is refused", "exit 1, message names run, no stamp", r.status === 1 && /run/i.test(r.stderr) && written(p) === null, r.stdout + r.stderr);
    p = prep();
    writeFileSync(join(p.repo, "a.txt"), "dirty\n");
    r = stamp(p);
    add("s6b a modified tracked file is refused with a message to commit", "exit 1, names a.txt and commit", r.status === 1 && /a\.txt/.test(r.stderr) && /commit/i.test(r.stderr) && written(p) === null, r.stdout + r.stderr);
    p = prep();
    rmSync(join(p.repo, ".pro-dev", "ship", "run.json"));
    r = stamp(p);
    add("s6c no run.json is refused", "exit 1 and no stamp", r.status === 1 && written(p) === null, r.stdout + r.stderr);
    p = prep();
    r = pc(p.repo, ["stamp", "--base", p.baseSha, "--reviewers", "{not json"]);
    add("s6d malformed --reviewers JSON is refused", "exit 1", r.status === 1 && written(p) === null, r.stdout + r.stderr);
    r = pc(p.repo, ["stamp", "--base", p.baseSha, "--reviewers", JSON.stringify({ code: rv("skipped-no-surface"), security: rv("done") })]);
    add("s6e skipped-no-surface on the code reviewer is refused", "exit 1", r.status === 1, r.stdout + r.stderr);

    // A linked worktree keeps info/exclude outside its own .git folder.
    p = prep();
    const wt = join(sandbox, `wt${++repoN}`);
    git(p.repo, "worktree", "add", "-q", "-b", "wtb", wt, p.head);
    mkdirSync(join(wt, ".pro-dev", "ship"), { recursive: true });
    writeFileSync(join(wt, ".pro-dev", "ship", "run.json"), JSON.stringify({ head: p.head, ...GOOD_RUN }));
    r = pc(wt, ["stamp", "--base", p.baseSha, "--reviewers", JSON.stringify({ ...GOOD_REV, verifier: vr(p.head) })]);
    add("s7 in a linked worktree the stamp is written and the tree stays clean", "pass and empty status",
      r.status === 0 && result(r) === "pass" && git(wt, "status", "--short").stdout.trim() === "", r.stdout + r.stderr + git(wt, "status", "--short").stdout);

    verifierCases();

    // End to end: real run steps (with the fake floor sibling layout), then stamp.
    const lay = { base: join(sandbox, "e2e"), script: null };
    mkdirSync(join(lay.base, "plugins", "pro-ship", "scripts"), { recursive: true });
    mkdirSync(join(lay.base, "plugins", "pro-quality", "scripts"), { recursive: true });
    copyFileSync(PRCHECK, join(lay.base, "plugins", "pro-ship", "scripts", "pr-check.py"));
    classifierStub(lay.base);
    writeFileSync(join(lay.base, "plugins", "pro-quality", "scripts", "floor-guard.py"), "import sys\nsys.exit(0)\n");
    lay.script = join(lay.base, "plugins", "pro-ship", "scripts", "pr-check.py");
    const e = mkrepo({ "CLAUDE.md": "## Verify\n\n```bash\necho built\n```\n", "a.txt": "1\n" });
    const eBase = git(e, "rev-parse", "HEAD").stdout.trim();
    git(e, "checkout", "-q", "-b", "feat");
    commit(e, { "a.txt": "2\n" }, "feature");
    const o = { script: lay.script };
    pc(e, ["run", "--step", "verify:1"], o);
    pc(e, ["run", "--step", "floor"], o);
    pc(e, ["run", "--step", "mutation", "--base", eBase], o);
    r = pc(e, ["stamp", "--base", eBase, "--reviewers", JSON.stringify({ ...GOOD_REV, verifier: { agent: null, status: "not-installed", verdict: null, head: null } })], o);
    add("s8 run steps then stamp give a passing stamp that names the floor script", "pass, skipped mutation, floor pass",
      r.json?.result === "pass" && r.json.floor === "pass" && r.json.mutation.status === "skipped" && r.json.sources["floor-guard"].endsWith("floor-guard.py"), r.stdout + r.stderr);

    // AC3 (R10 to R12): the verifier pass. The script's own plugin layout decides what
    // find_sibling reports for pro-ai-sdlc, so the cases run a copy of pr-check.py in a folder
    // that has a pro-ai-sdlc sibling (verifier found) or has none (not installed). The default
    // script in this repo always has the sibling.
    function verifierCases() {
      const layout = (name, withVerifier) => {
        const b = join(sandbox, name);
        mkdirSync(join(b, "plugins", "pro-ship", "scripts"), { recursive: true });
        copyFileSync(PRCHECK, join(b, "plugins", "pro-ship", "scripts", "pr-check.py"));
        classifierStub(b);
        if (withVerifier) {
          mkdirSync(join(b, "plugins", "pro-ai-sdlc", "agents"), { recursive: true });
          writeFileSync(join(b, "plugins", "pro-ai-sdlc", "agents", "verifier.md"), "---\nname: verifier\n---\n");
        }
        return { script: join(b, "plugins", "pro-ship", "scripts", "pr-check.py") };
      };
      const found = layout("lay-found", true), absent = layout("lay-absent", false);
      // Like prep() but the feature branch has two commits, so the verifier can have run on the first.
      const prepV = () => {
        const repo = mkrepo({ "a.txt": "1\n", "src/auth.ts": "x\n", "intent/k/plan.md": "p\n" });
        const baseSha = git(repo, "rev-parse", "HEAD").stdout.trim();
        git(repo, "checkout", "-q", "-b", "feat");
        const first = commit(repo, { "a.txt": "2\n" }, "feature");
        return { repo, baseSha, first, head: first };
      };
      const finish = (q) => {
        q.head = git(q.repo, "rev-parse", "HEAD").stdout.trim();
        mkdirSync(join(q.repo, ".pro-dev", "ship"), { recursive: true });
        writeFileSync(join(q.repo, ".pro-dev", "ship", "run.json"), JSON.stringify({ head: q.head, ...JSON.parse(JSON.stringify(GOOD_RUN)) }));
        return q;
      };
      const run = (q, v, opts = found) => {
        const rev = { ...GOOD_REV, verifier: v };
        return { x: stamp(q, rev, [], opts), st: written(q) };
      };
      const want = (id, res, o, expect) => add(id, expect, o.x.status === 0 && o.st?.result === res, o.x.stdout + o.x.stderr);

      let q = finish(prepV());
      let o = run(q, vr(q.head));
      want("v1 a counted passing verifier gives pass", "pass", o, "pass");
      add("v1b the stamp stores the four verifier fields", "agent, head, status, verdict", Object.keys(o.st?.reviewers?.verifier || {}).sort().join(",") === "agent,head,status,verdict" && o.st.reviewers.verifier.head === q.head, JSON.stringify(o.st?.reviewers));
      q = finish(prepV());
      o = run(q, "omit");
      want("v2 no verifier key gives incomplete", "incomplete", o, "incomplete");
      add("v2b the missing verifier is stored as could-not-run", "could-not-run", o.st?.reviewers?.verifier?.status === "could-not-run", JSON.stringify(o.st?.reviewers));
      q = finish(prepV());
      o = run(q, vr(q.head, { verdict: "fail" }));
      want("v3 a counted failing verifier gives fail", "fail", o, "fail");
      q = finish(prepV());
      o = run(q, vr(q.head, { verdict: "incomplete" }));
      want("v3b a counted incomplete verdict gives incomplete", "incomplete", o, "incomplete");
      q = finish(prepV());
      o = run(q, vr(q.head, { status: "could-not-run", verdict: null, head: null, agent: null }));
      want("v3c a verifier that could not run gives incomplete", "incomplete", o, "incomplete");
      q = finish(prepV());
      o = run(q, vr(null, { verdict: "pass" }));
      want("v3d a done verifier with no head gives incomplete", "incomplete", o, "incomplete");
      q = prepV();
      commit(q.repo, { "src/auth.ts": "y\n" }, "more code");
      o = run(finish(q), vr(q.first, { verdict: "fail" }));
      want("v3e a failing verdict on an ancestor that code changed since is not counted (incomplete, not fail)", "incomplete", o, "incomplete");
      q = finish(prepV());
      const nv = { agent: null, status: "not-installed", verdict: null, head: null };
      o = run(q, nv, absent);
      want("v4 not-installed when no verifier is found gives pass", "pass", o, "pass");
      q = finish(prepV());
      o = run(q, nv, found);
      add("v5 not-installed is refused when the verifier is found", "exit 1, no stamp", o.x.status === 1 && /installed/.test(o.x.stderr) && o.st === null, o.x.stdout + o.x.stderr);
      // Install-record layouts: the script runs from a cache folder with no sibling.
      const instV = (name, scope) => {
        const d = join(sandbox, "inst", name);
        mkdirSync(join(d, "agents"), { recursive: true });
        writeFileSync(join(d, "agents", "verifier.md"), "---\nname: verifier\n---\n");
        writeFileSync(join(env.CLAUDE_CODE_PLUGIN_CACHE_DIR, "installed_plugins.json"), JSON.stringify({ version: 2, plugins: { "pro-ai-sdlc@mkt": [{ scope, ...(scope === "user" ? {} : { projectPath: q.repo }), installPath: d, version: "1" }] } }));
      };
      const noRecords = () => rmSync(join(env.CLAUDE_CODE_PLUGIN_CACHE_DIR, "installed_plugins.json"), { force: true });
      const OFF = JSON.stringify({ enabledPlugins: { "pro-ai-sdlc@mkt": false } });
      const disable = (dir, name = "settings.json", body = OFF) => { mkdirSync(join(dir, ".claude"), { recursive: true }); writeFileSync(join(dir, ".claude", name), body); };
      q = finish(prepV());
      instV("v8a", "user");
      o = run(q, nv, absent);
      add("v5b an enabled user install still refuses not-installed", "exit 1, no stamp", o.x.status === 1 && o.st === null, o.x.stdout + o.x.stderr);
      disable(env.HOME);
      o = run(q, nv, absent);
      want("v5c a user install disabled in user settings accepts not-installed", "pass", o, "pass");
      add("v5c2 the stamp names the disabling source", "user settings", o.st?.reviewers?.verifier?.disabled_by === "user settings", JSON.stringify(o.st?.reviewers?.verifier));
      rmSync(join(env.HOME, ".claude"), { recursive: true, force: true });
      q = finish(prepV());
      instV("v8b", "project");
      disable(q.repo);
      o = run(q, nv, absent);
      add("v5d0 a settings file that is not committed does not disable", "exit 1, no stamp", o.x.status === 1 && o.st === null, o.x.stdout + o.x.stderr);
      // Committed settings: HEAD carries the disabling file, the stamp is made on that commit.
      q = prepV();
      instV("v8d", "project");
      commit(q.repo, { ".claude/settings.json": OFF }, "disable verifier");
      q = finish(q);
      o = run(q, nv, absent);
      want("v5d a project install disabled in the committed repo settings accepts not-installed", "pass", o, "pass");
      add("v5d2 the stamp names the committed project settings", "committed project settings", o.st?.reviewers?.verifier?.disabled_by === "committed project settings", JSON.stringify(o.st?.reviewers?.verifier));
      // Working copy re-enabled while HEAD disables (hidden from git status): HEAD wins.
      git(q.repo, "update-index", "--skip-worktree", ".claude/settings.json");
      writeFileSync(join(q.repo, ".claude", "settings.json"), JSON.stringify({ enabledPlugins: { "pro-ai-sdlc@mkt": true } }));
      o = run(q, nv, absent);
      want("v5f the HEAD copy wins over a differing working copy", "pass", o, "pass");
      noRecords();
      q = finish(prepV());
      instV("v8c", "project");
      disable(q.repo, "settings.local.json");
      o = run(q, nv, absent);
      add("v5g only settings.local.json disabling is ignored, not-installed is refused", "exit 1, no stamp", o.x.status === 1 && o.st === null, o.x.stdout + o.x.stderr);
      noRecords();
      q = finish(prepV());
      mkdirSync(join(q.repo, "plugins", "pro-ai-sdlc", "agents"), { recursive: true });
      writeFileSync(join(q.repo, "plugins", "pro-ai-sdlc", "agents", "verifier.md"), "---\nname: verifier\n---\n");
      mkdirSync(join(q.repo, ".claude-plugin"), { recursive: true });
      writeFileSync(join(q.repo, ".claude-plugin", "marketplace.json"), JSON.stringify({ name: "m", plugins: [{ name: "pro-ai-sdlc", source: "./plugins/pro-ai-sdlc" }] }));
      o = run(q, nv, absent);
      want("v5e only the repo's own plugins/pro-ai-sdlc accepts not-installed", "pass", o, "pass");
      q = finish(prepV());
      o = run(q, vr(q.head, { agent: "pro-quality:code-reviewer" }));
      add("v6 a done result from another agent is refused", "exit 1, no stamp", o.x.status === 1 && o.st === null, o.x.stdout + o.x.stderr);
      // Refusal, not incomplete: a head that is not 40 lowercase hex never reaches git.
      for (const bad of ["--output=x", "HEAD", q.head.toUpperCase(), q.head.slice(0, 12), `${q.head}\n`]) {
        q = finish(prepV());
        o = run(q, vr(bad));
        add(`v7 a bad head ${JSON.stringify(bad).slice(0, 24)} is refused`, "exit 1, no stamp", o.x.status === 1 && /head/.test(o.x.stderr) && o.st === null, o.x.stdout + o.x.stderr);
      }
      q = finish(prepV());
      o = run(q, vr("0".repeat(40)));
      want("v7b a well-formed head that is not a commit gives incomplete", "incomplete", o, "incomplete");
      q = finish(prepV());
      o = run(q, vr(q.head, { verdict: "maybe" }));
      add("v7c an unknown verdict is refused", "exit 1", o.x.status === 1, o.x.stdout + o.x.stderr);
      // R11: only top-level intent/ changed since the verifier's head.
      q = prepV();
      commit(q.repo, { "intent/k/plan.md": "p2\n", "intent/k/new.md": "n\n" }, "plan");
      o = run(finish(q), vr(q.first));
      want("v8 only intent/ changed since the verifier's head still counts", "pass", o, "pass");
      q = prepV();
      commit(q.repo, { "intent/k/plan.md": "p2\n", "src/auth.ts": "y\n" }, "plan and code");
      o = run(finish(q), vr(q.first));
      want("v8b a code change beside intent/ voids it", "incomplete", o, "incomplete");
      q = prepV();
      commit(q.repo, { "docs/intent/x.md": "x\n" }, "nested intent");
      o = run(finish(q), vr(q.first));
      want("v8c a nested intent/ folder does not count as the top-level one", "incomplete", o, "incomplete");
      q = prepV();
      commit(q.repo, { "intentional/x.md": "x\n" }, "prefix");
      o = run(finish(q), vr(q.first));
      want("v8d a folder that only starts with the letters intent does not count", "incomplete", o, "incomplete");
      q = prepV();
      git(q.repo, "mv", "src/auth.ts", "intent/k/auth.ts");
      git(q.repo, "commit", "-q", "-m", "move auth into intent");
      o = run(finish(q), vr(q.first));
      want("v9 a file renamed into intent/ voids it (AC3)", "incomplete", o, "incomplete");
      q = prepV();
      git(q.repo, "rm", "-q", "src/auth.ts");
      git(q.repo, "commit", "-q", "-m", "delete code");
      o = run(finish(q), vr(q.first));
      want("v9b a deletion outside intent/ voids it", "incomplete", o, "incomplete");
      q = prepV();
      git(q.repo, "mv", "intent/k/plan.md", "docs-plan.md");
      git(q.repo, "commit", "-q", "-m", "move plan out");
      o = run(finish(q), vr(q.first));
      want("v9c a file renamed out of intent/ voids it", "incomplete", o, "incomplete");
      q = prepV();
      symlinkSync("../src/auth.ts", join(q.repo, "intent", "k", "link.md"));
      git(q.repo, "add", "-A"); git(q.repo, "commit", "-q", "-m", "symlink in intent");
      o = run(finish(q), vr(q.first));
      want("v10 a symlink under intent/ voids it", "incomplete", o, "incomplete");
      q = prepV();
      chmodSync(join(q.repo, "intent", "k", "plan.md"), 0o755);
      git(q.repo, "add", "-A"); git(q.repo, "commit", "-q", "-m", "mode change");
      o = run(finish(q), vr(q.first));
      want("v11 a mode change under intent/ voids it", "incomplete", o, "incomplete");

      // The enabled methodology's own verifier: the agent is named by the prefix its sdlc-methodology.json carries.
      const methodLayout = (name, plugins) => {
        const b = join(sandbox, name);
        mkdirSync(join(b, "plugins", "pro-ship", "scripts"), { recursive: true });
        copyFileSync(PRCHECK, join(b, "plugins", "pro-ship", "scripts", "pr-check.py"));
        classifierStub(b);
        for (const m of plugins) {
          mkdirSync(join(b, "plugins", m.name, "agents"), { recursive: true });
          writeFileSync(join(b, "plugins", m.name, "agents", "verifier.md"), "---\nname: verifier\n---\n");
          writeFileSync(join(b, "plugins", m.name, "sdlc-methodology.json"), JSON.stringify({ schemaVersion: 1, id: m.name, prefix: m.prefix }));
        }
        return { script: join(b, "plugins", "pro-ship", "scripts", "pr-check.py") };
      };
      const BASIC = { name: "pro-ai-sdlc", prefix: "pro-ai-sdlc:" }, EGM = { name: "pro-ai-sdlc-egm", prefix: "pro-ai-sdlc-egm:" };
      const egmOnly = methodLayout("lay-egm", [EGM]);
      q = finish(prepV());
      o = run(q, vr(q.head, { agent: "pro-ai-sdlc-egm:verifier" }), egmOnly);
      want("m1 the enabled methodology's own verifier is credited", "pass", o, "pass");
      q = finish(prepV());
      o = run(q, vr(q.head), egmOnly);
      add("m2 the verifier of a methodology that is not enabled is refused, naming the right one", "exit 1 naming pro-ai-sdlc-egm:verifier", o.x.status === 1 && /pro-ai-sdlc-egm:verifier/.test(o.x.stderr) && o.st === null, o.x.stdout + o.x.stderr);
      const bothPlugins = methodLayout("lay-both", [BASIC, EGM]);
      // The committed settings turn on one of the two: only its verifier counts.
      const enableOnly = (key) => { const r = prepV(); commit(r.repo, { ".claude/settings.json": JSON.stringify({ enabledPlugins: { [key]: true } }) }, "settings"); return finish(r); };
      q = enableOnly("pro-ai-sdlc-egm@mkt");
      o = run(q, vr(q.head, { agent: "pro-ai-sdlc-egm:verifier" }), bothPlugins);
      want("m3 with both present, the one the settings enable is credited", "pass", o, "pass");
      q = enableOnly("pro-ai-sdlc-egm@mkt");
      o = run(q, vr(q.head), bothPlugins);
      add("m4 with both present, the one the settings do not enable is refused", "exit 1", o.x.status === 1 && o.st === null, o.x.stdout + o.x.stderr);
      q = finish(prepV());
      o = run(q, vr(q.head, { agent: "pro-ai-sdlc-egm:verifier" }), bothPlugins);
      want("m5 with both present and no settings naming either, either is credited", "pass", o, "pass");

      // Reviewer statuses the caller sets: the script reads what it can for itself.
      const classifierLayout = (name, mode) => {
        const l = methodLayout(name, [BASIC]);
        const f = join(sandbox, name, "plugins", "pro-security", "scripts", "security_surface.py");
        if (mode === "absent") rmSync(join(sandbox, name, "plugins", "pro-security"), { recursive: true, force: true });
        if (mode === "surface") writeFileSync(f, "import sys\nsys.stdin.buffer.read()\nprint('src/auth.ts auth')\n");
        return l;
      };
      const none = classifierLayout("lay-class-none", "none"), surface = classifierLayout("lay-class-surface", "surface"), absent2 = classifierLayout("lay-class-absent", "absent");
      q = finish(prepV());
      o = run(q, vr(q.head), none);
      add("e1 skipped-no-surface rests on the script's own classifier run: evidence classifier, pass", "pass, evidence classifier", o.st?.result === "pass" && o.st?.reviewers?.security?.evidence === "classifier", o.x.stdout + o.x.stderr);
      q = finish(prepV());
      o = run(q, vr(q.head), surface);
      add("e2 skipped-no-surface is refused when the classifier finds surface, whatever the caller says", "exit 1, no stamp", o.x.status === 1 && o.st === null && /security surface/.test(o.x.stderr), o.x.stdout + o.x.stderr);
      q = finish(prepV());
      o = run(q, vr(q.head), absent2);
      add("e3 skipped-no-surface with no classifier to ask is asserted and never a clean pass", "incomplete, evidence asserted", o.st?.result === "incomplete" && o.st?.reviewers?.security?.evidence === "asserted" && /asserted/.test(o.x.stderr), o.x.stdout + o.x.stderr);
      // A done review confirmed by its saved report.
      const report = (r, file, text) => { mkdirSync(join(r, ".pro-dev", "ship"), { recursive: true }); writeFileSync(join(r, ".pro-dev", "ship", file), text); };
      q = finish(prepV());
      report(q.repo, "review-code.md", "important: 0  nits: 1  pre-existing: 0  skipped: 0\n\nLooks fine.\n");
      o = run(q, vr(q.head), none);
      add("e4 a done code review with its report file holding the same tally has evidence report", "report", o.st?.reviewers?.code?.evidence === "report" && o.st?.result === "pass", o.x.stdout + o.x.stderr);
      q = finish(prepV());
      report(q.repo, "review-code.md", "important: 3  nits: 1  pre-existing: 0  skipped: 0\n");
      o = run(q, vr(q.head), none);
      add("e5 a report whose tally differs from the record is asserted, a warning in warn mode and still a pass", "asserted, pass, warn", o.st?.reviewers?.code?.evidence === "asserted" && o.st?.result === "pass" && /code review status done is asserted/.test(o.x.stderr), o.x.stdout + o.x.stderr);
      const guardDir = join(sandbox, "guard-evidence");
      mkdirSync(guardDir, { recursive: true });
      writeFileSync(join(guardDir, "mode.review-evidence"), "enforce\n");
      q = finish(prepV());
      o = run(q, vr(q.head), { script: none.script, env: { CLAUDE_GUARD_DIR: guardDir } });
      add("e6 under mode.review-evidence enforce an asserted done review is incomplete", "incomplete", o.st?.result === "incomplete", o.x.stdout + o.x.stderr);
      q = prepV();
      git(q.repo, "update-index", "--add", "--cacheinfo", `160000,${q.first},intent/k/sub`);
      mkdirSync(join(q.repo, "intent", "k", "sub"), { recursive: true });
      git(q.repo, "commit", "-q", "-m", "submodule entry");
      o = run(finish(q), vr(q.first));
      want("v12 a submodule entry under intent/ voids it", "incomplete", o, "incomplete");
      q = prepV();
      git(q.repo, "checkout", "-q", "-b", "other", q.baseSha);
      commit(q.repo, { "intent/k/plan.md": "other\n" }, "side");
      const side = git(q.repo, "rev-parse", "HEAD").stdout.trim();
      git(q.repo, "checkout", "-q", "feat");
      o = run(finish(q), vr(side));
      want("v13 a head that is not an ancestor of HEAD is not counted", "incomplete", o, "incomplete");
    }
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { skipped, results } = runShipCheckCases();
  if (skipped) { console.log(`skipped: ${skipped}`); process.exit(0); }
  let bad = 0;
  for (const r of results) { if (!r.ok) { bad++; console.log(`FAIL ${r.id}: expected ${r.expect} - ${r.reason}`); } }
  console.log(`${results.length - bad}/${results.length} ship check cases passed`);
  process.exit(bad ? 1 : 0);
}
