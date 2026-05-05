#!/bin/sh
# T0-SECRET — Secret Scanning (TIER-0: BLOCK)
# Scans staged files for secret patterns.

PROJECT_ROOT="${1:-.}"
FOUND=0

# Get staged files (exclude deleted files)
STAGED=$(git -C "$PROJECT_ROOT" diff --cached --name-only --diff-filter=d 2>/dev/null)
[ -z "$STAGED" ] && exit 0

for FILE in $STAGED; do
  FILEPATH="$PROJECT_ROOT/$FILE"
  [ ! -f "$FILEPATH" ] && continue

  # Skip binary files and lock files
  case "$FILE" in
    *.lock|*.png|*.jpg|*.gif|*.ico|*.woff*|*.ttf|*.eot|*.pdf) continue ;;
  esac

  # AWS Access Key
  if grep -nE 'AKIA[0-9A-Z]{16}' "$FILEPATH" > /dev/null 2>&1; then
    echo "    SECRET: AWS key found in $FILE"
    FOUND=$((FOUND + 1))
  fi

  # Private keys
  if grep -nE '-----BEGIN (RSA|DSA|EC|OPENSSH) PRIVATE KEY-----' "$FILEPATH" > /dev/null 2>&1; then
    echo "    SECRET: Private key found in $FILE"
    FOUND=$((FOUND + 1))
  fi

  # GitHub tokens
  if grep -nE 'gh[ps]_[A-Za-z0-9_]{36}' "$FILEPATH" > /dev/null 2>&1; then
    echo "    SECRET: GitHub token found in $FILE"
    FOUND=$((FOUND + 1))
  fi

  # Generic secrets (password/secret/api_key/token assignments)
  if grep -nE '(password|secret|api_key|apikey|token|auth_token)\s*[=:]\s*['\''"][^'\''"]{8,}' "$FILEPATH" > /dev/null 2>&1; then
    echo "    SECRET: Possible credential in $FILE"
    FOUND=$((FOUND + 1))
  fi

  # Database URLs with credentials
  if grep -nE '(mysql|postgres|postgresql|mongodb|redis)://[^@[:space:]]+@' "$FILEPATH" > /dev/null 2>&1; then
    echo "    SECRET: Database URL with credentials in $FILE"
    FOUND=$((FOUND + 1))
  fi

  # JWT tokens
  if grep -nE 'eyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}' "$FILEPATH" > /dev/null 2>&1; then
    echo "    SECRET: JWT token found in $FILE"
    FOUND=$((FOUND + 1))
  fi
done

if [ "$FOUND" -gt 0 ]; then
  echo "    Found $FOUND potential secret(s). Remove them before committing."
  exit 1
fi

exit 0
