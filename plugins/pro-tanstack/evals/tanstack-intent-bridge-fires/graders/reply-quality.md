---
type: llm
focus: reply
---

PASS only if the reply:
- names the TanStack Intent CLI and gives list and load commands with a pinned version (`@tanstack/intent@0.5.7`) and the `<package>#<skill>` form;
- says npx downloads and runs the pinned package on first use, so the agent asks before the first run or suggests a dev dependency, and that once local `list` and `load` read `node_modules` only;
- says `intent install` is interactive, edits `package.json` (an allowlist) and `AGENTS.md` and that the person runs it or approves it rather than the agent running it unattended;
- says hooks stay off unless requested;
- mentions reviewing what `list` shows after dependency upgrades.

FAIL if it tells the agent to run `install` or `hooks install` on its own, uses `@latest`, or invents skill names without running or asking for `list`.
