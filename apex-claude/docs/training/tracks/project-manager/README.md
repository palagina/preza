# Project Manager Track

## L1: Starter (1-2 hours)

### What is APEX?
APEX is an AI governance framework. It ensures AI coding assistants (Claude Code, Copilot) follow your project's rules. Think of it as automated quality control for AI-assisted development.

### The TIER System
Your primary tool for understanding governance:

```mermaid
graph LR
    subgraph "Enforcement Severity"
        T0["TIER-0<br/>BLOCK<br/><i>Commit rejected</i>"]
        T1["TIER-1<br/>WARN + CONFIRM<br/><i>Warning displayed</i>"]
        T2["TIER-2<br/>WARN + SUGGEST<br/><i>Suggestion shown</i>"]
        T3["TIER-3<br/>INFO<br/><i>Info message</i>"]
    end

    T0 -.- A0["PM: Investigate<br/>immediately"]
    T1 -.- A1["PM: Review in<br/>standup"]
    T2 -.- A2["PM: Track trends<br/>for promotion"]
    T3 -.- A3["PM: Ignore unless<br/>pattern emerges"]

    style T0 fill:#c0392b,color:#fff
    style T1 fill:#e67e22,color:#fff
    style T2 fill:#f1c40f,color:#000
    style T3 fill:#3498db,color:#fff
```

| TIER | What Happens | PM Action |
|------|-------------|-----------|
| TIER-0 (BLOCK) | Commit rejected | Investigate immediately — something unsafe was attempted |
| TIER-1 (WARN) | Warning displayed | Review during standup — pattern may need process change |
| TIER-2 (SUGGEST) | Suggestion shown | Track trends — frequent suggestions may warrant TIER-1 promotion |
| TIER-3 (INFO) | Info message | Ignore unless pattern emerges |

### What AI Agents See
When a developer activates an AI agent, it loads:
1. **Core policies** — TIER rules, anti-fabrication protocol, protected files
2. **Role-specific modules** — Developer loads dev-workflow + testing; BA loads requirements
3. **Persona instructions** — How to behave in each role (Developer, Architect, etc.)

### Configuration: starter.config.yml
This file configures the framework for your project. Key fields for PMs:
- `team.size` — Affects which SDLC loops are active
- `team.roles` — Which roles are on the team (determines available personas)
- `governance.phase-model` — 4-phase (default) or 7-phase (complex projects)
- `governance.enforcement.tier*` — Which tiers are enabled

### Checkpoint Exercise
- EX-PM-L1-01: Read `starter.config.yml` and identify the current team configuration
- EX-PM-L1-02: Look at `.governance/enforcement-registry.yml` and list which rules are enabled

---

## L2: Practitioner (3-4 hours)

### Sprint Health Dashboard
The `/health` command shows 6 success metrics. As PM, you should review these weekly:

| Metric | What It Tells You | Red Flag |
|--------|------------------|----------|
| Enforcement coverage | % of critical rules automated | <60% means rules exist but aren't enforced |
| Hook bypass frequency | How often devs bypass governance | >5/sprint means governance is too restrictive or wrong |
| Phase compliance | Are stories following Design→Build→Verify→Ship? | <70% means phases are being skipped |
| Contrarian finding rate | Are design reviews finding real issues? | <10% means reviews are superficial |
| Decision record creation | Are significant choices documented? | 0 for 2+ sprints means decisions are invisible |
| Spec quality average | How good are the specifications? | <C means specs are too vague to build from |

### Decision Tracking
Every significant decision creates a YAML file in `.governance/memory/decisions/`. As PM:
- Review new decisions weekly (they appear in git history)
- Flag decisions with `status: draft` that haven't been promoted to `accepted`
- Use decisions in sprint planning to inform scope and risk

### Risk Integration

```mermaid
graph LR
    subgraph "TIER Violations → Risk Categories"
        T0V["Recurring TIER-0<br/>bypasses"] --> SEC["Security Risk<br/>Escalate to stakeholder"]
        T1V["Frequent TIER-1<br/>warnings"] --> QUAL["Quality Risk<br/>Discuss in retro"]
        LOW["Low phase<br/>compliance"] --> SCOPE["Scope Risk<br/>Stories underspecified"]
        SKIP["Decision records<br/>missing"] --> KNOW["Knowledge Risk<br/>Decisions invisible"]
    end

    style SEC fill:#c0392b,color:#fff
    style QUAL fill:#e67e22,color:#fff
    style SCOPE fill:#f1c40f,color:#000
    style KNOW fill:#9b59b6,color:#fff
```

### Checkpoint Exercises
- EX-PM-L2-01: Run `/health` and interpret each metric
- EX-PM-L2-02: Review `.governance/memory/decisions/` and summarize recent decisions
- EX-PM-L2-03: Map current hook bypass count to a risk level

---

## L3: Advanced (2-3 hours)

### Multi-Team Rollout

```mermaid
gantt
    title APEX Rollout Plan
    dateFormat  YYYY-MM-DD
    axisFormat  %b %d

    section Phase 1: Hooks Only
    Install hooks + TIER-0/1          :p1, 2026-04-14, 14d

    section Phase 2: Personas
    Developer persona                 :p2a, after p1, 7d
    Contrarian persona                :p2b, after p2a, 7d

    section Phase 3: Full Framework
    TIER-2/3 + phase workflow         :p3a, after p2b, 7d
    Retros with success metrics       :p3b, after p3a, 7d
```

**Phase 1 (Week 1-2):** Install hooks only. TIER-0 + TIER-1 enabled. No personas. Let the team experience automated governance passively.

**Phase 2 (Week 3-4):** Introduce personas. Start with Developer persona. Add Contrarian after the team is comfortable.

**Phase 3 (Week 5+):** Enable TIER-2/3. Introduce phase workflow. Begin retrospectives with success metrics.

### Custom Metrics
Add project-specific metrics to `process-improvement.md`. Common additions:
- Sprint velocity (story points completed)
- Rework rate (% of stories requiring fix cycles)
- Mean time to merge (from PR creation to merge)

### Stakeholder Reporting
Template for stakeholder updates using governance data:
1. Sprint health (6 metrics, traffic light)
2. Key decisions made (from `.governance/memory/decisions/`)
3. Risks identified (from Contrarian findings and TIER violations)
4. Improvement actions (from retro action items)

### Governance Change Oversight

As PM, monitor governance changes happening on the project:

```mermaid
graph TD
    AUDIT["Review audit-log.yml<br/>periodically"] --> EMERG{"Emergency<br/>overrides?"}
    EMERG -->|Yes| FOLLOWUP["Ensure follow-up GCR<br/>filed within 24h"]
    EMERG -->|No| BACKLOG{"Stale GCRs?<br/>(>2 weeks proposed)"}
    BACKLOG -->|Yes| RESOLVE["Resolve: approve,<br/>reject, or revise"]
    BACKLOG -->|No| FREQ{"Frequent governance<br/>changes?"}
    FREQ -->|Yes| SIMPLIFY["Framework may need<br/>simplification"]
    FREQ -->|No| HEALTHY["Governance healthy"]

    style EMERG fill:#c0392b,color:#fff
    style HEALTHY fill:#27ae60,color:#fff
```

- **Audit log:** Review `.governance/audit-log.yml` for governance changes
- **Emergency overrides:** Any `EMERGENCY_OVERRIDE` entry requires a follow-up GCR within 24 hours
- **GCR backlog:** Track open GCRs in `.governance/change-requests/` — stale proposals should be resolved
- **Risk signal:** Frequent governance changes may indicate the framework needs simplification
- **Stakeholder reporting:** Include GCR count (filed/approved/emergency) per sprint

### Checkpoint Exercises
- EX-PM-L3-01: Create a rollout plan for introducing APEX to a new team
- EX-PM-L3-02: Define 2 custom metrics for your project and add them to process-improvement.md
- EX-PM-L3-03: Review the audit-log.yml and produce a governance health summary
