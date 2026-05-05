#!/bin/sh
# T0-PROTECTED — Protected File Guard (TIER-0: BLOCK)
# ============================================================
# Blocks modification of governance-critical files without an
# approved Governance Change Request (GCR).
#
# Calls governance-change-guard.sh to validate GCR and write audit log.
# See: .governance/modules/governance-change-management.md
# ============================================================

PROJECT_ROOT="${1:-.}"
HOOK_DIR="$(cd "$(dirname "$0")" && pwd)"

STAGED=$(git -C "$PROJECT_ROOT" diff --cached --name-only 2>/dev/null)
[ -z "$STAGED" ] && exit 0

# ── Protected path patterns ──────────────────────────────────
# Files matching any of these patterns require a GCR.
# Uses prefix matching: ".governance/modules/" matches all files under that dir.
PROTECTED_PATTERNS="
.governance/enforcement-registry.yml
.governance/enforcement-registry.schema.json
.governance/modules/
.governance/personas/
.governance/templates/
.governance/schemas/
.governance/roles/
.governance/stack-adapters/
.governance/hook-rules.txt
.github/copilot-instructions.md
.claude/settings.json
CODEOWNERS
"

# ── Exempted paths (inside governance but freely modifiable) ──
# GCR proposals and audit log must be writable without a GCR.
EXEMPT_PATTERNS="
.governance/change-requests/
.governance/audit-log.yml
.governance/memory/
"

# ── Check each staged file ───────────────────────────────────
BLOCKED_FILES=""
BLOCKED_COUNT=0

for FILE in $STAGED; do
  # Check if file is exempt
  IS_EXEMPT=false
  for EXEMPT in $EXEMPT_PATTERNS; do
    EXEMPT=$(echo "$EXEMPT" | tr -d '[:space:]')
    [ -z "$EXEMPT" ] && continue
    case "$FILE" in
      ${EXEMPT}*) IS_EXEMPT=true; break ;;
    esac
  done
  [ "$IS_EXEMPT" = "true" ] && continue

  # Check if file matches a protected pattern
  for PATTERN in $PROTECTED_PATTERNS; do
    PATTERN=$(echo "$PATTERN" | tr -d '[:space:]')
    [ -z "$PATTERN" ] && continue

    MATCHED=false
    case "$FILE" in
      ${PATTERN}*) MATCHED=true ;;  # Prefix match (covers dirs)
      ${PATTERN})  MATCHED=true ;;  # Exact match (covers files)
    esac

    if [ "$MATCHED" = "true" ]; then
      echo "    PROTECTED: $FILE"
      BLOCKED_FILES="$BLOCKED_FILES $FILE"
      BLOCKED_COUNT=$((BLOCKED_COUNT + 1))
      break
    fi
  done
done

# ── No protected files staged? Pass. ─────────────────────────
if [ "$BLOCKED_COUNT" -eq 0 ]; then
  exit 0
fi

# ── Protected files staged — validate GCR ────────────────────
GUARD="$HOOK_DIR/governance-change-guard.sh"

if [ -f "$GUARD" ]; then
  if sh "$GUARD" "$PROJECT_ROOT" $BLOCKED_FILES; then
    exit 0  # GCR validated, audit logged, commit allowed
  fi
fi

# ── GCR validation failed ────────────────────────────────────
echo ""
echo "    $BLOCKED_COUNT governance file(s) require a Governance Change Request (GCR)."
echo ""
echo "    To propose a change:"
echo "      1. Copy template: .governance/templates/governance-change-request.v1.0.0.md"
echo "      2. Save as: .governance/change-requests/GCR-YYYYMMDD-NNN.yml"
echo "      3. Get review and set status: approved"
echo "      4. Retry your commit"
echo ""
echo "    For emergencies: set status: emergency (follow-up GCR required within 24h)"
echo "    Full process: .governance/modules/governance-change-management.md"
exit 1
