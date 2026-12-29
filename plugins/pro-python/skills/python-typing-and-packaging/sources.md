# Sources

Fetched with `curl -sL`, checked 2026-12-28.
The text of this skill is written in its own words.

| Page | Used for |
| --- | --- |
| https://docs.astral.sh/uv/concepts/projects/layout/ | `uv.lock` sits next to `pyproject.toml` and is a universal lock file |
| https://docs.astral.sh/uv/concepts/projects/dependencies/ | `dependency-groups` for development dependencies and the older `tool.uv.dev-dependencies` field |
| https://docs.astral.sh/ruff/configuration/ | Ruff reads `pyproject.toml`, `ruff.toml` or `.ruff.toml` and uses `select` for rule families |
| https://mypy.readthedocs.io/en/stable/command_line.html | `--strict` enables a defined subset of flags and the subset may change between releases |
| https://docs.pydantic.dev/latest/concepts/models/ | Pydantic v2 model API names |
| https://typing.python.org/en/latest/spec/ | The typing specification (reachability checked) |
| https://mypy.readthedocs.io/en/stable/ | mypy daemon, per-module config (reachability checked) |
| https://microsoft.github.io/pyright/ | pyright configuration and strict mode (reachability checked) |
| https://docs.astral.sh/uv/concepts/projects/ | Lock file, locked installs, dependency groups (reachability checked) |
| https://docs.pypi.org/trusted-publishers/ | Trusted publishing from CI (reachability checked) |
| https://pip.pypa.io/en/stable/topics/secure-installs/ | Hash-checking mode (reachability checked) |
| https://github.com/pypa/pip-audit | Auditing a lock or environment against advisories (reachability checked) |

Not fetched and left as "check current documentation": Python version support dates, pyright options and the exact ruff rule list.
Added 2026-12-28 for the depth pass: the rows marked "reachability checked" were confirmed to load (HTTP 200) but their text was not read line by line, so statements in the matching reference files are general practice: check current documentation.
