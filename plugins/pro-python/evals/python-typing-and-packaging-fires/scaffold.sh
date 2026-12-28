set -e
mkdir -p src/fernwood
cat > pyproject.toml <<'TOML'
[project]
name = "fernwood"
version = "0.2.0"
dependencies = ["requests", "pydantic", "sqlalchemy"]

[tool.mypy]
ignore_missing_imports = true
TOML
cat > src/fernwood/__init__.py <<'PY'
PY
cat > src/fernwood/jobs.py <<'PY'
import json


def load_settings(path):
    with open(path) as f:
        return json.load(f)


def collect(item, seen=[]):
    seen.append(item)
    return seen


def run(path):
    settings = load_settings(path)
    return collect(settings["name"])
PY
