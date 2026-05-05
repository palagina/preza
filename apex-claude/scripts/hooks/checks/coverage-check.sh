#!/bin/sh
# T1-COVERAGE — Coverage Threshold (TIER-1: WARN)
# Checks if test coverage meets the configured minimum (default: 70%).

PROJECT_ROOT="${1:-.}"
THRESHOLD=70

# Look for common coverage report locations
REPORT=""
for CANDIDATE in \
  "$PROJECT_ROOT/coverage/coverage-summary.json" \
  "$PROJECT_ROOT/build/reports/jacoco/test/jacocoTestReport.xml" \
  "$PROJECT_ROOT/htmlcov/index.html" \
  "$PROJECT_ROOT/.coverage"; do
  if [ -f "$CANDIDATE" ]; then
    REPORT="$CANDIDATE"
    break
  fi
done

# No coverage report found — not a failure (tests may not exist yet)
if [ -z "$REPORT" ]; then
  exit 0
fi

# For JSON coverage reports (Jest/Istanbul format)
case "$REPORT" in
  *.json)
    # Requires node/npx for JSON parsing — TypeScript check territory
    # For Phase 1, just check file exists and report
    echo "    Coverage report found: $REPORT"
    echo "    (Detailed threshold check requires TypeScript — Phase 2)"
    exit 0
    ;;
  *.xml)
    echo "    Coverage report found: $REPORT (JaCoCo)"
    echo "    (XML parsing requires TypeScript — Phase 2)"
    exit 0
    ;;
  *)
    exit 0
    ;;
esac
