#!/usr/bin/env python3
"""pro-dev.py - the deterministic half of /pro-dev.

Reads the engine registry (registry/engines.json) and the plugin installs that
`claude plugin list --json` reports, then installs, updates and reports on the
external engines the bridge skills route to. The /pro-core:pro-dev command owns the
questions and the file drafting; everything else lives here so it also works
from a plain terminal with no Claude session.

Subcommands:
  status [--json]                  plugins covering the repo, engine states, answers
  run <id|all> install|update      run one engine row, or every row that applies
  answer <id> yes|no               save an answer for an optional row
  prereqs [--json]                 whether claude, git, node, python3, gh and uv work here
  prereq-install <id>              install one prerequisite with this platform's package manager
  profiles [--json]                the project profiles and the optional engines each one turns on
  profile <id> [--force]           save a whole profile's answers instead of asking row by row
  plugins update                   refresh the marketplace, update covering installs
  plugins install <plugin>         install one plugin of this marketplace for this project (no engine setup)
  plugins update <plugin|project>  update one plugin, or every project-scope plugin of this project, only
  plugins swap-starter             replace pro-starter with pro-dev-starter
  state [plugin|project|all]       catalog age and latest, installed version and scope, activation state
  plan install|update <plugin>     print what plugins install or update would run; changes nothing
  verify <plugin>                  read-only check of the install on disk; cannot see inside the session
  pending [--clear a,b]            the one activation instruction for installs and updates not yet loaded
  task set|show|clear [text]       a one-line confirmed task kept in the private state folder
  stale [--remove]                 list (or remove) installs whose folder is gone
  surface <id>                     print the computed surface of an installed claude-plugin row

Rules this script keeps:
  - registry argv run through subprocess with no shell; nothing read from the
    repo, the answers file or a plugin payload is ever put into a command
  - a failed step is reported and the run carries on
  - writes stay inside the repo, except stale --remove, which edits
    installed_plugins.json after writing a backup beside it, plus a row's
    `marketplace` step: `claude plugin marketplace add` is a user-wide write that
    outlives the plugin (accepted by ADR-0007), run only when no marketplace of that
    name is registered and refused when the registered one has another source, plus a
    `uv-tool` row's `uv tool install`, a second user-wide write (ADR-0008): it puts a
    CLI in uv's tool folder and a shim on PATH. The commit in its `--from` is the pin,
    detected from uv's own direct_url.json and receipt and never by running the CLI;
    success and the update no-op both need the pinned commit; uv itself is never
    installed, only explained
  - a row with `needs` runs only while the row it names is installed at its pin; a row
    with `writesRepo: true` also refuses to run unless the repo is a git work tree whose
    status (read once before any row runs) lists nothing but the answers file, has no
    `.specify` on install and has no symlink on any path the CLI writes; the CLI runs by
    the absolute path in `uv tool dir --bin` and never when another one comes first on
    PATH. These gates sit inside run_engine, so the retry line cannot bypass them
  - status never executes a third-party CLI; for a row with `pinnedFiles` it reads the
    spec-kit files in the repo and reports `specKitFindings` (hashes, flags, hook and
    extension paths), turning every unreadable path into a finding
  - a claude-plugin row may pin the `surface` it was reviewed with (agent and skill
    counts, the tools of each agent, skill and command, a hash of every hook, MCP and
    LSP declaration); a plugin beyond the pin, or one whose surface cannot be read, is
    never installed by this script and status names it. An update first refreshes the
    marketplace clone and is refused when the clone is beyond the pin. After any install
    or update the installed copy is checked again and, if it is beyond the pin, disabled
    at project scope and reported as a failure. Nothing about surfaces is written to
    the repo, so a repo change cannot raise the baseline. Plugin files are third-party
    input: only regular files that stay inside the plugin folder are opened, each
    read is capped and any failure reads as "surface unknown"
  - a `manual-cli` row (ADR-0018) is detect-only: `shutil.which` on its `bin`, never a run of
    the CLI; install and update print the row's `manual` lines for the person to run
  - a prerequisite is probed, never trusted: the binary has to be on PATH and its `verify`
    argv has to exit 0 and print the row's `expect` text, because Windows keeps a `python3`
    on PATH that only opens the Microsoft Store. `prereqs` and `profiles` read and print;
    `prereq-install` is the one subcommand that changes the machine outside the repo; it runs
    only the argv the registry holds for this platform, never a line it was handed
  - `profile` writes the answers file and nothing else: one answer per optional row of an
    active owner, never for a default row and never for a row in the registry's `alwaysAsk`
  - the one-plugin paths (`plugins install|update <target>`, `state`, `plan`, `verify`) touch only
    installs that apply to this project: user scope, or a project or local entry whose projectPath is
    this repo or the checkout the worktree belongs to. They never run engine setup, a profile or the
    starter swap, never enable a disabled install, never uninstall and never write into plugin files.
    The catalog is read from the local checkout and counts as stale after seven days; it is refreshed
    only inside an `update` the person accepted, never by `state`, `plan` or `status`
  - an install or update ends with ONE activation line. Claude Code: type /reload-plugins (the host
    documents it as enough for skills, agents, hooks and MCP and LSP servers; only a background monitor
    needs a new session). Codex: a new session. This script never runs the reload, never says it
    happened and records the change as pending in the private state folder until the host shows it loaded
  - only python3 and the standard library
"""
from __future__ import annotations

import argparse
import datetime
import glob
import hashlib
import json
import os
import re
import shutil
import stat
import subprocess
import sys
import tempfile

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import capability_match as _cm  # the discovery hook's own state folder and settings layering, shared, not copied

# Windows has no O_NOFOLLOW or O_NONBLOCK. There the lstat check before each open
# refuses a symlink instead.
O_NOFOLLOW = getattr(os, "O_NOFOLLOW", 0)

# Windows searches the current directory before PATH, in two places at once: shutil.which
# inserts os.curdir unless this variable is set, and CreateProcessW looks there when it is
# given no application name. The cwd here is the repo, so without both halves of the fix a
# cloned repo holding git.exe, python3.exe, npx.exe, gh.exe or uv.exe runs its own copy the
# moment anything probes for that tool. Every subprocess below therefore goes through
# resolved(), which runs the absolute path shutil.which returned.
os.environ.setdefault("NoDefaultCurrentDirectoryInExePath", "1")

MARKETPLACE = "pro-dev-skillset"
SCOPES = ("user", "project", "local")
ANSWERS_FILE = os.path.join(".claude", "pro-dev.json")
PLUGIN_ID_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]*@[A-Za-z0-9][A-Za-z0-9._-]*$")
ENGINE_ID_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]*$")
OWNER_RE = ENGINE_ID_RE
OWNER = None  # set once in main from --owner; None means the unfiltered /pro-core:pro-dev run
STARTER_DEPS = ("pro-nextjs", "pro-astro")
TOOL_NAME_RE = ENGINE_ID_RE
PIN_FROM_RE = re.compile(r"^git\+(https://[^@\s]+)@([0-9a-f]{40})$")
SHA40_RE = re.compile(r"^[0-9a-f]{40}$")
SHA256_RE = re.compile(r"^[0-9a-f]{64}$")
SPECIFY_WORD_RE = re.compile(r"(?<![A-Za-z0-9_-])specify(?![A-Za-z0-9_])")
UV_DOCS = "https://docs.astral.sh/uv/getting-started/installation/"
MAX_FINDING_BYTES = 1024 * 1024
MAX_WALK_ENTRIES = 5000
# the core commands spec-kit v1.2.4 writes as .claude/skills/speckit-<command>/SKILL.md
SPEC_KIT_CORE = ("analyze", "checklist", "clarify", "constitution", "converge", "implement", "plan",
                 "specify", "tasks", "taskstoissues")
# paths that hold extension, preset, workflow or event-hook surface (R22)
SPEC_KIT_SURFACE = (".specify/extensions.yml", ".specify/extensions", ".specify/presets", ".specify/workflows",
                    ".specify/integration-events.yml", ".specify/integrations/packages")
TREE_SNAPSHOT = None  # (ok, changed paths, why) read once at the start of cmd_run for a writesRepo row


# --- environment --------------------------------------------------------------

def config_dir() -> str:
    base = os.environ.get("CLAUDE_CONFIG_DIR")
    if base:
        return base
    return os.path.join(os.path.expanduser("~"), ".claude")


def registry_path() -> str:
    return os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "registry", "engines.json")


def installed_plugins_path() -> str:
    return os.path.join(config_dir(), "plugins", "installed_plugins.json")


def find_repo(explicit: str | None) -> str:
    if explicit:
        return os.path.realpath(explicit)
    try:
        out = subprocess.run(["git", "rev-parse", "--show-toplevel"], capture_output=True,
                             text=True, timeout=15, stdin=subprocess.DEVNULL)
        top = out.stdout.strip()
        if out.returncode == 0 and top:
            return os.path.realpath(top)
    except (OSError, subprocess.SubprocessError):
        pass
    return os.path.realpath(os.getcwd())


def load_registry() -> dict:
    with open(registry_path(), "r", encoding="utf-8") as fh:
        data = json.load(fh)
    if not isinstance(data, dict) or not isinstance(data.get("engines"), list):
        raise ValueError("registry/engines.json has an unexpected shape")
    return data


def say(msg: str = "") -> None:
    print(msg, flush=True)


# --- plugin installs ----------------------------------------------------------

def is_inside(path: str, root: str) -> bool:
    try:
        return os.path.commonpath([os.path.realpath(path), root]) == root
    except ValueError:
        return False


def covers_repo(entry: dict, repo: str) -> bool:
    """R10: user scope, or a projectPath that is the repo root or inside it."""
    if entry.get("scope") == "user":
        return True
    pp = entry.get("projectPath")
    return isinstance(pp, str) and bool(pp) and is_inside(pp, repo)


def read_installed_file() -> list[dict] | None:
    """Fallback: installed_plugins.json, read only."""
    try:
        with open(installed_plugins_path(), "r", encoding="utf-8") as fh:
            data = json.load(fh)
    except (OSError, ValueError):
        return None
    plugins = data.get("plugins") if isinstance(data, dict) else None
    if not isinstance(plugins, dict):
        return None
    out = []
    for pid, items in plugins.items():
        if not isinstance(items, list):
            continue
        for it in items:
            if not isinstance(it, dict):
                continue
            out.append({
                "id": pid, "scope": it.get("scope"), "version": it.get("version"),
                "projectPath": it.get("projectPath"), "installPath": it.get("installPath"),
                "enabled": True,
            })
    return out


def read_installs() -> tuple[list[dict], str]:
    """Return (installs, source). Prefer `claude plugin list --json`."""
    exe = resolved("claude")
    if exe:
        try:
            res = subprocess.run([exe, "plugin", "list", "--json"], capture_output=True, text=True,
                                 timeout=120, stdin=subprocess.DEVNULL)
            if res.returncode == 0:
                data = json.loads(res.stdout)
                if isinstance(data, list):
                    items = [d for d in data if isinstance(d, dict) and isinstance(d.get("id"), str)]
                    project_missing = any(d.get("scope") in ("project", "local") and not d.get("projectPath")
                                          for d in items)
                    if not project_missing:
                        return items, "claude plugin list --json"
        except (OSError, ValueError, subprocess.SubprocessError):
            pass
    fallback = read_installed_file()
    if fallback is not None:
        return fallback, "installed_plugins.json"
    return [], "none"


def pro_dev_installs(installs: list[dict]) -> list[dict]:
    return [i for i in installs if isinstance(i.get("id"), str) and i["id"].endswith("@" + MARKETPLACE)]


def name_of(pid: str) -> str:
    return pid.split("@", 1)[0]


def latest_versions() -> dict:
    """Marketplace versions from the local clone, no network."""
    try:
        with open(os.path.join(config_dir(), "plugins", "known_marketplaces.json"), "r", encoding="utf-8") as fh:
            known = json.load(fh)
        loc = known[MARKETPLACE]["installLocation"]
        with open(os.path.join(loc, ".claude-plugin", "marketplace.json"), "r", encoding="utf-8") as fh:
            mp = json.load(fh)
        return {p["name"]: p.get("version") for p in mp.get("plugins", []) if isinstance(p, dict) and "name" in p}
    except (OSError, ValueError, KeyError, TypeError):
        return {}


def owner_active(installs: list[dict], owner: str, repo: str) -> bool:
    pid = f"{owner}@{MARKETPLACE}"
    return any(i.get("id") == pid and i.get("enabled") is not False and covers_repo(i, repo) for i in installs)


# --- answers ------------------------------------------------------------------

class AnswersError(ValueError):
    """The answers file or its folder cannot be trusted; nothing was written."""


MAX_ANSWERS_BYTES = 64 * 1024


def answers_problem(repo: str) -> str | None:
    """Return why the answers file is unsafe to read or write, or None.

    `.claude/pro-dev.json` is repo-controlled, so a symlink there (or a symlinked
    `.claude` folder) must never be followed. Absent is fine; a regular file is fine.
    """
    path = os.path.join(repo, ANSWERS_FILE)
    claude_dir = os.path.join(repo, ".claude")
    want = os.path.join(os.path.realpath(repo), ".claude")
    try:
        os.lstat(claude_dir)
    except FileNotFoundError:
        return None
    except OSError as exc:
        return f"cannot inspect {claude_dir} ({exc})"
    if os.path.realpath(os.path.dirname(path)) != want:
        return f"{claude_dir} is a symlink or resolves outside the repo; refusing to touch {ANSWERS_FILE}"
    try:
        st = os.lstat(path)
    except FileNotFoundError:
        return None
    except OSError as exc:
        return f"cannot inspect {path} ({exc})"
    if not stat.S_ISREG(st.st_mode):
        return f"{path} is not a regular file (symlink or special file); refusing to touch it"
    return None


def read_answers(repo: str) -> tuple[dict, bool]:
    """Return (data, malformed). A missing file is an empty record, not malformed.

    An unsafe path (symlink, special file, symlinked folder) reads as malformed and is never opened.
    """
    path = os.path.join(repo, ANSWERS_FILE)
    if answers_problem(repo):
        return {}, True
    if not os.path.lexists(path):
        return {}, False
    try:
        fd = os.open(path, os.O_RDONLY | O_NOFOLLOW | getattr(os, "O_NONBLOCK", 0))
        with os.fdopen(fd, "rb") as fh:
            raw = fh.read(MAX_ANSWERS_BYTES + 1)
        if len(raw) > MAX_ANSWERS_BYTES:
            return {}, True
        data = json.loads(raw.decode("utf-8"))
    except (OSError, ValueError):
        return {}, True
    if not isinstance(data, dict):
        return {}, True
    return data, False


def saved_answer(data: dict, engine_id: str) -> str | None:
    answers = data.get("answers")
    if not isinstance(answers, dict):
        return None
    entry = answers.get(engine_id)
    value = entry.get("answer") if isinstance(entry, dict) else None
    return value if value in ("yes", "no") else None  # anything else is ignored, never run


def write_answers(repo: str, data: dict) -> bool:
    """Write only when the content changes. Returns True when a write happened.

    Raises AnswersError, writing nothing, for an unsafe path or a malformed existing file.
    """
    problem = answers_problem(repo)
    if problem:
        raise AnswersError(problem)
    path = os.path.join(repo, ANSWERS_FILE)
    existing, malformed = read_answers(repo)
    if malformed:
        raise AnswersError(f"{path} is not valid JSON. Fix or delete it, then retry; nothing was written.")
    text = json.dumps(data, indent=2, sort_keys=True) + "\n"
    if os.path.lexists(path) and json.dumps(existing, indent=2, sort_keys=True) + "\n" == text:
        return False
    claude_dir = os.path.dirname(path)
    os.makedirs(claude_dir, exist_ok=True)
    if answers_problem(repo):  # re-check after creating the folder
        raise AnswersError(f"{claude_dir} changed while writing; nothing was written.")
    fd, tmp = tempfile.mkstemp(dir=claude_dir, prefix=".pro-dev.json.")
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as fh:
            fh.write(text)
        os.chmod(tmp, 0o644)
        os.replace(tmp, path)
    except OSError:
        try:
            os.unlink(tmp)
        except OSError:
            pass
        raise
    return True


# --- marketplaces -------------------------------------------------------------

MARKETPLACE_SOURCE_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]*/[A-Za-z0-9._-]+$")


def known_marketplaces_path() -> str:
    return os.path.join(config_dir(), "plugins", "known_marketplaces.json")


def read_known_marketplaces() -> tuple[dict | None, str]:
    """Return (registered marketplaces, problem). A missing file is an empty record."""
    path = known_marketplaces_path()
    try:
        with open(path, "r", encoding="utf-8") as fh:
            data = json.load(fh)
    except FileNotFoundError:
        return {}, ""
    except (OSError, ValueError) as exc:
        return None, f"{path} is unreadable ({type(exc).__name__}); refusing to trust it"
    if not isinstance(data, dict):
        return None, f"{path} has an unexpected shape; refusing to trust it"
    return data, ""


def source_text(entry) -> str:
    src = entry.get("source") if isinstance(entry, dict) else None
    return json.dumps(src, sort_keys=True)[:200] if src is not None else "unknown"


def check_marketplace(mp: dict, repo: str, allow_add: bool) -> tuple[str, str]:
    """Return (kind, text): kind is ok, absent or bad.

    The registered source must be github with the row's owner/repo (any case), read from
    known_marketplaces.json after any add. Another source kind, another repo or an
    unreadable file is bad and the row is never installed.
    """
    name, source = mp.get("name"), mp.get("source")
    if not (isinstance(name, str) and ENGINE_ID_RE.match(name) and isinstance(source, str)
            and MARKETPLACE_SOURCE_RE.match(source)):
        return "bad", "registry row has an invalid marketplace object"
    known, why = read_known_marketplaces()
    if known is None:
        return "bad", why
    if name not in known:
        if not allow_add:
            return "absent", f"marketplace {name} is not registered (expected github {source})"
        say(f"registering marketplace {name} from {source} (a user-wide change that stays after the plugin is removed)")
        ok, detail = run_argv(["claude", "plugin", "marketplace", "add", source], repo)
        if not ok:
            return "bad", f"marketplace add {source} failed ({detail})"
        known, why = read_known_marketplaces()
        if known is None:
            return "bad", why
        if name not in known:
            return "bad", f"marketplace add {source} exited 0 but {name} is still not registered"
    entry = known[name]
    src = entry.get("source") if isinstance(entry, dict) else None
    if (isinstance(src, dict) and src.get("source") == "github" and isinstance(src.get("repo"), str)
            and src["repo"].lower() == source.lower()):
        return "ok", ""
    return "bad", (f"marketplace {name} is registered from {source_text(entry)} but this row expects "
                   f"github {source}; refusing to use it")


# --- plugin surface -----------------------------------------------------------

class SurfaceError(Exception):
    """A plugin file could not be read safely; the surface is unknown."""


def read_plugin_file(root: str, path: str, required: bool = False) -> bytes | None:
    """Read one file of a plugin folder. None when it is absent and not required.

    Plugin files are third-party input: only a regular file (no symlink, FIFO or device)
    whose real path stays inside the plugin folder is opened; the read is capped.
    """
    rel = os.path.relpath(path, root)
    try:
        st = os.lstat(path)
    except (FileNotFoundError, NotADirectoryError):
        if required:
            raise SurfaceError(f"{rel} is missing")
        return None
    except OSError as exc:
        raise SurfaceError(f"cannot inspect {rel} ({type(exc).__name__})")
    if not stat.S_ISREG(st.st_mode):
        raise SurfaceError(f"{rel} is not a regular file")
    if not is_inside(path, root):
        raise SurfaceError(f"{rel} resolves outside the plugin folder")
    try:
        fd = os.open(path, os.O_RDONLY | O_NOFOLLOW | getattr(os, "O_NONBLOCK", 0))
        with os.fdopen(fd, "rb") as fh:
            if not stat.S_ISREG(os.fstat(fh.fileno()).st_mode):
                raise SurfaceError(f"{rel} is not a regular file")
            raw = fh.read(MAX_ANSWERS_BYTES + 1)
    except OSError as exc:
        raise SurfaceError(f"cannot read {rel} ({type(exc).__name__})")
    if len(raw) > MAX_ANSWERS_BYTES:
        raise SurfaceError(f"{rel} is larger than {MAX_ANSWERS_BYTES} bytes")
    return raw


def list_plugin_dir(root: str, path: str) -> list[str]:
    """Sorted entry names of a real (not symlinked) folder inside the plugin; [] when absent."""
    rel = os.path.relpath(path, root)
    try:
        st = os.lstat(path)
    except (FileNotFoundError, NotADirectoryError):
        return []
    except OSError as exc:
        raise SurfaceError(f"cannot inspect {rel} ({type(exc).__name__})")
    if not stat.S_ISDIR(st.st_mode) or not is_inside(path, root):
        raise SurfaceError(f"{rel} is not a plain folder inside the plugin")
    try:
        return sorted(os.listdir(path))
    except OSError as exc:
        raise SurfaceError(f"cannot list {rel} ({type(exc).__name__})")


def parse_plugin_json(raw: bytes, label: str):
    try:
        return json.loads(raw.decode("utf-8"))
    except (ValueError, RecursionError):
        raise SurfaceError(f"{label} is not valid JSON")


def split_tools(value: str) -> list[str]:
    """Split a tools line on commas outside parentheses, so Bash(a, b) stays whole."""
    out, depth, cur = [], 0, ""
    for ch in value:
        if ch == "(":
            depth += 1
        elif ch == ")":
            depth = max(0, depth - 1)
        if ch == "," and depth == 0:
            out.append(cur)
            cur = ""
        else:
            cur += ch
    out.append(cur)
    return [t.strip().strip("\"'") for t in out if t.strip().strip("\"'")]


def frontmatter_head(text: str) -> list[str]:
    """The lines between the opening and closing `---` of a file, [] when there is no frontmatter."""
    lines = text.splitlines()
    if not lines or lines[0].strip() != "---":
        return []
    end = next((i for i in range(1, len(lines)) if lines[i].strip() == "---"), None)
    return [] if end is None else lines[1:end]


def key_match(line: str, key: str):
    """Match `key: value` or a quoted `"key": value` at the start of a frontmatter line."""
    return re.match(rf"^[\"']?{re.escape(key)}[\"']?\s*:\s*(.*)$", line)


def frontmatter_tools(text: str, key: str) -> list[str] | None:
    """The tools named by `key` in a file's frontmatter (the last occurrence wins), or None when absent."""
    head = frontmatter_head(text)
    found = [i for i, line in enumerate(head) if key_match(line, key)]
    if not found:
        return None
    i = found[-1]
    val = key_match(head[i], key).group(1).strip()
    if val:
        if val.startswith("[") and val.endswith("]"):
            val = val[1:-1]
        return split_tools(val)
    items = []
    for nxt in head[i + 1:]:
        if nxt.strip().startswith("- "):
            items.extend(split_tools(nxt.strip()[2:]))
        elif nxt.strip() and nxt[:1] not in " \t":
            break
    return items


def frontmatter_block(text: str, key: str) -> str | None:
    """The raw text of a frontmatter key and its indented lines (the last occurrence), or None."""
    head = frontmatter_head(text)
    found = [i for i, line in enumerate(head) if key_match(line, key)]
    if not found:
        return None
    out = [head[found[-1]].rstrip()]
    for nxt in head[found[-1] + 1:]:
        if nxt.strip() and nxt[:1] not in " \t-":
            break
        out.append(nxt.rstrip())
    return "\n".join(out)


def command_shell_digest(text: str) -> str | None:
    """sha256 of the body lines of a command that run shell (start with `!` or hold a !`...` call)."""
    lines = text.splitlines()
    if lines and lines[0].strip() == "---":
        end = next((i for i in range(1, len(lines)) if lines[i].strip() == "---"), None)
        if end is not None:
            lines = lines[end + 1:]
    bang = [ln for ln in lines if ln.lstrip().startswith("!") or "!`" in ln]
    return hashlib.sha256("\n".join(bang).encode("utf-8")).hexdigest() if bang else None


def declared_paths(root: str, obj: dict, key: str, site: str = "plugin.json") -> list[str]:
    """Paths a manifest or marketplace entry gives for agents, skills or commands; each must stay inside the plugin."""
    spec = obj.get(key)
    if spec is None:
        return []
    items = [spec] if isinstance(spec, str) else spec
    if not isinstance(items, list) or not all(isinstance(i, str) for i in items):
        raise SurfaceError(f"{site} {key} has an unexpected shape")
    out = []
    for item in items:
        path = os.path.normpath(os.path.join(root, item))
        if not is_inside(path, root):
            raise SurfaceError(f"{site} {key} path {item} resolves outside the plugin folder")
        out.append(path)
    return out


def all_declared(root: str, manifest: dict, entry: dict, key: str) -> list[str]:
    """Custom paths from plugin.json and the marketplace entry together."""
    return declared_paths(root, manifest, key) + declared_paths(root, entry, key, "marketplace")


def is_plain_dir(path: str) -> bool:
    try:
        return stat.S_ISDIR(os.lstat(path).st_mode)
    except OSError:
        return False


def md_files(root: str, manifest: dict, entry: dict, key: str) -> list[str]:
    """Every agent or command file: the default folder always, plus every path a manifest or entry gives.

    A custom path never replaces the default folder: over-counting is safe and under-counting is not.
    """
    base = os.path.join(root, key)
    out = [os.path.join(base, n) for n in list_plugin_dir(root, base) if n.endswith(".md")]
    for path in all_declared(root, manifest, entry, key):
        if is_plain_dir(path):
            out.extend(os.path.join(path, n) for n in list_plugin_dir(root, path) if n.endswith(".md"))
        else:
            out.append(path)
    return list(dict.fromkeys(out))


def skill_dirs(root: str, manifest: dict, entry: dict) -> list[str]:
    """Every skill folder: skills/<name> always, plus the folders a manifest or entry gives (and their subfolders)."""
    base = os.path.join(root, "skills")
    out = [os.path.join(base, n) for n in list_plugin_dir(root, base)]
    for path in all_declared(root, manifest, entry, "skills"):
        if not is_plain_dir(path):
            raise SurfaceError(f"skills path {os.path.relpath(path, root)} is not a folder")
        out.append(path)
        out.extend(os.path.join(path, n) for n in list_plugin_dir(root, path))
    return list(dict.fromkeys(out))


def declaration_refs(value) -> list[str]:
    """Paths a hooks or mcpServers value points at instead of declaring inline."""
    items = value if isinstance(value, list) else [value]
    return [i for i in items if isinstance(i, str)]


def compute_surface(folder: str, market_entry: dict | None = None) -> tuple[dict | None, str]:
    """Return (surface, reason) for a plugin folder; surface is None when it cannot be read.

    surface is {"agents", "skills", "tools", "hooksMcpSha256"}. tools maps each agent file,
    skill folder and command file (path from the plugin root) to its sorted tools: an agent
    with no `tools` line inherits every tool and reads ["*"], a skill or command reads its
    `allowed-tools`. The hash covers hooks/hooks.json, .mcp.json, .lsp.json, the hooks,
    mcpServers and lspServers declared inline in plugin.json and in the plugin's marketplace
    entry (with any file those point at), `hooks` in agent, skill and command frontmatter
    and a digest of the shell lines (`!`) of each command and skill. The default folders
    are always scanned, whatever custom paths plugin.json or the marketplace entry add, and
    the raw agents, skills and commands values are hashed too.
    """
    try:
        return _surface(folder, market_entry), ""
    except SurfaceError as exc:
        return None, str(exc)
    except Exception as exc:  # a crash here must never block every claude-plugin row
        return None, f"{type(exc).__name__} while reading the plugin"


def _surface(folder: str, market_entry: dict | None) -> dict:
    root = os.path.realpath(folder)
    if not os.path.isdir(root):
        raise SurfaceError("plugin folder is missing")
    raw = read_plugin_file(root, os.path.join(root, ".claude-plugin", "plugin.json"), required=True)
    manifest = parse_plugin_json(raw, "plugin.json")
    if not isinstance(manifest, dict):
        raise SurfaceError("plugin.json is not an object")
    if market_entry is not None and not isinstance(market_entry, dict):
        raise SurfaceError("the marketplace entry is not an object")
    entry = market_entry or {}
    declared: dict = {}
    tools: dict[str, list[str]] = {}
    for site, obj in (("plugin.json", manifest), ("marketplace", entry)):
        for key in ("agents", "skills", "commands"):  # moving a path changes the hash
            if key in obj:
                declared[f"{site}:{key}-paths"] = obj[key]

    def rel_of(path: str) -> str:
        return os.path.relpath(path, root).replace(os.sep, "/")

    def fold_hooks(rel: str, text: str) -> None:
        block = frontmatter_block(text, "hooks")
        if block is not None:
            declared[f"frontmatter-hooks:{rel}"] = block

    agents = md_files(root, manifest, entry, "agents")
    for path in agents:
        text = read_plugin_file(root, path, required=True).decode("utf-8", "replace")
        listed = frontmatter_tools(text, "tools")
        tools[rel_of(path)] = ["*"] if listed is None else sorted(set(listed))
        fold_hooks(rel_of(path), text)
    skills = 0
    for sdir in skill_dirs(root, manifest, entry):
        raw = read_plugin_file(root, os.path.join(sdir, "SKILL.md"))
        if raw is None:
            continue
        skills += 1
        text = raw.decode("utf-8", "replace")
        tools[rel_of(sdir)] = sorted(set(frontmatter_tools(text, "allowed-tools") or []))
        fold_hooks(rel_of(sdir), text)
        digest = command_shell_digest(text)
        if digest is not None:
            declared[f"skill-shell:{rel_of(sdir)}"] = digest
    for path in md_files(root, manifest, entry, "commands"):
        text = read_plugin_file(root, path, required=True).decode("utf-8", "replace")
        tools[rel_of(path)] = sorted(set(frontmatter_tools(text, "allowed-tools") or []))
        fold_hooks(rel_of(path), text)
        digest = command_shell_digest(text)
        if digest is not None:
            declared[f"command-shell:{rel_of(path)}"] = digest
    for rel in ("hooks/hooks.json", ".mcp.json", ".lsp.json"):
        raw = read_plugin_file(root, os.path.join(root, *rel.split("/")))
        if raw is not None:
            declared[rel] = parse_plugin_json(raw, rel)
    for site, obj in (("plugin.json", manifest), ("marketplace", entry)):
        for key in ("hooks", "mcpServers", "lspServers"):
            if key not in obj:
                continue
            declared[f"{site}:{key}"] = obj[key]
            for ref in declaration_refs(obj[key]):
                path = os.path.normpath(os.path.join(root, ref))
                declared["file:" + os.path.relpath(path, root)] = parse_plugin_json(
                    read_plugin_file(root, path, required=True), ref)
    digest = hashlib.sha256(json.dumps(declared, sort_keys=True).encode("utf-8")).hexdigest()
    return {"agents": len(agents), "skills": skills, "tools": tools, "hooksMcpSha256": digest}


def clone_plugin(mp_name: str, plugin: str) -> tuple[str, dict]:
    """The plugin folder and marketplace entry inside a registered marketplace's local clone."""
    known, why = read_known_marketplaces()
    if known is None:
        raise SurfaceError(why)
    entry = known.get(mp_name)
    loc = entry.get("installLocation") if isinstance(entry, dict) else None
    if not isinstance(loc, str) or not os.path.isabs(loc):
        raise SurfaceError(f"marketplace {mp_name} has no local clone")
    loc = os.path.realpath(loc)
    raw = read_plugin_file(loc, os.path.join(loc, ".claude-plugin", "marketplace.json"), required=True)
    listing = parse_plugin_json(raw, "marketplace.json")
    plugins = listing.get("plugins") if isinstance(listing, dict) else None
    found = next((p for p in plugins if isinstance(p, dict) and p.get("name") == plugin), None) \
        if isinstance(plugins, list) else None
    if found is None:
        raise SurfaceError(f"marketplace.json has no entry for {plugin}")
    source = found.get("source")
    if not isinstance(source, str) or "://" in source or source.startswith(("/", "~", "git@")):
        raise SurfaceError("the marketplace entry points outside its clone, so the plugin cannot be read before install")
    folder = os.path.realpath(os.path.join(loc, source))
    if not is_inside(folder, loc):
        raise SurfaceError("the marketplace entry source resolves outside its clone")
    return folder, found


def row_plugin(row: dict) -> tuple[str, str] | None:
    det = row.get("detect")
    pid = det.get("plugin") if isinstance(det, dict) else None
    if row.get("kind") != "claude-plugin" or not isinstance(pid, str) or "@" not in pid:
        return None
    name, mp_name = pid.split("@", 1)
    return name, mp_name


def row_surface(row: dict, repo: str, installs: list[dict], installed: bool) -> tuple[dict | None, str]:
    """An installed row reads its installPath; a row not yet installed reads the marketplace clone."""
    name, mp_name = row_plugin(row)
    try:
        if installed:
            pid = f"{name}@{mp_name}"
            path = next((i.get("installPath") for i in installs if i.get("id") == pid
                         and i.get("enabled") is not False and covers_repo(i, repo)
                         and isinstance(i.get("installPath"), str)), None)
            if path is None:
                raise SurfaceError("no install path is recorded for it")
            try:
                _, entry = clone_plugin(mp_name, name)
            except SurfaceError:
                entry = None
            return compute_surface(path, entry)
        folder, entry = clone_plugin(mp_name, name)
    except SurfaceError as exc:
        return None, str(exc)
    return compute_surface(folder, entry)


def surface_diff(pin: dict, surface: dict) -> list[str]:
    """What the surface has beyond the pin; empty when it is equal or smaller.

    Tools are compared per entry: a new entry, or a tool added to an existing one, is growth.
    Removed entries and removed tools are not.
    """
    diffs = []
    for key in ("agents", "skills"):
        want = pin.get(key)
        if not isinstance(want, int) or isinstance(want, bool):
            diffs.append(f"the pin has no {key} count")
        elif surface[key] > want:
            diffs.append(f"{surface[key]} {key}, pinned {want}")
    pinned = pin.get("tools")
    if not isinstance(pinned, dict):
        diffs.append("the pin has no per-entry tools map")
        pinned = {}
    for entry, have in sorted(surface["tools"].items()):
        if entry not in pinned:
            diffs.append(f"new entry {entry} (tools {' '.join(have) or 'none'})")
            continue
        want = pinned[entry] if isinstance(pinned[entry], list) else []
        extra = sorted(set(have) - set(want))
        if extra:
            diffs.append(f"{entry}: tools not in the pin: " + " ".join(extra))
    if surface["hooksMcpSha256"] != pin.get("hooksMcpSha256"):
        diffs.append("hooks/MCP declarations differ from the pin")
    return diffs


def surface_report(row: dict, repo: str, installs: list[dict], installed: bool) -> tuple[str, list[str]]:
    """Return (line to print, differences). No differences means the row may proceed."""
    pin = row["surface"]
    surface, reason = row_surface(row, repo, installs, installed)
    if surface is None:
        return f"{row['id']}: surface unknown ({reason})", [f"surface unknown ({reason})"]
    match = "matches" if surface["hooksMcpSha256"] == pin.get("hooksMcpSha256") else "differs from"
    union = sorted({t for have in surface["tools"].values() for t in have})
    line = (f"{row['id']}: {surface['agents']} agents, {surface['skills']} skills, "
            f"tools {' '.join(union) or 'none'}, hooks/MCP hash {match} pin")
    return line, surface_diff(pin, surface)


def has_pin(row: dict) -> bool:
    return isinstance(row.get("surface"), dict) and row_plugin(row) is not None


# --- engine state -------------------------------------------------------------

def skill_root(scope: str, repo: str) -> str | None:
    if scope == "project":
        return os.path.join(repo, ".claude")
    if scope == "user":
        return config_dir()
    return None


def uv_row(row: dict) -> bool:
    det = row.get("detect")
    return isinstance(det, dict) and isinstance(det.get("uvTool"), str)


def uv_tool_dir(bin_dir: bool = False) -> str | None:
    """The folder `uv tool dir` (or `--bin`) prints, or None when uv is missing or answers oddly."""
    argv = ["uv", "tool", "dir"] + (["--bin"] if bin_dir else [])
    try:
        res = subprocess.run(argv, capture_output=True, text=True, timeout=30, stdin=subprocess.DEVNULL)
    except (OSError, subprocess.SubprocessError):
        return None
    lines = [ln.strip() for ln in res.stdout.splitlines() if ln.strip()]
    if res.returncode != 0 or len(lines) != 1 or not os.path.isabs(lines[0]):
        return None
    return lines[0]


def uv_pin(row: dict) -> dict | None:
    """The source URL, commit and --exclude-newer value parsed from the row's own install argv."""
    argv = row.get("install")
    if not valid_argv(argv):
        return None
    try:
        found = PIN_FROM_RE.match(argv[argv.index("--from") + 1])
        stamp = argv[argv.index("--exclude-newer") + 1] if "--exclude-newer" in argv else None
    except (ValueError, IndexError):
        return None
    return {"url": found.group(1), "sha": found.group(2), "exclude": stamp} if found else None


def uv_tool_info(row: dict) -> dict:
    """Read what uv recorded for a `uvTool` row without running the tool.

    Returns {"present", "drift"}. present is False when there is no dist-info folder or no
    direct_url.json. drift is None at the pin, else {"installed", "pinned"} plus a "reason"
    when something other than the commit differs: the source URL, the uv-receipt.toml
    (rev, source and exclude-newer must match the row) or more than one dist-info folder.
    """
    out: dict = {"present": False, "drift": None}
    name = row["detect"]["uvTool"]
    pin = uv_pin(row)
    if not TOOL_NAME_RE.match(name) or pin is None:
        out["problem"] = "the registry row has no usable uvTool name or pinned --from"
        return out
    found = uv_tool_dir()
    if found is None:
        out["problem"] = "uv tool dir failed"
        return out
    root = os.path.realpath(found)
    base = os.path.join(root, name)
    dist = name.replace("-", "_").replace(".", "_")
    pattern = os.path.join(glob.escape(base), "lib", "python*", "site-packages", glob.escape(dist) + "-*.dist-info")
    dists = sorted(d for d in glob.glob(pattern) if os.path.isdir(d))
    if not dists:
        return out
    reasons: list[str] = []
    installed = "unknown"
    if len(dists) > 1:
        reasons.append(f"{len(dists)} {dist} dist-info folders")
    else:
        try:
            raw = read_plugin_file(root, os.path.join(dists[0], "direct_url.json"))
        except SurfaceError as exc:
            raw = b""
            reasons.append(f"direct_url.json: {exc}")
        if raw is None:
            return out  # no direct_url.json: not a source install uv recorded
        try:
            data = json.loads(raw.decode("utf-8")) if raw else None
        except (ValueError, RecursionError):
            data = None
            reasons.append("direct_url.json is not valid JSON")
        vcs = data.get("vcs_info") if isinstance(data, dict) else None
        commit = vcs.get("commit_id") if isinstance(vcs, dict) else None
        if isinstance(commit, str) and SHA40_RE.match(commit):
            installed = commit
        elif data is not None:
            reasons.append("direct_url.json has no commit_id")
        if data is not None and not (data.get("url") == pin["url"] and isinstance(vcs, dict) and vcs.get("vcs") == "git"):
            reasons.append("direct_url.json names another source")
    out["present"] = True
    try:
        receipt = read_plugin_file(root, os.path.join(base, "uv-receipt.toml"))
    except SurfaceError as exc:
        receipt = b""
        reasons.append(f"uv-receipt.toml: {exc}")
    if receipt is None:
        reasons.append("uv-receipt.toml is missing")
    elif receipt:
        text = receipt.decode("utf-8", "replace")
        if f'{pin["url"]}?rev={pin["sha"]}"' not in text:
            reasons.append("uv-receipt.toml does not name the pinned source and commit")
        if pin["exclude"] is not None:
            stamp = re.search(r'^\s*exclude-newer\s*=\s*"([^"]*)"', text, re.M)
            if not stamp or stamp.group(1) != pin["exclude"]:
                reasons.append("uv-receipt.toml exclude-newer differs from the row")
    if installed != pin["sha"] or reasons:
        out["drift"] = {"installed": installed, "pinned": pin["sha"]}
        if reasons:
            out["drift"]["reason"] = "; ".join(reasons)
    return out


def detected(row: dict, repo: str, installs: list[dict]) -> bool:
    det = row.get("detect")
    if not isinstance(det, dict):
        return False
    if isinstance(det.get("bin"), str):
        return shutil.which(det["bin"]) is not None  # manual-cli: look on PATH, never run it
    if isinstance(det.get("plugin"), str):
        return any(i.get("id") == det["plugin"] and i.get("enabled") is not False and covers_repo(i, repo)
                   for i in installs)
    if isinstance(det.get("uvTool"), str):
        return uv_tool_info(row)["present"]
    needed = det.get("all")
    if not isinstance(needed, list) or not needed:
        return False
    for item in needed:
        ok = False
        for scope in item.get("scopes", []):
            root = skill_root(scope, repo)
            if root and os.path.isfile(os.path.join(root, *item["file"].split("/"))):
                ok = True
                break
        if not ok:
            return False
    return True


def missing_detect(row: dict, repo: str) -> list[str]:
    """The `detect.all` files that are under none of their scopes, so an install can name them.

    An upstream CLI can exit 0 having copied some of the skills a row asks for; the files it
    did not write are the only evidence of that. A detect that is not an `all` block gives [].
    """
    det = row.get("detect")
    needed = det.get("all") if isinstance(det, dict) else None
    if not isinstance(needed, list):
        return []
    out = []
    for item in needed:
        if not isinstance(item, dict) or not isinstance(item.get("file"), str):
            continue
        scopes = item.get("scopes") if isinstance(item.get("scopes"), list) else []
        found = False
        for scope in scopes:
            root = skill_root(scope, repo) if isinstance(scope, str) else None
            if root and os.path.isfile(os.path.join(root, *item["file"].split("/"))):
                found = True
                break
        if not found:
            out.append(item["file"])
    return out


def engine_state(row: dict, repo: str, installs: list[dict], answers: dict) -> dict:
    owner = row["owner"]
    ans = saved_answer(answers, row["id"])
    info = None
    if not owner_active(installs, owner, repo):
        state = "not-applicable"
    elif uv_row(row):
        info = uv_tool_info(row)  # the one place a uv-tool row starts uv (active owners only)
        state = "installed" if info["present"] else "missing"
    elif detected(row, repo, installs):
        state = "installed"
    else:
        state = "missing"
    if state == "missing" and not row.get("default") and ans == "no":
        state = "declined"
    out = {
        "id": row["id"], "owner": owner, "kind": row.get("kind"), "default": bool(row.get("default")),
        "bridges": row.get("bridges", []), "state": state, "answer": ans,
        "why": row.get("why", ""),
        # a manual-cli row asks for consent in every state: the yes also covers sending diffs out
        "needsQuestion": (row.get("kind") == "manual-cli" and state in ("missing", "installed") and not row.get("default") and ans is None)
        or (state == "missing" and not row.get("default") and ans is None),
        "wantsInstall": state == "missing" and (bool(row.get("default")) or ans == "yes"),
    }
    if row.get("kind") == "manual-cli":
        out["manual"] = row.get("manual", [])
    if state == "installed" and info is not None and info["drift"]:
        out["versionDrift"] = info["drift"]  # replacing the install is a run, so the row wants one
        out["wantsInstall"] = True
    return out


# --- running commands ---------------------------------------------------------

def tool_missing(argv: list[str]) -> str | None:
    exe = argv[0]
    if shutil.which(exe):
        return None
    if exe == "claude":
        return "claude is not on PATH. Install Claude Code, then retry."
    if exe == "npx":
        return "npx is not on PATH. Install Node.js (it ships npx), then retry."
    if exe == "uv":
        return f"uv is not on PATH. Install uv from its official docs ({UV_DOCS}), then retry. pro-dev never installs it."
    if exe == "winget":
        return "winget is not on PATH. Update App Installer from the Microsoft Store, then retry."
    if exe == "brew":
        return "brew is not on PATH. Install Homebrew from https://brew.sh, then retry."
    return f"{exe} is not on PATH."


# The repo is the cwd on purpose: project-scope skills installs need it. The repo's own
# .npmrc and node_modules/.bin can influence what npx resolves, which is the same trust
# the person already gives the repo by opening it.
def resolved(name: str) -> str | None:
    """The absolute path of `name` on PATH, or None. Never a bare name: see the note on
    NoDefaultCurrentDirectoryInExePath above."""
    found = shutil.which(name)
    return os.path.abspath(found) if found else None


def run_argv(argv: list[str], cwd: str) -> tuple[bool, str]:
    missing = tool_missing(argv)
    if missing:
        return False, missing
    exe = resolved(argv[0])
    if exe is None:  # tool_missing already answered, so this only races a PATH change
        return False, f"{argv[0]} is not on PATH."
    try:
        res = subprocess.run([exe, *argv[1:]], cwd=cwd, capture_output=True, text=True,
                             timeout=900, stdin=subprocess.DEVNULL)
    except (OSError, subprocess.SubprocessError) as exc:
        return False, f"{type(exc).__name__}: {exc}"
    # The command is third-party and its output is relayed into the session, so keep it to
    # printable ASCII and three short lines.
    tail = [re.sub(r"[^\x20-\x7e]", "?", line)[:300]
            for line in (res.stdout + res.stderr).strip().splitlines()[-3:]]
    return res.returncode == 0, " | ".join(tail)


def valid_argv(value) -> bool:
    return isinstance(value, list) and bool(value) and all(isinstance(a, str) for a in value)


def self_line(rest: str) -> str:
    """How to run this script again with another subcommand."""
    return f"python3 {os.path.abspath(__file__)} {rest}"


def retry_line(engine_id: str, action: str) -> str:
    if OWNER:
        return f"/{OWNER}:install" + (" update" if action == "update" else "")
    return self_line(f"run {engine_id} {action}")


def exclude_path_problem(path) -> str | None:
    """Why a gitExclude path is refused, or None when it is fine."""
    if not isinstance(path, str) or not path:
        return "is not a string"
    if any(ord(c) < 32 or ord(c) == 127 or c == "\\" for c in path):
        return "has a control character or a backslash"
    if path.startswith("/"):
        return "starts with /"
    parts = path.split("/")
    if ".." in parts:
        return "has a .. component"
    if not path.startswith(".claude/skills/") or not any(parts[2:]):
        return "is not under .claude/skills/"
    return None


def git_out(args: list[str], repo: str) -> tuple[bool, str]:
    try:
        res = subprocess.run(["git", *args], cwd=repo, capture_output=True, text=True,
                             timeout=15, stdin=subprocess.DEVNULL)
    except (OSError, subprocess.SubprocessError):
        return False, ""
    return res.returncode == 0, res.stdout.strip()


def apply_git_exclude(row: dict, repo: str) -> list[str]:
    """After a good install or update: add the row's gitExclude paths to the repo's local exclude file."""
    paths = row.get("gitExclude")
    if paths is None:
        return []
    eid = row["id"]
    if not isinstance(paths, list):
        return [f"{eid}: gitExclude is not a list, nothing written"]
    ok_tree, inside = git_out(["rev-parse", "--is-inside-work-tree"], repo)
    if not ok_tree or inside != "true":
        return [f"{eid}: not a git work tree, skipped gitExclude"]
    lines: list[str] = []
    good: list[str] = []
    for path in paths:
        problem = exclude_path_problem(path)
        if problem:
            lines.append(f"{eid}: gitExclude path {path!r} refused, it {problem}")
        else:
            good.append(path)
    if not good:
        return lines
    ok_path, where = git_out(["rev-parse", "--git-path", "info/exclude"], repo)
    if not ok_path or not where:
        return lines + [f"{eid}: could not find the git exclude file, nothing written"]
    target = where if os.path.isabs(where) else os.path.join(repo, where)
    folder = os.path.dirname(target)
    try:
        if os.path.islink(folder):
            return lines + [f"{eid}: {folder} is a symlink, gitExclude refused"]
        if os.path.lexists(target) and stat.S_ISLNK(os.lstat(target).st_mode):
            return lines + [f"{eid}: {target} is a symlink, gitExclude refused"]
        os.makedirs(folder, exist_ok=True)
        have: list[str] = []
        needs_newline = False
        if os.path.lexists(target):
            with open(target, "rb") as fh:
                raw = fh.read()
            have = raw.decode("utf-8", errors="replace").splitlines()
            needs_newline = bool(raw) and not raw.endswith(b"\n")
        fresh = [p for p in good if p not in have]
        if fresh:
            fd = os.open(target, os.O_WRONLY | os.O_APPEND | os.O_CREAT | O_NOFOLLOW, 0o644)
            with os.fdopen(fd, "a", encoding="utf-8") as fh:
                fh.write(("\n" if needs_newline else "") + "".join(p + "\n" for p in fresh))
    except OSError as exc:
        return lines + [f"{eid}: could not write {target} ({type(exc).__name__}: {exc})"]
    for path in good:
        lines.append(f"{eid}: {'added' if path in fresh else 'already in'} {target}: {path}")
        ok, tracked = git_out(["ls-files", "--", path], repo)
        if ok and tracked.strip():  # an exclude line never untracks a committed folder
            lines.append(f"{eid}: {path} is already committed, so the exclude does nothing for it; "
                         f"remove it from the index with: git rm -r --cached {path}")
    return lines


def safe_rel(rel) -> bool:
    """A repo-relative path with no leading slash, no .. or . part, no backslash or control character."""
    if not isinstance(rel, str) or not rel or rel.startswith("/"):
        return False
    if any(ord(c) < 32 or ord(c) == 127 or c == "\\" for c in rel):
        return False
    return all(part not in ("", ".", "..") for part in rel.split("/"))


def take_tree_snapshot(repo: str) -> tuple[bool, list[str], str]:
    """Return (ok, changed paths, why). ok is False when the state cannot be read: never read as clean.

    `git status --porcelain=v1 -z --untracked-files=all` lists every untracked file, not a
    collapsed folder. Only the exact path of the answers file is dropped, because
    /pro-core:pro-dev install saves the answer there before any row runs.
    """
    ok, inside = git_out(["rev-parse", "--is-inside-work-tree"], repo)
    if not ok or inside != "true":
        return False, [], "this folder is not a git work tree"
    ok, top = git_out(["rev-parse", "--show-toplevel"], repo)
    if not ok or os.path.realpath(top) != os.path.realpath(repo):
        return False, [], "this folder is not the top of a git work tree"
    try:
        res = subprocess.run(["git", "status", "--porcelain=v1", "-z", "--untracked-files=all"], cwd=repo,
                             capture_output=True, timeout=60, stdin=subprocess.DEVNULL)
    except (OSError, subprocess.SubprocessError) as exc:
        return False, [], f"git status failed ({type(exc).__name__})"
    if res.returncode != 0:
        return False, [], f"git status failed (exit {res.returncode})"
    fields = res.stdout.split(b"\0")
    paths: list[str] = []
    i = 0
    while i < len(fields):
        rec = fields[i]
        i += 1
        if len(rec) < 4:
            continue
        paths.append(os.fsdecode(rec[3:]))
        if rec[0:1] in (b"R", b"C") or rec[1:2] in (b"R", b"C"):  # a rename or copy adds its source field
            if i < len(fields):
                paths.append(os.fsdecode(fields[i]))
                i += 1
    return True, [p for p in paths if p != ANSWERS_FILE.replace(os.sep, "/")], ""


def walk_tree(repo: str, rel: str) -> tuple[list[tuple[str, str]], list[str]]:
    """Every entry below repo/rel as (relative path, kind) plus per-path errors; links are never followed.

    kind is file, dir, link or other. A rel that is itself a file or a link gives that one entry.
    """
    entries: list[tuple[str, str]] = []
    errors: list[str] = []

    def kind_of(path: str) -> str:
        mode = os.lstat(path).st_mode
        return "link" if stat.S_ISLNK(mode) else "dir" if stat.S_ISDIR(mode) else "file" if stat.S_ISREG(mode) else "other"

    try:
        first = kind_of(os.path.join(repo, *rel.split("/")))
    except FileNotFoundError:
        return entries, errors
    except OSError as exc:
        return entries, [f"cannot inspect {rel} ({type(exc).__name__})"]
    if first != "dir":
        return [(rel, first)], errors
    stack = [rel]
    while stack:
        cur = stack.pop()
        try:
            names = sorted(os.listdir(os.path.join(repo, *cur.split("/"))))
        except OSError as exc:
            errors.append(f"cannot list {cur} ({type(exc).__name__})")
            continue
        for name in names:
            child = f"{cur}/{name}"
            try:
                kind = kind_of(os.path.join(repo, *child.split("/")))
            except OSError as exc:
                errors.append(f"cannot inspect {child} ({type(exc).__name__})")
                continue
            entries.append((child, kind))
            if kind == "dir":
                stack.append(child)
            if len(entries) > MAX_WALK_ENTRIES:
                errors.append(f"more than {MAX_WALK_ENTRIES} entries under {rel}, stopped looking")
                return entries, errors
    return entries, errors


def speckit_skill_names(repo: str) -> tuple[list[str], str | None]:
    """The speckit-* folders under .claude/skills, plus an error text when the folder cannot be listed."""
    folder = os.path.join(repo, ".claude", "skills")
    try:
        return sorted(n for n in os.listdir(folder) if n.startswith("speckit-")), None
    except (FileNotFoundError, NotADirectoryError):
        return [], None
    except OSError as exc:
        return [], f"cannot list .claude/skills ({type(exc).__name__})"


def symlink_problem(repo: str, row: dict) -> str | None:
    """A refusal reason when any path the CLI writes, or a parent below the repo root, is a symlink.

    The write set is the ten core skills, `.specify`, every pinned path and whatever already
    sits under `.specify` and the speckit-* skill folders. A symlink there reads clean to git
    while `specify init --force` writes through it.
    """
    rels = {f".claude/skills/speckit-{c}/SKILL.md" for c in SPEC_KIT_CORE}
    rels.add(".specify")
    pinned = row.get("pinnedFiles")
    if isinstance(pinned, dict):
        rels.update(k for k in pinned if isinstance(k, str))
    names, why = speckit_skill_names(repo)
    if why:
        return why
    for top in [".specify"] + [f".claude/skills/{n}" for n in names]:
        entries, errors = walk_tree(repo, top)
        if errors:
            return errors[0]
        rels.update(r for r, _ in entries)
    for rel in sorted(rels):
        if not safe_rel(rel):
            return f"the path {rel!r} is not a plain path inside the repo"
        cur = repo
        for part in rel.split("/"):
            cur = os.path.join(cur, part)
            try:
                mode = os.lstat(cur).st_mode
            except (FileNotFoundError, NotADirectoryError):
                break
            except OSError as exc:
                return f"{os.path.relpath(cur, repo)} cannot be inspected ({type(exc).__name__})"
            if stat.S_ISLNK(mode):
                return f"{os.path.relpath(cur, repo)} is a symlink and specify would write through it"
    return None


def repo_refusal(row: dict, action: str, repo: str) -> str | None:
    """Why a writesRepo row may not run now, or None (R9)."""
    if action == "install" and os.path.lexists(os.path.join(repo, ".specify")):
        return ".specify already exists in this repo"
    snap = TREE_SNAPSHOT if TREE_SNAPSHOT is not None else take_tree_snapshot(repo)
    ok, changed, why = snap
    if not ok:
        return f"the git state cannot be read ({why})"
    if changed:
        shown = ", ".join(changed[:3]) + (f" plus {len(changed) - 3} more" if len(changed) > 3 else "")
        return f"the working tree has uncommitted changes ({shown}); commit or stash them first"
    return symlink_problem(repo, row)


def trusted_argv(row: dict, argv: list[str]) -> tuple[list[str] | None, str]:
    """Replace argv[0] of a uv-tool row with its absolute path in `uv tool dir --bin` (R24).

    Returns (argv, "") or (None, reason). Refuses when the same name on PATH resolves to another file.
    """
    name = argv[0]
    if not TOOL_NAME_RE.match(name):
        return None, f"{name!r} is not a plain command name"
    folder = uv_tool_dir(bin_dir=True)
    if folder is None:
        return None, "uv tool dir --bin failed, so the pinned CLI cannot be located"
    exe = os.path.join(folder, name)
    if not (os.path.isfile(exe) and os.access(exe, os.X_OK)):
        return None, f"{exe} is not an executable file"
    tools = uv_tool_dir()
    need = next((r for r in load_registry()["engines"] if isinstance(r, dict) and r.get("id") == row.get("needs")), None)
    tool = need["detect"]["uvTool"] if need and uv_row(need) else None
    if tools is None or not isinstance(tool, str) or not TOOL_NAME_RE.match(tool):
        return None, "uv tool dir or the needed row's uv tool name cannot be read, so the shim cannot be checked"
    home = os.path.join(os.path.realpath(tools), tool) + os.sep
    if not (os.path.realpath(exe) + os.sep).startswith(home) or os.path.realpath(exe) + os.sep == home:
        return None, f"{exe} resolves to {os.path.realpath(exe)}, outside the uv tool folder {home}"
    first = shutil.which(name)
    if first and os.path.realpath(first) != os.path.realpath(exe):
        return None, (f"{name} on PATH is {os.path.realpath(first)} but the pinned CLI is {os.path.realpath(exe)}; "
                      f"put the pinned one first or remove the other")
    return [exe] + argv[1:], ""


def needs_refusal(row: dict, repo: str, installs: list[dict], answers: dict) -> tuple[str, str] | None:
    """(outcome, message) when the row it needs is not installed at its pin right now, else None (R8)."""
    need = row.get("needs")
    if need is None:
        return None
    eid = row["id"]
    if not isinstance(need, str) or not ENGINE_ID_RE.match(need):
        return "failed", f"{eid}: registry row has an invalid needs value"
    other = next((r for r in load_registry()["engines"] if isinstance(r, dict) and r.get("id") == need), None)
    if other is None:
        return "failed", f"{eid}: needs {need}, which is not in the registry"
    st = engine_state(other, repo, installs, answers)  # read fresh: the CLI may have just been installed
    if st["state"] != "installed" or st.get("versionDrift"):
        return "skipped", f"{eid}: needs {need} first"
    return None


def plugin_fingerprint(pid: str, installs: list[dict]) -> list:
    """What the install list says about one plugin id: scope, project, version and commit of each entry."""
    return sorted((str(i.get("scope")), str(i.get("projectPath")), str(i.get("version")), str(i.get("gitCommitSha")))
                  for i in installs if i.get("id") == pid)


def run_engine(row: dict, action: str, repo: str, installs: list[dict], answers: dict) -> tuple[str, str]:
    """Return (outcome, message). outcome: done, skipped, failed, question."""
    st = engine_state(row, repo, installs, answers)
    eid = row["id"]
    if st["state"] == "not-applicable":
        return "skipped", f"{eid}: skipped, owner {row['owner']} is not installed and enabled for this repo"
    if row.get("kind") == "manual-cli":  # detect-only: print what the person runs, start nothing
        manual = [str(x) for x in row.get("manual", [])]
        if action == "install":
            if st["state"] == "installed":
                return "skipped", f"{eid}: already installed"
            return "skipped", f"{eid}: install it yourself: " + "; then ".join(manual)
        if st["state"] == "installed":
            return "skipped", f"{eid}: update it yourself: {manual[0] if manual else ''}"
        return "skipped", f"{eid}: not installed, nothing to update"
    if action == "update" and st["state"] != "installed":
        return "skipped", f"{eid}: not installed, nothing to update"
    installed = st["state"] == "installed"
    drift = st.get("versionDrift")
    if action == "update" and installed and uv_row(row) and not drift:
        return "skipped", f"{eid}: at pin"  # nothing to replace, so dependencies are not resolved again
    if not (action == "install" and installed and not drift):  # a no-op install needs no gate
        refusal = needs_refusal(row, repo, installs, answers)
        if refusal:
            return refusal
        if row.get("writesRepo") is True:
            why = repo_refusal(row, action, repo)
            if why:
                return "failed", f"{eid}: refused, {why}. Retry: {retry_line(eid, action)}"
    mp = row.get("marketplace")
    if isinstance(mp, dict):  # before everything else, even for a row that is already detected
        kind, text = check_marketplace(mp, repo, allow_add=action == "install" and not installed)
        if kind != "ok":
            return "failed", f"{eid}: {text}"
    if action == "install" and installed and not drift:
        for line in apply_git_exclude(row, repo):  # a hand-installed copy needs the exclude too
            say(line)
        return "skipped", f"{eid}: already installed"
    pinned = has_pin(row)
    pid = "@".join(row_plugin(row)) if pinned else ""
    if pinned:
        if action == "update":  # read what the update would bring: refresh the clone, then check it
            mp_name = mp["name"] if isinstance(mp, dict) else row_plugin(row)[1]
            ok, detail = run_argv(["claude", "plugin", "marketplace", "update", mp_name], repo)
            if not ok:
                return "failed", f"{eid}: marketplace update failed ({detail}). Retry: {retry_line(eid, action)}"
        line, diffs = surface_report(row, repo, installs, False)
        say(line)
        if diffs:
            say(f"{eid}: surface beyond the pin: {'; '.join(diffs)}")
            return "question", (f"{eid}: not {'installed' if action == 'install' else 'updated'}. Review the surface above, then raise the pin in "
                                f"registry/engines.json or leave the row alone")
    argv = row.get(action)
    if not valid_argv(argv):
        return "failed", f"{eid}: registry row has no valid {action} argv"
    if row.get("kind") == "uv-tool" and argv[0] != "uv":
        argv, why = trusted_argv(row, argv)
        if argv is None:
            return "failed", f"{eid}: refused, {why}. Retry: {retry_line(eid, action)}"
    cp_id = "@".join(row_plugin(row)) if row.get("kind") == "claude-plugin" and row_plugin(row) else None
    before_plugin = plugin_fingerprint(cp_id, read_installs()[0]) if cp_id else None
    ok, detail = run_argv(argv, repo)
    if not ok:
        return "failed", f"{eid}: {action} failed ({detail}). Retry: {retry_line(eid, action)}"
    if uv_row(row):  # presence is not enough: the pinned commit must be what is installed now
        info = uv_tool_info(row)
        if not info["present"]:
            return "failed", f"{eid}: {action} exited 0 but the tool is still not installed. Retry: {retry_line(eid, action)}"
        if info["drift"]:
            d = info["drift"]
            return "failed", (f"{eid}: {action} exited 0 but the installed commit is {d['installed']}, not the pin "
                              f"{d['pinned']}" + (f" ({d['reason']})" if d.get("reason") else "")
                              + f". Retry: {retry_line(eid, action)}")
    elif not detected(row, repo, installs) and row.get("kind") != "claude-plugin":
        after = detected(row, repo, read_installs()[0])
        if not after:
            gone = missing_detect(row, repo)
            names = f" (missing: {', '.join(gone)})" if gone else ""
            return "failed", (f"{eid}: {action} exited 0 but the engine is still not detected{names}. "
                              f"Retry: {retry_line(eid, action)}")
    if pinned:  # the copy on disk is what runs: check every install that covers the repo, not the first
        after = read_installs()[0]
        mine = [i for i in after if i.get("id") == pid and i.get("enabled") is not False and covers_repo(i, repo)]
        bad_scopes: list[tuple[str, str, list[str]]] = []
        for inst in mine or [None]:
            _, diffs = surface_report(row, repo, [inst] if inst else after, True)
            if diffs:
                scope = inst.get("scope") if inst else argv_scope(argv)
                bad_scopes.append((scope if scope in ("user", "project", "local") else "project", install_cwd(inst, repo) or repo if inst else repo, diffs))
        states = []
        for scope, cwd, diffs in bad_scopes:
            off, off_detail = run_argv(["claude", "plugin", "disable", pid, "--scope", scope], cwd)
            states.append(("disabled it" if off else f"could not disable it ({off_detail}); run: claude plugin disable {pid} --scope {scope}")
                          + f" at {scope} scope: {'; '.join(diffs)}")
        if states:
            return "failed", f"{eid}: {action} left a surface beyond the pin, " + " | ".join(states)
    for line in apply_git_exclude(row, repo):
        say(line)
    if cp_id:  # a no-op update must not claim a reload: record only a real change in the install list
        after_installs = read_installs()[0]
        if plugin_fingerprint(cp_id, after_installs) != before_plugin:
            ver = next((i.get("version") for i in after_installs if i.get("id") == cp_id), None)
            record_pending(repo, cp_id, action, ver, False)
    return "done", f"{eid}: {action} ok"


# --- spec-kit findings (read only) ----------------------------------------------

def read_repo_file(repo: str, rel: str) -> tuple[bytes | None, str | None]:
    """Return (bytes, None) or (None, problem). problem is "missing" for an absent file.

    Repo files are third-party input: no component may be a symlink, the leaf must be a
    regular file and the read is capped.
    """
    if not safe_rel(rel):
        return None, "not a relative path inside the repo"
    cur = repo
    parts = rel.split("/")
    for i, part in enumerate(parts):
        cur = os.path.join(cur, part)
        try:
            mode = os.lstat(cur).st_mode
        except FileNotFoundError:
            return None, "missing"
        except NotADirectoryError:
            return None, "a parent is not a folder"
        except OSError as exc:
            return None, f"cannot inspect it ({type(exc).__name__})"
        if stat.S_ISLNK(mode):
            return None, "a symlink" if i == len(parts) - 1 else f"{'/'.join(parts[:i + 1])} is a symlink"
        if i == len(parts) - 1 and not stat.S_ISREG(mode):
            return None, "not a regular file"
    try:
        fd = os.open(cur, os.O_RDONLY | O_NOFOLLOW | getattr(os, "O_NONBLOCK", 0))
        with os.fdopen(fd, "rb") as fh:
            if not stat.S_ISREG(os.fstat(fh.fileno()).st_mode):
                return None, "not a regular file"
            raw = fh.read(MAX_FINDING_BYTES + 1)
    except OSError as exc:
        return None, f"cannot read it ({type(exc).__name__})"
    if len(raw) > MAX_FINDING_BYTES:
        return None, f"larger than {MAX_FINDING_BYTES} bytes"
    return raw, None


def path_kind(repo: str, rel: str) -> str | None:
    """file, dir, link or other for a path that exists (lexists), None when it does not."""
    entries, errors = walk_tree(repo, rel)
    if entries and entries[0][0] == rel:
        return entries[0][1]
    if os.path.lexists(os.path.join(repo, *rel.split("/"))):
        return "dir"
    return None


def flag_problem(text: str) -> str | None:
    """Why a skill's first frontmatter block lacks exactly one plain top-level `disable-model-invocation: true`."""
    lines = text.splitlines()
    if not lines or lines[0].rstrip() != "---":
        return "no frontmatter"
    end = next((i for i in range(1, len(lines)) if lines[i].rstrip() == "---"), None)
    if end is None:
        return "no closing frontmatter line"
    hits = []
    for line in lines[1:end]:
        if line[:1] in (" ", "\t"):
            continue
        found = re.match(r"^([\"']?)disable-model-invocation\1\s*:(.*)$", line)
        if found:
            hits.append((found.group(1), found.group(2).strip()))
    if len(hits) != 1:
        return f"{len(hits)} keys found"
    quote, value = hits[0]
    return None if not quote and value == "true" else "the key or its value is quoted or not true"


def hook_commands(node, event: str = "", depth: int = 0):
    """Every string under a `command` key in a hooks value, with the event name it sits under."""
    if depth > 20:
        return
    if isinstance(node, dict):
        for key, val in node.items():
            if key == "command" and isinstance(val, str):
                yield val, event
            else:
                yield from hook_commands(val, event or (key if depth == 0 else ""), depth + 1)
    elif isinstance(node, list):
        for item in node:
            yield from hook_commands(item, event, depth + 1)


def leaves_specs(repo: str, value: str) -> bool:
    """True when a feature directory resolves to anything but a folder inside <repo>/specs."""
    base = os.path.realpath(repo)
    specs = os.path.join(base, "specs")
    target = os.path.realpath(value if os.path.isabs(value) else os.path.join(base, value))
    return target == specs or not is_inside(target, specs)


def spec_kit_findings(repo: str, row: dict) -> list[str] | None:
    """Read-only integrity findings for spec-kit's files; None when the repo has none of them.

    Runs whenever `.specify` or any `.claude/skills/speckit-*` exists, whatever state the row
    is in, so deleting one skill hides nothing. It never runs specify and never raises: every
    per-path error becomes a "could not check <path>" finding, so an error never leaves an
    empty list.
    """
    try:
        names, why = speckit_skill_names(repo)
        if not names and not why and not os.path.lexists(os.path.join(repo, ".specify")):
            return None
        out: list[str] = []
        if why:
            out.append(f"could not check .claude/skills: {why}")
        _spec_kit_checks(repo, row, names, out)
        return out
    except Exception as exc:
        return [f"could not check the spec-kit files: {type(exc).__name__}"]


def _spec_kit_checks(repo: str, row: dict, names: list[str], out: list[str]) -> None:
    def add(msg: str) -> None:
        if msg not in out:
            out.append(msg)

    pinned = row.get("pinnedFiles")
    if not isinstance(pinned, dict):
        add("could not check the pinned spec-kit files: the registry row has no pinnedFiles map")
        pinned = {}
    known = {k for k in pinned if isinstance(k, str)}
    listed = row.get("knownUnpinned")
    if isinstance(listed, list):
        known.update(k for k in listed if isinstance(k, str))

    def guarded(label: str, fn) -> None:
        try:
            fn()
        except Exception as exc:  # one broken check must not hide the others
            add(f"could not check {label}: {type(exc).__name__}")

    def hashes() -> None:
        for rel, want in sorted(pinned.items(), key=lambda kv: str(kv[0])):
            if not safe_rel(rel):
                add(f"could not check {rel}: not a relative path inside the repo")
            elif not (isinstance(want, str) and SHA256_RE.match(want)):
                add(f"could not check {rel}: the registry hash is not a sha256")
            else:
                raw, problem = read_repo_file(repo, rel)
                if problem == "missing":
                    add(f"{rel} is missing (a pinned file)")
                elif problem:
                    add(f"could not check {rel}: {problem}")
                else:
                    got = hashlib.sha256(raw).hexdigest()
                    if got != want:
                        add(f"{rel} changed (sha256 {got[:12]}, pinned {want[:12]})")

    def extras() -> None:
        for top in [".specify/scripts", ".specify/templates"] + [f".claude/skills/{n}" for n in names]:
            entries, errors = walk_tree(repo, top)
            for err in errors:
                add(f"could not check {top}: {err}")
            for rel, kind in entries:
                if kind == "link" and rel not in known:
                    add(f"{rel} is a symlink")
                elif kind in ("file", "other") and rel not in known:
                    add(f"{rel} is not in the pinned set")

    def flags() -> None:
        for name in names:
            rel = f".claude/skills/{name}/SKILL.md"
            raw, problem = read_repo_file(repo, rel)
            if problem == "missing":
                continue
            if problem:
                add(f"could not check {rel}: {problem}")
                continue
            try:
                text = raw.decode("utf-8")
            except UnicodeDecodeError:
                add(f"could not check {rel}: not valid UTF-8")
                continue
            bad_flag = flag_problem(text)
            if bad_flag:
                add(f"{rel}: disable-model-invocation: true is not set exactly once ({bad_flag}), so the model can start it")

    def surface() -> None:
        for top in SPEC_KIT_SURFACE:
            kind = path_kind(repo, top)
            if kind is None:
                continue
            if kind != "dir":
                if kind == "link":
                    add(f"{top} is a symlink")
                elif top not in known:
                    add(f"{top} exists (extension, preset, workflow or event-hook surface)")
                continue
            entries, errors = walk_tree(repo, top)
            for err in errors:
                add(f"could not check {top}: {err}")
            if not entries and not errors:
                add(f"{top}/ exists but is empty (extension, preset, workflow or event-hook surface)")
            for rel, kind2 in entries:
                if kind2 == "link":
                    add(f"{rel} is a symlink")
                elif kind2 != "dir" and rel not in known:
                    add(f"{rel} is not part of the pinned install ({top}/ holds extension, preset, workflow or event-hook surface)")

    def settings() -> None:
        rel = ".claude/settings.json"
        raw, problem = read_repo_file(repo, rel)
        if problem == "missing":
            return
        if problem:
            add(f"could not check {rel}: {problem}")
            return
        try:
            data = json.loads(raw.decode("utf-8"))
        except (ValueError, RecursionError):
            add(f"could not check {rel}: not valid JSON")
            return
        hooks = data.get("hooks") if isinstance(data, dict) else None
        for command, event in hook_commands(hooks):
            if SPECIFY_WORD_RE.search(command):
                shown = re.sub(r"[^\x20-\x7e]", "?", command[:60])
                add(f"{rel}: a {event or 'hook'} hook runs `{shown}`, which calls specify")

    def feature() -> None:
        rel = ".specify/feature.json"
        if path_kind(repo, rel) is not None:
            ok, tracked = git_out(["ls-files", "--", rel], repo)
            if not ok:
                add(f"could not check {rel}: git ls-files failed")
            elif tracked.strip():
                add(f"{rel} is tracked by git, so a branch can point spec-kit's scripts at another folder")
            raw, problem = read_repo_file(repo, rel)
            if problem:
                add(f"could not check {rel}: {problem}")
            else:
                try:
                    data = json.loads(raw.decode("utf-8"))
                except (ValueError, RecursionError):
                    add(f"could not check {rel}: not valid JSON")
                    data = None
                if data is not None:
                    value = data.get("feature_directory") if isinstance(data, dict) else None
                    if not isinstance(value, str) or not value:
                        add(f"could not check {rel}: no feature_directory string")
                    elif leaves_specs(repo, value):
                        add(f"{rel} feature_directory {value!r} is outside specs/")
        env = os.environ.get("SPECIFY_FEATURE_DIRECTORY")
        if env and leaves_specs(repo, env):
            add(f"SPECIFY_FEATURE_DIRECTORY {env!r} in the environment is outside specs/")

    for label, fn in (("the pinned files", hashes), ("the files under the pinned folders", extras),
                      ("the skill flags", flags), ("the extension and preset paths", surface),
                      (".claude/settings.json", settings), (".specify/feature.json", feature)):
        guarded(label, fn)


# --- prerequisites and profiles -----------------------------------------------

# status tool key -> prerequisite id -> binary to look for when the registry has no such row.
# The keys stay as they are today so anything reading them keeps working: npx is the node row.
TOOL_PREREQS = (("claude", "claude", "claude"), ("npx", "node", "npx"), ("uv", "uv", "uv"),
                ("python3", "python3", "python3"), ("git", "git", "git"), ("gh", "gh", "gh"))


def probe_bin(name: str, verify: list | None, expect: str) -> tuple[bool, str]:
    """Return (usable, failure detail) for one binary. The detail is "" when it is usable.

    Presence on PATH is not enough: Windows ships a `python3` that only opens the Microsoft
    Store, so a row with a `verify` argv has to exit 0 and print its `expect` text as well.
    """
    exe = resolved(name)
    if exe is None:
        return False, "not on PATH"
    if not isinstance(verify, list) or not verify or not all(isinstance(v, str) for v in verify):
        return True, ""
    try:
        res = subprocess.run([exe, *verify], capture_output=True, text=True, timeout=10,
                             stdin=subprocess.DEVNULL)
    except (OSError, subprocess.SubprocessError) as exc:
        return False, type(exc).__name__
    if res.returncode != 0:
        return False, f"exit {res.returncode}"
    printed = (res.stdout or "") + (res.stderr or "")
    if expect and expect not in printed:
        return False, "printed " + re.sub(r"[^\x20-\x7e]", "?", printed.strip()[:80])
    return True, ""


def text_field(row: dict, key: str) -> str:
    value = row.get(key)
    return value if isinstance(value, str) else ""


def platform_argv(row: dict, problems: list[str]) -> list[str] | None:
    """This platform's install argv, or None when pro-dev does not install the row here.

    An empty `install` object means pro-dev never installs it, whatever the platform.
    """
    block = row.get("install")
    if block is None:
        return None
    if not isinstance(block, dict):
        problems.append(f"{row['id']}: install is not an object, read as absent")
        return None
    argv = block.get(sys.platform)
    if argv is None:
        return None
    if not valid_argv(argv):
        problems.append(f"{row['id']}: the {sys.platform} install argv is not a list of strings, read as absent")
        return None
    return argv


def platform_manual(row: dict, problems: list[str]) -> list[str]:
    """This platform's manual lines, then the ones that apply everywhere."""
    block = row.get("manual")
    if block is None:
        return []
    if not isinstance(block, dict):
        problems.append(f"{row['id']}: manual is not an object, read as absent")
        return []
    out: list[str] = []
    for key in (sys.platform, "all"):
        lines = block.get(key)
        if lines is None:
            continue
        if not isinstance(lines, list) or not all(isinstance(ln, str) for ln in lines):
            problems.append(f"{row['id']}: the {key} manual lines are not a list of strings, read as absent")
            continue
        out.extend(lines)
    return out


def prereq_list(reg: dict) -> tuple[list[dict], list[str]]:
    """Every prerequisite with its state here, plus one line per row this script cannot read.

    The one builder behind `prereqs`, `prereq-install` and status, so the three cannot drift.
    """
    problems: list[str] = []
    rows = reg.get("prerequisites")
    if rows is None:
        return [], problems
    if not isinstance(rows, list):
        return [], ["registry prerequisites is not a list, read as absent"]
    out: list[dict] = []
    for i, row in enumerate(rows):
        if not isinstance(row, dict) or not isinstance(row.get("id"), str) or not row["id"]:
            problems.append(f"prerequisite {i} has no string id, skipped")
            continue
        det = row.get("detect") if isinstance(row.get("detect"), dict) else {}
        name = det.get("bin")
        if not isinstance(name, str) or not name:
            problems.append(f"{row['id']}: detect names no binary, skipped")
            continue
        verify = det.get("verify")
        expect = det["expect"] if isinstance(det.get("expect"), str) else ""
        present, detail = probe_bin(name, verify, expect)
        entry = {
            "id": row["id"], "label": text_field(row, "label") or row["id"], "why": text_field(row, "why"),
            "required": bool(row.get("required")), "docs": text_field(row, "docs"),
            "state": "present" if present else "missing", "found": name if present else None,
        }
        if detail:
            entry["probe"] = detail
        if text_field(row, "note"):
            entry["note"] = row["note"]
        if "altBin" in det:
            alt = det["altBin"]
            if not isinstance(alt, list):
                problems.append(f"{row['id']}: altBin is not a list, read as absent")
                alt = []
            entry["altFound"] = next((o for o in alt if isinstance(o, str) and o and probe_bin(o, verify, expect)[0]), None)
        argv = platform_argv(row, problems)
        entry["installLine"] = " ".join(argv) if argv else None
        entry["manual"] = platform_manual(row, problems)
        out.append(entry)
    return out, problems


def tools_map(prereqs: list[dict]) -> dict:
    """The status `tools` map: one bool per tool, from the prerequisite probe where there is one."""
    states = {p["id"]: p["state"] == "present" for p in prereqs}
    return {key: states[pid] if pid in states else bool(shutil.which(binary))
            for key, pid, binary in TOOL_PREREQS}


def all_optional_ids(reg: dict) -> set[str]:
    """Every engine id that is not a default row, whatever is installed here."""
    return {r["id"] for r in reg.get("engines", [])
            if isinstance(r, dict) and isinstance(r.get("id"), str) and not r.get("default")}


def optional_ids(reg: dict, repo: str, installs: list[dict]) -> list[str]:
    """The engine ids a profile may answer here: not a default row and the owner is active."""
    known = all_optional_ids(reg)
    return [r["id"] for r in reg.get("engines", []) if isinstance(r, dict) and r.get("id") in known
            and owner_active(installs, str(r.get("owner")), repo)]


def always_ask_ids(reg: dict, repo: str, installs: list[dict]) -> list[str]:
    """The registry's alwaysAsk ids that have an engine row with an active owner here."""
    listed = reg.get("alwaysAsk")
    if not isinstance(listed, list):
        return []
    rows = {r["id"]: r for r in reg.get("engines", []) if isinstance(r, dict) and isinstance(r.get("id"), str)}
    out = []
    for eid in listed:
        row = rows.get(eid) if isinstance(eid, str) else None
        if row is not None and owner_active(installs, str(row.get("owner")), repo):
            out.append(eid)
    return out


def profile_list(reg: dict, repo: str, installs: list[dict]) -> tuple[list[dict], list[str], list[str]]:
    """Return (profiles, alwaysAsk ids, problems): the one builder behind profiles, profile and status.

    A profile with `ask` answers nothing, so it carries no `on` or `off`. Every other profile
    splits the optional rows of the active owners in two, leaving the alwaysAsk rows out of both.
    A `yes` entry whose owner is not active here is left out quietly; one that names no optional
    engine at all is a registry problem and says so.
    """
    asked = always_ask_ids(reg, repo, installs)
    problems: list[str] = []
    rows = reg.get("profiles")
    if rows is None:
        return [], asked, problems
    if not isinstance(rows, list):
        return [], asked, ["registry profiles is not a list, read as absent"]
    optional = optional_ids(reg, repo, installs)
    known = all_optional_ids(reg)
    out: list[dict] = []
    for i, row in enumerate(rows):
        if not isinstance(row, dict) or not isinstance(row.get("id"), str) or not row["id"]:
            problems.append(f"profile {i} has no string id, skipped")
            continue
        entry = {
            "id": row["id"], "label": text_field(row, "label") or row["id"], "what": text_field(row, "what"),
            "default": bool(row.get("default")), "ask": bool(row.get("ask")),
        }
        if not entry["ask"]:
            listed = row.get("yes")
            if not isinstance(listed, list):
                problems.append(f"{row['id']}: yes is not a list, read as empty")
                listed = []
            on = []
            for eid in listed:
                if isinstance(eid, str) and eid in optional:
                    on.append(eid)
                elif not (isinstance(eid, str) and eid in known):
                    problems.append(f"{row['id']}: yes names {eid!r}, which is no optional engine, skipped")
            entry["on"] = on
            entry["off"] = [eid for eid in optional if eid not in on and eid not in asked]
        out.append(entry)
    return out, asked, problems


# --- subcommands --------------------------------------------------------------

def row_findings(row: dict, repo: str, installs: list[dict], st: dict) -> dict:
    """Extra status fields for a row with a marketplace or a surface pin; reads only, adds nothing.

    marketplaceProblem: the registered source is not the row's. surfaceGrew: an installed
    plugin is beyond its pin. surfaceProblem: a plugin about to be installed is beyond
    its pin or unreadable, so the row needs a decision and is not installed.
    """
    out: dict = {}
    if "pinnedFiles" in row:  # whatever the row's state: a deleted skill must not hide an edited script
        found = spec_kit_findings(repo, row)
        if found is not None:
            out["specKitFindings"] = found
    if st["state"] == "not-applicable":
        return out
    installed = st["state"] == "installed"
    mp = row.get("marketplace")
    mp_ok = True
    if isinstance(mp, dict):
        kind, text = check_marketplace(mp, repo, allow_add=False)
        if kind == "bad" or (kind == "absent" and installed):
            out["marketplaceProblem"] = text
        mp_ok = kind == "ok"
    if has_pin(row) and mp_ok:
        _, diffs = surface_report(row, repo, installs, installed)
        if diffs and installed:
            out["surfaceGrew"] = diffs
        elif diffs:
            out["surfaceProblem"] = diffs
    if "marketplaceProblem" in out or "surfaceProblem" in out:
        out["wantsInstall"] = False
    if "surfaceProblem" in out:
        out["needsQuestion"] = True
    return out


def owned_rows(rows: list) -> list:
    """The registry rows, or only the owner's under --owner."""
    return [r for r in rows if not OWNER or (isinstance(r, dict) and r.get("owner") == OWNER)]


def foreign_row(row: dict) -> str | None:
    """The refusal line when --owner is set and the row belongs to another plugin."""
    if OWNER and row.get("owner") != OWNER:
        return f"{row['id']}: owned by {row.get('owner')}, not {OWNER}"
    return None


SHORTCODE_RE = re.compile(r"^[A-Z]{2,6}$")


def shortcode_default(repo: str):
    """The shortcode /pro-core:pro-dev install proposes for this repo folder, or None to ask with no default.

    The capitalised initials of the folder's hyphen-separated words for two to six words, the first
    three letters of a single word and the first six initials beyond six words; proposed only when
    the result matches ^[A-Z]{2,6}$ (x, 3d-viewer and my_app get none).
    """
    words = [w for w in os.path.basename(os.path.normpath(repo)).split("-") if w]
    if not words:
        return None
    code = words[0][:3].upper() if len(words) == 1 else "".join(w[0] for w in words[:6]).upper()
    return code if SHORTCODE_RE.match(code) else None


def cmd_status(args, repo: str) -> int:
    reg = load_registry()
    installs, source = read_installs()
    data, malformed = read_answers(repo)
    latest = latest_versions()
    cat = catalog_info()
    plugins = []
    for i in pro_dev_installs(installs):
        name = name_of(i["id"])
        cov = covers_repo(i, repo)
        lag = bool(cov and latest.get(name) and i.get("version") != latest[name])
        plugins.append({
            "id": i["id"], "name": name, "scope": i.get("scope"), "version": i.get("version"),
            "latest": latest.get(name), "projectPath": i.get("projectPath"),
            "installPath": i.get("installPath"), "enabled": i.get("enabled") is not False,
            "covers": cov, "lagging": lag,
        })
    tracked = bool(git_out(["ls-files", "--", ANSWERS_FILE], repo)[1])
    engines = []
    for r in owned_rows(reg["engines"]):
        e = engine_state(r, repo, installs, data)
        e.update(row_findings(r, repo, installs, e))
        e["answerCommitted"] = tracked and e["answer"] is not None
        engines.append(e)
    sdlc = next((p["installPath"] for p in plugins if p["name"] == "pro-ai-sdlc" and p["covers"]
                 and p["installPath"]), None)
    starter = [{"scope": p["scope"], "projectPath": p["projectPath"]} for p in plugins
               if p["name"] == "pro-starter" and p["covers"]]
    prereqs, prereq_problems = prereq_list(reg)
    profiles, asked, profile_problems = profile_list(reg, repo, installs)
    saved_profile = data.get("profile") if isinstance(data.get("profile"), str) else None
    out = {
        "repo": repo, "registryVersion": reg.get("version"), "source": source,
        "tools": tools_map(prereqs),
        "answersFileMalformed": malformed, "savedRegistryVersion": data.get("registryVersion"),
        "plugins": plugins, "engines": engines, "aiSdlcInstallPath": sdlc, "starterShim": starter,
        "staleCount": len(find_stale()[0]),
        "laggingCount": sum(1 for p in plugins if p["covers"] and p["lagging"]),
        "prerequisites": prereqs, "prerequisiteProblems": prereq_problems,
        "profiles": profiles, "alwaysAsk": asked, "profileProblems": profile_problems,
        "profile": saved_profile,
        "catalog": {k: cat[k] for k in ("found", "version", "lastUpdated", "ageDays", "stale")},
        "pending": sorted(read_pending(repo)),
        "shortcode": {"projectFile": os.path.exists(os.path.join(repo, "intent", "project.json")),
                      "default": shortcode_default(repo)},
    }
    if OWNER:
        out["owner"] = OWNER
    if args.json:
        say(json.dumps(out, indent=2))
        return 0
    say(f"repo: {repo}")
    say(f"registry version: {out['registryVersion']} (last run: {out['savedRegistryVersion']})")
    short = [p for p in prereqs if p["state"] == "missing"]
    if short:
        say("prerequisites:")
        for p in short:
            say(f"  {p['id']}: missing" + (f" ({p['probe']})" if p.get("probe") else ""))
            say(f"    {self_line('prereq-install ' + p['id']) if p['installLine'] else p['docs']}")
    say(f"profile: {saved_profile or 'not set'}")
    say(catalog_line(cat))
    say("plugins:")
    for p in plugins:
        mark = "" if p["covers"] else " (other repo, left alone)"
        lag = f" lags {p['latest']}" if p["lagging"] else ""
        say(f"  {p['name']} {p['scope']} {p['version']}{lag}{mark}")
    say("engines:")
    for e in engines:
        say(f"  {e['id']}: {e['state']}")
        if e.get("kind") == "manual-cli" and e["state"] == "missing":
            say(f"    install by hand: {'; then '.join(e.get('manual', []))}")
        if e.get("versionDrift"):
            d = e["versionDrift"]
            say(f"    version: installed {d['installed']}, pinned {d['pinned']}" + (f" ({d['reason']})" if d.get("reason") else ""))
        for f in e.get("specKitFindings", []):
            say(f"    spec-kit: {f}")
        if e.get("marketplaceProblem"):
            say(f"    marketplace: {e['marketplaceProblem']}")
        for d in e.get("surfaceProblem", []) + e.get("surfaceGrew", []):
            say(f"    surface: {d}")
    return 0


def write_run_version(repo: str, reg: dict) -> bool:
    data, malformed = read_answers(repo)
    if malformed:
        say(f"answers file not updated: {answers_problem(repo) or 'it is not valid JSON, fix or delete it'}")
        return False
    if data.get("registryVersion") != reg.get("version"):
        data["registryVersion"] = reg.get("version")
        try:
            write_answers(repo, data)
        except AnswersError as exc:
            say(f"answers file not updated: {exc}")
            return False
    return True


def snapshot_tree(rows, installs: list[dict], repo: str) -> None:
    """Read the git state once, before any row runs, when an active owner has a writesRepo row.

    Earlier rows and the saved answer write into the repo before the writesRepo row runs, so
    the gate in run_engine judges this snapshot. A site without such an owner starts no git process.
    """
    global TREE_SNAPSHOT
    TREE_SNAPSHOT = None
    if any(isinstance(r, dict) and r.get("writesRepo") is True and owner_active(installs, str(r.get("owner")), repo)
           for r in rows):
        TREE_SNAPSHOT = take_tree_snapshot(repo)


def cmd_run(args, repo: str) -> int:
    reg = load_registry()
    rows = {r["id"]: r for r in reg["engines"] if isinstance(r, dict) and "id" in r}
    installs, _ = read_installs()
    data, _ = read_answers(repo)
    action = args.action
    failures: list[str] = []

    if args.id != "all":
        if args.id not in rows or not ENGINE_ID_RE.match(args.id):
            say(f"unknown engine id: {args.id}")
            return 2
        refusal = foreign_row(rows[args.id])
        if refusal:
            say(refusal)
            return 2
        snapshot_tree([rows[args.id]], installs, repo)
        outcome, msg = run_engine(rows[args.id], action, repo, installs, data)
        say(msg)
        return 1 if outcome in ("failed", "question") else 0

    if OWNER:
        rows = {k: r for k, r in rows.items() if r.get("owner") == OWNER}
    snapshot_tree(rows.values(), installs, repo)
    ran: set[str] = set()

    # all: update every installed row (update only), then install what is missing
    if action == "update":
        for row in rows.values():
            if engine_state(row, repo, installs, data)["state"] == "installed":
                ran.add(row["id"])
                outcome, msg = run_engine(row, "update", repo, installs, data)
                say(msg)
                if outcome in ("failed", "question"):
                    failures.append(msg)
    installs, _ = read_installs()
    for row in rows.values():
        if row["id"] in ran:  # a drifted row that just had its update is not tried a second time
            continue
        st = engine_state(row, repo, installs, data)
        if st["wantsInstall"]:
            if row.get("kind") != "manual-cli":
                say(f"{row['id']}: installing")
            outcome, msg = run_engine(row, "install", repo, installs, data)
            say(msg)
            if outcome in ("failed", "question"):
                failures.append(msg)
        elif st["state"] == "installed" and action == "install":
            outcome, msg = run_engine(row, "install", repo, installs, data)  # still checks its marketplace
            say(msg)
            if outcome == "failed":
                failures.append(msg)
    if not OWNER and not write_run_version(repo, reg):
        failures.append("answers file not updated")
    if failures:
        say("")
        say(f"{len(failures)} step(s) failed. Retry each with the command shown:")
        for f in failures:
            say(f"  {f}")
        return 1
    return 0


def cmd_answer(args, repo: str) -> int:
    reg = load_registry()
    rows = {r["id"]: r for r in reg["engines"] if isinstance(r, dict) and "id" in r}
    if args.id not in rows:
        say(f"unknown engine id: {args.id}")
        return 2
    refusal = foreign_row(rows[args.id])
    if refusal:
        say(refusal)
        return 2
    if rows[args.id].get("default"):
        say(f"{args.id} is a default engine and is not asked about")
        return 2
    data, malformed = read_answers(repo)
    if malformed:
        say(f"cannot save the answer: {answers_problem(repo) or ANSWERS_FILE + ' is not valid JSON. Fix or delete it, then retry'}")
        return 1
    answers = data.get("answers") if isinstance(data.get("answers"), dict) else {}
    answers[args.id] = {"answer": args.value, "registryVersion": reg.get("version")}
    data["answers"] = answers
    try:
        changed = write_answers(repo, data)
    except AnswersError as exc:
        say(f"cannot save the answer: {exc}")
        return 1
    say(f"{args.id}: {args.value}" + ("" if changed else " (unchanged)"))
    return 0


def cmd_prereqs(args, repo: str) -> int:
    reg = load_registry()
    rows, problems = prereq_list(reg)
    if args.json:
        say(json.dumps({"platform": sys.platform, "prerequisites": rows, "problems": problems}, indent=2))
        return 0
    for row in rows:
        say(f"{row['id']}: {row['state']}")
        if row["state"] != "missing":
            continue
        if row.get("probe"):
            say(f"  probe: {row['probe']}")
        if row["installLine"]:
            say(f"  install: {row['installLine']}")
        elif row["docs"]:
            say(f"  docs: {row['docs']}")
        for line in row["manual"]:
            say(f"  {line}")
    for line in problems:
        say(line)
    return 0


def cmd_prereq_install(args, repo: str) -> int:
    """Install one prerequisite with this platform's package manager. The one machine-wide write here."""
    reg = load_registry()
    rows, problems = prereq_list(reg)
    for line in problems:
        say(line)
    found = next((r for r in rows if r["id"] == args.id), None)
    if found is None:
        say(f"unknown prerequisite id: {args.id}. Known ids: " + (", ".join(r["id"] for r in rows) or "none"))
        return 2
    if found["state"] == "present":
        say(f"{args.id}: already installed")
        return 0
    row = next(r for r in reg["prerequisites"] if isinstance(r, dict) and r.get("id") == args.id)
    argv = platform_argv(row, [])
    if not argv:
        if found["docs"]:
            say(f"{args.id}: {found['docs']}")
        for line in found["manual"]:
            say(f"  {line}")
        say(f"{args.id}: pro-dev does not install this one on {sys.platform}; install it by hand, then retry.")
        return 2
    gap = tool_missing(argv)
    if gap:
        say(f"{args.id}: {gap}")
        if found["docs"]:
            say(f"{args.id}: {found['docs']}")
        return 2
    say(f"{args.id}: running {' '.join(argv)}")
    ok, detail = run_argv(argv, repo)
    if not ok:
        say(f"{args.id}: install failed ({detail}). Retry: {self_line('prereq-install ' + args.id)}")
        return 1
    after, _ = prereq_list(reg)
    now = next((r for r in after if r["id"] == args.id), None)
    verified = now is not None and now["state"] == "present"
    if verified:
        say(f"{args.id}: installed and it verifies")
    else:
        say(f"{args.id}: installed but it does not verify yet"
            + (f" ({now['probe']})" if now and now.get("probe") else ""))
    say(f"{args.id}: a tool installed just now is usually not on this session's PATH yet. The PATH is read when a "
        f"process starts, so /reload-plugins does not help; open a new terminal and start Claude Code again before "
        f"the engine installs are retried.")
    if not verified:
        for line in found["manual"]:
            say(f"  {line}")
    return 0 if verified else 1


def cmd_profiles(args, repo: str) -> int:
    reg = load_registry()
    installs, _ = read_installs()
    profiles, asked, problems = profile_list(reg, repo, installs)
    if args.json:
        say(json.dumps({"profiles": profiles, "alwaysAsk": asked, "problems": problems}, indent=2))
        return 0
    for p in profiles:
        say(p["id"] + (" (default)" if p["default"] else ""))
        say(f"  {p['label']}")
        if p["what"]:
            say(f"  {p['what']}")
        if p["ask"]:
            say("  asks about every optional engine, one at a time")
        else:
            say("  on: " + (", ".join(p["on"]) or "none"))
            say("  off: " + (", ".join(p["off"]) or "none"))
    say("always asked: " + (", ".join(asked) or "none"))
    for line in problems:
        say(line)
    return 0


def profile_named_ids(reg: dict) -> set[str]:
    """Every engine id that some profile's yes list names."""
    rows = reg.get("profiles")
    return {e for r in rows if isinstance(r, dict) and isinstance(r.get("yes"), list)
            for e in r["yes"] if isinstance(e, str)} if isinstance(rows, list) else set()


def cmd_profile(args, repo: str) -> int:
    """Save one profile and the answers it implies. Writes the answers file and nothing else."""
    reg = load_registry()
    installs, _ = read_installs()
    profiles, asked, problems = profile_list(reg, repo, installs)
    for line in problems:
        say(line)
    found = next((p for p in profiles if p["id"] == args.id), None)
    if found is None:
        say(f"unknown profile id: {args.id}. Known ids: " + (", ".join(p["id"] for p in profiles) or "none"))
        return 2
    data, malformed = read_answers(repo)
    if malformed:
        say(f"cannot save the profile: {answers_problem(repo) or ANSWERS_FILE + ' is not valid JSON. Fix or delete it, then retry'}")
        return 1
    saved = data.get("profile")
    if isinstance(saved, str) and saved != args.id and not args.force:
        say(f"this repo already records the {saved} profile; nothing changed. Run it again with --force to replace it.")
        return 2
    answers = data.get("answers") if isinstance(data.get("answers"), dict) else {}
    written: list[tuple[str, str, bool]] = []
    if not found["ask"]:  # an ask profile saves no answers: every row is asked one at a time
        for eid in optional_ids(reg, repo, installs):
            if eid in asked:
                continue  # an alwaysAsk row keeps its own answer, which a profile never sets or clears
            if eid not in found["on"] and eid not in profile_named_ids(reg):
                continue  # no profile names it, so the owner's own install still asks
            value = "yes" if eid in found["on"] else "no"
            before = answers.get(eid)
            written.append((eid, value, isinstance(before, dict) and before.get("answer") == value))
            answers[eid] = {"answer": value, "registryVersion": reg.get("version")}
        if written:
            data["answers"] = answers
    data["profile"] = args.id
    try:
        write_answers(repo, data)
    except AnswersError as exc:
        say(f"cannot save the profile: {exc}")
        return 1
    for eid, value, unchanged in written:
        say(f"{eid}: {value}" + (" (unchanged)" if unchanged else ""))
    say(f"profile: {args.id}, {len(written)} answer(s) written. "
        f"Still asked one at a time: {', '.join(asked) or 'none'}")
    return 0


def cmd_surface(args, repo: str) -> int:
    reg = load_registry()
    row = next((r for r in reg["engines"] if isinstance(r, dict) and r.get("id") == args.id), None)
    if row is None or row_plugin(row) is None:
        say(f"{args.id}: not a claude-plugin row")
        return 2
    installs, _ = read_installs()
    surface, reason = row_surface(row, repo, installs, True)
    if surface is None:
        say(f"{args.id}: surface unknown ({reason})")
        return 1
    say(json.dumps(surface, indent=2, sort_keys=True))
    return 0


def argv_scope(argv) -> str | None:
    """The value after --scope in a registry argv, or None."""
    if isinstance(argv, list) and "--scope" in argv:
        i = argv.index("--scope")
        return argv[i + 1] if i + 1 < len(argv) else None
    return None


def valid_plugin_id(pid) -> bool:
    return isinstance(pid, str) and bool(PLUGIN_ID_RE.match(pid)) and pid.endswith("@" + MARKETPLACE)


def valid_pending_id(pid) -> bool:
    """name@marketplace for any marketplace: engine plugins such as egm@egm are pending too."""
    if not isinstance(pid, str) or pid.count("@") != 1:
        return False
    name, mk = pid.split("@")
    return bool(NAME_RE.fullmatch(name)) and bool(NAME_RE.fullmatch(mk))


def install_cwd(entry: dict, repo: str) -> str | None:
    if entry.get("scope") == "user":
        return repo
    pp = entry.get("projectPath")
    if isinstance(pp, str) and os.path.isdir(pp):
        return pp
    return None


def cmd_plugins_update(args, repo: str) -> int:
    failures: list[str] = []
    ok, detail = run_argv(["claude", "plugin", "marketplace", "update", MARKETPLACE], repo)
    say("marketplace refresh: ok" if ok else f"marketplace refresh failed ({detail}). Retry: claude plugin marketplace update {MARKETPLACE}")
    if not ok:
        failures.append("marketplace refresh")
    installs, _ = read_installs()
    targets = [i for i in pro_dev_installs(installs) if covers_repo(i, repo) and valid_plugin_id(i["id"])
               and i.get("scope") in SCOPES]
    before = {(i["id"], i.get("scope"), i.get("projectPath")): i.get("version") for i in targets}
    for i in targets:
        cwd = install_cwd(i, repo)
        if cwd is None:
            say(f"{i['id']} {i['scope']}: project folder is missing, skipped (see stale)")
            continue
        ok, detail = run_argv(["claude", "plugin", "update", i["id"], "--scope", i["scope"]], cwd)
        if not ok:
            failures.append(i["id"])
            say(f"{i['id']} {i['scope']}: update failed ({detail}). Retry from {cwd}: claude plugin update {i['id']} --scope {i['scope']}")
    after_installs, _ = read_installs()
    after = {(i["id"], i.get("scope"), i.get("projectPath")): i.get("version") for i in pro_dev_installs(after_installs)}
    changed = []
    for key, old in before.items():
        new = after.get(key, old)
        note = "unchanged" if new == old else f"{old} -> {new}"
        say(f"{key[0]} {key[1]}: {note}")
        if new != old:
            path = next((i.get("installPath") for i in after_installs
                         if (i.get("id"), i.get("scope"), i.get("projectPath")) == key), None)
            changed.append({"pid": key[0], "action": "update", "version": new, "installPath": path})
    if changed:
        finish_batch(repo, changed, getattr(args, "no_finish", False))
    else:
        say("no plugin changed; nothing to reload")
    if failures:
        say(f"{len(failures)} step(s) failed.")
        return 1
    return 0


def cmd_swap_starter(args, repo: str) -> int:
    installs, _ = read_installs()
    shims = [i for i in pro_dev_installs(installs) if i["id"] == f"pro-starter@{MARKETPLACE}" and covers_repo(i, repo)
             and i.get("scope") in SCOPES]
    if not shims:
        say("pro-starter is not installed for this repo, nothing to swap")
        return 0
    failed = False
    swapped: list[dict] = []
    for s in shims:
        if s.get("enabled") is False:
            say(f"pro-starter {s['scope']}: disabled, skipped")
            continue
        cwd = install_cwd(s, repo)
        if cwd is None:
            say(f"pro-starter {s['scope']}: project folder is missing, skipped")
            continue
        scope = s["scope"]
        steps = []
        for dep in STARTER_DEPS:
            has = any(i.get("id") == f"{dep}@{MARKETPLACE}" and i.get("scope") == scope
                      and i.get("enabled") is not False and i.get("projectPath") == s.get("projectPath") for i in installs)
            if has:
                steps.append(["claude", "plugin", "install", f"{dep}@{MARKETPLACE}", "--scope", scope])
        steps.append(["claude", "plugin", "install", f"pro-dev-starter@{MARKETPLACE}", "--scope", scope])
        steps.append(["claude", "plugin", "uninstall", f"pro-starter@{MARKETPLACE}", "--scope", scope])
        for argv in steps:
            ok, detail = run_argv(argv, cwd)
            if not ok:
                say(f"{' '.join(argv)} failed ({detail}). Stopped; pro-starter is left in place for this scope.")
                failed = True
                break
            say(f"ok: {' '.join(argv)}")
            if argv[2] == "install":
                swapped.append({"pid": argv[3], "action": "install", "version": None, "installPath": None})
    if swapped:
        finish_batch(repo, swapped)
    return 1 if failed else 0


def skip_unreachable(pp: str) -> bool:
    """True for a path on an unmounted /Volumes drive or under an unreadable ancestor."""
    parts = pp.split("/")
    if pp.startswith("/Volumes/") and len(parts) > 3 and parts[2]:
        mount = "/Volumes/" + parts[2]
        # /Volumes/<boot disk> is a symlink to /, which counts as present
        if not (os.path.ismount(mount) or (os.path.islink(mount) and os.path.realpath(mount) == "/")):
            return True
    cur = pp
    while not os.path.exists(cur):
        parent = os.path.dirname(cur)
        if parent == cur:
            break
        cur = parent
    return not os.access(cur, os.R_OK)


def find_stale() -> tuple[list[dict], dict | None, str | None]:
    """Return (stale entries, parsed file or None, problem or None)."""
    path = installed_plugins_path()
    try:
        with open(path, "r", encoding="utf-8") as fh:
            data = json.load(fh)
    except FileNotFoundError:
        return [], None, None
    except (OSError, ValueError):
        return [], None, "installed_plugins.json is not valid JSON"
    if (not isinstance(data, dict) or data.get("version") != 2 or not isinstance(data.get("plugins"), dict)
            or any(not isinstance(v, list) or any(not isinstance(e, dict) for e in v)
                   for v in data["plugins"].values())):
        return [], None, "installed_plugins.json has a shape this script does not know"
    stale = []
    for pid, items in data["plugins"].items():
        if not pid.endswith("@" + MARKETPLACE):
            continue
        for e in items:
            pp = e.get("projectPath")
            if isinstance(pp, str) and pp and not os.path.isdir(pp) and not skip_unreachable(pp):
                stale.append({"id": pid, "scope": e.get("scope"), "projectPath": pp})
    return stale, data, None


def cmd_stale(args, repo: str) -> int:
    stale, data, problem = find_stale()
    if problem:
        say(f"{problem}. Nothing changed.")
        return 1
    if not stale:
        say("no stale installs (entries on unmounted drives are skipped)")
        return 0
    for s in stale:
        say(f"stale: {s['id']} {s['scope']} {s['projectPath']}")
    if not args.remove:
        say(f"{len(stale)} stale install(s). Run stale --remove to clean them. Entries on unmounted drives are skipped.")
        return 0
    path = installed_plugins_path()
    stamp = datetime.datetime.now().strftime("%Y%m%d-%H%M%S")
    backup = f"{path}.bak-{stamp}"
    try:
        shutil.copy2(path, backup)
        gone = {(s["id"], s["scope"], s["projectPath"]) for s in stale}
        for pid in list(data["plugins"].keys()):
            kept = [e for e in data["plugins"][pid] if (pid, e.get("scope"), e.get("projectPath")) not in gone]
            if kept:
                data["plugins"][pid] = kept
            else:
                del data["plugins"][pid]
        fd, tmp = tempfile.mkstemp(dir=os.path.dirname(path), prefix=".installed_plugins.")
        with os.fdopen(fd, "w", encoding="utf-8") as fh:
            json.dump(data, fh, indent=2)
            fh.write("\n")
        os.replace(tmp, path)
    except OSError as exc:
        say(f"could not edit installed_plugins.json ({exc}). Backup, if written: {backup}")
        return 1
    say(f"removed {len(stale)} stale install(s). Backup: {backup}")
    return 0


# --- one plugin at a time: state, plan, install, update and activation ---------------------
#
# A request such as "help with this SQL query" can end in `plugins install pro-database` and a
# later "update the plugins in this project" in `plugins update project`. These paths touch only
# the plugin named and only installs that apply to this project: user scope, or a project or
# local entry whose projectPath is this repo (or the checkout this worktree belongs to). They
# never run engine setup, a profile, the loop setup or a starter swap, never enable a disabled
# install, never uninstall, never touch another project's entry and never write into a plugin's
# files. The one question the person answers is the plan this script prints.

STALE_DAYS = 7
PENDING_TTL = 24 * 3600
NAME_RE = re.compile(r"^[a-z0-9][a-z0-9-]{0,63}$")
TASK_CAP = 160
HOST = None  # claude or codex, set once in main
AUTH_HINTS = ("authentication", "permission denied", "could not read", "repository not found", "403", "401",
              "denied", "credential", "not authorized", "unauthorized", "auth failed")


def host_name() -> str:
    if HOST in ("claude", "codex"):
        return HOST
    h = (os.environ.get("PRO_DEV_HOST") or "").strip().lower()
    if h in ("claude", "codex"):
        return h
    if os.environ.get("CLAUDE_PLUGIN_ROOT") or os.environ.get("CLAUDECODE") or os.environ.get("CLAUDE_PROJECT_DIR"):
        return "claude"
    if os.sep + ".codex" + os.sep in os.path.abspath(__file__):
        return "codex"
    return "claude"  # Codex callers pass --host codex: a CODEX_ variable alone proves nothing


def parse_time(text) -> float | None:
    if not isinstance(text, str):
        return None
    try:
        return datetime.datetime.fromisoformat(text.strip().replace("Z", "+00:00")).timestamp()
    except ValueError:
        return None


def read_json_file(path: str):
    try:
        with open(path, "r", encoding="utf-8") as fh:
            return json.load(fh)
    except (OSError, ValueError):
        return None


def codex_home() -> str:
    return os.environ.get("CODEX_HOME") or os.path.join(os.path.expanduser("~"), ".codex")


def codex_marketplace_base() -> str | None:
    """The marketplace folder Codex reads, from config.toml (a local source) or the usual clone."""
    try:
        with open(os.path.join(codex_home(), "config.toml"), "r", encoding="utf-8") as fh:
            lines = fh.read().splitlines()
    except OSError:
        lines = []
    inside = False
    for line in lines:
        t = line.strip()
        if t.startswith("["):
            inside = t == f"[marketplaces.{MARKETPLACE}]" or t == f'[marketplaces."{MARKETPLACE}"]'
        elif inside and t.startswith("source") and "=" in t and not t.startswith("source_type"):
            val = t.split("=", 1)[1].strip().strip('"')
            if val and os.path.isdir(val):
                return val
    for cand in (os.path.join(codex_home(), "marketplaces", MARKETPLACE),):
        if os.path.isdir(cand):
            return cand
    return None


def dir_age_days(path: str) -> float | None:
    stamps = []
    for rel in (".git/FETCH_HEAD", ".git/HEAD"):
        try:
            stamps.append(os.path.getmtime(os.path.join(path, rel)))
        except OSError:
            pass
    return round((datetime.datetime.now().timestamp() - max(stamps)) / 86400, 1) if stamps else None


def catalog_info(commit: bool = False) -> dict:
    """What this machine last fetched of the marketplace. No network. `stale` is true when the
    checkout is older than STALE_DAYS or its age cannot be read."""
    out = {"found": False, "location": None, "lastUpdated": None, "ageDays": None, "stale": True, "ageUnknown": False,
           "refreshable": True,
           "commit": None, "version": None, "plugins": {}, "problem": None, "host": host_name()}
    manifest_rel = (".agents", "plugins", "marketplace.json") if host_name() == "codex" else (".claude-plugin", "marketplace.json")
    if host_name() == "codex":
        loc = codex_marketplace_base()
        updated = None
    else:
        known, why = read_known_marketplaces()
        entry = known.get(MARKETPLACE) if isinstance(known, dict) else None
        loc = entry.get("installLocation") if isinstance(entry, dict) else None
        updated = entry.get("lastUpdated") if isinstance(entry, dict) else None
        if known is None:
            out["problem"] = why
        elif entry is None:
            out["problem"] = f"the {MARKETPLACE} marketplace is not registered"
    if not isinstance(loc, str) or not os.path.isdir(loc):
        out["problem"] = out["problem"] or f"the {MARKETPLACE} catalog checkout was not found"
        return out
    mp = read_json_file(os.path.join(loc, *manifest_rel))
    if not isinstance(mp, dict) or not isinstance(mp.get("plugins"), list):
        out["problem"] = "the catalog checkout has no readable marketplace.json"
        out["location"] = loc
        return out
    out["found"], out["location"] = True, loc
    meta = mp.get("metadata")
    out["version"] = meta.get("version") if isinstance(meta, dict) else None
    for p in mp["plugins"]:
        if isinstance(p, dict) and isinstance(p.get("name"), str):
            out["plugins"][p["name"]] = {"version": p.get("version"), "source": p.get("source")}
    ts = parse_time(updated)
    age = round((datetime.datetime.now().timestamp() - ts) / 86400, 1) if ts else dir_age_days(loc)
    out["lastUpdated"], out["ageDays"] = updated if ts else None, age
    out["stale"] = age is None or age > STALE_DAYS
    out["ageUnknown"] = age is None
    # `codex plugin marketplace upgrade` works for a Git source only; a plain local folder has nothing to pull
    out["refreshable"] = host_name() != "codex" or os.path.exists(os.path.join(loc, ".git"))
    if commit:
        ok, sha = git_out(["-C", loc, "rev-parse", "HEAD"], loc)
        out["commit"] = sha[:12] if ok and sha else None
    return out


def project_roots(repo: str) -> list[str]:
    """Every folder a project or local install of this project may be recorded under: the main checkout
    of a linked worktree, the git toplevel and the launch directory when it sits inside the toplevel
    (Claude Code may record projectPath and project settings for a monorepo subfolder). An independent
    repo nested in another one has its own toplevel and never counts the outer one."""
    roots: list[str] = []
    ok, common = git_out(["rev-parse", "--path-format=absolute", "--git-common-dir"], repo)
    if ok and common and os.path.basename(common.rstrip("/\\")) == ".git":
        roots.append(os.path.realpath(os.path.dirname(common.rstrip("/\\"))))
    roots.append(os.path.realpath(repo))
    try:
        cwd = os.path.realpath(os.getcwd())
        if cwd != roots[-1] and os.path.commonpath([cwd, roots[-1]]) == roots[-1]:
            ok_top, top = git_out(["rev-parse", "--show-toplevel"], cwd)
            if ok_top and os.path.realpath(top) == roots[-1]:  # not an independent repo nested in this one
                roots.append(cwd)
    except (OSError, ValueError):
        pass
    return list(dict.fromkeys(roots))


def applies_here(entry: dict, roots: list[str]) -> bool:
    """User scope always; a project or local entry only for this project's own root. A managed
    entry or one in another folder, nested ones included, is not this project's to change."""
    if entry.get("scope") == "user":
        return True
    pp = entry.get("projectPath")
    return entry.get("scope") in ("project", "local") and isinstance(pp, str) and bool(pp) \
        and os.path.realpath(pp) in roots


def settings_flag(pid: str, roots: list[str]) -> bool | None:
    """enabledPlugins in user settings, then project and local settings of every root (main checkout,
    toplevel, launch folder, in that order); the later file wins. None when no file says."""
    paths = [os.path.join(_cm.claude_home(), "settings.json")]
    for r in roots:
        paths += [os.path.join(r, ".claude", "settings.json")]
    for r in roots:
        paths += [os.path.join(r, ".claude", "settings.local.json")]
    flag = None
    for path in paths:
        data, _ok = _cm.read_user_json(path, 4 * _cm.MAX_BYTES)
        ep = data.get("enabledPlugins") if isinstance(data, dict) else None
        if isinstance(ep, dict) and isinstance(ep.get(pid), bool):
            flag = ep[pid]
    return flag


def codex_installs() -> list[dict]:
    """Plugins of this marketplace in ~/.codex/config.toml; the version is the newest folder of the cache."""
    try:
        with open(os.path.join(codex_home(), "config.toml"), "r", encoding="utf-8") as fh:
            lines = fh.read().splitlines()
    except OSError:
        return []
    found: dict[str, bool] = {}
    cur = None
    head = re.compile(r'^\[plugins\."?([A-Za-z0-9][A-Za-z0-9._-]*)@' + re.escape(MARKETPLACE) + r'"?\]$')
    for line in lines:
        t = line.strip()
        m = head.match(t)
        if m:
            cur = m.group(1)
            found[cur] = True
        elif t.startswith("["):
            cur = None
        elif cur and re.match(r"^enabled\s*=\s*false\b", t):
            found[cur] = False
    out = []
    for name, enabled in found.items():
        base = os.path.join(codex_home(), "plugins", "cache", MARKETPLACE, name)
        versions = []
        try:
            versions = sorted((os.path.getmtime(os.path.join(base, d)), d) for d in os.listdir(base)
                              if os.path.isdir(os.path.join(base, d)))
        except OSError:
            pass
        out.append({"id": f"{name}@{MARKETPLACE}", "scope": "user", "version": versions[-1][1] if versions else None,
                    "projectPath": None, "installPath": os.path.join(base, versions[-1][1]) if versions else None,
                    "enabled": enabled})
    return out


def host_installs() -> list[dict]:
    return codex_installs() if host_name() == "codex" else read_installs()[0]


# --- the private state folder: pending activations and the confirmed task -----------------

def state_dir() -> str | None:
    """The private folder shared with the discovery hook: a real folder, ours, no group or world access."""
    return _cm.state_dir()


def repo_key(repo: str) -> str:
    return hashlib.sha1(repo.encode("utf-8", "replace")).hexdigest()[:16]


def save_state(name: str, repo: str, data: dict) -> bool:
    sd = state_dir()
    if not sd:
        return False
    path = os.path.join(sd, f"{name}-{repo_key(repo)}.json")
    tmp = None
    try:
        fd, tmp = tempfile.mkstemp(dir=sd, prefix=".tmp-")
        with os.fdopen(fd, "w", encoding="utf-8") as fh:
            json.dump(data, fh)
        os.replace(tmp, path)
        return True
    except (OSError, ValueError):
        if tmp:
            try:
                os.unlink(tmp)
            except OSError:
                pass
        return False


def load_state(name: str, repo: str) -> dict:
    sd = state_dir()
    data = read_json_file(os.path.join(sd, f"{name}-{repo_key(repo)}.json")) if sd else None
    return data if isinstance(data, dict) else {}


def read_pending(repo: str) -> dict:
    """{plugin id: {action, version, ts, restart, host}} for installs and updates made by this script
    that the session has not been shown to load. Entries expire after a day."""
    now = datetime.datetime.now().timestamp()
    raw = load_state("activation", repo).get("pending")
    out = {}
    for pid, e in (raw.items() if isinstance(raw, dict) else []):
        if not (valid_pending_id(pid) and isinstance(e, dict) and isinstance(e.get("ts"), (int, float))):
            continue
        if now - e["ts"] <= PENDING_TTL:
            out[pid] = e
    return out


def write_pending(repo: str, pending: dict) -> bool:
    return save_state("activation", repo, {"pending": pending})


def record_pending(repo: str, pid: str, action: str, version, restart: bool) -> None:
    pend = read_pending(repo)
    pend[pid] = {"action": action, "version": version if isinstance(version, str) else None,
                 "ts": datetime.datetime.now().timestamp(), "restart": bool(restart), "host": host_name()}
    write_pending(repo, pend)


def clean_task(text) -> str:
    """One plain line the person confirmed: no control characters, backticks or quotes, capped."""
    if not isinstance(text, str):
        return ""
    t = re.sub(r"[\x00-\x1f\x7f`\"  ]", " ", text)
    return re.sub(r"\s+", " ", t).strip()[:TASK_CAP]


def continuation_line(repo: str) -> str | None:
    saved = load_state("task", repo)
    task = saved.get("summary")
    ts = saved.get("ts")
    if not isinstance(ts, (int, float)) or datetime.datetime.now().timestamp() - ts > PENDING_TTL:
        return None  # the same day-long life as a pending entry
    return f"Continue: {task}" if isinstance(task, str) and task else None


def declares_monitor(install_path) -> bool:
    """A background monitor loads only at session start; /reload-plugins does not start it."""
    if not isinstance(install_path, str) or not install_path:
        return False
    if os.path.isfile(os.path.join(install_path, "monitors", "monitors.json")):
        return True
    man = read_json_file(os.path.join(install_path, ".claude-plugin", "plugin.json"))
    if not isinstance(man, dict):
        return False
    exp = man.get("experimental")
    return "monitors" in man or (isinstance(exp, dict) and "monitors" in exp)


def activation_lines(changed: list[tuple[str, bool]], repo: str) -> list[str]:
    """The one instruction for a batch of installs and updates. `changed` is (plugin id, needs restart).
    Claude Code: /reload-plugins, which the person types; a new session only when a plugin declares a
    background monitor. Codex: a new session. Nothing here claims the reload happened."""
    names = sorted({name_of(pid) for pid, _ in changed})
    if not names:
        return []
    label = ", ".join(names)
    if host_name() == "codex":
        lines = [f"restart needed: {label} loads only in a new Codex session. Plugin hooks in it run after you review "
                 f"and trust them in /hooks; this script never changes trust."]
        cont = continuation_line(repo)
        lines.append(f"In the new session paste: {cont}" if cont else "In the new session, say what you were doing.")
        return lines
    if any(r for _, r in changed):
        mon = ", ".join(sorted({name_of(pid) for pid, r in changed if r}))
        return [f"restart needed: start a new Claude Code session to load {label}. {mon} declares a background "
                f"monitor, which loads only at session start; a new session loads the rest too.",
                "Until then these are not active."]
    lines = [f"pending reload: type /reload-plugins to load {label}. I cannot run it for you and none of it is "
             f"active until you do."]
    if continuation_line(repo):  # a maintenance run has no request to keep
        lines.append("Your request stays pending; on your next message I check that the skills appear and continue "
                     "without asking again.")
    return lines


def finish_batch(repo: str, changed: list[dict], quiet: bool = False) -> None:
    """Record what changed and print the single activation instruction. Entries are dicts with
    pid, action, version and installPath."""
    out = []
    for c in changed:
        restart = host_name() == "codex" or declares_monitor(c.get("installPath"))
        record_pending(repo, c["pid"], c["action"], c.get("version"), restart)
        out.append((c["pid"], restart))
    if quiet:  # the caller prints the one instruction itself, once, with `pending`
        say("recorded as pending; the one activation instruction comes from `pending`")
        return
    for line in activation_lines(out, repo):
        say(line)


def activation_state(pid: str, live: list[dict], repo: str, seen: set[str]) -> tuple[str, str]:
    """One of active-now, pending-reload, restart-needed, unverified (or not-installed, disabled)."""
    name = name_of(pid)
    if not live:
        return "not-installed", "no install of it applies to this project"
    pend = read_pending(repo).get(pid)
    if pend:
        if pend.get("restart"):
            return "restart-needed", "installed or updated here; it loads only in a new session"
        if name in seen and pend.get("action") == "install":
            return "active-now", "host evidence: its skills are listed in this session"
        return "pending-reload", f"{pend.get('action')} done here; not active until /reload-plugins"
    root = os.environ.get("CLAUDE_PLUGIN_ROOT")
    if name == "pro-core" and root and any(os.path.realpath(root) == os.path.realpath(str(i.get("installPath") or ""))
                                           for i in live):
        return "active-now", "host evidence: this command runs from its installed folder"
    if name in seen:
        return "active-now", "host evidence: its skills are listed in this session"
    return "unverified", "installed and enabled on disk; nothing shows whether this session loaded it"


def plugin_state(name: str, repo: str, roots: list[str], installs: list[dict], cat: dict, seen: set[str]) -> dict:
    pid = f"{name}@{MARKETPLACE}"
    entries = []
    for i in installs:
        if i.get("id") != pid:
            continue
        here = applies_here(i, roots)
        flag = settings_flag(pid, roots) if here else None
        on = i.get("enabled") is not False and flag is not False
        latest = (cat["plugins"].get(name) or {}).get("version") if cat["found"] else None
        entries.append({"scope": i.get("scope"), "version": i.get("version"), "projectPath": i.get("projectPath"),
                        "installPath": i.get("installPath"), "enabled": on, "appliesHere": here,
                        "lags": bool(here and latest and i.get("version") != latest)})
    here_entries = [e for e in entries if e["appliesHere"]]
    live = [e for e in here_entries if e["enabled"]]
    act, why = activation_state(pid, live, repo, seen)
    if here_entries and not live:
        act, why = "disabled", "installed but disabled here; it is never re-enabled for you"
    cat_ver = (cat["plugins"].get(name) or {}).get("version") if cat["found"] else None
    return {"plugin": name, "id": pid, "catalogVersion": cat_ver, "inCatalog": name in cat["plugins"],
            "installs": entries, "elsewhere": sum(1 for e in entries if not e["appliesHere"]),
            "activation": act, "activationWhy": why,
            "session": "active" if act == "active-now" else "unknown"}


def age_text(cat: dict) -> str:
    age = cat["ageDays"]
    if age is None:
        return "an unknown number of days"
    return "less than a day" if age < 1 else (f"{age:g} day" if age == 1 else f"{age:g} days")


def catalog_line(cat: dict) -> str:
    if not cat["found"]:
        return f"catalog: not found ({cat['problem']}); latest versions are unknown"
    age = cat["ageDays"]
    when = "an unknown time ago" if age is None else ("today" if age < 1 else f"{age_text(cat)} ago")
    commit = f", commit {cat['commit']}" if cat.get("commit") else ""
    if cat.get("ageUnknown"):
        tail = (" - age UNKNOWN (no fetch time is recorded"
                + ("; a local source with no git history" if not cat.get("refreshable", True) else "")
                + "): the latest version may be newer than shown")
    else:
        tail = (f" - STALE (older than {STALE_DAYS} days): the latest version may be newer than shown"
                if cat["stale"] else "")
    ver = f" {cat['version']}" if cat.get("version") else ""
    return f"catalog: {MARKETPLACE}{ver}, fetched {when}{commit}{tail}"


def parse_target(text: str) -> tuple[str | None, str]:
    """(plugin name or None, problem). `project` is handled by the callers and returns (None, "")."""
    t = (text or "").strip()
    if t == "project":
        return None, ""
    name, _, mk = t.partition("@")
    if mk and mk != MARKETPLACE:
        return None, f"only plugins of the {MARKETPLACE} marketplace can be a target, not {mk}"
    if not NAME_RE.match(name):
        return None, f"{text!r} is not a plugin name (lowercase letters, digits and hyphens) or `project`"
    return name, ""


def seen_set(args) -> set[str]:
    out: set[str] = set()
    for chunk in getattr(args, "seen", None) or []:
        out.update(x.strip() for x in chunk.split(",") if NAME_RE.match(x.strip()))
    return out


def cmd_state(args, repo: str) -> int:
    everything = args.target in (None, "all")
    name, problem = (None, "") if everything else parse_target(args.target)
    if problem:
        say(problem)
        return 2
    cat = catalog_info(commit=True)
    installs = host_installs()
    roots = project_roots(repo)
    seen = seen_set(args)
    if name:
        names = [name]
    else:
        names = sorted({name_of(i["id"]) for i in installs if i.get("id", "").endswith("@" + MARKETPLACE)
                        and applies_here(i, roots) and (everything or i.get("scope") != "user")})
    states = [plugin_state(n, repo, roots, installs, cat, seen) for n in names]
    pend = read_pending(repo)
    out = {"repo": repo, "host": host_name(), "catalog": {k: cat[k] for k in
           ("found", "version", "lastUpdated", "ageDays", "stale", "commit", "problem")},
           "plugins": states, "pending": sorted(pend), "task": continuation_line(repo)}
    if args.json:
        say(json.dumps(out, indent=2))
        return 0
    say(catalog_line(cat))
    if not states:
        say("no pro-dev plugin installs apply to this project" if not name else f"{name}: no install applies to this project")
    for st in states:
        say(f"{st['plugin']}:")
        latest = st["catalogVersion"] or ("not in the catalog" if cat["found"] else "unknown")
        say(f"  marketplace latest known: {latest}" + (" (snapshot is stale)" if cat["stale"] and cat["found"] else ""))
        mine = [e for e in st["installs"] if e["appliesHere"]]
        if not mine:
            say("  installed: none that applies to this project" + (f" ({st['elsewhere']} in other projects, left alone)" if st["elsewhere"] else ""))
        for e in mine:
            where = "user-wide" if e["scope"] == "user" else f"{e['scope']}, this project"
            flags = ("" if e["enabled"] else ", disabled") + (", behind the catalog" if e["lags"] else "")
            say(f"  installed: {e['version']} ({where}{flags})")
        say(f"  session: {st['session']}" + ("" if st["session"] == "active" else " (no host evidence)"))
        say(f"  activation: {st['activation']} - {st['activationWhy']}")
    return 0


def explain_failure(detail: str, retry: str) -> str:
    low = (detail or "").lower()
    if any(h in low for h in AUTH_HINTS):
        return (f"failed ({detail}). Nothing was changed. This looks like private-repo access: check `gh auth status` "
                f"or your git credentials, fix them yourself, then retry: {retry}")
    return f"failed ({detail}). Retry: {retry}"


def build_plan(action: str, target: str, repo: str, scope: str, refresh: bool) -> dict:
    """Steps for one plugin (or every project-scope plugin of this project). Nothing runs here."""
    cat = catalog_info(commit=True)
    installs = host_installs()
    roots = project_roots(repo)
    plan = {"action": action, "target": target, "host": host_name(), "catalog": cat, "steps": [], "notes": [],
            "left": ["disabled installs", "other projects", "engine pins and engine setup", "existing scopes",
                     "files inside plugins"], "problems": []}
    name, problem = parse_target(target)
    if problem:
        plan["problems"].append(problem)
        return plan
    if name is None:
        if action == "install":
            plan["problems"].append("`install project` is not a target; name one plugin")
            return plan
        names = sorted({name_of(i["id"]) for i in installs if i.get("id", "").endswith("@" + MARKETPLACE)
                        and i.get("scope") in ("project", "local") and applies_here(i, roots)})
        if not names:
            plan["notes"].append("no plugin of this marketplace is installed at project or local scope for this project")
    else:
        names = [name]
    codex = host_name() == "codex"
    for n in names:
        st = plugin_state(n, repo, roots, installs, cat, set())
        pid = st["id"]
        mine = [e for e in st["installs"] if e["appliesHere"]]
        live = [e for e in mine if e["enabled"]]
        if action == "install":
            if not st["inCatalog"] and cat["found"] and not cat["stale"]:
                plan["problems"].append(f"{n} is not in the {MARKETPLACE} catalog (fetched {age_text(cat)} ago, so this is current)")
                continue
            if not cat["found"]:
                plan["problems"].append(f"the {MARKETPLACE} marketplace is not available: {cat['problem']}. See the README bootstrap")
                continue
            if live:
                e = live[0]
                plan["notes"].append(f"{n} is already installed ({e['scope']} scope, {e['version']}); nothing to install"
                                     + (f". It is behind the catalog ({st['catalogVersion']}): update it instead" if e["lags"] else ""))
                continue
            if mine:
                plan["notes"].append(f"{n} is installed but disabled; it is left disabled. To turn it on yourself: claude plugin enable {pid}")
                continue
            if not st["inCatalog"]:
                plan["notes"].append(f"{n} is not in the catalog snapshot, which is {age_text(cat)} old; "
                                     f"the install refreshes the catalog first and fails with nothing changed if it still is not there")
            elif cat["stale"]:
                plan["notes"].append("the catalog snapshot is stale; the install refreshes it before the lookup")
            if codex:
                step = {"kind": "install", "pid": pid, "scope": "user", "argv": ["codex", "plugin", "add", pid], "cwd": repo,
                        "why": "Codex installs for the account; there is no project scope"}
            else:
                sc = scope if scope in SCOPES else "project"
                why = {"project": "this project only; adds an enabledPlugins entry to .claude/settings.json in this repo, which you can commit to share it",
                       "local": "this project only and only for you; recorded in .claude/settings.local.json",
                       "user": "user-wide: the plugin becomes available in every project on this machine"}[sc]
                step = {"kind": "install", "pid": pid, "scope": sc, "argv": ["claude", "plugin", "install", pid, "--scope", sc],
                        "cwd": repo, "why": why}
            plan["steps"].append(step)
            src = (cat["plugins"].get(n) or {}).get("source")
            man = read_json_file(os.path.join(cat["location"], src, ".claude-plugin", "plugin.json")) \
                if cat["found"] and isinstance(src, str) and src.startswith("./") else None
            deps = man.get("dependencies") if isinstance(man, dict) else None
            if isinstance(deps, list) and deps:
                plan["notes"].append("it also installs its declared dependencies at the same scope: "
                                     + ", ".join(str(d if isinstance(d, str) else (d or {}).get("name")) for d in deps))
            owned = [r.get("id") for r in load_registry()["engines"] if isinstance(r, dict) and r.get("owner") == n]
            if owned:
                plan["notes"].append(f"it owns engine rows ({', '.join(owned)}); this does not set them up. /{n}:install does, when you want that")
        else:
            if not mine:
                plan["notes"].append(f"{n} is not installed for this project; install it instead")
                continue
            if not live:
                plan["notes"].append(f"{n} is installed but disabled; it is left alone")
                continue
            if not st["inCatalog"] and cat["found"] and not cat["stale"]:
                plan["notes"].append(f"{n} is no longer in the catalog; it is left as it is")
                continue
            need_refresh = refresh or cat["stale"] or not cat["found"]
            todo = [e for e in live if e["lags"] or need_refresh]
            if not todo:
                plan["notes"].append(f"{n} is current ({live[0]['version']}, catalog {st['catalogVersion']}, fetched {age_text(cat)} ago); nothing to do")
                continue
            for e in todo:
                if codex:
                    continue
                cwd = install_cwd({"scope": e["scope"], "projectPath": e["projectPath"]}, repo)
                if cwd is None:
                    plan["notes"].append(f"{n} {e['scope']}: its project folder is missing; skipped")
                    continue
                impact = ("user-wide: every project on this machine gets the new version" if e["scope"] == "user"
                          else "this project only")
                plan["steps"].append({"kind": "update", "pid": pid, "scope": e["scope"], "projectPath": e["projectPath"],
                                      "argv": ["claude", "plugin", "update", pid, "--scope", e["scope"]], "cwd": cwd,
                                      "why": f"{e['version']} -> {st['catalogVersion'] or 'latest'}; {impact}"})
            if codex:
                plan["steps"].append({"kind": "update", "pid": pid, "scope": "user", "argv": ["codex", "plugin", "add", pid],
                                      "cwd": repo, "why": "unverified: the Codex docs do not say whether adding an installed plugin "
                                      "replaces it; the new version is used only in a new session"})
        # Both hosts: a refresh step goes first when the snapshot is stale or the person asked
    if action == "update" and plan["steps"]:
        if refresh or cat["stale"] or not cat["found"]:
            if codex and cat["found"] and not cat["refreshable"]:
                plan["notes"].append(f"the Codex marketplace is a local source ({cat['location']}) with no git history, so its age is unknown "
                                     f"and `codex plugin marketplace upgrade` cannot refresh it; refresh it yourself by updating that "
                                     f"folder to the newest checkout, then plan again")
            elif codex:
                plan["steps"].insert(0, {"kind": "refresh", "argv": ["codex", "plugin", "marketplace", "upgrade", MARKETPLACE],
                                         "cwd": repo, "why": "refreshes the Codex marketplace snapshot; only a Git source can be refreshed"})
            else:
                plan["steps"].insert(0, {"kind": "refresh", "argv": ["claude", "plugin", "marketplace", "update", MARKETPLACE],
                                         "cwd": repo, "why": "refreshes the catalog listing only; installed plugins stay as they are"})
    return plan


def print_plan(plan: dict, after: bool = True) -> None:
    say(f"plan: {plan['action']} {plan['target']} ({plan['host']})")
    say(catalog_line(plan["catalog"]))
    for p in plan["problems"]:
        say(f"problem: {p}")
    for n in plan["notes"]:
        say(f"note: {n}")
    if plan["steps"]:
        say("proposed:")
        for s in plan["steps"]:
            say(f"  {' '.join(s['argv'])}  [{s['why']}]")
        say("left alone: " + ", ".join(plan["left"]))
        if after:
            say("after: " + ("start a new Codex session" if plan["host"] == "codex" else "one /reload-plugins from you"))
    elif not plan["problems"]:
        say("nothing to change")


def cmd_plan(args, repo: str) -> int:
    plan = build_plan(args.action, args.target, repo, args.scope, args.refresh)
    if args.json:
        say(json.dumps({k: (plan[k] if k != "catalog" else {x: plan["catalog"][x] for x in
                            ("found", "version", "lastUpdated", "ageDays", "stale", "commit", "problem")}) for k in plan}, indent=2))
    else:
        print_plan(plan)
    return 2 if plan["problems"] else 0


def cmd_plugin_target(args, repo: str) -> int:
    """`plugins install <target>` and `plugins update <target>`: run the plan, change only what it lists."""
    if args.what == "swap-starter":
        say("swap-starter takes no target")
        return 2
    plan = build_plan(args.what, args.target, repo, args.scope, args.refresh)
    print_plan(plan, after=False)
    if plan["problems"]:
        return 2
    if not plan["steps"]:
        return 0  # nothing will change, so there is nothing to continue after
    if args.task:
        task = clean_task(args.task)
        if task:
            save_state("task", repo, {"summary": task, "ts": datetime.datetime.now().timestamp(), "host": host_name()})
    before = {(i["id"], i.get("scope"), i.get("projectPath")): i.get("version") for i in host_installs()}
    failures: list[str] = []
    for s in plan["steps"]:
        ok, detail = run_argv(s["argv"], s["cwd"])
        line = " ".join(s["argv"])
        if ok:
            say(f"ok: {line}")
        elif s["kind"] == "refresh":  # without a fresh catalog no plugin can be called current: stop, change nothing
            say("the catalog could not be refreshed, so nothing was updated and no plugin is called current. "
                + explain_failure(detail, f"{line} (from {s['cwd']})"))
            say("safe retry: run the same command again; it repeats only the refresh and what is still needed.")
            return 1
        else:
            say(f"{s['kind']} {s.get('pid', '')}: " + explain_failure(detail, f"{line} (from {s['cwd']})"))
            failures.append(s.get("pid", line))
    after = host_installs()
    wanted = {st["pid"] for st in plan["steps"] if st["kind"] != "refresh"}
    changed = []
    for i in after:
        key = (i.get("id"), i.get("scope"), i.get("projectPath"))
        if i.get("id") in wanted and before.get(key) != i.get("version") and i.get("id") not in failures:
            say(f"{i['id']} {i['scope']}: {before.get(key) or 'not installed'} -> {i.get('version')}")
            changed.append({"pid": i["id"], "action": args.what, "version": i.get("version"), "installPath": i.get("installPath")})
    done = {c["pid"] for c in changed}
    for st in plan["steps"]:
        if st["kind"] == "refresh" or st["pid"] in failures or st["pid"] in done:
            continue
        if st["kind"] == "install":
            say(f"{st['pid']}: the command exited 0 but the install list does not show it; activation is unverified and nothing is recorded")
        else:
            say(f"{st['pid']} {st['scope']}: unchanged (already current)")
    if changed:
        finish_batch(repo, changed, getattr(args, "no_finish", False))
    elif not failures:
        say("nothing changed; no reload needed")
    if failures:
        say(f"{len(failures)} step(s) failed; the rest is done and a retry repeats only what is still needed.")
        return 1
    return 0


def cmd_verify(args, repo: str) -> int:
    """A read-only functional check of what is on disk for one plugin. It cannot see inside the session."""
    name, problem = parse_target(args.target)
    if problem or name is None:
        say(problem or "name one plugin")
        return 2
    cat = catalog_info()
    roots = project_roots(repo)
    st = plugin_state(name, repo, roots, host_installs(), cat, seen_set(args))
    live = [e for e in st["installs"] if e["appliesHere"] and e["enabled"]]
    if not live:
        say(f"{name}: {st['activation']} - {st['activationWhy']}")
        return 1
    e = live[0]
    ip = e.get("installPath")
    skills = sorted(d for d in (os.listdir(os.path.join(ip, "skills")) if ip and os.path.isdir(os.path.join(ip, "skills")) else []))
    man = read_json_file(os.path.join(ip, ".claude-plugin", "plugin.json")) if ip else None
    problems = []
    if not ip or not os.path.isdir(ip):
        problems.append("the install folder is missing")
    if ip and not isinstance(man, dict):
        problems.append("plugin.json is unreadable")
    elif isinstance(man, dict) and e.get("version") and man.get("version") not in (None, e["version"]):
        problems.append(f"plugin.json says {man.get('version')} but the install record says {e['version']}")
    hooks = read_json_file(os.path.join(ip, "hooks", "hooks.json")) if ip else None
    if hooks:
        for rel in re.findall(r"CLAUDE_PLUGIN_ROOT\}?\"?/([A-Za-z0-9_./-]+)", json.dumps(hooks)):
            if not os.path.isfile(os.path.join(ip, rel)):
                problems.append(f"a hook runs {rel}, which is missing")
    say(f"{name} {e['version']} on disk: " + ("ok" if not problems else "; ".join(problems)) + f" ({len(skills)} skills"
        + (": " + ", ".join(skills[:8]) + (", ..." if len(skills) > 8 else "") if skills else "") + ")")
    say(f"session: {st['session']}" + ("" if st["session"] == "active" else " - only the host can show it; "
        "look for its skills in this session's list or in the reload summary line"))
    say(f"activation: {st['activation']} - {st['activationWhy']}")
    return 1 if problems else 0


def cmd_pending(args, repo: str) -> int:
    pend = read_pending(repo)
    if args.clear:
        names = [n for n in args.clear.split(",") if NAME_RE.match(n)]
        keep = {pid: e for pid, e in pend.items() if name_of(pid) not in names}
        write_pending(repo, keep)
        say("cleared: " + (", ".join(names) or "nothing") + " (only after host evidence that the session loaded it)")
        return 0
    if not pend:
        say("nothing is pending a reload")
        return 0
    lines = activation_lines([(pid, bool(e.get("restart"))) for pid, e in sorted(pend.items())], repo)
    for line in lines:
        say(line)
    return 0


def cmd_task(args, repo: str) -> int:
    if args.op == "set":
        task = clean_task(args.text or "")
        if not task:
            say("give a one-line summary of the task the person confirmed")
            return 2
        ok = save_state("task", repo, {"summary": task, "ts": datetime.datetime.now().timestamp(), "host": host_name()})
        say(f"Continue: {task}" if ok else "the private state folder is not usable; the task is not saved")
        return 0 if ok else 1
    if args.op == "clear":
        save_state("task", repo, {})
        say("task cleared")
        return 0
    line = continuation_line(repo)
    say(line or "no task saved")
    return 0 if line else 1


# --- entry --------------------------------------------------------------------

def build_parser() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(prog="pro-dev.py", description=__doc__.split("\n")[0])
    p.add_argument("--repo", help="repo root (default: git toplevel of the current folder)")
    p.add_argument("--host", choices=["claude", "codex"], help="the host this runs for (default: detected, else claude)")
    p.add_argument("--owner", help="act only on the registry rows this plugin owns (used by /<plugin>:install)")
    sub = p.add_subparsers(dest="cmd", required=True)
    s = sub.add_parser("status")
    s.add_argument("--json", action="store_true")
    r = sub.add_parser("run")
    r.add_argument("id")
    r.add_argument("action", choices=["install", "update"])
    a = sub.add_parser("answer")
    a.add_argument("id")
    a.add_argument("value", choices=["yes", "no"])
    pq = sub.add_parser("prereqs")
    pq.add_argument("--json", action="store_true")
    pqi = sub.add_parser("prereq-install")
    pqi.add_argument("id")
    pfs = sub.add_parser("profiles")
    pfs.add_argument("--json", action="store_true")
    pf = sub.add_parser("profile")
    pf.add_argument("id")
    pf.add_argument("--force", action="store_true")
    pl = sub.add_parser("plugins")
    pl.add_argument("what", choices=["update", "install", "swap-starter"])
    pl.add_argument("target", nargs="?", help="one plugin name, or `project` for update: the plugins installed for this project")
    pl.add_argument("--scope", choices=list(SCOPES), default="project", help="install scope (default project)")
    pl.add_argument("--refresh", action="store_true", help="refresh the catalog first even when it is fresh")
    pl.add_argument("--no-finish", action="store_true", dest="no_finish",
                    help="record the change as pending without printing the activation instruction; `pending` prints it once")
    pl.add_argument("--task", help="one line the person confirmed, kept to continue with after activation")
    stt = sub.add_parser("state")
    stt.add_argument("target", nargs="?", help="a plugin name, `project` or `all`")
    stt.add_argument("--json", action="store_true")
    stt.add_argument("--seen", action="append", help="plugin names whose skills this session lists (host evidence)")
    pn = sub.add_parser("plan")
    pn.add_argument("action", choices=["install", "update"])
    pn.add_argument("target")
    pn.add_argument("--scope", choices=list(SCOPES), default="project")
    pn.add_argument("--refresh", action="store_true")
    pn.add_argument("--json", action="store_true")
    vf = sub.add_parser("verify")
    vf.add_argument("target")
    vf.add_argument("--seen", action="append")
    pd = sub.add_parser("pending")
    pd.add_argument("--clear", help="comma-separated plugin names the host showed loaded")
    tk = sub.add_parser("task")
    tk.add_argument("op", choices=["set", "show", "clear"])
    tk.add_argument("text", nargs="?")
    st = sub.add_parser("stale")
    st.add_argument("--remove", action="store_true")
    sf = sub.add_parser("surface")
    sf.add_argument("id")
    return p


def main(argv: list[str]) -> int:
    global OWNER, HOST
    args = build_parser().parse_args(argv)
    HOST = args.host
    if args.owner is not None:
        owners = {r.get("owner") for r in load_registry()["engines"] if isinstance(r, dict)}
        if not OWNER_RE.match(args.owner) or args.owner not in owners:
            say(f"unknown owner: {args.owner}")
            return 2
        if args.cmd in ("plugins", "stale", "surface", "profile", "profiles", "state", "plan", "verify", "pending", "task"):
            say("not available with --owner; use /pro-core:pro-dev")
            return 2
        OWNER = args.owner
    repo = find_repo(args.repo)
    try:
        if args.cmd == "status":
            return cmd_status(args, repo)
        if args.cmd == "run":
            return cmd_run(args, repo)
        if args.cmd == "answer":
            return cmd_answer(args, repo)
        if args.cmd == "prereqs":
            return cmd_prereqs(args, repo)
        if args.cmd == "prereq-install":
            return cmd_prereq_install(args, repo)
        if args.cmd == "profiles":
            return cmd_profiles(args, repo)
        if args.cmd == "profile":
            return cmd_profile(args, repo)
        if args.cmd == "plugins":
            if args.what == "swap-starter":
                return cmd_swap_starter(args, repo)
            if args.what == "install" or args.target:
                if not args.target:
                    say("name the plugin to install")
                    return 2
                return cmd_plugin_target(args, repo)
            return cmd_plugins_update(args, repo)
        if args.cmd == "state":
            return cmd_state(args, repo)
        if args.cmd == "plan":
            return cmd_plan(args, repo)
        if args.cmd == "verify":
            return cmd_verify(args, repo)
        if args.cmd == "pending":
            return cmd_pending(args, repo)
        if args.cmd == "task":
            return cmd_task(args, repo)
        if args.cmd == "stale":
            return cmd_stale(args, repo)
        if args.cmd == "surface":
            return cmd_surface(args, repo)
    except (OSError, ValueError) as exc:
        say(f"pro-dev.py: {type(exc).__name__}: {exc}")
        return 1
    return 2


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
