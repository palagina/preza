# Implementation Pack v1.0.0

<!-- Template Version: 1.0.0 | MAJOR: section changes | MINOR: new fields | PATCH: wording -->

> **Story/Feature:** [Title]
> **Pack ID:** PACK-[YYYYMMDD]-[short-name]
> **Phase:** [design | build | verify | ship]
> **Phase Model:** [4 | 7]
> **Created:** [YYYY-MM-DD]
> **Last Updated:** [YYYY-MM-DD]

---

## Section 1: Overview (Owner: BA)

### User Story
**As a** [user type]
**I want to** [action]
**So that** [benefit]

### Business Objective
[Why this feature matters]

### Scope
- [In scope item 1]
- [In scope item 2]

### Out of Scope
- [Explicitly excluded item 1]

---

## Section 2: Requirements & Acceptance Criteria (Owner: BA)

### Acceptance Criteria

**AC-1:** [Title]
**GIVEN** [precondition]
**WHEN** [action]
**THEN** [expected result]

**AC-2:** [Title]
**GIVEN** [precondition]
**WHEN** [action]
**THEN** [expected result]

### Non-Functional Requirements

| NFR | Target | Source |
|-----|--------|--------|
| Performance | [metric] | [source document] |
| Accessibility | [standard] | [source document] |
| Security | [requirement] | [source document] |

### Open Questions

| # | Question | Status | Answer | Answered By |
|---|----------|--------|--------|-------------|
| 1 | [question] | OPEN | — | — |

> **WARNING:** Do NOT act on open questions autonomously. Wait for stakeholder answers.

---

## Section 3: Technical Design (Owner: Architect)

### Approach
[Technical approach description]

### Implementation Plan

| # | Task | Estimate | Dependencies |
|---|------|----------|-------------|
| 1 | [task] | [S/M/L] | [deps] |

### API Contracts
[If applicable]

### Dependencies
[External dependencies, libraries, services]

---

## Section 3.5: Contrarian Briefing (Owner: Architect/BA)

> Fill this section DURING the design phase, before spawning the Contrarian.

### Part A (Contrarian reads first)

**Problem Statement:** [What needs to be solved]

**Hard Constraints:**
- [Constraint 1]
- [Constraint 2]

**Focus Areas:** [What should the Contrarian stress-test?]

### Part B (Contrarian reads after generating alternatives)

**Proposed Solution:** [The chosen approach]

**Rejected Alternatives:**

| Alternative | Why Rejected |
|-------------|-------------|
| [Option A] | [Reason] |

**Known Accepted Risks:**
- [Risk 1: we know this and accept it because...]

### Part C (Contrarian fills)

**Contrarian Findings:** [Paste Contrarian output here after review]
**Verdict:** [CHALLENGE_SUSTAINED / CHALLENGE_NOTED / NO_SIGNIFICANT_ISSUES]

---

## Section 4: Test Plan (Owner: QE)

### Test Scenarios

| # | Scenario | AC Ref | Type | Priority |
|---|----------|--------|------|----------|
| 1 | [scenario] | AC-1 | Unit | P0 |

### Coverage Targets

| Component | Target | Rationale |
|-----------|--------|-----------|
| [component] | [%] | [why] |

---

## Section 5: Implementation Log (Owner: Developer)

### Branch
`feature/[branch-name]`

### Tasks

| # | Task | Status | Commit |
|---|------|--------|--------|
| 1 | [task] | [done/in-progress/blocked] | [hash] |

### Decisions Made During Build

| Decision | Rationale | Record |
|----------|-----------|--------|
| [what] | [why] | [DEC-ID or "minor"] |

---

## Section 6: Test Results (Owner: QE)

### Results

| # | Scenario | Result | Notes |
|---|----------|--------|-------|
| 1 | [scenario] | PASS/FAIL | [notes] |

### Coverage

| Component | Target | Actual | Status |
|-----------|--------|--------|--------|
| [component] | [%] | [%] | PASS/FAIL |

### Known Issues
- [Issue description, severity, plan to address]

---

## Section 7: Handover (Owner: Developer)

### What Was Built
[Summary of implementation]

### How to Use
[User-facing description or demo steps]

### Known Limitations
- [Limitation 1]

### Lessons Learned
- [Insight from this implementation]

---

## Section 8: Sign-off

- [ ] **BA:** Requirements met, ACs verified
- [ ] **Developer:** Code complete, tests pass, docs updated
- [ ] **QE:** Quality gates passed, coverage met, no critical findings

---

## Section 9: Change Log

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0 | [date] | [who] | Initial creation |
