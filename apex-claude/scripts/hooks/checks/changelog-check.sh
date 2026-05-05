#!/bin/sh
# T2-CHANGELOG — Changelog Updated (TIER-2: SUGGEST)
# Suggests updating CHANGELOG.md when source files change.

PROJECT_ROOT="${1:-.}"

STAGED=$(git -C "$PROJECT_ROOT" diff --cached --name-only 2>/dev/null)
[ -z "$STAGED" ] && exit 0

# Check if any source files are staged
HAS_SOURCE=$(echo "$STAGED" | grep -E '\.(kt|java|ts|tsx|js|jsx|py|go|rs|swift)$' || true)
[ -z "$HAS_SOURCE" ] && exit 0

# Check if CHANGELOG.md is also staged
if echo "$STAGED" | grep -qF "CHANGELOG.md"; then
  exit 0
fi

echo "    Source files changed but CHANGELOG.md not updated."
echo "    Consider adding an entry under [Unreleased]."
exit 1
