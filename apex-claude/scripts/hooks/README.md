# APEX — Hook System

## Architecture

```
.governance/enforcement-registry.yml    ← Source of truth (YAML, human-editable)
        ↓ (regenerate-hook-rules.sh)
.governance/hook-rules.txt              ← Derived artifact (pipe-delimited, hook-consumable)
        ↓ (read at runtime)
scripts/hooks/pre-commit                ← POSIX sh dispatcher
        ↓ (iterates rules, runs checks)
scripts/hooks/checks/*.sh               ← Individual check scripts
```

## Tier Behavior

| Tier | Action | Blocks Commit? |
|------|--------|---------------|
| TIER-0 | BLOCK | Yes — commit fails |
| TIER-1 | WARN | No — warning displayed |
| TIER-2 | SUGGEST | No — suggestion displayed |
| TIER-3 | INFO | No — info displayed |

## Adding a New Rule

1. Add an entry to `.governance/enforcement-registry.yml`
2. Create the check script in `scripts/hooks/checks/`
3. Run `./scripts/regenerate-hook-rules.sh`
4. Commit both the YAML and the regenerated `hook-rules.txt`

## Enabling/Disabling Rules

Edit `enforcement-registry.yml` and set `enabled: true` or `enabled: false`. Regenerate.

## Escape Hatch

For emergency bypass of ALL hooks:

```sh
touch .governance/.hook-bypass
git commit -m "emergency: bypass hooks for [reason]"
rm .governance/.hook-bypass
```

The `.hook-bypass` file is gitignored. The bypass is logged by the dispatcher.

## Check Script Contract

Each check script:
- Receives `$1` = project root path
- Exits 0 on success (check passed)
- Exits non-zero on failure (check failed)
- Prints findings to stdout (prefixed with 4 spaces for alignment)
- Must be POSIX sh compatible (or TypeScript invoked via `npx tsx` for complex checks)
