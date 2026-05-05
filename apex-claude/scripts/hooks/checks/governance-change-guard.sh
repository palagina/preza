#!/bin/sh
# Governance Change Guard — GCR validation helper
# ============================================================
# Called by protected-files.sh when governance files are staged.
# Validates that an approved GCR exists covering the changed files.
# Writes an audit log entry on success.
#
# Usage: governance-change-guard.sh <project_root> <blocked_file1> [blocked_file2 ...]
# Exit 0 = GCR valid, audit logged
# Exit 1 = No valid GCR found
# ============================================================

PROJECT_ROOT="${1:-.}"
shift
BLOCKED_FILES="$*"

GCR_DIR="$PROJECT_ROOT/.governance/change-requests"
AUDIT_LOG="$PROJECT_ROOT/.governance/audit-log.yml"

# ── No GCR directory? ─────────────────────────────────────────
if [ ! -d "$GCR_DIR" ]; then
  echo "    No .governance/change-requests/ directory found."
  echo "    Create a GCR: .governance/templates/governance-change-request.v1.0.0.md"
  exit 1
fi

# ── Scan for approved or emergency GCRs ──────────────────────
FOUND_GCR=""
GCR_ID=""
GCR_STATUS=""

for GCR_FILE in "$GCR_DIR"/GCR-*.yml; do
  [ ! -f "$GCR_FILE" ] && continue

  # Extract status (grep for 'status:' line, get second field)
  FILE_STATUS=$(grep '^status:' "$GCR_FILE" | head -1 | awk '{print $2}')

  if [ "$FILE_STATUS" = "approved" ] || [ "$FILE_STATUS" = "emergency" ]; then
    # Check if this GCR covers all blocked files
    ALL_COVERED=true
    for BLOCKED in $BLOCKED_FILES; do
      if ! grep -qF "$BLOCKED" "$GCR_FILE"; then
        ALL_COVERED=false
        break
      fi
    done

    if [ "$ALL_COVERED" = "true" ]; then
      FOUND_GCR="$GCR_FILE"
      GCR_ID=$(grep '^id:' "$GCR_FILE" | head -1 | awk '{print $2}')
      GCR_STATUS="$FILE_STATUS"
      break
    fi
  fi
done

# ── No valid GCR found ───────────────────────────────────────
if [ -z "$FOUND_GCR" ]; then
  echo "    No approved Governance Change Request covers these files:"
  for BLOCKED in $BLOCKED_FILES; do
    echo "      - $BLOCKED"
  done
  echo ""
  echo "    To propose a change:"
  echo "      1. Copy template: .governance/templates/governance-change-request.v1.0.0.md"
  echo "      2. Create: .governance/change-requests/GCR-YYYYMMDD-NNN.yml"
  echo "      3. Set status: approved (after review)"
  echo "      4. Retry your commit"
  exit 1
fi

# ── GCR valid — write audit log entry ─────────────────────────
TIMESTAMP=$(date -u +"%Y-%m-%dT%H:%M:%SZ" 2>/dev/null || date +"%Y-%m-%dT%H:%M:%SZ")
COMMITTER=$(git config user.name 2>/dev/null || echo "unknown")

if [ "$GCR_STATUS" = "emergency" ]; then
  ACTION="emergency_override"
  echo "    WARNING: Emergency override via $GCR_ID"
  echo "    A follow-up GCR is required within 24 hours."
else
  ACTION="approved_override"
fi

# Append to audit log
{
  echo "  - timestamp: \"$TIMESTAMP\""
  echo "    gcr_id: \"$GCR_ID\""
  echo "    action: \"$ACTION\""
  echo "    files_changed:"
  for BLOCKED in $BLOCKED_FILES; do
    echo "      - \"$BLOCKED\""
  done
  echo "    committer: \"$COMMITTER\""
  echo "    notes: \"Validated by governance-change-guard.sh\""
} >> "$AUDIT_LOG"

# Stage the audit log so it's included in the commit
git -C "$PROJECT_ROOT" add "$AUDIT_LOG" 2>/dev/null

echo "    $GCR_ID ($GCR_STATUS) — governance changes authorized."
echo "    Audit log updated."
exit 0
