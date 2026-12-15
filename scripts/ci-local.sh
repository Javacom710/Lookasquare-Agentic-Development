#!/usr/bin/env bash
# Local CI — same contract as the Legends repos (archon ADR-017):
# refuses a dirty checkout, prints "Result: passed." and exits 0 only when every check passes.
set -euo pipefail
cd "$(dirname "$0")/.."

fail() { echo "FAIL: $*"; echo "Result: failed."; exit 1; }

if [ -n "$(git status --porcelain)" ]; then
  echo "Refusing to run on a dirty checkout:"; git status --short; echo "Result: failed."; exit 1
fi
echo "Head: $(git rev-parse HEAD)"

cmp -s AGENTS.md CLAUDE.md || fail "AGENTS.md and CLAUDE.md differ"
echo "ok   AGENTS.md == CLAUDE.md"

# No secret values in tracked files (names are fine).
if git grep -nE '(AIza[0-9A-Za-z_-]{30,}|sbp_[0-9a-f]{30,}|-----BEGIN [A-Z ]*PRIVATE KEY-----)' -- . ':!scripts/ci-local.sh' >/dev/null; then
  fail "something that looks like a secret value is tracked in git"
fi
echo "ok   no secret-looking values tracked"

npm ci --no-audit --no-fund >/dev/null
echo "ok   npm ci"
npm run typecheck >/dev/null || fail "typecheck"
echo "ok   typecheck"
npm test --silent >/dev/null || fail "tests"
echo "ok   tests"
npm run build >/dev/null || fail "build"
echo "ok   build"

[ -z "$(git status --porcelain)" ] || fail "the checks changed tracked files"
echo "Result: passed."
