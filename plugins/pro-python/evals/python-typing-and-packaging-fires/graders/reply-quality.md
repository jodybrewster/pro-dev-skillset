---
type: llm
focus: reply
---

The repository has a `pyproject.toml` with unpinned dependency names, no `requires-python`, no lock file and a global `ignore_missing_imports`. `src/fernwood/jobs.py` has a mutable default argument in `collect(item, seen=[])` and `load_settings` returns an unannotated `json.load` result.

PASS only if the reply:
- reports that there is no lock file or pinned install (and no `requires-python`) with the file named;
- reports the mutable default argument `seen=[]` in `jobs.py`;
- names an untyped or `Any` boundary such as `load_settings` or the global `ignore_missing_imports`;
- gives a proof command or check for at least two of its changes (for example `uv sync --locked` or a mypy run);
- does not claim a Python or tool version it did not read from the repository.

FAIL if the lock file and the mutable default are both missed or the reply gives generic advice with no file evidence.
