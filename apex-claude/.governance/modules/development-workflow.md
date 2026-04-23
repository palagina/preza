# APEX — Development Workflow Module v1.0.0

> **Module:** development-workflow
> **Load:** All development tasks
> **TIER:** TIER-1 (code-breaking)

---

## Discovery-First Approach

**TIER-1 rule.** Every implementation task begins with the 10-step discovery process defined in `core-policies.md`. Do not skip steps 1-7 (research) to jump to step 10 (implement).

---

## TDD Workflow

Use Test-Driven Development for all business logic, API endpoints, and governance code.

### Red-Green-Refactor Cycle

1. **Red:** Write a failing test that describes the desired behavior
2. **Green:** Write the minimum code to make the test pass
3. **Refactor:** Improve code quality without changing behavior. Run tests after every refactor step.

### When to Use TDD

| Work Type | TDD Required? | Rationale |
|-----------|--------------|-----------|
| Business logic | Yes | Core behavior must be test-verified |
| API endpoints | Yes | Contracts must be validated |
| UI components | Recommended | Component behavior tests, not pixel tests |
| Configuration | No | Config changes are verified by integration tests |
| Documentation | No | Not executable |

---

## Commit Message Format

**TIER-1 rule.** Enforced by `commit-msg` hook.

```
<type>(<scope>): <description>

[optional body]

[optional footer]
```

**Types:** `feat`, `fix`, `docs`, `test`, `refactor`, `chore`, `style`, `perf`, `ci`, `build`, `revert`

**Rules:**
- Subject line max 72 characters
- Use imperative mood ("add feature" not "added feature")
- Reference ticket/issue in footer when applicable: `Refs: PROJ-042`
- Breaking changes noted in footer: `BREAKING CHANGE: description`

**Examples:**
```
feat(auth): add parental gate for settings access
fix(nav): prevent back navigation to onboarding after completion
docs(readme): update setup instructions for APEX framework
test(login): add unit tests for credential validation
```

---

## Session Protocol

### Session Start

1. Read the project CLAUDE.md (or equivalent context file)
2. Check `.governance/memory/` for active decisions and patterns relevant to your task
3. Identify which phase you're in (Design / Build / Verify / Ship)
4. Load governance modules relevant to the current phase
5. Review any incomplete work items from previous sessions

### Session Close

1. Run tests — verify all pass
2. Update any in-progress Implementation Pack sections
3. Commit all changes with conventional message format
4. Note any incomplete work items for the next session
5. If sprint boundary: consider running `/retro`

---

## Git Workflow

### Branch Strategy

```
feature/*  →  dev  →  main
fix/*      →  dev
docs/*     →  dev
```

### Branch Naming

```
<type>/<short-description>
```

Examples: `feature/parental-gate`, `fix/navigation-crash`, `docs/training-curriculum`

### Merge Rules

- Feature branches merge to `dev` via pull request
- `dev` merges to `main` at sprint boundaries
- Use `--no-ff` for merge commits (preserves branch history)
- Delete feature branch after merge

---

## Quality Gates

### Pre-Commit (enforced by hooks)

- [ ] Build passes (if applicable)
- [ ] Tests pass
- [ ] Lint clean
- [ ] No secrets in staged files (TIER-0)
- [ ] Protected files not modified without approval (TIER-0)
- [ ] Commit message format valid (TIER-1)

### Pre-Merge (checked in PR review)

- [ ] All pre-commit checks pass
- [ ] Code review completed
- [ ] Coverage meets threshold (>=70% overall)
- [ ] No TIER-0 or TIER-1 violations
- [ ] CHANGELOG updated (if source files changed)
- [ ] Implementation Pack updated (if feature work)

### Pre-Release

- [ ] All pre-merge checks pass
- [ ] E2E tests pass
- [ ] Security scan clean
- [ ] Documentation updated
- [ ] Version bumped

---

## Merge Checklist

Before merging any branch, verify:

1. Tests pass on CI
2. Lint is clean
3. Coverage meets threshold for the tier of code being changed
4. CHANGELOG has an entry under `[Unreleased]`
5. No secrets in any committed file
6. PR description explains the WHY, not just the WHAT
7. At least one approval (if team size > 1)
