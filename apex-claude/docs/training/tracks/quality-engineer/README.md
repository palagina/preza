# Quality Engineer Track

## L1: Starter (1-2 hours)

### Quality Gates

```mermaid
graph TD
    subgraph "Automated (Hooks)"
        H1["T0-SECRET<br/>Secret scan"]
        H2["T0-PROTECTED<br/>Protected files"]
        H3["T1-COVERAGE<br/>Coverage threshold"]
    end

    subgraph "Manual (QE-Driven)"
        M1["Spec Quality Rubric<br/>Score before Build"]
        M2["Implementation Pack §4<br/>Test plan"]
        M3["Implementation Pack §6<br/>Test results"]
    end

    subgraph "Tracked (Metrics)"
        S1["6 Success Metrics<br/>Reviewed in retros"]
    end

    H1 & H2 & H3 --> COMMIT["Commit Quality"]
    M1 & M2 & M3 --> FEATURE["Feature Quality"]
    S1 --> PROCESS["Process Quality"]

    style COMMIT fill:#27ae60,color:#fff
    style FEATURE fill:#3498db,color:#fff
    style PROCESS fill:#8e44ad,color:#fff
```

| Level | Mechanism | Your Role |
|-------|-----------|-----------|
| Pre-commit hooks | Automated (secret scan, format, coverage) | Review TIER-0/1 failures in team standup |
| Spec quality rubric | Manual (you score specs) | Score every spec before Build phase |
| Implementation Pack §4/§6 | Manual (you fill test plan + results) | Own test planning and verification |
| Success metrics | Tracked (6 indicators) | Review in retrospectives |

### TIER-to-Quality Mapping
- TIER-0 violations = **Critical defects** — block everything
- TIER-1 violations = **Major defects** — must address before merge
- TIER-2 violations = **Minor defects** — should address, can defer
- TIER-3 = **Improvements** — nice to have

### Coverage Targets
- Business logic: >= 70%
- Security-critical: 100% (auth, COPPA, encryption)
- UI components: >= 50%

### Checkpoint Exercises
- EX-QE-L1-01: Review the enforcement-registry.yml and identify which rules are quality-related
- EX-QE-L1-02: Score a sample specification using the Spec Quality Rubric

---

## L2: Practitioner (3-4 hours)

### Test Planning Workflow
1. Receive Implementation Pack with §1-3 filled
2. Review ACs for testability (Specific, Measurable, Complete, Independent)
3. Create test scenarios in §4 mapped to ACs
4. Define coverage targets per component
5. Hand back to Developer for implementation

### Spec Quality Rubric (Detailed)
Score on 5 dimensions (0-4 each, max 20):
- D1 Completeness: Are all ACs present including edge cases?
- D2 Clarity: Is every AC unambiguous?
- D3 Testability: Can every AC be directly tested?
- D4 Feasibility: Is the design buildable with known tech?
- D5 Consistency: Does it align with other specs and decisions?

Grade: A (17-20), B (13-16), C (9-12), D (5-8), F (0-4)

### Finding Format
Every QE finding includes:
- Severity (Critical/High/Medium/Low)
- Category (Bug/Coverage Gap/Standards/Security)
- Location (file:line)
- Description + Impact + Fix suggestion
- AC reference

### Checkpoint Exercises
- EX-QE-L2-01: Create a test plan for a feature with 5 ACs
- EX-QE-L2-02: Score 3 specs using the rubric and justify each dimension score
- EX-QE-L2-03: Write 3 findings in the structured format for a code review

---

## L3: Advanced (2-3 hours)

### Compliance Audits
For COPPA, security, or accessibility compliance:
1. Load `security-controls.md` module
2. Map compliance requirements to test scenarios
3. Verify 100% coverage on security-critical code
4. Document compliance status in Implementation Pack §6

### Custom Quality Rules
Add project-specific quality checks:
1. Write a check script in `scripts/hooks/checks/`
2. Register in `enforcement-registry.yml`
3. Choose appropriate TIER (most quality rules are TIER-2)

### Regression Management
For regression-heavy sprints:
1. Baseline: identify all failing tests
2. Diagnose: root cause each failure (don't fix yet)
3. Fix: address in priority order (Critical → High → Medium)
4. Verify: re-run full suite after each fix batch

### Checkpoint Exercises
- EX-QE-L3-01: Conduct a COPPA compliance audit against the security-controls module
- EX-QE-L3-02: Create a custom TIER-2 quality check for your project
