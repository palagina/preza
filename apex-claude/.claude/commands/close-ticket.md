# /close-ticket — Complete and Close Work Item

Finalize a work item with governance compliance verification.

## Usage
```
/close-ticket [ticket-id or description]
```

## Workflow

1. **Verify quality gates passed** — tests, lint, coverage, no TIER-0 violations
2. **Review Implementation Pack** — all sections filled by their owners
3. **Check acceptance criteria** — every AC has a corresponding passing test
4. **Update CHANGELOG.md** — entry under [Unreleased]
5. **Final commit** with conventional message
6. **Record completion** — update any related decision or entity records in memory

## Pre-Close Checklist

- [ ] All tests pass (verified by running, not assumed)
- [ ] Coverage meets threshold
- [ ] No TIER-0 or TIER-1 violations
- [ ] Implementation Pack complete (§1-7)
- [ ] CHANGELOG updated
- [ ] Decision records created for significant choices
- [ ] All acceptance criteria verified
