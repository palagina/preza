# APEX — Integration Patterns Module v1.0.0

> **Module:** integration-patterns
> **Load:** Cross-component work, architecture design, persona coordination
> **TIER:** TIER-2 (quality standard)

---

## Persona Collaboration Triggers

Which personas should collaborate for different work types:

| Work Type | Primary | Secondary | Trigger |
|-----------|---------|-----------|---------|
| New feature (standard) | Developer | QE (test planning) | Any feature story |
| New feature (complex) | Architect | Contrarian (challenge gate) | Architecture-impacting feature |
| Bug fix (simple) | Developer | — | < 4 hours, ≤ 5 files |
| Bug fix (complex) | Developer | QE (regression analysis) | Crosses module boundaries |
| Security feature | Developer | QE (security testing) | Any auth/encryption/COPPA work |
| Requirements gathering | BA | Architect (feasibility) | New epic or unclear scope |
| Design review | Architect | Contrarian (mandatory) | After Design/Blueprint phase |
| Sprint retrospective | Improvement Engineer | All (feedback) | Sprint boundary |

## Cross-Component Communication

When features span multiple components:

1. **Define interfaces first** — agree on the contract before implementing either side
2. **Test at the boundary** — integration tests at component boundaries, not just unit tests
3. **Document assumptions** — each side's assumptions about the other's behavior
4. **Version contracts** — API contracts carry version numbers; breaking changes require a decision record

## Dependency Management

- Prefer explicit dependencies over implicit ones
- Document external service dependencies in the Implementation Pack §3
- For each dependency, define: what happens when it's unavailable (graceful degradation)

## Conflict Resolution (1+1 Model)

When primary and secondary personas disagree:

1. Secondary **flags** the conflict with evidence
2. Primary **acknowledges** the flag with rationale
3. Both perspectives are **recorded** in the Implementation Pack or Decision Record
4. Primary makes the final call
5. If the disagreement is fundamental (TIER-0 implications), **escalate** to stakeholder
