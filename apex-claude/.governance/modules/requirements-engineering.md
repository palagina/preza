# APEX — Requirements Engineering Module v1.0.0

> **Module:** requirements-engineering
> **Load:** BA work, requirements, traceability tasks
> **TIER:** TIER-1 (traceability)

---

## Requirement ID Format

Projects may define their own REQ-ID format. The recommended pattern:

```
REQ-[CATEGORY]-[NUMBER]
```

Example: `REQ-SEC-001`, `REQ-FUNC-042`, `REQ-NFR-003`

**Categories:** FUNC (functional), NFR (non-functional), SEC (security), COMP (compliance), PERF (performance)

## Requirement Lifecycle

```
DRAFT → REVIEW → APPROVED → IMPLEMENTED → VERIFIED → [DEPRECATED]
```

| Status | Meaning |
|--------|---------|
| DRAFT | Initial capture, may be incomplete |
| REVIEW | Under review by stakeholders |
| APPROVED | Accepted, ready for implementation |
| IMPLEMENTED | Code exists that addresses this requirement |
| VERIFIED | Tests confirm the implementation is correct |
| DEPRECATED | No longer applicable (document why) |

## Traceability

Each requirement should be traceable to:
- **Implementation:** Which files/functions implement it
- **Tests:** Which tests verify it
- **Decision:** Which decision records relate to it

Traceability can be tracked via:
- CSV matrix (for formal projects)
- Implementation Pack cross-references (for agile projects)
- Memory YAML `relates_to` fields (for lightweight tracking)

## Acceptance Criteria Standards

All ACs use **GIVEN/WHEN/THEN** format:

```
GIVEN [precondition]
WHEN [action]
THEN [expected result]
```

Rules:
- One AC per testable behavior
- Bold keywords (GIVEN, WHEN, THEN) in documents
- Include happy path AND error cases
- Include edge cases (empty state, boundaries, failures)
- Every AC must map to at least one test

## Quality Gates by TIER

| TIER | Implementation | Verification |
|------|---------------|-------------|
| TIER-0 | 100% implemented | 100% verified |
| TIER-1 | 100% implemented | 95% verified |
| TIER-2 | 80% implemented | Best effort |
| TIER-3 | Optional | Optional |
