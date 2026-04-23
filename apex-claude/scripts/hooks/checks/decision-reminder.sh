#!/bin/sh
# T3-DECISION — Decision Record Reminder (TIER-3: INFO)
# Reminds to consider creating a decision record for significant changes.

PROJECT_ROOT="${1:-.}"

STAGED=$(git -C "$PROJECT_ROOT" diff --cached --name-only 2>/dev/null)
[ -z "$STAGED" ] && exit 0

FILE_COUNT=$(echo "$STAGED" | wc -l | tr -d ' ')

if [ "$FILE_COUNT" -gt 5 ]; then
  echo "    $FILE_COUNT files staged. Consider: does this change warrant a decision record?"
  echo "    Use /decide or create a YAML file in .governance/memory/decisions/"
  exit 1
fi

exit 0
