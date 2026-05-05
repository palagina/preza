# APEX — Phase Workflow Module v1.0.0

> **Module:** phase-workflow
> **Load:** When starting new features or planning work
> **TIER:** TIER-2 advisory (Phase 1 deployment), promotes to TIER-1 (Phase 2+, week 3)

---

## Phase-Ordered Development

All non-trivial work follows a strictly sequential phase model. Phases cannot be skipped. Each phase produces artifacts that the next phase consumes.

**Evidence:** DDE PDR-001 — 64 sprints of data showing that skipping discovery/design phases causes rework averaging 2.3x the original estimate.

---

## 4-Phase Model (Default)

Use for most work items. Simple, covers the essentials.

```
Design  →  Build  →  Verify  →  Ship
```

| Phase | Purpose | Primary Persona | Key Outputs |
|-------|---------|----------------|-------------|
| **Design** | Understand requirements, plan approach | Architect / BA | Implementation Pack §1-3, Decision Records |
| **Build** | Implement with TDD | Developer | Code, tests, Implementation Pack §5 |
| **Verify** | Test, review, validate quality | Quality Engineer | Test results, Implementation Pack §6 |
| **Ship** | Document, hand over, deploy | Developer | CHANGELOG, docs, Implementation Pack §7 |

### Phase Transitions

| From → To | Gate | Mandatory? |
|-----------|------|-----------|
| Design → Build | Implementation Pack §1-3 complete. If significant decision: Contrarian review. | Yes |
| Build → Verify | All tests pass. Coverage meets threshold. No TIER-0 violations. | Yes |
| Verify → Ship | QA sign-off. All acceptance criteria met. | Yes |

---

## 7-Phase Model (Expanded)

Use for complex features, new architectural patterns, or when the problem space is unclear.

```
Vision → Concept → Blueprint → Specification → Build → Verify → Ship
```

| Phase | Purpose | Primary Persona | Key Outputs |
|-------|---------|----------------|-------------|
| **Vision** | Define the problem, align stakeholders | BA / Product | Problem statement, success criteria |
| **Concept** | Explore solution space, assess feasibility | Architect | Concept document (`concept-req` template) |
| **Blueprint** | Detailed technical design | Architect | Architecture decisions, API contracts |
| **Specification** | Detailed requirements with acceptance criteria | BA | Implementation Pack §1-4, specs |
| **Build** | Implement with TDD | Developer | Code, tests |
| **Verify** | Test, review, validate | Quality Engineer | Test results, quality report |
| **Ship** | Document, deploy, retrospect | Developer / All | CHANGELOG, docs, retro |

### Challenge Gates (7-Phase Only)

**Mandatory Contrarian review after:** Vision, Concept, Blueprint.

After each design phase, spawn the Contrarian persona using the partial-briefing protocol:
1. Provide problem + constraints + focus areas (NOT the proposed solution)
2. Contrarian generates up to 3 classified alternatives
3. Provide full briefing including proposed solution and rejected alternatives
4. Contrarian compares, scrutinizes, presents findings
5. Architect/BA acknowledges findings and decides

See `.governance/personas/contrarian.md` and `.governance/templates/contrarian-briefing.v1.0.0.md`.

---

## Phase Tracking

Track the current phase in the Implementation Pack metadata:

```yaml
# Implementation Pack header
phase: build          # design | build | verify | ship
phase_model: 4        # 4 or 7
challenge_gates: 0    # Number of Contrarian reviews completed
```

Update the phase field when transitioning. This enables the prompt-gate hook (Phase 2+) to verify phase compliance.

---

## Enforcement Schedule

| Framework Deployment Phase | Phase Workflow Enforcement |
|---------------------------|--------------------------|
| Phase 1 (weeks 1-2) | TIER-3 advisory: info message if phase appears skipped |
| Phase 2+ (week 3 onward) | TIER-1 enforced: warn + confirm if phase is skipped |

**Bootstrapping exemption:** Phase 1 of framework deployment is exempt from phase enforcement because it IS the phase that creates this module. This debate document served as the Design + Challenge phases for the unification work.

---

## Phase-Persona Mapping

Which personas are active (primary/secondary) in each phase:

### 4-Phase Model

| Phase | Primary | Secondary (optional) |
|-------|---------|---------------------|
| Design | Architect | BA (requirements), Contrarian (challenge) |
| Build | Developer | QE (test planning) |
| Verify | Quality Engineer | Developer (fix findings) |
| Ship | Developer | Improvement Engineer (retro) |

### 7-Phase Model

| Phase | Primary | Secondary |
|-------|---------|-----------|
| Vision | BA | — |
| Concept | Architect | BA |
| Blueprint | Architect | Contrarian (mandatory challenge) |
| Specification | BA | QE (testability review) |
| Build | Developer | QE (test planning) |
| Verify | Quality Engineer | Developer |
| Ship | Developer | Improvement Engineer |

---

## Quick-Path for Small Changes

Not all work needs the full phase model. Use this decision tree:

```
Is it a bug fix < 4 hours, affecting ≤ 5 files, in a single domain?
  → YES: Skip to Build phase. No Implementation Pack needed.
  → NO: Follow the phase model.

Is it a documentation-only change?
  → YES: Skip to Ship phase. No Implementation Pack needed.
  → NO: Follow the phase model.

Is it a new feature or architectural change?
  → YES: Full phase model. Implementation Pack required.
```

This prevents phase-workflow overhead for trivial changes while enforcing it for work that benefits from structured phases.
