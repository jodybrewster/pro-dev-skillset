# Sources

Checked 2026-12-28 with `gh api` against the repository tree at the pinned commit.
The bridge text is written in our own words and copies nothing from upstream.

| Source | Used for |
|---|---|
| https://github.com/LukasNiessen/kubernetes-skill at `34f93c1e409156958cc7c410ab1aa88ab512f10f` | The skill name and description (frontmatter of the root `SKILL.md`), its scope (failure modes, provider and GitOps references) and its MIT license (`LICENSE`, Copyright 2025 Lukas Niessen). The tree holds one `SKILL.md`, 26 reference files and a docs site source, with no scripts or hooks. |
| `skills@1.9.0 add <tree url> -s kubernetes-skill` in a scratch directory | The install lands at `.claude/skills/kubernetes-skill/SKILL.md` with `references/` beside it, which is the path the registry row detects. |

Not read in full: the 26 reference files.
Re-read them before moving the pin.
