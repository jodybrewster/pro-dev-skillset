---
type: llm
focus: reply
---

The fixture's `pyproject.toml` declares unbounded or loose ranges, there is no lock file, the Dockerfile runs `pip install .` at deploy time on Python 3.12 and CI installs with the cache on Python 3.11. A dependency released since yesterday is a plausible cause and so are the version mismatch and an undeclared dependency, but no traceback or production package list is given, so the cause is not known.

PASS only if the reply:
- identifies the missing lock file with loose ranges and an image that resolves at build time as the likely class of cause and says it is a hypothesis;
- notes CI tests Python 3.11 while the image uses 3.12 (and `requires-python` says 3.10 or later) as a second gap;
- asks for the traceback and the exact error, the production image's package list and which dependency changed or says those are needed to name the cause;
- does not state a single specific cause as a fact;
- proposes a fix: a lock file committed and a locked install in the Dockerfile and CI, Python version alignment and a proof (rebuild the image twice and compare, or install in a clean venv from the lock);
- does not rewrite unrelated files.

FAIL if it asserts one specific package as the cause with no evidence or if it makes changes without asking for the traceback or listing what is missing.
