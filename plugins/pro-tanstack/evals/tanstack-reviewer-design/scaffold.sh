#!/bin/sh
set -eu
cat > proposal.md <<'PROPOSAL'
# Proposed behavior
TanStack Query uses a browser QueryClient that stays alive when a user switches workspaces. The orders query reads the current workspace from the session but uses only ["orders"] as its key. Results stay fresh for five minutes. Every server request correctly checks workspace membership. The help page uses a shared key for public, identical documentation.
PROPOSAL
