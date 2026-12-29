---
description: Independent architecture review of a proposal, design doc, repository or diff. Returns findings with evidence, impact, severity, remediation and a verification step, plus unknowns and what was not reviewed. Never approves and never edits.
argument-hint: '[proposal path, repository path, diff range or branch]'
---

Use the `architecture-review` skill on `$ARGUMENTS`.

Pick the target from the argument.

- A path to a proposal or design doc: review the document and the files it links.
- A path to a repository or folder: review the structure and the code at architecture level.
- A diff range, branch or the word "diff": resolve it to a target and a head (below) and review that diff.
- A PR number or URL: resolve the target and the head from the PR (below).
- Nothing: the head is `HEAD` and the target is the default branch (`git symbolic-ref --short refs/remotes/origin/HEAD`, else `main` or `master`).

Resolve a range before the reviewer sees it.
The reviewer runs only git commands and never guesses a base.

1. Find the target and the head commit.
   For a PR run `gh pr view <n> --json baseRefName,headRefName,headRefOid`.
   The target is `origin/<baseRefName>` and the head is `headRefOid`.
   Run `git fetch origin <baseRefName>` so a target that moved on after the branch point is seen, then `git fetch origin pull/<n>/head`, which fetches the head of a fork PR as well as a same-repo one.
   For a branch, take the branch as the head and the target the person names, else the default branch.
   For `A..B` or `A...B`, A is the target and B is the head.
2. Compute `mb=$(git merge-base <target> <head>)` and resolve `mb` and the head to full shas with `git rev-parse`.
3. Hand the reviewer `mb` and the head as the range.
   It reviews `git diff $mb..<head>`, which equals `git diff <target>...<head>`.
   Two dots are right only because the left side is already the merge base.
   Never hand it `<target>..<head>` with a branch tip on the left: when the target has gained commits since the branch point, they show as unrelated reversions.

When a git command in these steps fails or a ref is missing, say which one and that the range could not be resolved.
Do not review an empty or guessed range.

When subagents are available, dispatch the `architecture-reviewer` subagent with only the target (for a diff, the merge base and the head as full shas) and the scope and nothing else so the pass has fresh context.
When subagents are not available, run the review yourself in a fresh context following the agent's instructions and say the pass was not independent.

A CSS-only or copy-only diff needs no architecture review: say so in one line.
Security questions go to `security-architect` and line-level code quality goes to `requesting-code-review`.
This is read-only.
Report findings and do not edit files.
