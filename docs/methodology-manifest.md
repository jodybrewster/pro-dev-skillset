# Methodology manifest

A host such as Mieruka runs an SDLC loop without knowing which plugin encodes it.
A plugin becomes a drop-in methodology by shipping two things at its root and nothing else.
The host holds no stage logic: it runs the plugin's slash commands and asks the plugin where a change stands.

## 1. `sdlc-methodology.json`

Validated by [schemas/sdlc-methodology.schema.json](./schemas/sdlc-methodology.schema.json).
It names the loop and lists its steps; it carries no rules.

```json
{
  "schemaVersion": 1,
  "id": "pro-ai-sdlc",
  "name": "AI-native SDLC",
  "prefix": "pro-ai-sdlc:",
  "steps": [
    { "key": "spec", "command": "/pro-ai-sdlc:spec {dir}/intent.md", "label": "Create spec", "doing": "Creating spec", "did": "Spec created" }
  ],
  "bare": ["intent", "spec", "plan", "execute"],
  "status": { "script": "scripts/sdlc-status.py", "args": [] }
}
```

- `steps` are in order and the last one is the build. Each is one of the plugin's own slash commands, written in full with `{dir}` for the repo-relative change folder. `label` is the button, `doing` and `did` are the running and finished wording. `interactive: true` marks a command that asks the person questions and so cannot run in the background. `worktree` says where a host starts the step's session: `"host"` (the default) in a git worktree the host made for the change, `"own"` in the project's main checkout, because the command creates and works in a git worktree of its own (a build does this). A host that starts an `own` step keeps the main checkout's branch and files as they were and may let the command run `git worktree add` and write inside the worktree it made.
- `afterMerge` is optional: a script inside the plugin that is the last step of shipping. A host runs `python3 <plugin>/<afterMerge.script> <afterMerge.args> --repo <root>` from the main checkout once the build's pull request has merged. The shipped one is `cleanup-merged.py --apply`, which removes the worktrees and merged branches a change leaves behind. It is not a step in `steps`, because it has no state to report.
- `bare` are the command names a chat may report without the prefix.
- `status` is a script inside the plugin, relative to its root. `status.approverArg` is `"--approver"` when the script accepts it (section 2); a manifest without it is called as before.

## 2. The status script

The host runs `python3 <plugin>/<status.script> <status.args> --repo <root> --json [<change dir>]` with the project root as the working directory, no shell and a timeout.
The output is validated by [schemas/sdlc-status.schema.json](./schemas/sdlc-status.schema.json).
Exit 0 prints one JSON object; exit 2 prints a one-line reason on stderr.

A host that knows who is approving passes `--approver <name>` when the manifest has `status.approverArg`.
The name is one line of 1 to 120 characters with no control characters; anything else is exit 2.
Every approval check then uses that name instead of `git config user.name`, the returned `approve.args` carry the flag the approval call needs (`--name <name>` for `design.py approve`, `--approver <name>` for `approve-plan`) so the host runs the call as printed, and the output's `approver` says which name the checks used.
`branchRoles` maps each name in `branches` to the step its pull request belongs to (`design`, `plan`, `build` or `intent`); a host treats a merged pull request as the build only when its branch maps to `build`.
A design row's reason says which still-missing roles that name can approve and which need someone else.
A repo may name the roles in its REVIEW.md Roles block by convention (`product_owner: [the owner]`) instead of by a person.
Only the host knows how the repo names the signed-in person, which is why the name comes from the host and not from git.

Given a change folder (`intent/<folder>`) it reports:

| Field | Meaning |
|---|---|
| `level`, `id` | The escalation level and the change id |
| `steps[]` | Every manifest step with `state` (`todo`, `done`, `approved`, `blocked`, `skipped`) and a `reason`. A running step is the host's to know |
| `next` | The first unfinished step: its filled-in `command`, `needsPerson` (an interactive step, or an approval only a person gives) and `blocked` (why it cannot run yet) |
| `approve` | Present when a person can approve the current step from a button: `label`, a plugin `script` with `args` that records the approval and the `commitFile` the host commits |
| `branches` | Branch names a pull request for the change may use |
| `criteriaFile` | The file in the change folder that holds the acceptance criteria |
| `writable` | Folders a background step may write; `<slug>` is the change folder's name |
| `readonlyAgents` | Subagents that only read |
| `tracked` | Files in the change folder the host watches |

With no change folder the script prints the same shape in describe mode: `dir`, `level` and `next` are null and `branches` is empty, so a host can read the facts that do not depend on one change.
Each step also carries `marker` and `approval` hints for screens that list files before a change exists; the `state` is the authority.

Reuse the plugin's own scripts for the rules and do not copy them: `factory.py` for the level, `design.py` for the design state, `ids.py` for duplicate ids and `execute-gate.py` for the build gate (the status script imports its `plan_problem`, `plan_value`, `build_commit` and `change_id`, so a plan the gate refuses is never reported as buildable). Approval is offered only for the earliest unfinished step and only where the plugin's own approve call would accept it. For pro-ai-sdlc-egm that includes the roles: the status script checks the REVIEW.md roles on the default branch and that `git config user.name` of the project holds a role still to approve, because that is who `design.py approve` acts as when no `--name` is given. A host that approves as someone else gets design.py's refusal at click time; when the status cannot offer the button the design row's reason says why. Build the commands in `next.command` from the manifest's templates. A status script never crashes: a problem with one change (a bad design path, a missing intent) is a blocked row with a reason, and a refusal is exit 2 with one line.

## Becoming a drop-in

1. Write the slash commands for each step.
2. Write `scripts/sdlc-status.py` (any language the host can run through `python3`; Python is what the host runs today) that answers the contract above from the files in the change folder.
3. Write `sdlc-methodology.json` and run `node tests/methodology.mjs`, which validates the manifest against its schema, checks every referenced command and script exists, and runs the status script through each stage of a change.
4. Add the plugin to `METHODOLOGY_PLUGINS` in `tests/methodology.mjs` with a stage walk like the existing two.
5. Bump the plugin and the marketplace as [RELEASING.md](../RELEASING.md) says.

A project with no plugin can drop the same two files into its own repo at `.mieruka/sdlc-methodology.json` (Mieruka reads it ahead of every plugin) with `status.script` pointing at a script inside the project.

The two shipped examples are `plugins/pro-ai-sdlc` (spec, plan, build) and `plugins/pro-ai-sdlc-egm` (design, plan, build).
