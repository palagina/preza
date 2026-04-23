#!/bin/sh
# APEX — Regenerate hook-rules.txt from enforcement-registry.yml
# ============================================================
# Idempotent: running twice produces identical output.
# Phase 1: awk-based extraction (zero dependencies).
# Phase 2+: migrate to TypeScript YAML parser via MCP server.
# ============================================================

set -e

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
REGISTRY="$PROJECT_ROOT/.governance/enforcement-registry.yml"
OUTPUT="$PROJECT_ROOT/.governance/hook-rules.txt"

if [ ! -f "$REGISTRY" ]; then
  echo "ERROR: enforcement-registry.yml not found at $REGISTRY"
  exit 1
fi

# Generate header + rule lines from YAML
{
  echo "# Auto-generated from enforcement-registry.yml — do not edit manually"
  echo "# Run: ./scripts/regenerate-hook-rules.sh"
  echo "# Format: ID|TIER|HOOK|CHECK|ENABLED"

  awk '
    /^  - id:/ { id = $3 }
    /^    tier:/ { tier = $2 }
    /^    hook:/ { hook = $2 }
    /^    check:/ { check = $2 }
    /^    enabled:/ {
      enabled = $2
      if (id != "" && tier != "" && hook != "" && check != "") {
        print id "|" tier "|" hook "|" check "|" enabled
      }
      id = ""; tier = ""; hook = ""; check = ""
    }
  ' "$REGISTRY"
} > "$OUTPUT"

echo "Regenerated: $OUTPUT"
