# APEX — Testing & Quality Module v1.0.0

> **Module:** testing-quality
> **Load:** QA tasks, test planning, quality reviews
> **TIER:** TIER-1 (coverage targets)

---

## Coverage Targets

| Code Category | Target | Rationale |
|--------------|--------|-----------|
| Business logic | >= 70% | Core behavior must be test-verified |
| Security-critical (auth, COPPA, encryption) | 100% | No gaps in safety-critical code |
| UI components | >= 50% | Behavior tests, not pixel tests |
| Configuration | N/A | Verified by integration tests |
| Generated code | N/A | Don't test generated code |

## Test Naming

```
methodName_condition_expectedResult
```

Examples: `login_validCredentials_returnsSuccess`, `calculateTotal_emptyCart_returnsZero`

## Test Structure

Use GIVEN/WHEN/THEN comments in test code:
```
// GIVEN a user with valid credentials
// WHEN they submit the login form
// THEN they are redirected to the home screen
```

## Test Pyramid

| Layer | Proportion | Focus |
|-------|-----------|-------|
| Unit tests | 70% | Business logic, utilities, view models |
| Integration tests | 20% | API contracts, database, component interaction |
| E2E tests | 10% | Critical user flows, smoke tests |

## Quality Gates (from QE persona)

1. Build passes
2. Lint clean
3. Unit tests pass
4. Coverage meets thresholds (by category)
5. No TIER-0 violations
6. Acceptance criteria verified
7. Security scan clean (if applicable)

## Spec Quality Rubric

See `.governance/templates/spec-quality-rubric.v1.0.0.md` for the 5-dimension scoring system. Score specs before accepting them for testing.

**Note on DDE web patterns:** DDE's coverage contracts and test pyramid ratios were validated on TypeScript/Playwright web applications. For Android/Compose projects, Virsaitis' `android-testing` skill takes precedence for stack-specific patterns. The generic ratios above apply to framework governance code and non-platform-specific logic.
