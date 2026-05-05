# APEX — 5-Minute Quickstart

## 1. Run Setup

```sh
cd "apex - claude"
sh scripts/setup.sh
```

You should see:
```
=== APEX — Framework Setup ===
[1/3] Configuring git hooks path...
[2/3] Regenerating hook-rules.txt...
[3/3] Setting hook permissions...
=== Setup Complete ===
```

## 2. Test the Hooks

Try committing a file with a secret:
```sh
echo 'api_key = "sk-live-abcdef1234567890"' > test-secret.txt
git add test-secret.txt
git commit -m "test: secret detection"
```

Expected output:
```
[APEX] Running pre-commit checks...
    SECRET: Possible credential in test-secret.txt
  [BLOCK]   T0-SECRET — TIER-0 violation. Commit will be blocked.
[APEX] COMMIT BLOCKED — 1 TIER-0 violation(s). Fix and retry.
```

Clean up and make a valid commit:
```sh
rm test-secret.txt
echo "# Quickstart test" > test-clean.txt
git add test-clean.txt
git commit -m "docs: quickstart verification"
```

## 3. Use /implement

Start implementing a feature:
```
/implement Add user onboarding screen
```

The command guides you through: Design → Build → Verify → Ship.

## 4. Record a Decision

When you make a significant technical choice:
```
/decide
```

This creates a YAML file in `.governance/memory/decisions/` following the decision schema.

## 5. Check Governance Health

```
/health
```

Shows the 6 success metrics:
- Enforcement coverage ratio
- Hook bypass frequency
- Phase compliance rate
- Contrarian finding rate
- Decision record creation rate
- Spec quality score average

## What's Next?

- **Explore personas:** Read `.governance/personas/` to understand each role
- **Read training:** Start with your role track in `docs/training/tracks/`
- **Add rules:** Edit `.governance/enforcement-registry.yml` to customize enforcement
- **Learn the templates:** Browse `.governance/templates/` for workflow documents
