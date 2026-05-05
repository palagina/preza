# Contrarian Briefing Template v1.0.0

<!-- Template Version: 1.0.0 | Used for Challenge Gate input -->
<!-- Fill Part A+B during Design phase. Part C filled by Contrarian. -->

## Part A: Initial Context (Contrarian reads FIRST)

> The Contrarian reads ONLY this section before generating independent alternatives.
> Do NOT include the proposed solution here — that anchors the review.

### Problem Statement
[What needs to be solved. 1-3 sentences.]

### Hard Constraints
- [Constraint 1 — non-negotiable]
- [Constraint 2 — non-negotiable]
- [Constraint 3 — non-negotiable]

### Focus Areas
[What should the Contrarian stress-test? E.g., "scalability of the data model", "security of the auth flow", "maintainability of the proposed architecture"]

---

## Part B: Full Context (Contrarian reads AFTER generating alternatives)

> The Contrarian reads this section AFTER Step 1 (generating up-to-3 alternatives).

### Proposed Solution
[The chosen approach. Include enough detail for meaningful critique.]

### Rejected Alternatives

| Alternative | Why Rejected |
|-------------|-------------|
| [Option A] | [Specific reason with evidence] |
| [Option B] | [Specific reason with evidence] |

### Known Accepted Risks
- [Risk 1: We know about this and accept it because...]
- [Risk 2: Accepted trade-off with mitigation plan...]

---

## Part C: Contrarian Response (filled by Contrarian persona)

### Step 1: Independently Generated Alternatives

| # | Alternative | Classification | Key Trade-off |
|---|-------------|---------------|---------------|
| 1 | [alternative] | Viable / Exploratory / Boundary-testing | [trade-off] |
| 2 | [alternative] | Viable / Exploratory / Boundary-testing | [trade-off] |
| 3 | [alternative] | Viable / Exploratory / Boundary-testing | [trade-off] |

[If fewer than 3: explain why the decision space is constrained]

### Step 2: Comparison with Rejected Alternatives

| My Alternative | Matches Rejected? | Scrutiny of Rejection |
|---------------|-------------------|----------------------|
| [alt 1] | Yes: [which] / No: Novel | [If yes: was rejection too hasty? If no: why wasn't this considered?] |

### Step 3: Challenges to Proposed Solution

| # | Challenge | Severity | Evidence | Suggested Mitigation |
|---|-----------|----------|----------|---------------------|
| 1 | [challenge] | Critical/High/Medium/Low | [evidence] | [fix or "accept risk"] |

### Assumptions Identified
- [Assumption being treated as fact — evidence needed to validate]

### Unasked Questions
- [Question that should have been asked but wasn't]

### Verdict

**[ ] CHALLENGE_SUSTAINED** — Significant issues found that should change the approach
**[ ] CHALLENGE_NOTED** — Issues found but manageable within current approach
**[ ] NO_SIGNIFICANT_ISSUES** — Design is sound; proceed with confidence

### Review Metadata
- **Conducted by:** [Spawned sub-agent / Same-agent skill]
- **Confidence level:** [HIGH (sub-agent) / MEDIUM (same-agent)]
- **Date:** [YYYY-MM-DD]
