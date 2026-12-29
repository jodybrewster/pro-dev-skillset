# Licenses and attribution

Every skill, agent or engine in this marketplace that is not original work, with its upstream and the copyright line from the upstream's own LICENSE file.
Each plugin that ships forked or adapted content carries `plugins/<name>/LICENSE` with the same lines.
Each forked file ends with a footer naming its upstream.
Manifests, templates, hooks, scripts, CI and the test harness are original work, MIT, Copyright (c) 2026 the pro-dev-skillset authors (see the root [`LICENSE`](../LICENSE)), apart from the hook scripts with a row below.

How it entered:

- forked: the upstream text was copied and edited.
- adapted: the structure or substantial passages were taken and rewritten.
- bridged: nothing is vendored; the skill points at or installs the upstream, whose own license governs it.
- original: written for this marketplace.

Copyright lines were read from each upstream's LICENSE on GitHub on 2026-10-16.

## Skills and agents that are not original

| Plugin | Skill or agent | Upstream | License | Copyright holder | How it entered |
|---|---|---|---|---|---|
| pro-core | find-skills | [vercel-labs/skills](https://github.com/vercel-labs/skills) | MIT | Copyright (c) 2026 Vercel, Inc. | forked |
| pro-core | dream | [grandamenium/dream-skill](https://github.com/grandamenium/dream-skill) | MIT, stated in the README; no license file | none published | forked |
| pro-core | `scripts/git-safe.py` (the protected-push refspec parser), the tokenizer in `scripts/guardlib.py`, `scripts/secret-read.py` (the secret path set and the plain env-check exemption) and `scripts/env-check.py` | [EricTechPro/super-board](https://github.com/EricTechPro/super-board) `hooks/guard-protected-push.py`, `hooks/guard-secrets.py` and `scripts/super-board-env-check.sh` at d0b7d5a | MIT | Copyright (c) 2026 Eric Tech | adapted |
| pro-core | `scripts/delete-outside.py` | [EricTechPro/super-board](https://github.com/EricTechPro/super-board) `hooks/guard-delete-outside.py` at d0b7d5a | MIT | Copyright (c) 2026 Eric Tech | adapted |
| pro-data | drizzle-orm-architecture | [Yoraexe/ceobe](https://github.com/Yoraexe/ceobe) | MIT | Copyright (c) 2026 Yoragam1 | forked |
| pro-data | drizzle-schema-definition | [Intense-Visions/harness-engineering](https://github.com/Intense-Visions/harness-engineering) | MIT | Copyright (c) 2026 Intense Visions, Inc. | forked |
| pro-data | nextauth-patterns | [a5c-ai/babysitter](https://github.com/a5c-ai/babysitter) | MIT | Copyright (c) 2025 A5C AI | forked |
| pro-data | prisma-schema-patterns | [IvanTorresEdge/molcajete.ai](https://github.com/IvanTorresEdge/molcajete.ai) | MIT | Copyright 2025 Ivan Torres | forked |
| pro-architecture | technical-architecture (api-and-event-design.md: Hyrum's law, contract first, addition over modification) | [agent-skills](https://github.com/addyosmani/agent-skills) | MIT | Copyright (c) 2025 Addy Osmani | adapted |
| pro-design | accessibility-audit | [Owl-Listener/designer-skills](https://github.com/Owl-Listener/designer-skills) | MIT | Copyright (c) 2026 MC Dean | forked |
| pro-design | accessibility-audit (references/accessibility-checklist.md) | [agent-skills](https://github.com/addyosmani/agent-skills) | MIT | Copyright (c) 2025 Addy Osmani | adapted |
| pro-design | design-token | [Owl-Listener/designer-skills](https://github.com/Owl-Listener/designer-skills) | MIT | Copyright (c) 2026 MC Dean | forked |
| pro-design | motion-system | [Owl-Listener/designer-skills](https://github.com/Owl-Listener/designer-skills) | MIT | Copyright (c) 2026 MC Dean | forked |
| pro-design | typography-scale | [Owl-Listener/designer-skills](https://github.com/Owl-Listener/designer-skills) | MIT | Copyright (c) 2026 MC Dean | forked |
| pro-design | perception-laws | [Owl-Listener/designer-skills](https://github.com/Owl-Listener/designer-skills) | MIT | Copyright (c) 2026 MC Dean | forked |
| pro-design | screen-critique | [Owl-Listener/designer-skills](https://github.com/Owl-Listener/designer-skills) | MIT | Copyright (c) 2026 MC Dean | forked |
| pro-design | emil-design-eng | [emilkowalski/skills](https://github.com/emilkowalski/skills) | MIT | Copyright (c) 2026 Emil Kowalski | forked |
| pro-design | animate | [emilkowalski/skills](https://github.com/emilkowalski/skills) | MIT | Copyright (c) 2026 Emil Kowalski | forked |
| pro-design | apple-design | [emilkowalski/skills](https://github.com/emilkowalski/skills) | MIT | Copyright (c) 2026 Emil Kowalski | forked |
| pro-design | animation-vocabulary | [emilkowalski/skills](https://github.com/emilkowalski/skills) | MIT | Copyright (c) 2026 Emil Kowalski | forked |
| pro-design | landing-page-design | [elayadesign/ai-design-skills](https://github.com/elayadesign/ai-design-skills) | MIT | Copyright (c) 2026 Elaya | forked |
| pro-design | build-awwwards-quality-sites | [MengTo/Skills](https://github.com/MengTo/Skills) | MIT | Copyright (c) 2026 Meng To | forked |
| pro-design | interface-review | [jakubkrehel/skills](https://github.com/jakubkrehel/skills) | MIT | Copyright (c) 2026 Jakub Krehel | forked |
| pro-design | better-interface | [jakubkrehel/skills](https://github.com/jakubkrehel/skills) | MIT | Copyright (c) 2026 Jakub Krehel | forked |
| pro-design | better-layout | [jakubkrehel/skills](https://github.com/jakubkrehel/skills) | MIT | Copyright (c) 2026 Jakub Krehel | forked |
| pro-design | shadcn-ui-composition | [agents-inc/skills](https://github.com/agents-inc/skills) | MIT | Copyright (c) 2025 Vincent | forked |
| pro-design | impeccable-bridge | [pbakaus/impeccable](https://github.com/pbakaus/impeccable) | Apache-2.0 | Copyright 2025 Paul Bakaus | bridged |
| pro-design | web-design-engineer-bridge | [ConardLi/garden-skills](https://github.com/ConardLi/garden-skills) | MIT | Copyright (c) 2026 | bridged |
| pro-design | tastemaker-bridge | [codeswithroh/tastemaker](https://github.com/codeswithroh/tastemaker) | MIT | Copyright (c) 2026 codeswithroh | bridged |
| pro-design | mengto-skills-bridge | [MengTo/Skills](https://github.com/MengTo/Skills) | MIT | Copyright (c) 2026 Meng To | bridged |
| pro-design | web-design-guidelines | [vercel-labs/web-interface-guidelines](https://github.com/vercel-labs/web-interface-guidelines) (rules fetched at run time from the pinned commit) | MIT | Copyright (c) 2025 Vercel Labs | original skill; no upstream content vendored |
| pro-design | react-patterns-bridge | [vercel-labs/agent-skills](https://github.com/vercel-labs/agent-skills) | MIT, stated in the README; no license file | none published | bridged |
| pro-design | taste-skills-bridge | [Leonxlnx/taste-skill](https://github.com/Leonxlnx/taste-skill) | MIT | Copyright (c) 2026 Leonxlnx | bridged |
| pro-execution | subagent-driven-development | [obra/superpowers](https://github.com/obra/superpowers) | MIT | Copyright (c) 2025 Jesse Vincent | forked |
| pro-execution | systematic-debugging | [obra/superpowers](https://github.com/obra/superpowers) | MIT | Copyright (c) 2025 Jesse Vincent | forked |
| pro-execution | systematic-debugging (Untrusted error output and non-reproducible-bugs.md) | [agent-skills](https://github.com/addyosmani/agent-skills) | MIT | Copyright (c) 2025 Addy Osmani | adapted |
| pro-execution | test-driven-development | [obra/superpowers](https://github.com/obra/superpowers) | MIT | Copyright (c) 2025 Jesse Vincent | forked |
| pro-execution | using-git-worktrees | [obra/superpowers](https://github.com/obra/superpowers) | MIT | Copyright (c) 2025 Jesse Vincent | forked |
| pro-marketing | campaign-report (rates from summed counts, over-claim ratio, volume floors) | [Insightful-Pipe/marketing-skills](https://github.com/Insightful-Pipe/marketing-skills) `skills/blended-roas-report` @ efba88b | MIT | Copyright (c) 2026 InsightfulPipe | adapted |
| pro-marketing | campaign-report (normalise before comparing, observation windows) | [coreyhaines31/marketingskills](https://github.com/coreyhaines31/marketingskills) `skills/attribution`, `skills/analytics` @ 52e78c7 | MIT | Copyright (c) 2025 Corey Haines | adapted |
| pro-marketing | ads-audit (evidence rules, HOLD/FIX/TEST/INVESTIGATE) | [coreyhaines31/marketingskills](https://github.com/coreyhaines31/marketingskills) `skills/ads/references` @ 52e78c7 | MIT | Copyright (c) 2025 Corey Haines | adapted |
| pro-marketing | ads-audit (creative fatigue signals and gates) | [Insightful-Pipe/marketing-skills](https://github.com/Insightful-Pipe/marketing-skills) `skills/ad-creative-fatigue-detector` @ efba88b | MIT | Copyright (c) 2026 InsightfulPipe | adapted |
| pro-marketing | tracking-audit (verdict rules, discrepancy causes, naming) | [coreyhaines31/marketingskills](https://github.com/coreyhaines31/marketingskills) `skills/conversion-tracking`, `skills/analytics` @ 52e78c7 | MIT | Copyright (c) 2025 Corey Haines | adapted |
| pro-marketing | utm-links (placements, campaign value pattern, URL rules) | [Insightful-Pipe/marketing-skills](https://github.com/Insightful-Pipe/marketing-skills) `skills/bulk-utm-links` @ efba88b; [coreyhaines31/marketingskills](https://github.com/coreyhaines31/marketingskills) `skills/analytics` @ 52e78c7 | MIT | Copyright (c) 2026 InsightfulPipe; Copyright (c) 2025 Corey Haines | adapted |
| pro-nextjs | next-best-practices | [Next.js docs](https://nextjs.org/docs) in [vercel/next.js](https://github.com/vercel/next.js/tree/canary/docs) | MIT | Copyright (c) 2025 Vercel, Inc. | adapted (written from the docs, one cited page per section) |
| pro-nextjs | next-skills-bridge | [vercel/next.js `skills/`](https://github.com/vercel/next.js/tree/canary/skills) | MIT | Copyright (c) 2025 Vercel, Inc. | bridged |
| pro-nextjs | vercel-skills-bridge | [vercel-labs/agent-skills](https://github.com/vercel-labs/agent-skills) | MIT, stated in the README; no license file | none published | bridged |
| pro-nextjs | next-upgrade | [Next.js docs](https://nextjs.org/docs) in [vercel/next.js](https://github.com/vercel/next.js/tree/canary/docs) | MIT | Copyright (c) 2025 Vercel, Inc. | adapted (written from the docs, one cited page per section) |
| pro-azure | azure-skills-bridge (cloud-solution-architect; opt-in azure-enterprise-infra-planner, azure-reliability, azure-quotas) | [microsoft/skills](https://github.com/microsoft/skills) | MIT | Copyright (c) Microsoft Corporation | bridged |
| pro-dotnet | dotnet-skills-bridge (dotnet-webapi, optimizing-ef-core-queries, csharp-refactoring, analyzing-dotnet-performance, test-review, dotnet-testability; opt-in migrations and diagnostics) | [dotnet/skills](https://github.com/dotnet/skills) | MIT | Copyright (c) .NET Foundation and Contributors | bridged |
| pro-dotnet | dotnet-skills-bridge (msbuild-antipatterns, msbuild-modernization, directory-build-organization, incremental-build; opt-in) | [dotnet/skills](https://github.com/dotnet/skills) | MIT | Copyright (c) .NET Foundation and Contributors | bridged |
| pro-python | python-skills-bridge (python-type-safety, uv-package-manager, python-testing-patterns, python-background-jobs, python-resilience, async-python-patterns, python-performance-optimization, python-observability) | [wshobson/agents](https://github.com/wshobson/agents) | MIT | Copyright (c) 2024 Seth Hobson | bridged |
| pro-tanstack | tanstack-intent-bridge (TanStack Intent CLI and the skills TanStack packages ship) | [TanStack/intent](https://github.com/TanStack/intent) | MIT | Copyright (c) 2025-present Tanner Linsley | bridged, no registry row: the person runs the commands |
| pro-tanstack | tanstack-intent-bridge (TanStack Intent CLI and the skills TanStack packages ship) | [TanStack/intent](https://github.com/TanStack/intent) | MIT | Copyright (c) 2025-present Tanner Linsley | bridged, no registry row (ADR-0033): the agent asks before running the pinned npx command |
| pro-mobile | mobile-skills-bridge (react-native-best-practices, upgrading-react-native, react-navigation; opt-in assess-react-native-migration, react-native-brownfield-migration, create-react-native-library, github-actions) | [callstackincubator/agent-skills](https://github.com/callstackincubator/agent-skills) | MIT | Copyright (c) 2026 Callstack Incubator | bridged |
| pro-mobile | mobile-skills-bridge (expo-overview, expo-router, eas-update, eas-app-stores, expo-dev-client, expo-module, expo-upgrade) | [expo/skills](https://github.com/expo/skills) | MIT | Copyright (c) 2025-present 650 Industries, Inc. (aka Expo) | bridged |
| pro-mobile | mobile-skills-bridge (expo-data-fetching, expo-brownfield) | [expo/skills](https://github.com/expo/skills) | MIT | Copyright (c) 2025-present 650 Industries, Inc. (aka Expo) | bridged |
| pro-mobile | mobile-skills-bridge (react-native-tv-best-practices) | [callstackincubator/agent-skills](https://github.com/callstackincubator/agent-skills) | MIT | Copyright (c) 2026 Callstack Incubator | bridged |
| pro-electron | electron-skills-bridge (electron-best-practices) | [jwynia/agent-skills](https://github.com/jwynia/agent-skills) | MIT, stated in the skill's SKILL.md frontmatter; no license file in the repo | none published | bridged |
| pro-electron | electron-skills-bridge (electron-release) | [laststance/skills](https://github.com/laststance/skills) | MIT | Copyright (c) 2026 Laststance.io | bridged |
| pro-platform | kubernetes-skills-bridge (kubernetes-skill; opt-in) | [LukasNiessen/kubernetes-skill](https://github.com/LukasNiessen/kubernetes-skill) | MIT | Copyright 2025 Lukas Niessen | bridged |
| pro-ai | llm-evaluation-and-operations (llm-eval-type-selector, llm-judge-creator, llm-golden-dataset-builder, llm-regression-runner; opt-in) | [latitude-dev/eval-skills](https://github.com/latitude-dev/eval-skills) | MIT | Copyright (c) 2025 Latitude Technologies, Inc. | bridged |
| pro-pdd | brainstorming | [obra/superpowers](https://github.com/obra/superpowers) | MIT | Copyright (c) 2025 Jesse Vincent | forked |
| pro-pdd | writing-plans | [obra/superpowers](https://github.com/obra/superpowers) | MIT | Copyright (c) 2025 Jesse Vincent | forked |
| pro-pdd | interview-me | [agent-skills](https://github.com/addyosmani/agent-skills) | MIT | Copyright (c) 2025 Addy Osmani | forked |
| pro-pdd | idea-refine | [agent-skills](https://github.com/addyosmani/agent-skills) | MIT | Copyright (c) 2025 Addy Osmani | forked |
| pro-pdd | adhd | [UditAkhourii/adhd](https://github.com/UditAkhourii/adhd) | MIT | Copyright (c) 2026 ADHD contributors | forked |
| pro-pdd | lavish | [kunchenguid/lavish-axi](https://github.com/kunchenguid/lavish-axi) | MIT | Copyright (c) 2026 Kun Chen | bridged |
| pro-ai-sdlc | all content (commands, templates, agents, hooks) | original to this repo, adapted from the author's own AI-native SDLC kit and sample repo | MIT | Copyright (c) 2026 the pro-dev-skillset authors | original apart from the rows below for the optional review lists and the loop guardrails; the ideas are credited to Anthropic's [AI-native SDLC playbook](https://claude.com/blog/the-ai-native-sdlc-playbook) |
| pro-ai-sdlc | optional review lists in `templates/REVIEW.md` | [agent-skills](https://github.com/addyosmani/agent-skills) | MIT | Copyright (c) 2025 Addy Osmani | adapted (the two commented optional blocks are rewritten from its review checklists) |
| pro-ai-sdlc | loop guardrails in `/pro-ai-sdlc:execute`, `/pro-ai-sdlc:spec`, `/pro-ai-sdlc:plan` and `/pro-ai-sdlc:adr`, the verifier and simplifier additions and `references/definition-of-done.md` | [agent-skills](https://github.com/addyosmani/agent-skills) | MIT | Copyright (c) 2025 Addy Osmani | adapted |
| pro-ai-sdlc | `templates/incident.md` (stop-the-line, regression and verification steps from `debugging-and-error-recovery`, the runbook rule from `observability-and-instrumentation`) | [agent-skills](https://github.com/addyosmani/agent-skills) | MIT | Copyright (c) 2025 Addy Osmani | adapted |
| pro-ai-sdlc | the visual check in `/pro-ai-sdlc:execute` (from `browser-testing-with-devtools`) | [agent-skills](https://github.com/addyosmani/agent-skills) | MIT | Copyright (c) 2025 Addy Osmani | adapted |
| pro-ai-sdlc | `skills/doubt-driven-development` and the `## Doubt` section of `/pro-ai-sdlc:execute` | [agent-skills](https://github.com/addyosmani/agent-skills) | MIT | Copyright (c) 2025 Addy Osmani | adapted |
| pro-ai-sdlc | the finding checks in `agents/reviewer.md` (with its Codex twin) and the evidence rule in `skills/doubt-driven-development` (commits 353ae84 and c55b842) | [agent-skills](https://github.com/addyosmani/agent-skills) | MIT | Copyright (c) 2025 Addy Osmani | adapted |
| pro-ai-sdlc | grade mode in `agents/reviewer.md` and its Codex twin, the grade step of `/pro-ai-sdlc:review` and the `## Rounds` section of `templates/REVIEW.md` | [super-board](https://github.com/EricTechPro/super-board) | MIT | Copyright (c) 2026 Eric Tech | adapted (the "Review remembers" rule of `skills/super-review/SKILL.md`) |
| pro-ai-sdlc | section names and schema comment in `templates/PRODUCT.md` | [pbakaus/impeccable](https://github.com/pbakaus/impeccable) | Apache-2.0 | Copyright 2025 Paul Bakaus | adapted (section names and the schema comment only) |
| pro-quality | receiving-code-review | [obra/superpowers](https://github.com/obra/superpowers) | MIT | Copyright (c) 2025 Jesse Vincent | forked |
| pro-quality | requesting-code-review | [obra/superpowers](https://github.com/obra/superpowers) | MIT | Copyright (c) 2025 Jesse Vincent | forked |
| pro-quality | verification-before-completion | [obra/superpowers](https://github.com/obra/superpowers) | MIT | Copyright (c) 2025 Jesse Vincent | forked |
| pro-quality | technical-writer (agent) | [VoltAgent/awesome-codex-subagents](https://github.com/VoltAgent/awesome-codex-subagents) and [awesome-claude-code-subagents](https://github.com/VoltAgent/awesome-claude-code-subagents) | MIT | Copyright (c) 2026 VoltAgent; Copyright (c) 2025 VoltAgent | adapted |
| pro-quality | documentation-engineer (agent) | [VoltAgent/awesome-codex-subagents](https://github.com/VoltAgent/awesome-codex-subagents) and [awesome-claude-code-subagents](https://github.com/VoltAgent/awesome-claude-code-subagents) | MIT | Copyright (c) 2026 VoltAgent; Copyright (c) 2025 VoltAgent | adapted |
| pro-quality | api-documenter (agent) | [VoltAgent/awesome-codex-subagents](https://github.com/VoltAgent/awesome-codex-subagents) and [awesome-claude-code-subagents](https://github.com/VoltAgent/awesome-claude-code-subagents) | MIT | Copyright (c) 2026 VoltAgent; Copyright (c) 2025 VoltAgent | adapted |
| pro-quality | constraints | [agent-skills](https://github.com/addyosmani/agent-skills) | MIT | Copyright (c) 2025 Addy Osmani | adapted |
| pro-quality | code-reviewer (agent), with the finding checks of commit 353ae84 | [agent-skills](https://github.com/addyosmani/agent-skills) | MIT | Copyright (c) 2025 Addy Osmani | adapted |
| pro-quality | the `requesting-code-review` behavioral cases (`evals/cases/requesting-code-review.json` and `evals/fixtures/review-evidence/`, from commit 353ae84) | [agent-skills](https://github.com/addyosmani/agent-skills) | MIT | Copyright (c) 2025 Addy Osmani | adapted |
| pro-quality | test-engineer (agent) | [agent-skills](https://github.com/addyosmani/agent-skills) | MIT | Copyright (c) 2025 Addy Osmani | adapted |
| pro-quality | web-performance-auditor (agent) | [agent-skills](https://github.com/addyosmani/agent-skills) | MIT | Copyright (c) 2025 Addy Osmani | adapted |
| pro-security | security-audit | [garrytan/gstack](https://github.com/garrytan/gstack) (`cso`) | MIT | Copyright (c) 2026 Garry Tan | adapted |
| pro-security | security-architect (skill and agent) | [garrytan/gstack](https://github.com/garrytan/gstack) (`cso`) | MIT | Copyright (c) 2026 Garry Tan | adapted (draws on the threat framing; the challenge procedure is original) |
| pro-security | `scripts/key-literal.py` | [EricTechPro/super-board](https://github.com/EricTechPro/super-board) `hooks/guard-key-literals.py` at d0b7d5a | MIT | Copyright (c) 2026 Eric Tech | adapted |
| pro-egm | egm-bridge | [google/elephant-goldfish-model](https://github.com/google/elephant-goldfish-model) | Apache-2.0 | no copyright line in the upstream LICENSE | bridged |
| pro-ai-sdlc-egm | `templates/design.md`, `/pro-ai-sdlc-egm:design` | [google/elephant-goldfish-model](https://github.com/google/elephant-goldfish-model) (`skills/egm-draft/references/design_doc.md`) | Apache-2.0 | no copyright line in the upstream LICENSE | adapted (the section names and the implementation rules; the text is original) |
| pro-speckit | spec-kit-bridge | [github/spec-kit](https://github.com/github/spec-kit) | MIT | Copyright GitHub, Inc. | bridged (nothing copied) |
| pro-ship | deployed (post-deploy checks from `shipping-and-launch` and `ci-cd-and-automation`) | [agent-skills](https://github.com/addyosmani/agent-skills) | MIT | Copyright (c) 2025 Addy Osmani | adapted |
| pro-ship | documentation-and-adrs | [agent-skills](https://github.com/addyosmani/agent-skills) | MIT | Copyright (c) 2025 Addy Osmani | adapted |
| pro-ship | ship (SKILL.md, release-checks.md, rollbacks.md and report.md, from `shipping-and-launch` and `commands/ship.toml`) | [agent-skills](https://github.com/addyosmani/agent-skills) | MIT | Copyright (c) 2025 Addy Osmani | adapted |
| pro-ship | `scripts/ship.py` (`confirm` and its reply rule, `ready`) and the confirmation re-check in `scripts/merge-gate.py` | [EricTechPro/super-board](https://github.com/EricTechPro/super-board) `scripts/super-board-approval.py` and `scripts/super-board-verification-ready.py` at d0b7d5a | MIT | Copyright (c) 2026 Eric Tech | adapted |
| pro-ship | the grade step in `ship/SKILL.md` | [super-board](https://github.com/EricTechPro/super-board) | MIT | Copyright (c) 2026 Eric Tech | adapted (the "Review remembers" rule of `skills/super-review/SKILL.md`) |
| pro-ship | ship/references/performance-checklist.md | [agent-skills](https://github.com/addyosmani/agent-skills) | MIT | Copyright (c) 2025 Addy Osmani | adapted |
| pro-ship | ship/references/security-checklist.md | [agent-skills](https://github.com/addyosmani/agent-skills) | MIT | Copyright (c) 2025 Addy Osmani | adapted |
| pro-ship | ship/references/observability-checklist.md | [agent-skills](https://github.com/addyosmani/agent-skills) | MIT | Copyright (c) 2025 Addy Osmani | adapted |
| pro-ship | vercel-deploy-bridge | [vercel-labs/agent-skills](https://github.com/vercel-labs/agent-skills) | MIT, stated in the README; no license file | none published | bridged |
| pro-spdd | spdd-story-lead, spdd-analysis-lead, spdd-reasons-canvas-lead, spdd-generate-lead, spdd-code-review-lead, spdd-api-test-lead, spdd-prompt-update-lead, spdd-reverse-lead, spdd-sync-lead | [gszhangwei/open-spdd](https://github.com/gszhangwei/open-spdd) | MIT | Copyright (c) 2026 gszhangwei | adapted (the engine is vendored under `upstream/`) |
| pro-testing | vitest | [PaulRBerg/agent-skills](https://github.com/PaulRBerg/agent-skills) | MIT | Copyright (c) 2025 Paul Razvan Berg | forked |
| pro-testing | storybook-interactions | [peterknezek/skills](https://github.com/peterknezek/skills) | MIT | Copyright (c) 2026 Peter Knezek | forked |
| pro-testing | agent-browser | [vercel-labs/agent-browser](https://github.com/vercel-labs/agent-browser) | Apache-2.0; no NOTICE file upstream | Copyright 2025 Vercel Inc. | forked |
| pro-testing | agent-browser (Security boundaries section) | [agent-skills](https://github.com/addyosmani/agent-skills) | MIT | Copyright (c) 2025 Addy Osmani | adapted |
| pro-testing | qa-suite | [petrkindlmann/qa-skills](https://github.com/petrkindlmann/qa-skills) | MIT | Copyright (c) 2026 Petr Kindlmann | bridged |

The pro-nextjs rows were closed on 2026-10-16.
The three skills first adapted from vercel-labs/next-skills, a repository with no license file, are gone or rewritten: `next-cache-components` was removed in favor of the bridge, and `next-best-practices` and `next-upgrade` were rewritten from the MIT Next.js docs with no line left verbatim from the old source (intent).

## Original plugins

| Plugin | Origin | Evidence |
|---|---|---|
| pro-astro | original, written from the public Astro, Cloudflare and Vercel docs | 5b09a01 (PR 49); no upstream in git history; no matching skill in withastro/astro, withastro/docs, cloudflare/skills, vercel-labs/agent-skills or vercel-labs/skills; no shared prose with incluud/astro-agent-skills or ianshk/astro-skills |
| pro-electron (`electron-upgrade`, `electron-security-audit`) | original, written from the public Electron docs and security checklist | no upstream; the two bridged engines are listed above and none of their text is vendored |
| pro-azure (`azure-solution-design`, `azure-identity`, `azure-landing-zone-review`, `azure-reviewer`) | original, written from Microsoft Learn pages cited in each skill's `sources.md` | no upstream text; the bridged Microsoft skills are listed above and none of their text is vendored |
| pro-database | original, written from the engines' public documentation | no upstream text; supabase/agent-skills and MongoDB community skills were checked and none was adapted |
| pro-dotnet (`dotnet-async-and-hosting`, `dotnet-web-and-data`, `dotnet-modernisation`, `dotnet-reviewer`) | original, written from Microsoft Learn pages cited in each skill's `sources.md` | no upstream text; the bridged dotnet/skills are listed above and none of their text is vendored |
| pro-python (`python-typing-and-packaging`, `python-web-services`, `python-workers-and-operations`, `python-reviewer`) | original, written from the FastAPI, Django, SQLAlchemy, Celery, uv, mypy, ruff, Pydantic, pytest and asyncio docs cited in each skill's `sources.md` | no upstream text; the bridged wshobson/agents skills are listed above and none of their text is vendored; trailofbits modern-python is CC-BY-SA-4.0 and was not used |
| pro-platform | original, written from the kubernetes.io, opentelemetry.io, GitHub docs and Google SRE workbook pages cited in each skill's `sources.md` | no upstream text; hashicorp/agent-skills (MPL-2.0), grafana/skills (vendor-specific) and callstack github-actions (React Native only) were checked and not used |
| pro-typescript | original, written from the TypeScript, Node.js, pnpm, Zod and Valibot docs cited in each skill's `sources.md` | no upstream text; no general TypeScript skill repo of quality was found |
| pro-tanstack (`tanstack-query`, `tanstack-start`, `tanstack-choose`) | original, written from the tanstack.com docs cited in each skill's `sources.md` | no upstream text; TanStack Query ships no agent skill |
| pro-mobile (`mobile-architecture`, `android-compose`, `ios-swiftui`, `react-native-expo`, `mobile-reviewer`) | original, written from the Android, Apple, Expo and store policy pages cited in each skill's `sources.md` | no upstream text; the bridged Callstack and Expo skills are listed above and none of their text is vendored |
| pro-ml | original, written from the scikit-learn, Google Rules of ML, MLflow and model cards sources cited in each skill's `sources.md` | no upstream text; huggingface/skills (Hugging Face tooling) and timwukp/MLOps-agent-skills (low adoption) were checked and not used |
| pro-ai | original, written from the OWASP Top 10 for LLM Applications and the OpenAI, Anthropic and Google structured output and tool use docs cited in each skill's `sources.md` | no upstream text; langchain-ai/langchain-skills (vendor-specific) and latitude-dev/eval-skills (low adoption) were checked and not used |
| pro-legal | original | 9ee43b0 (PR 48); code search for distinctive phrases finds only this repo; no shared eight-word sequence with VoltAgent legal-advisor or anthropics/knowledge-work-plugins legal skills |
| pro-motion | original | c4460d3 (2026-06-23), added whole; overlap with greensock/gsap-skills, remotion-dev/skills and heygen-com/hyperframes is code fragments only; the `hyperframes` skill covers Framer Motion and shares only a name with HeyGen's HyperFrames |
| pro-research | original | ef447db (2026-06-02); agent names match langchain-ai company-researcher and people-researcher but no text is shared |
| pro-dev-starter | original | a dependency aggregator, renamed from pro-starter; f0887bd and c19635c |
| pro-starter | original | a deprecated shim that depends on pro-dev-starter |

Original skills inside plugins that also ship forked content: pro-core `using-pro-dev`; pro-design `motion`, `stitch-skill` and `taste-skill`; pro-nextjs `shadcn`; pro-quality `user-validation`.
Their footers say `Original skill for pro-dev-skillset`, except `using-pro-dev` and `user-validation`, which the plugin LICENSE names as original.
