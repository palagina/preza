# Business Analyst Track

## L1: Starter (1-2 hours)

### Your Governance Toolkit
As a BA, you interact with APEX through:
- **BA Persona** — AI agent configured for requirements work
- **Implementation Pack** — The living document per feature (9 sections, you own §1-2)
- **Concept-Req Template** — For exploring unclear problem spaces
- **Domain-Req Template** — For complex domain modeling

### Acceptance Criteria Format
All ACs use GIVEN/WHEN/THEN:
```
GIVEN a logged-in parent
WHEN they tap the Settings icon
THEN the parental gate puzzle appears
```

Rules: bold keywords, one AC per testable behavior, include error cases, never use code blocks.

### Open Questions Protocol
Track unknowns in the Implementation Pack §2. **Critical rule:** mark questions OPEN and do NOT act on them autonomously. Wait for stakeholder answers.

### Checkpoint Exercises
- EX-BA-L1-01: Create an Implementation Pack §1-2 for a sample feature using the template
- EX-BA-L1-02: Write 5 acceptance criteria (3 happy path + 2 error cases) in GIVEN/WHEN/THEN

---

## L2: Practitioner (3-4 hours)

### Implementation Pack Workflow
1. **Design phase:** Fill §1 (Overview) and §2 (Requirements & ACs)
2. Hand off to Architect for §3 (Technical Design) and §3.5 (Contrarian Briefing)
3. QE reviews ACs for testability and creates §4 (Test Plan)
4. Developer implements (§5), QE verifies (§6), all contribute to §7 (Handover)
5. Sign-off in §8

### Requirement Traceability
For formal projects, link requirements to implementation and tests:
- REQ-ID format: `REQ-{CATEGORY}-{NUMBER}` (e.g., REQ-FUNC-001)
- Track in Implementation Pack or traceability CSV
- Every AC should map to at least one test

### Template Selection

```mermaid
flowchart TD
    START["New Work Item"] --> Q1{"Problem<br/>well-understood?"}
    Q1 -->|Yes| PACK["Implementation Pack<br/>v1.0.0"]
    Q1 -->|No| Q2{"Domain<br/>complexity?"}
    Q2 -->|Simple| CONCEPT["Concept-Req<br/>v1.0.0"]
    Q2 -->|Complex DDD| DOMAIN["Domain-Req<br/>v1.0.0"]
    CONCEPT -->|"Validated"| PACK
    DOMAIN -->|"Modeled"| PACK
    PACK --> BUILD["Ready for Build phase"]

    style PACK fill:#27ae60,color:#fff
    style CONCEPT fill:#f39c12,color:#000
    style DOMAIN fill:#8e44ad,color:#fff
    style BUILD fill:#3498db,color:#fff
```

| Situation | Use This |
|-----------|----------|
| Standard feature | Implementation Pack |
| Unclear problem space | Concept-Req → validate → promote to Pack |
| Complex domain modeling | Domain-Req → model → feed into Pack |
| Significant decision | Decision Record (via `/decide`) |

### Checkpoint Exercises
- EX-BA-L2-01: Complete a full Implementation Pack §1-4 for a real feature
- EX-BA-L2-02: Use the Concept-Req template to explore an unclear requirement
- EX-BA-L2-03: Score a specification against the Spec Quality Rubric

---

## L3: Advanced (2-3 hours)

### Source Analysis
For complex features with multiple input sources:
1. Inventory all source documents (specs, designs, emails, meeting notes)
2. Extract requirements from each
3. Cross-reference for conflicts and gaps
4. Document the gap report in the Implementation Pack

### Custom Templates
Adapt templates for your domain. Follow SemVer: MAJOR = section changes, MINOR = new fields, PATCH = wording. Version bump required on any modification.

### Cross-Concern Analysis
For features touching security (COPPA), accessibility, or performance: load the corresponding governance module and verify compliance requirements are captured in ACs.

### Checkpoint Exercises
- EX-BA-L3-01: Conduct a source analysis exercise with 3 conflicting input documents
- EX-BA-L3-02: Customize the Implementation Pack template for a domain-specific workflow
