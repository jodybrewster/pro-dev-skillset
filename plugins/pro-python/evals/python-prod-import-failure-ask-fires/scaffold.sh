set -e
mkdir -p src/tallyboard
cat > pyproject.toml <<'TOML'
[project]
name = "tallyboard"
version = "0.4.2"
requires-python = ">=3.10"
dependencies = [
  "fastapi>=0.100",
  "pydantic>=2",
  "sqlalchemy",
  "httpx",
  "uvicorn",
]

[build-system]
requires = ["setuptools>=61"]
build-backend = "setuptools.build_meta"

[tool.setuptools.packages.find]
where = ["src"]
TOML
cat > src/tallyboard/__init__.py <<'PY'
PY
cat > src/tallyboard/main.py <<'PY'
from fastapi import FastAPI
from sqlalchemy.orm import DeclarativeBase

app = FastAPI()


class Base(DeclarativeBase):
    pass
PY
cat > Dockerfile <<'DOCKER'
FROM python:3.12-slim
WORKDIR /app
COPY . .
RUN pip install --no-cache-dir .
CMD ["uvicorn", "tallyboard.main:app", "--host", "0.0.0.0"]
DOCKER
mkdir -p .github/workflows
cat > .github/workflows/ci.yml <<'YML'
name: ci
on: [pull_request]
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-python@v5
        with:
          python-version: "3.11"
          cache: pip
      - run: pip install -e .[dev] pytest
      - run: pytest
YML
