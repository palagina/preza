# Spec Quality Rubric v1.0.0

<!-- Template Version: 1.0.0 | Score specifications before accepting for implementation -->

## Scoring

Rate each dimension 0-4. Total max: 20.

| Score | Meaning |
|-------|---------|
| 0 | Missing — dimension not addressed |
| 1 | Inadequate — present but unusable |
| 2 | Partial — covers basics, has gaps |
| 3 | Good — covers most cases, minor gaps |
| 4 | Complete — thorough, no significant gaps |

## Dimensions

| # | Dimension | 0 (Missing) | 2 (Partial) | 4 (Complete) |
|---|-----------|------------|-------------|-------------|
| D1 | **Completeness** | No ACs defined | Some ACs, obvious gaps | All ACs including edge cases and error states |
| D2 | **Clarity** | Ambiguous, multiple interpretations | Mostly clear, some ambiguity | Unambiguous, specific, measurable |
| D3 | **Testability** | Cannot be tested as written | Some ACs testable, some vague | Every AC maps to a concrete test |
| D4 | **Feasibility** | Technically infeasible or unknown | Some unknowns, needs spikes | Fully feasible with known technology |
| D5 | **Consistency** | Contradicts other specs or decisions | Minor conflicts, resolvable | Consistent with all related specs and decisions |

## Grades

| Grade | Score | Meaning |
|-------|-------|---------|
| **A** | 17-20 | Excellent — ready for implementation |
| **B** | 13-16 | Good — minor improvements recommended |
| **C** | 9-12 | Adequate — address gaps before building |
| **D** | 5-8 | Poor — significant rework needed |
| **F** | 0-4 | Failing — not ready for any use |

## Review Tiers

| Tier | Minimum Grade | Review Type | When to Use |
|------|--------------|-------------|-------------|
| **Minimal** | C (9+) | Self-review by author | Small bug fixes, minor features |
| **Standard** | B (13+) | Peer review (Architect + QE) | Standard features, API changes |
| **Full** | A (17+) | Deep review (all personas) | Architecture changes, security features, COPPA-related |

## Scorecard

```
Spec: [name]
Date: [YYYY-MM-DD]
Reviewer: [persona]

D1 Completeness:  [0-4] — [brief justification]
D2 Clarity:       [0-4] — [brief justification]
D3 Testability:   [0-4] — [brief justification]
D4 Feasibility:   [0-4] — [brief justification]
D5 Consistency:   [0-4] — [brief justification]

Total: [X]/20 — Grade: [A/B/C/D/F]
Review Tier Required: [Minimal/Standard/Full]
Verdict: [APPROVED / REVISE / REJECT]
```
