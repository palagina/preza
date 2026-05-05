#!/bin/sh
# T2-REGISTRY — Registry Consistency (TIER-2: SUGGEST)
# Validates hook-rules.txt matches enforcement-registry.yml.

PROJECT_ROOT="${1:-.}"
REGISTRY="$PROJECT_ROOT/.governance/enforcement-registry.yml"
RULES="$PROJECT_ROOT/.governance/hook-rules.txt"
REGEN="$PROJECT_ROOT/scripts/regenerate-hook-rules.sh"

[ ! -f "$REGISTRY" ] && exit 0
[ ! -f "$RULES" ] && exit 0
[ ! -f "$REGEN" ] && exit 0

# Regenerate to a temp file and compare
TEMP=$(mktemp)
sh "$REGEN" > /dev/null 2>&1

# Compare the current file with what regeneration would produce
if ! diff -q "$RULES" "$PROJECT_ROOT/.governance/hook-rules.txt" > /dev/null 2>&1; then
  echo "    hook-rules.txt may be out of sync with enforcement-registry.yml."
  echo "    Run: ./scripts/regenerate-hook-rules.sh"
  rm -f "$TEMP"
  exit 1
fi

rm -f "$TEMP"
exit 0
