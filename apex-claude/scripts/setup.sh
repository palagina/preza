#!/bin/sh
# APEX — Framework Setup
# ============================================================
# One-time setup. Safe to run multiple times (idempotent).
# ============================================================

set -e

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"

echo "=== APEX — Framework Setup ==="
echo ""

# 1. Set git hooks path
echo "[1/3] Configuring git hooks path..."
if git -C "$PROJECT_ROOT" rev-parse --git-dir > /dev/null 2>&1; then
  git -C "$PROJECT_ROOT" config core.hooksPath scripts/hooks
  echo "  Set core.hooksPath = scripts/hooks"
else
  echo "  WARNING: Not a git repository. Hooks will not run until git init."
fi

# 2. Regenerate hook-rules.txt
echo "[2/3] Regenerating hook-rules.txt..."
if [ -x "$SCRIPT_DIR/regenerate-hook-rules.sh" ]; then
  sh "$SCRIPT_DIR/regenerate-hook-rules.sh"
  echo "  hook-rules.txt regenerated from enforcement-registry.yml"
else
  echo "  WARNING: regenerate-hook-rules.sh not found or not executable."
fi

# 3. Make hook scripts executable
echo "[3/3] Setting hook permissions..."
chmod +x "$PROJECT_ROOT/scripts/hooks/pre-commit" 2>/dev/null || true
chmod +x "$PROJECT_ROOT/scripts/hooks/commit-msg" 2>/dev/null || true
for check in "$PROJECT_ROOT/scripts/hooks/checks/"*.sh; do
  [ -f "$check" ] && chmod +x "$check"
done
echo "  Hook scripts are executable"

echo ""
echo "=== Setup Complete ==="
echo ""
echo "Next steps:"
echo "  1. Edit starter.config.yml for your project"
echo "  2. Read docs/quickstart.md for a 5-minute walkthrough"
echo "  3. Make a commit to verify hooks are working"
echo ""
echo "Test your setup:"
echo "  echo 'password = \"secret123\"' > /tmp/test-secret.txt"
echo "  git add /tmp/test-secret.txt && git commit -m 'test'"
echo "  (should be blocked by T0-SECRET)"
