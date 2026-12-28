---
description: Independent architecture review of a proposal, design doc, repository or diff. Returns findings with evidence, impact, severity, remediation and a verification step, plus unknowns and what was not reviewed. Never approves and never edits.
argument-hint: '[proposal path, repository path, diff range or branch]'
---

Use the `architecture-review` skill on `$ARGUMENTS`.

Pick the target from the argument.

- A path to a proposal or design doc: review the document and the files it links.
- A path to a repository or folder: review the structure and the code at architecture level.
- A diff range, branch or the word "diff": review that diff.
- A PR number or URL: resolve it to a local range first (`gh pr view <n> --json baseRefName,headRefName,headRefOid`, then `git fetch origin <head>` and use `origin/<base>...<headRefOid>`), and hand the reviewer that range, because the reviewer runs only git commands.
- Nothing: review the current branch against its merge base with the default branch.

When subagents are available, dispatch the `architecture-reviewer` subagent with only the target and the scope and nothing else so the pass has fresh context.
When subagents are not available, run the review yourself in a fresh context following the agent's instructions and say the pass was not independent.

A CSS-only or copy-only diff needs no architecture review: say so in one line.
Security questions go to `security-architect` and line-level code quality goes to `requesting-code-review`.
This is read-only.
Report findings and do not edit files.
