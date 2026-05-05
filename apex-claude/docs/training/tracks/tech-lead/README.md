# Tech Lead Track

## L1: Starter (1-2 hours)

### All-Role Overview
As Tech Lead, you oversee all roles and personas. Key concepts:
- **TIER system:** 4 levels of enforcement (BLOCK → INFO)
- **Phase workflow:** Design → Build → Verify → Ship (all work follows this)
- **1+1 model:** 1 primary persona + 0-1 secondary, scope isolation, garbage collection
- **Enforcement registry:** YAML source of truth driving automated hooks
- **Success metrics:** 6 indicators reviewed per sprint

### The 1+1 Persona Model

```mermaid
stateDiagram-v2
    [*] --> Primary: Session starts
    Primary --> Primary_Plus_Secondary: Spawn secondary<br/>(/challenge, QE review)
    Primary_Plus_Secondary --> Conflict_Surface: Secondary flags conflict
    Conflict_Surface --> Primary_Plus_Secondary: Primary acknowledges<br/>with rationale
    Primary_Plus_Secondary --> Primary: Sub-task complete<br/>(GC secondary context)
    Primary --> [*]: Session ends

    state Primary {
        [*] --> Active
        Active: Primary persona owns session
        Active: Determines scope & direction
    }

    state Primary_Plus_Secondary {
        [*] --> Working
        Working: Primary + Secondary active
        Working: Secondary handles sub-task
        Working: Max 1 secondary at a time
    }
```

- One **primary** persona owns the session (determines scope)
- One **secondary** persona handles sub-tasks (review, testing, challenge)
- Conflicts are **surfaced** (flagged by secondary, acknowledged by primary)
- Secondary context is **garbage-collected** after sub-task — only output persists
- **Never** run 2 co-equal personas in the same context

### Checkpoint Exercises
- EX-TL-L1-01: Read all 6 persona files in `.governance/personas/` and summarize each in one sentence
- EX-TL-L1-02: Trace a feature from Design through Ship, identifying which persona leads each phase

---

## L2: Practitioner (3-4 hours)

### Persona Coordination
Use the collaboration triggers table in `integration-patterns.md`:
- New feature → Developer (primary) + QE (secondary for test planning)
- Architecture decision → Architect (primary) + Contrarian (mandatory challenge)
- Sprint boundary → Improvement Engineer (primary) + all (feedback)

### Decision Protocol
Enforce these rules in design reviews:
1. One decision at a time
2. 2-3 options with trade-offs
3. Recommendation with rationale
4. Wait for confirmation
5. Record via `/decide`

### Contrarian Reviews
Ensure challenge gates happen after Design phases:
1. Architect fills Contrarian Briefing (§3.5 in Pack)
2. Contrarian receives partial briefing (problem + constraints)
3. Generates alternatives BEFORE seeing proposed solution
4. Full briefing → comparison → findings
5. Architect acknowledges each finding

### Checkpoint Exercises
- EX-TL-L2-01: Run a Contrarian review using `/challenge` on a real design decision
- EX-TL-L2-02: Review success metrics via `/health` and draft improvement actions
- EX-TL-L2-03: Facilitate a sprint retrospective using `/retro`

---

## L3: Advanced (2-3 hours)

### Framework Customization
Adapt APEX for your project:
- **Add modules:** New `.governance/modules/your-module.md` for project-specific governance
- **Add personas:** New `.governance/personas/your-persona.md` for domain roles
- **Add templates:** New `.governance/templates/your-template.v1.0.0.md` with SemVer
- **Add rules:** New entries in `enforcement-registry.yml` with check scripts
- **Stack adapters:** Customize `.governance/stack-adapters/` for your technology

### Governance Evolution

```mermaid
graph LR
    T3["TIER-3<br/>Advisory"] -->|"Violations cause<br/>issues (evidence)"| T2["TIER-2<br/>Suggest"]
    T2 -->|"Warnings consistently<br/>ignored (evidence)"| T1["TIER-1<br/>Warn"]
    T1 -->|"Safety-critical<br/>(max 9 rules)"| T0["TIER-0<br/>Block"]

    T1 -->|"No violations<br/>for 3+ sprints"| T2
    T2 -->|"Never triggered"| T3

    style T0 fill:#c0392b,color:#fff
    style T1 fill:#e67e22,color:#fff
    style T2 fill:#f1c40f,color:#000
    style T3 fill:#3498db,color:#fff
```

Use evidence-based rule promotion:
- Start rules at TIER-3 (advisory)
- If violations cause issues → promote to TIER-2
- If TIER-2 warnings are consistently ignored → promote to TIER-1
- Reserve TIER-0 for genuine safety (max 9 rules)
- Track promotions in decision records with evidence
- **Demotion also allowed:** rules with no violations for 3+ sprints can be demoted

### Governance Change Management

All governance file modifications must go through a Governance Change Request (GCR):

```mermaid
sequenceDiagram
    participant Dev as Developer/Proposer
    participant GCR as GCR File
    participant Gov as Governance Team
    participant Con as Contrarian
    participant Hook as Pre-commit Hook
    participant Log as Audit Log

    Dev->>GCR: Create GCR (status: draft)
    Dev->>GCR: Complete proposal (status: proposed)
    Gov->>GCR: Review begins (status: under-review)
    Gov->>Con: Spawn Contrarian (if TIER-0 change)
    Con->>Gov: Findings
    Gov->>GCR: Approve (status: approved)
    Dev->>Hook: git commit (governance files)
    Hook->>GCR: Validate: approved + files match?
    Hook->>Log: Write audit entry
    Hook->>Dev: Commit allowed
    Dev->>GCR: Set status: implemented
```

**Workflow:**
1. **Propose:** Create a GCR from `.governance/templates/governance-change-request.v1.0.0.md`
2. **Review:** GCRs changing TIER-0 rules or core policies require Contrarian review
3. **Approve:** Set status to `approved` in the GCR file
4. **Implement:** Make the changes and commit — hook validates GCR automatically
5. **Verify:** Confirm the change works, update GCR to `verified`

**Audit trail:** Every governance change logged in `.governance/audit-log.yml`

See: `.governance/modules/governance-change-management.md`

### Checkpoint Exercises
- EX-TL-L3-01: Create a custom governance module for a project-specific concern
- EX-TL-L3-02: Propose and implement an evidence-based rule promotion (TIER-3 → TIER-2)
- EX-TL-L3-03: Create a GCR to add a new TIER-2 rule, walk it through the full lifecycle
