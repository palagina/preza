# APEX — Setup Guide

## Prerequisites

- **Git 2.9+** (for `core.hooksPath` support)
- **POSIX sh** (included with Git on all platforms, including Windows via Git Bash)
- **Claude Code** (primary platform) or **VS Code with GitHub Copilot** (compatibility mode)

## Installation

### 1. Copy the Framework

Copy the `apex - claude/` directory into your project root. Rename to match your preference:

```sh
cp -r "apex - claude/" your-project/
# Or keep the name as-is
```

### 2. Run Setup

```sh
cd "apex - claude"   # or your project root
sh scripts/setup.sh
```

This script (idempotent — safe to run multiple times):
1. Sets `git core.hooksPath = scripts/hooks` — hooks run from version-controlled directory
2. Regenerates `hook-rules.txt` from `enforcement-registry.yml`
3. Makes all hook scripts executable

### 3. Configure Your Project

Edit `starter.config.yml`:

```yaml
project:
  name: "your-project"
  version: "0.1.0"

team:
  size: solo              # solo | small | medium | large
  roles: [developer]      # Add roles as team grows

stack:
  adapter: kotlin-compose  # Or: react-typescript, python-django, generic

governance:
  phase-model: 4          # 4 (default) or 7 (expanded)
  sdlc-loops: collapsed   # full or collapsed
```

### 4. Verify Installation

Make a test commit to verify hooks are working:

```sh
# Test TIER-0 secret scanning
echo 'api_key = "sk-test-1234567890abcdef"' > /tmp/test-secret.txt
git add /tmp/test-secret.txt
git commit -m "test: verify secret scanning"
# Expected: COMMIT BLOCKED by T0-SECRET

# Test clean commit
echo "# Test file" > /tmp/test-clean.txt
git add /tmp/test-clean.txt
git commit -m "test: verify clean commit passes"
# Expected: All checks passed
```

### 5. Choose Your Platform

**Claude Code (primary):**
- Personas are available as agents in `.claude/agents/`
- Slash commands available: `/implement`, `/review`, `/challenge`, `/decide`, `/close-ticket`, `/retro`, `/health`
- Settings in `.claude/settings.json`

**VS Code Copilot (compatibility):**
- Skills available in `.github/skills/`
- Hub file: `.github/copilot-instructions.md`
- Agent entry point: `.github/agents/apex.agent.md`

## Next Steps

1. Read [docs/quickstart.md](docs/quickstart.md) for a 5-minute walkthrough
2. Explore [docs/training/README.md](docs/training/README.md) for role-based learning paths
3. Review [docs/framework-guide.md](docs/framework-guide.md) for the full architecture

## Troubleshooting

**Hooks not running?**
```sh
git config core.hooksPath  # Should print: scripts/hooks
sh scripts/setup.sh        # Re-run setup
```

**Permission denied on hook scripts?**
```sh
chmod +x scripts/hooks/pre-commit scripts/hooks/commit-msg
chmod +x scripts/hooks/checks/*.sh
```

**Need to bypass hooks temporarily?**
```sh
touch .governance/.hook-bypass    # Bypass all hooks
git commit -m "emergency fix"
rm .governance/.hook-bypass       # Re-enable hooks
```
