# /implement — Start Feature Implementation

Guided feature implementation following APEX phase workflow.

## Usage

```
/implement [ticket-id or description]
```

## Workflow

### Phase 1: Design

1. **Read** the requirement or user story completely
2. **Search** for existing implementations and patterns (discovery-first)
3. **Load** governance modules relevant to this work:
   - Always: `core-policies.md`, `development-workflow.md`
   - If new feature: `phase-workflow.md`
   - If security-related: `security-controls.md`
   - If test-heavy: `testing-quality.md`
4. **Propose** technical approach based on discovered patterns
5. If significant decision: use `/decide` to record it
6. If complex design: use `/challenge` for Contrarian review

### Phase 2: Build

1. Create or update Implementation Pack (`.governance/templates/implementation-pack.v1.0.0.md`)
2. Write tests first (**Red** phase — describe desired behavior)
3. Implement minimum code to pass (**Green** phase)
4. Refactor for quality (**Refactor** phase — run tests after each change)
5. Run quality gates: lint, test, coverage
6. Commit with conventional message: `feat(scope): description`

### Phase 3: Verify

1. Review against acceptance criteria in the Implementation Pack
2. Check coverage targets (>=70% overall, 100% for security-critical code)
3. Validate no TIER-0 violations
4. Update Implementation Pack sections 5-6 (results, known issues)

### Phase 4: Ship

1. Update documentation (README, API docs, inline comments for WHY)
2. Update CHANGELOG.md under `[Unreleased]`
3. Final commit and prepare PR
4. Update Implementation Pack section 7 (handover)

## Quality Gates (checked at each commit by hooks)

- [ ] No secrets in staged files (TIER-0)
- [ ] Protected files not modified without approval (TIER-0)
- [ ] Commit message follows conventional format (TIER-1)
- [ ] Tests pass
- [ ] Lint clean

## Anti-Fabrication Reminder

Before completing any phase, verify:
- Have I actually read the files I'm referencing?
- Have I actually run the tests I'm reporting on?
- Am I stating facts or assumptions?
