---
description: Decide typing, packaging and lint for a Python codebase - checker strictness, Any leaks, data shapes, pyproject, uv and lock files, Python version support and ruff.
argument-hint: '[the repository path or the typing or packaging question]'
---

Use the `python-typing-and-packaging` skill on `$ARGUMENTS`.

Read `pyproject.toml`, the lock file, the type-checker config and the CI commands first.
Ask at most four questions and only for what the files cannot show.
Return an ordered list of changes with the file, the edit and the command that proves each one.
For FastAPI, Django or SQLAlchemy design use `/pro-python:web`.
For workers, pytest and profiling use `/pro-python:workers`.
