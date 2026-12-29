---
name: using-git-worktrees
description: Use when starting feature work that needs isolation from current workspace or before executing implementation plans - ensures an isolated workspace exists via native tools or git worktree fallback
---

# Using Git Worktrees

## Overview

Ensure work happens in an isolated workspace. Prefer your platform's native worktree tools. Fall back to manual git worktrees only when no native tool is available.

**Core principle:** Detect existing isolation first. Then use native tools. Then fall back to git. Never fight the harness.

**Announce at start:** "I'm using the using-git-worktrees skill to set up an isolated workspace."

**Binding policy wins.** If the repo's CLAUDE.md or AGENTS.md, the user's own instructions (user-level instruction files and explicit requests in the session) or a command that owns the build (for example `/pro-ai-sdlc:execute`, which makes its own worktree) says where or whether to isolate, follow it and skip the rest of this skill that it covers.

**Scale the process to the risk.** A one-line fix, a typo or a read-only task is done in place on a branch: no worktree, no baseline run beyond the test that covers the line.
Isolate when the work is a multi-step feature, touches many files, runs next to other sessions or could leave the checkout in a state you would not want to share.

**When to stop and ask.** Decide routine choices yourself (where the worktree goes, what to name the branch), record them in the PR or plan and keep going.
Stop only before a destructive or irreversible action, such as removing a worktree with uncommitted work or when the requirement is ambiguous in a way that changes the result.

## Step 0: Detect Existing Isolation

**Before creating anything, check if you are already in an isolated workspace.**

```bash
GIT_DIR=$(cd "$(git rev-parse --git-dir)" 2>/dev/null && pwd -P)
GIT_COMMON=$(cd "$(git rev-parse --git-common-dir)" 2>/dev/null && pwd -P)
BRANCH=$(git branch --show-current)
```

**Submodule guard:** `GIT_DIR != GIT_COMMON` is also true inside git submodules. Before concluding "already in a worktree," verify you are not in a submodule:

```bash
# If this returns a path, you're in a submodule, not a worktree — treat as normal repo
git rev-parse --show-superproject-working-tree 2>/dev/null
```

**If `GIT_DIR != GIT_COMMON` (and not a submodule):** You are already in a linked worktree. Skip to Step 2 (Project Setup). Do NOT create another worktree.

Report with branch state:
- On a branch: "Already in isolated workspace at `<path>` on branch `<name>`."
- Detached HEAD: "Already in isolated workspace at `<path>` (detached HEAD, externally managed). Branch creation needed at finish time."

**If `GIT_DIR == GIT_COMMON` (or in a submodule):** You are in a normal repo checkout.

Isolation is the default for feature work: do not ask for consent.
Work in place instead when the repo's policy says so, when the task is small (see above) or when you are already on a branch made for this task.
Honor any declared worktree preference.

## Step 1: Create Isolated Workspace

**You have two mechanisms. Try them in this order.**

### 1a. Native Worktree Tools (preferred)

Do you already have a way to create a worktree? It might be a tool with a name like `EnterWorktree`, `WorktreeCreate`, a `/worktree` command, or a `--worktree` flag. If you do, use it and skip to Step 2.

Native tools handle directory placement, branch creation, and cleanup automatically. Using `git worktree add` when you have a native tool creates phantom state your harness can't see or manage.

Only proceed to Step 1b if you have no native worktree tool available.

### 1b. Git Worktree Fallback

**Only use this if Step 1a does not apply** — you have no native worktree tool available. Create a worktree manually using git.

#### Directory Selection

Follow this priority order. Explicit instructions beat observed filesystem state.

1. **A declared worktree location.** Check your instructions first: the repo's CLAUDE.md or AGENTS.md, the user's own instructions (user-level instruction files and explicit requests in the session) and the command that called you. Use it without asking.

2. **An existing project-local worktree directory:**
   ```bash
   ls -d .worktrees 2>/dev/null     # Preferred (hidden)
   ls -d worktrees 2>/dev/null      # Alternative
   ```
   If found, use it. If both exist, `.worktrees` wins.

3. **Default: a sibling of the repo**, `<repo root>/../<repo>.<branch-slug>`, where `<repo>` is the repo root's folder name.
   It sits outside the checkout so nothing needs to be ignored or committed.
   `/pro-ai-sdlc:execute` uses the same layout.
   If the sibling location is not writable (sandboxed hosts such as Codex workspace-write allow writes only inside the workspace), fall back to `<repo root>/.worktrees/<branch-slug>` with the ignore check below.
   Do not work in place instead.

#### Safety Verification (project-local directories only)

**MUST verify directory is ignored before creating worktree:**

```bash
git check-ignore -q .worktrees 2>/dev/null || git check-ignore -q worktrees 2>/dev/null
```

**If NOT ignored:** Add to .gitignore, commit the change, then proceed.

**Why critical:** Prevents accidentally committing worktree contents to repository.

A sibling directory outside the repo needs no verification.

#### Create the Worktree

```bash
root=$(git rev-parse --show-toplevel)
project=$(basename "$root")

# Determine path based on chosen location
# For project-local: path="$root/.worktrees/$BRANCH_SLUG"
# For the default sibling: path="$root/../$project.$BRANCH_SLUG"
# If the sibling is not writable, use the project-local path after the ignore check

git worktree add "$path" -b "$BRANCH_NAME"
cd "$path"
```

**Sandbox fallback:** If `git worktree add` fails at the sibling path with a permission error, retry at `$root/.worktrees/$BRANCH_SLUG` after the ignore check. Only if that fails too, say in your report that the sandbox blocked worktree creation and you worked in the current directory instead. Then run setup and baseline tests in place.

## Step 2: Project Setup

Use the setup command the repo documents (CLAUDE.md, README or a Makefile target). If none is documented, auto-detect:

```bash
# Node.js
if [ -f package.json ]; then npm install; fi

# Rust
if [ -f Cargo.toml ]; then cargo build; fi

# Python
if [ -f requirements.txt ]; then pip install -r requirements.txt; fi
if [ -f pyproject.toml ]; then poetry install; fi

# Go
if [ -f go.mod ]; then go mod download; fi
```

## Step 3: Verify the Baseline

Run the tests so you know what was already true before your change:

```bash
# Use project-appropriate command
npm test / cargo test / pytest / go test ./...
```

**If tests fail:** record the failing test names and the count as the baseline, then continue.
A failure that was there before you started is not yours to fix in this change; compare against the recorded list at the end so new failures stand out.
Stop only when the failures make the work unverifiable, for example when the module you are about to change cannot be tested at all.

**If tests pass:** report ready.

### Report

```
Worktree ready at <full-path>
Baseline: <N> tests, <F> failing before any change (<names>)
Ready to implement <feature-name>
```

## Quick Reference

| Situation | Action |
|-----------|--------|
| Policy or calling command owns isolation | Follow it |
| Small change or read-only task | Work in place, no worktree |
| Already in linked worktree | Skip creation (Step 0) |
| In a submodule | Treat as normal repo (Step 0 guard) |
| Native worktree tool available | Use it (Step 1a) |
| No native tool | Git worktree fallback (Step 1b) |
| `.worktrees/` exists | Use it (verify ignored) |
| `worktrees/` exists | Use it (verify ignored) |
| Both exist | Use `.worktrees/` |
| Neither exists | Check instruction file, then default to the sibling `../<repo>.<slug>` |
| Project-local directory not ignored | Add to .gitignore + commit |
| Permission error on create | Retry under `.worktrees/` (ignored), then work in place only if that fails too |
| Tests fail during baseline | Record them as the baseline, continue |
| No package.json/Cargo.toml | Skip dependency install |

## Common Mistakes

### Fighting the harness

- **Problem:** Using `git worktree add` when the platform already provides isolation
- **Fix:** Step 0 detects existing isolation. Step 1a defers to native tools.

### Skipping detection

- **Problem:** Creating a nested worktree inside an existing one
- **Fix:** Always run Step 0 before creating anything

### Skipping ignore verification

- **Problem:** Worktree contents get tracked, pollute git status
- **Fix:** Always use `git check-ignore` before creating project-local worktree

### Assuming directory location

- **Problem:** Creates inconsistency, violates project conventions
- **Fix:** Follow priority: declared location > existing project-local > sibling default

### Not recording the baseline

- **Problem:** Can't distinguish new bugs from pre-existing issues
- **Fix:** Record the failing names before you change anything and compare at the end

## Red Flags

**Never:**
- Create a worktree when Step 0 detects existing isolation
- Use `git worktree add` when you have a native worktree tool (e.g., `EnterWorktree`). This is the #1 mistake — if you have it, use it.
- Skip Step 1a by jumping straight to Step 1b's git commands
- Create worktree without verifying it's ignored (project-local)
- Skip the baseline test run on a change that has a test to run
- Create a worktree for a one-line change or a read-only task
- Fix or hide a pre-existing failure inside an unrelated change

**Always:**
- Run Step 0 detection first
- Prefer native tools over git fallback
- Follow directory priority: declared location > existing project-local > sibling default
- Verify directory is ignored for project-local
- Auto-detect and run project setup
- Record the test baseline

---

_Forked from [obra/superpowers](https://github.com/obra/superpowers) — MIT License. See original repository for full license text._