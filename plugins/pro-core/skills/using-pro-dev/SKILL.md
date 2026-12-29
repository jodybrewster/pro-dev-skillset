---
name: using-pro-dev
description: "Routes a task to the right pro-dev phase and skill across the full development lifecycle (Define→Plan/Spec→Build→Verify→Review→Security→Ship). This is an orientation skill — invoke it at session start, when you don't know where to begin, when the workflow itself is unclear, or when you're unsure which skill applies. It is not a task-execution skill: when a specific skill already matches the task at hand (a bug to fix, a component to build, a suite to run, a PR to review), use that skill directly instead of routing through here."
---

# Using pro-dev

## Overview

`pro-dev-skillset` is a marketplace of lifecycle skills organized by development phase — from initial idea capture through spec, build, verify, review, security, and ship. This meta-skill routes an incoming task to the right phase and skill so you spend zero time wondering what to invoke next. It is the cross-lifecycle router; [[qa-do]] (pro-testing) handles routing *within* the Verify phase, and the open-SPDD branch (pro-spdd) handles the full structured spec workflow for client or team-facing work.

## Router

```
Task arrives
  ├ Don't know what you want? ───────→ interview-me (pro-pdd)
  ├ Rough concept, need variants? ───→ idea-refine (pro-pdd)
  ├ Ideate + design behind a gate? ──→ brainstorming (pro-pdd)
  ├ Wide open-ended ideation, /pro-pdd:adhd ─→ adhd (pro-pdd)
  ├ PLAN:
  │   ├ quick/solo, think it through → planning mode, then lavish for review when the plan is substantive
  │   ├ want a written TDD plan ─────→ writing-plans (pro-pdd), then lavish for plan review
  │   ├ render plan/output as HTML ──→ lavish → lavish-axi engine (pro-pdd, bridge: /pro-core:pro-dev install)
  │   ├ plan touches auth/data/input → security-architect, /pro-security:threat-model (pro-security; hooks require a `## Security challenge` section before approval)
  │   ├ plan touches licensing/personal data/AI/scraping/payments → software-counsel, /pro-legal:legal-review (pro-legal, opt-in; hooks require a `## Legal review` section before approval)
  │   ├ fresh-context spec/plan review or EGM brainstorm, design doc, drift report → egm-bridge → egm@egm (pro-egm, opt-in, bridge: /pro-core:pro-dev install)
  │   ├ GitHub spec-kit flow (/speckit-specify, plan, tasks) → spec-kit-bridge (pro-speckit, opt-in, bridge: /pro-core:pro-dev install or /pro-speckit:install)
  │   └ client/structured spec ──────→ open-SPDD branch (pro-spdd: story→analysis→reasons-canvas→generate→review/api-test→sync)
  ├ BUILD:
  │   ├ execute an approved plan ────→ subagent-driven-development (pro-execution)
  │   ├ parallel worktrees / agents ─→ using-git-worktrees (pro-execution)
  │   ├ logic / bug / behavior ──────→ test-driven-development (pro-execution)
  │   ├ API/interface ───────────────→ api-and-interface-design (pro-execution)
  │   ├ doc-verified code ───────────→ source-driven-development (pro-execution)
  │   ├ UI, build new product UI ────→ emil-design-eng (pro-design; start here for components and screens)
  │   ├ UI, conversion landing page ─→ landing-page-design (pro-design)
  │   ├ UI, immersive marketing site → build-awwwards-quality-sites (pro-design), mengto-skills-bridge → video-to-superprompt and effect recipes (bridge: /pro-core:pro-dev install)
  │   ├ UI, reference-grounded look ─→ web-design-engineer-bridge → web-design-engineer engine (pro-design, bridge: /pro-core:pro-dev install)
  │   ├ UI, match a reference's pixels → tastemaker-bridge → tastemaker engine (pro-design, bridge: /pro-core:pro-dev install)
  │   ├ UI, anti-slop styles / brand kit → taste-skills-bridge (pro-design, bridge: /pro-core:pro-dev install)
  │   ├ UI (full pass / redesign) ───→ impeccable-bridge → impeccable engine (pro-design, bridge: /pro-core:pro-dev install)
  │   ├ UI, lint files against web interface guidelines → web-design-guidelines (pro-design)
  │   ├ React composition / view transitions → react-patterns-bridge (pro-design, bridge: /pro-core:pro-dev install)
  │   ├ UI (one facet) ──────────────→ frontend-ui-engineering + pro-design skills
  │   ├ UI, add motion to a built site → animate (pro-design); vague motion words → animation-vocabulary
  │   ├ UI, Apple HIG feel ──────────→ apple-design (pro-design)
  │   ├ design doc (DESIGN.md) ──────→ stitch-skill (pro-design)
  │   ├ UI polish (targeted) ────────→ taste-skill (pro-design)
  │   ├ video / programmatic render ──→ remotion (pro-motion)
  │   ├ complex animation sequence ───→ hyperframes (pro-motion)
  │   ├ marketing / hero animation ───→ gsap (pro-motion)
  │   ├ Next.js Cache Components / prefetching / bundle → next-skills-bridge → upstream Next.js skills (pro-nextjs, bridge: /pro-core:pro-dev install)
  │   ├ React performance / Vercel cost → vercel-skills-bridge (pro-nextjs, bridge: /pro-core:pro-dev install)
  │   ├ data/schema ─────────────────→ pro-data (drizzle/prisma/nextauth)
  │   ├ better context ──────────────→ context-engineering (pro-core)
  │   └ high-stakes/unfamiliar ──────→ doubt-driven-development (pro-core)
  ├ Something broke? ────────────────→ systematic-debugging (pro-execution)
  ├ VERIFY:
  │   ├ run the whole suite ─────────→ qa-suite → qa-do / qa-start (pro-testing, bridge: /pro-core:pro-dev install)
  │   ├ interactive browser check ───→ agent-browser (pro-testing)
  │   ├ committed e2e suite ─────────→ playwright-automation (bridged via qa-suite / /pro-core:pro-dev)
  │   ├ unit/component ──────────────→ vitest (pro-testing)
  │   ├ claiming done ───────────────→ verification-before-completion (pro-quality)
  │   └ handing work back to a human → user-validation, /pro-quality:validate (pro-quality)
  ├ DOCUMENT:
  │   ├ release notes / migration / README → technical-writer, /pro-quality:document (pro-quality)
  │   ├ docs drifted from code / setup broken → documentation-engineer (pro-quality)
  │   ├ built change vs its approved design → design-drift-check (pro-ai-sdlc-egm)
  │   └ API reference from real handlers ────→ api-documenter, /pro-quality:api-docs (pro-quality)
  ├ REVIEW: requesting/receiving-code-review, code-simplification, /code-review, /simplify (pro-quality)
  │   ├ judge a rendered screen ─────→ screen-critique, /pro-design:critique-screen (pro-design)
  │   ├ review UI changes in a diff ─→ interface-review (pro-design)
  │   ├ whole screen, one ranked verdict → better-interface (pro-design; uninstalled domains come back as Not reviewed)
  │   └ fix spacing / alignment ─────→ better-layout (pro-design); grouping reads wrong → perception-laws
  ├ SECURITY:
  │   ├ challenge an idea / plan / spec → security-architect, /pro-security:threat-model (pro-security)
  │   ├ review a diff before commit ────→ security-architect (pro-security; the built-in /security-review also covers a PR)
  │   ├ whole-repo audit / posture ─────→ security-audit, /pro-security:security-audit (pro-security)
  │   ├ is one finding real? ───────────→ security-auditor (pro-security)
  │   └ hardening while building ───────→ security-and-hardening (planned)
  ├ LEGAL (pro-legal, opt-in):
  │   ├ plan touches licensing / data / AI / scraping / payments → software-counsel, /pro-legal:legal-review (hooks require a `## Legal review` section before approval)
  │   ├ legal check before a release / publish / PR ────────────→ software-counsel release mode
  │   └ can I use this library? / license question ─────────────→ software-counsel
  ├ SHIP:
  │   ├ checks and stamp before gh pr create ──→ pr-check (pro-ship)
  │   ├ how risky is this branch or PR, before a merge ─→ risk-tiers (pro-ship)
  │   ├ "ship it", "are we ready to release", go/no-go before a tag, release, deploy or publish ─→ ship (pro-ship)
  │   └ deploy to Vercel ──────────────────────→ vercel-deploy-bridge (pro-ship, opt-in, bridge: /pro-core:pro-dev install); ci-cd-and-automation, docs, deprecation (still planned)
  ├ META: memory piling up / MEMORY.md bloated → dream, /pro-core:dream (pro-core); saving one new fact stays on plain auto-memory
  └ META: "is there a plugin for this", "what expertise is installed", "what am I missing" → capability-discovery (pro-core; searching the open skills ecosystem is find-skills)
```

The LEGAL branch needs the opt-in `pro-legal` plugin, which is not in `pro-dev-starter`. If it is not installed, say so and suggest installing it. `software-counsel` spots legal issues and is not legal advice.

One branch in this router still references **planned skills not yet built**: in SHIP, `ci-cd-and-automation`, docs and deprecation are on the roadmap for pro-ship, which today holds `pr-check`, `ship`, `risk-tiers` and `vercel-deploy-bridge` - when the user reaches one of those, surface what is planned and recommend the closest available substitute (e.g. the existing git workflow). The SECURITY branch splits by scope: `security-architect` challenges a specific idea, plan, spec or diff before it ships (pro-security hooks enforce this when a plan or commit touches security surface), while `security-audit` audits the whole repository and its infrastructure (git history, lockfiles, workflows, containers, IaC, installed skills). Several BUILD skills — `api-and-interface-design`, `source-driven-development`, `context-engineering`, `doubt-driven-development` and `frontend-ui-engineering` — are integration-doc phases that may not be installed in every environment; route to them when present, otherwise fall back to the nearest available skill (typically `test-driven-development` or `subagent-driven-development`). Pure planning mode is a valid drafting environment, not the preferred review surface for a substantive plan. When a plan is detailed enough to approve, save, or execute, route it through `lavish` so the user can review the plan as an annotatable HTML artifact before implementation begins.

## Bridges

Some entries are **bridges**, not vendored skills — thin routers that point to a heavier engine installed *outside* this marketplace. They only do work once that engine is present, so they ship an install/update command:

- **`impeccable-bridge` (pro-design) → `impeccable`** — the full end-to-end UI/UX engine. Install/update with **`/pro-core:pro-dev [check|install|update]`** (`npx impeccable skills install`).
- **`taste-skills-bridge` (pro-design) → `Leonxlnx/taste-skill`** - anti-slop styles, visual-style presets, image generation, and brand kits. Install/update with **`/pro-core:pro-dev [check|install|update]`** (optional, answer yes when asked).
- **`web-design-engineer-bridge` (pro-design) → `web-design-engineer`** - ConardLi/garden-skills' design engineer: it grounds a design in real references, carries style recipes for Apple, Linear, Vercel, Stripe and their neighbours, and scores the result so you can iterate against a number. Install/update with **`/pro-core:pro-dev [check|install|update]`** (optional garden collection, answer yes when asked).
- **`tastemaker-bridge` (pro-design) → `tastemaker`** - codeswithroh/tastemaker pulls tokens out of a reference image's real pixels with scripts, locks that style across the whole project, and gates the usual AI slop. Needs Python 3. Install/update with **`/pro-core:pro-dev [check|install|update]`** (optional tastemaker collection, answer yes when asked).
- **`mengto-skills-bridge` (pro-design) → `MengTo/Skills`** - a 130-skill library: scroll storytelling, WebGL, shader and 3D effects, style recipes, and `video-to-superprompt`, which turns a screen recording of a site into a prompt. Install/update with **`/pro-core:pro-dev [check|install|update]`** (optional mengto collection, answer yes when asked).
- **`next-skills-bridge` (pro-nextjs) → the Next.js agent skills in vercel/next.js** - Cache Components and Partial Prefetching adoption and optimization, bundle reduction and the `next dev` verify loop. Install/update with **`/pro-core:pro-dev [check|install|update]`**.
- **`react-patterns-bridge` (pro-design) → the React composition and view-transition skills in vercel-labs/agent-skills** - boolean-prop refactors, compound components, render props and React View Transitions. Install/update with **`/pro-core:pro-dev [check|install|update]`** (optional, answer yes when asked).
- **`vercel-skills-bridge` (pro-nextjs) → the React performance and cost skills in vercel-labs/agent-skills** - React and Next.js performance rules and Vercel usage and cost review. Install/update with **`/pro-core:pro-dev [check|install|update]`** (optional, answer yes when asked).
- **`vercel-deploy-bridge` (pro-ship, opt-in) → Vercel's deploy skill** - deploys to Vercel with token and `.env` checks and a yes before every stage, commit, push, link or production deploy. Install/update with **`/pro-core:pro-dev [check|install|update]`** (pinned, and its folder is kept out of commits).
- **Mieruka app** — ships its own `.claude-plugin`; install via `npx mieruka init` which registers the MCP server and plugin. Launch with `/start-mieruka`.
- **`qa-suite` (pro-testing) → `qa-skills`** — the broad QA suite (playwright e2e, visual regression, api/contract testing, strategy/risk/planning). Install/update with **`/pro-core:pro-dev [check|install|update]`** (`npx skills add petrkindlmann/qa-skills …`); once installed, `qa-do`/`qa-start` own the routing within testing. Native (non-bridged) pro-testing skills: `vitest`, `agent-browser`, `storybook-interactions`.
- **`lavish` (pro-pdd) → `lavish-axi`** — renders agent output (plans, tables, diagrams, diffs, reports) as reviewable HTML artifacts the user annotates in the browser, with a poll-for-feedback loop. The CLI works on demand via `npx -y lavish-axi`; install/update the full upstream playbooks with **`/pro-core:pro-dev [check|install|update]`** (`npx skills add kunchenguid/lavish-axi --agent claude-code --skill lavish` for the Claude project skill).

`/pro-core:pro-dev [check|install|update]` is the one installer for every engine and the design collections. The collections are `emil`, `jakub`, `garden`, `mengto`, `tastemaker`, `elaya` and `owl`; each is optional and installed when you answer yes during `/pro-core:pro-dev install` or `/pro-core:pro-dev update`. They include the parts of each collection that pro-design does not vendor.

When a bridge fires and its engine is missing, run the engine's install command (or tell the user to) rather than half-doing the work with general capabilities.

## Lifecycle Sequence

**Solo / default path:**
1. interview-me → clarify goals and constraints
2. idea-refine → surface viable approaches
3. planning mode OR writing-plans → draft the approach, then lavish → review/approve the substantive plan
4. test-driven-development / subagent-driven-development → build
5. qa-do / run the suite → verify
6. requesting-code-review / code-simplification → review
7. ship → ship (go/no-go before a release)

**Client / spec-driven path:**
1. interview-me → capture requirements
2. open-SPDD: story → analysis → reasons-canvas → generate → review/api-test → sync
3. qa-do / run the suite → verify
4. requesting-code-review → review
5. ship → ship (go/no-go before a release)

Not every task needs every phase — a bug fix might be just `systematic-debugging` → `test-driven-development` → `verification-before-completion`.

## Core Operating Behaviors

The pro-dev-specific rules are:

**(a) Branch to open-SPDD when the work is client-facing or needs a shared written artifact trail before any code is written.** If the audience is a client, a stakeholder, or a team that needs written alignment, route through the SPDD branch. For solo or greenfield work with no external audience, stay on the default path.

**(b) Lavish is the default review surface for substantive plans.** Claude Code / Codex plan mode may be used to think and draft, and a tiny plan can stay in plain text. But when the output is a real implementation plan, milestone plan, client plan, task breakdown, or anything the user is expected to approve before execution, invoke `lavish` and render it as an annotatable HTML artifact. If the harness requires a built-in plan-mode response such as `<proposed_plan>`, keep that response concise and point to the Lavish artifact as the review surface. If the engine is unavailable or the session cannot run it, say so explicitly and fall back to plain text instead of silently skipping Lavish.

**(c) The Verify phase delegates to the `qa-suite` bridge → `qa-do` / `qa-start`.** `qa-suite` (pro-testing) routes to the bridged qa-skills library; once installed (`/pro-core:pro-dev install`), `qa-do` owns the routing logic within testing. Do not re-implement that routing here — hand off and let it drive. If the suite is missing, run `/pro-core:pro-dev install` first.

## Quick Reference

| Phase | Skill(s) | Plugin | One-line |
|---|---|---|---|
| Meta | using-pro-dev, [[find-skills]] | pro-core | Router, ecosystem discovery |
| Meta | capability-discovery | pro-core | Which specialist plugin of this marketplace fits the work, what is installed, what is missing and how to add it |
| Meta | [[dream]], /pro-core:dream | pro-core | Consolidate piled-up memory into a lean MEMORY.md; not for saving a single new fact |
| Define | interview-me, idea-refine, brainstorming, adhd | pro-pdd | Clarify → variant → gated ideation → parallel divergent ideation |
| Plan | planning mode for drafting, writing-plans for structured plans, lavish (bridge → lavish-axi, via `/pro-core:pro-dev`) for review | pro-pdd | Draft the plan, then render substantive plans as annotatable HTML artifacts |
| Spec (branch) | egm-bridge → egm@egm goldfish review of a spec or plan (bridge: /pro-core:pro-dev install) | pro-egm (opt-in) | Fresh-context reviewers with no history; offered at /pro-ai-sdlc:spec and /pro-ai-sdlc:plan once installed |
| Spec (branch) | spec-kit-bridge → GitHub spec-kit's constitution, specify, plan, tasks and implement commands (bridge: /pro-core:pro-dev install) | pro-speckit (opt-in) | Pinned spec-kit CLI and repo setup with checks; offered at /pro-ai-sdlc:intent once installed |
| Spec (branch) | open-SPDD: spdd-story → analysis → reasons-canvas → generate → code-review/api-test → sync/reverse | pro-spdd | Structured client/team spec pipeline |
| Build | test-driven-development, subagent-driven-development, using-git-worktrees, api-and-interface-design, source-driven-development | pro-execution | Core implementation skills |
| Build | context-engineering, doubt-driven-development | pro-core | Better context hygiene; high-stakes caution |
| Build | emil-design-eng, landing-page-design, build-awwwards-quality-sites, apple-design | pro-design | Start here for product UI; conversion landing page; immersive marketing site; Apple HIG feel |
| Build | animate, animation-vocabulary, motion, motion-system | pro-design | Add motion to a built site, name it precisely, implement it, systematize it |
| Build | impeccable-bridge (bridge → impeccable), frontend-ui-engineering + design skills | pro-design | Full UI/UX pass (via `/pro-core:pro-dev`) + focused design skills |
| Build | web-design-engineer-bridge, tastemaker-bridge, mengto-skills-bridge, taste-skills-bridge | pro-design | Bridged engines: reference-grounded visuals, pixel-exact style lock, the Meng To effect library, anti-slop styles and brand kits (via `/pro-core:pro-dev`) |
| Build | web-design-guidelines, react-patterns-bridge (bridge → vercel-labs/agent-skills, via `/pro-core:pro-dev`) | pro-design | Lint UI files against Vercel's Web Interface Guidelines; React composition and view transitions |
| Build | stitch-skill (DESIGN.md), taste-skill (targeted polish) | pro-design | Design documentation + visual polish pass |
| Build | remotion (video render), hyperframes (complex animation), gsap (marketing animation) | pro-motion | Motion and video |
| Build | next-best-practices, next-upgrade, next-skills-bridge (bridge → vercel/next.js skills, via `/pro-core:pro-dev`), vercel-skills-bridge (bridge → vercel-labs/agent-skills, via `/pro-core:pro-dev`), shadcn | pro-nextjs | Next.js conventions, upgrades, Cache Components, prefetching and bundle work, React performance and Vercel cost, shadcn/ui |
| Build | drizzle, prisma, nextauth | pro-data | Data layer and auth |
| Verify | qa-suite → [[qa-do]] / qa-start (bridge → qa-skills, via `/pro-core:pro-dev`), agent-browser, vitest, storybook-interactions | pro-testing | Full suite (bridged), interactive browser, unit, stories |
| Verify | systematic-debugging | pro-execution | Break-fix root cause |
| Verify | verification-before-completion | pro-quality | Gate before claiming done |
| Review | requesting-code-review, receiving-code-review, code-simplification, performance-optimization | pro-quality | Review and polish cycle |
| Review | screen-critique + /pro-design:critique-screen, interface-review, better-interface, better-layout, perception-laws | pro-design | Judge a rendered screen, review UI changes in a diff, one ranked whole-screen verdict, fix layout, fix grouping |
| Security | security-architect, /pro-security:threat-model | pro-security | Challenge ideas, plans and diffs; enforced by planning and commit hooks |
| Security | security-audit, security-auditor, /pro-security:security-audit | pro-security | Whole-repo audit: secrets, supply chain, CI/CD, OWASP, STRIDE |
| Legal | software-counsel, /pro-legal:legal-review | pro-legal (opt-in) | Issue spotting on plans and releases: licensing, privacy, AI, client IP; enforced by planning and release hooks |
| Ship | vercel-deploy-bridge (bridge, via `/pro-core:pro-dev`) | pro-ship (opt-in) | Deploy to Vercel with token and .env checks and a yes at each step |
| Ship | ship | pro-ship | Go/no-go before a tag, release, deploy or publish, with a rollback plan per target |
| Ship | ci-cd-and-automation, documentation-and-adrs, deprecation-and-migration | pro-ship (planned) | Automate, document, retire |
| Research | lead-research | pro-research | ICP and lead profiling |
| Design | design-token, typography-scale, shadcn-ui-composition, accessibility-audit | pro-design | Token system, type scale, components, accessibility |
