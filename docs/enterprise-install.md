# Enterprise install

A recipe for an architect who runs the EGM loop (`pro-ai-sdlc-egm`) and picks the specialist plugins each project needs.
The default stack stays as it is.
Specialists are opt-in by design ([ADR-0031](./decisions/0031-specialist-plugins.md)) and the loop uses an installed one only when it is relevant ([ADR-0032](./decisions/0032-specialist-selection.md)).
Which plugins exist today is in [capabilities.md](./capabilities.md), which is generated from the plugin folders.
Install only what that page lists.

## 1. Add the marketplace

This repository is private, so the commands go through the GitHub CLI that the [README](../README.md) already requires.

```bash
claude plugin marketplace add jodybrewster/pro-dev-skillset
```

## 2. Keep the default stack

Install `pro-dev-starter` as the README describes.
It pulls the default plugins and nothing in this recipe changes it.

```bash
claude plugin install pro-dev-starter@pro-dev-skillset --scope project
```

Then run `/pro-core:pro-dev install` in a Claude Code session.
It installs the default engine rows and asks about the optional ones.

## 3. Install the EGM loop once

`pro-ai-sdlc-egm` is the loop that chooses specialists.
It is a started copy of `pro-ai-sdlc`, so enable this plugin or `pro-ai-sdlc` in a repo and never both.
It needs `pro-egm` and the `egm@egm` plugin for the brainstorm, draft and goldfish review.

```bash
claude plugin install pro-ai-sdlc-egm@pro-dev-skillset --scope project
claude plugin install pro-egm@pro-dev-skillset --scope project
```

`pro-egm` owns engine rows, so it ships `/pro-egm:install`, which asks before it installs `egm@egm`.

## 4. Install only the specialists a project needs

A specialist is a plugin with the `specialist` keyword and a `specialist.json` at its root.
Nothing runs a specialist that is not installed and enabled for the repo.
The loop prints one line at design review and at review that names who was chosen and which relevant expertise is missing.
A missing specialist never blocks anything.

Example sets, one per kind of project:

| Project | Specialists to install |
|---|---|
| Azure .NET API | `pro-architecture`, `pro-azure`, `pro-database`, `pro-dotnet`, `pro-platform` |
| TanStack SaaS | `pro-architecture`, `pro-typescript`, `pro-tanstack`, `pro-database` |
| Analytics project | `pro-marketing` |

Both `pro-tanstack` and `pro-marketing` provide optional reviewers for design and implementation.
For example, a shared query cache can bring in `tanstack-reviewer`, while a campaign report that combines ROAS and ad spend can bring in `marketing-reviewer`.
Check [capabilities.md](./capabilities.md) before you install: a plugin that has not landed on `main` yet is listed there as unavailable.

Install each one with the same command as the rest:

```bash
claude plugin install pro-architecture@pro-dev-skillset --scope project
```

## Keeping specialists current

After the first install a project can keep one specialist or all of its project plugins current without touching anything else.
In Claude Code:

- `/pro-core:pro-dev update pro-database` updates one plugin at the scope it already has.
- `/pro-core:pro-dev update project` updates every plugin installed at project or local scope for this project.
  It leaves user scope, other projects, nested folders, disabled installs and pinned engines alone.

Each one prints a plan first and asks once.
It refreshes the catalog only when the local checkout is older than seven days or you ask.
It ends with one instruction: type `/reload-plugins`.
Claude Code documents that command as applying installed or updated plugins to the running session with a new session as the alternative ([reference](https://code.claude.com/docs/en/plugins/cli-reference#reload-plugins)).
A user-scope update changes the plugin for every project on the machine, so the plan says so before you answer.

## 5. Project scope or user scope

The README installs with `--scope project` and offers user scope only as a flag on the bootstrap script (`--scope user`, with project as the default).
Use project scope for specialists so each repo carries only what it needs.
After an install `.claude/settings.json` lists the plugin under `enabledPlugins`.
Committing that file lets CI resolve the same set.
The repository documents no other difference between the scopes.

`/pro-core:pro-dev update` updates the pro-dev plugins in user scope and in project installs at or under the repo.

## 6. Bridged upstream skills

Some specialists bridge upstream skill packs.
Each pack is a row in `plugins/pro-core/registry/engines.json`, pinned to a commit or an exact version.
The capability page lists them with their pin.
A plugin that owns engine rows ships `/<plugin>:install`, which sets up only that plugin's engines and asks first.
For example `/pro-azure:install` for `pro-azure` once that plugin and its rows are on `main`.
Add `update` to update them.
Both need `pro-core` installed and enabled.
`/pro-core:pro-dev install` does the same for every plugin in one pass.

## 7. Disable or uninstall a specialist

To remove one from a project:

```bash
claude plugin uninstall pro-azure@pro-dev-skillset --scope project
```

Selection reads the install records and counts only plugins that are installed and enabled for the repo.
A disabled specialist is therefore never chosen.
Installers respect that choice: `/pro-core:pro-dev update` leaves an install you disabled as it is and never turns it back on.
The repository documents uninstall but no disable command, so use Claude Code's own plugin settings to disable.

## 8. Codex

Codex needs the marketplace added once and then each plugin.
The Codex commands in the README are:

```bash
codex plugin marketplace add jodybrewster/pro-dev-skillset
codex plugin add pro-architecture@pro-dev-skillset
```

A plugin added to Codex loads in a new session.
Its hooks run only after each person reviews and trusts them in `/hooks`.
A changed hook script needs a new review ([Codex hooks documentation](https://learn.chatgpt.com/docs/hooks)).
Nothing in this marketplace sets that trust.
To refresh the catalog run `codex plugin marketplace upgrade pro-dev-skillset`.
The Codex documentation does not describe updating an installed plugin, so check the version in a new session after re-adding it.

Every plugin in [capabilities.md](./capabilities.md) shows whether it loads under Codex and how many of its agents have a Codex twin.
The EGM specialist selection itself is run by `pro-ai-sdlc-egm`.

## What profiles do

`/pro-core:pro-dev install` asks one question about the kind of project and saves the answer in `.claude/pro-dev.json`.
Each profile is a list of optional engine ids in `plugins/pro-core/registry/engines.json` under `profiles`.
A profile turns on an engine only when the engine's owner plugin is installed for the repo.
It never installs, enables or disables a plugin.
Specialists are chosen by installing them, not by a profile.
[install-profiles.md](./install-profiles.md) lists the profiles and how to change the saved one.

## Check it

Run `/pro-core:pro-dev check` to see what is installed and what is stale.
Run `/pro-ai-sdlc-egm:design` on a design and read the specialists line it prints.
[worked-example-egm.md](./worked-example-egm.md) shows that line and the stages around it for a fictional project.
