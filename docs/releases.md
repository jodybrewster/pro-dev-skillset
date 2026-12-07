# Releases

The current version of every plugin, when it shipped and what it shipped.
A release row is added or updated in the same PR as the version bump, and each version is tagged `<plugin>--v<version>` after the PR merges (see [RELEASING.md](../RELEASING.md)).
Dates and commits come from `git log -- plugins/<name>`; the last tag column shows where tagging stood before this table existed.

Marketplace `metadata.version`: 1.110.0.

| Plugin | Version | Date | What shipped | Commit | Last tag before this table |
|---|---|---|---|---|---|
| pro-ai-sdlc | 0.25.0 | 2026-12-07 | `scripts/sdlc-status.py` takes `--approver <name>`, the name a host will approve as. Every approval check uses it instead of git user.name, the returned approve call carries it and the status JSON names it, so a repo whose REVIEW.md Roles block names roles by convention ("the owner") gets its approve button. Manifests declare `status.approverArg`. Earlier: `sdlc-methodology.json` and `scripts/sdlc-status.py`: the plugin describes its loop and reports a change's state for any host, so Mieruka hardcodes no plugin name. Earlier: Windows fix: scripts no longer crash on the missing `os.O_NOFOLLOW`; a symlink is refused by an lstat check there instead (`codex-run.py`, `methods.py`) | this PR | |
| pro-ai-sdlc-egm | 0.5.0 | 2026-12-07 | `scripts/sdlc-status.py` takes `--approver <name>`, the name a host will approve as. Every approval check uses it instead of git user.name, the returned approve call carries it and the status JSON names it, so a repo whose REVIEW.md Roles block names roles by convention ("the owner") gets its approve button. Manifests declare `status.approverArg`. Earlier: `sdlc-methodology.json` and `scripts/sdlc-status.py`: the plugin describes its loop and reports a change's state for any host, so Mieruka hardcodes no plugin name. Earlier: Windows fix: scripts no longer crash on the missing `os.O_NOFOLLOW`; a symlink is refused by an lstat check there instead (`codex-run.py`) | this PR | none |
| pro-astro | 0.1.1 | 2026-10-16 | Standard original-skill footer on the four Astro skills | this PR | none |
| pro-core | 0.30.1 | 2026-12-02 | Windows fix: `scripts/pro-dev.py` and `pro-dev-nudge.py` no longer crash on the missing `os.O_NOFOLLOW`, which broke every `/pro-core:pro-dev` call; a symlink is refused by the existing lstat checks there instead | this PR | |
| pro-data | 0.4.5 | 2026-07-26 | Hooks merged into one `hooks/hooks.json` | 8597453 (PR 34) | pro-data--v0.2.0 |
| pro-design | 0.13.4 | 2026-12-02 | Windows fix: `scripts/pro-dev-owner.py` runs pro-core as a child process, so `/pro-design:install` sees its output and exit code | this PR | pro-design--v0.3.0 |
| pro-dev-starter | 3.1.4 | 2026-12-02 | Version bump only, because pro-core, pro-pdd, pro-design, pro-testing and pro-ship ship new versions | this PR | none |
| pro-egm | 0.4.2 | 2026-12-02 | Windows fix: scripts no longer crash on the missing `os.O_NOFOLLOW`; a symlink is refused by an lstat check there instead (`goldfish.py`). Windows fix: `scripts/pro-dev-owner.py` runs pro-core as a child process, so `/pro-egm:install` sees its output and exit code | this PR | none |
| pro-electron | 0.1.3 | 2026-12-02 | Windows fix: `scripts/pro-dev-owner.py` runs pro-core as a child process, so `/pro-electron:install` sees its output and exit code | this PR | none |
| pro-execution | 0.6.0 | 2026-10-29 | `test-driven-development` and `systematic-debugging` descriptions name the requests they cover and apply to pasted code; sharpened eval cases and two more stays-quiet cases. Also carries 0.5.0 (plugin eval cases) | this PR | none |
| pro-legal | 0.1.2 | 2026-10-17 | Agent `software-counsel` declares `model: opus` | this PR | none |
| pro-motion | 0.1.0 | 2026-06-23 | First release: gsap, hyperframes and remotion skills | c4460d3 | none |
| pro-nextjs | 0.12.3 | 2026-12-02 | Windows fix: `scripts/pro-dev-owner.py` runs pro-core as a child process, so `/pro-nextjs:install` sees its output and exit code | this PR | pro-nextjs--v0.5.0 |
| pro-pdd | 0.7.4 | 2026-12-02 | Windows fix: `scripts/pro-dev-owner.py` runs pro-core as a child process, so `/pro-pdd:install` sees its output and exit code | this PR | none |
| pro-quality | 0.16.0 | 2026-10-30 | `scripts/required-docs.py` decides which documents a repo must have; `documentation-engineer` drafts them and never overwrites; `code-reviewer` flags a line the diff makes untrue in `CLAUDE.md` or `ARCHITECTURE.md`. Also carries 0.15.1 (finding location form, PR 99) | intent/2026-10-30-required-documents | |
| pro-research | 0.3.3 | 2026-10-17 | The four research agents declare `model: haiku` | this PR | none |
| pro-security | 0.2.0 | 2026-10-28 | One push gate replaces the commit, plan-mode, plan-document and ideation hooks; `security-architect` diff mode reviews the diff and its direct callers only | this PR | none |
| pro-ship | 0.22.2 | 2026-12-02 | Windows fix: scripts no longer crash on the missing `os.O_NOFOLLOW`; a symlink is refused by an lstat check there instead (`codex-run.py`). Windows fix: `scripts/pro-dev-owner.py` runs pro-core as a child process, so `/pro-ship:install` sees its output and exit code | this PR | |
| pro-spdd | 0.3.6 | 2026-10-28 | Adds `sdlc-method.json` so pro-ai-sdlc offers `/pro-spdd:spdd-story` at the intent stage. Also carries the PORT-PLAN placeholder change (0.3.5) | PR 66 | pro-spdd--v0.2.1 |
| pro-speckit | 0.1.3 | 2026-12-02 | Windows fix: `scripts/pro-dev-owner.py` runs pro-core as a child process, so `/pro-speckit:install` sees its output and exit code | this PR | none |
| pro-starter | 1.14.6 | 2026-12-02 | Version bump only, because pro-dev-starter ships a new version | this PR | pro-starter--v1.0.3 |
| pro-testing | 0.8.4 | 2026-12-02 | Windows fix: `scripts/pro-dev-owner.py` runs pro-core as a child process, so `/pro-testing:install` sees its output and exit code | this PR | pro-testing--v0.2.0 |
