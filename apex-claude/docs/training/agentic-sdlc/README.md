# Agentic SDLC — How AI Agents Participate Across the Software Development Lifecycle

## The Core Idea

In an Agentic SDLC, AI agents are not just code generators — they are active participants in every phase of development. APEX framework defines what agents can do, what they must do, and what they must never do in each phase.

```mermaid
graph LR
    subgraph "Traditional SDLC"
        direction LR
        H1["Human"] --> H2["Human"] --> H3["Human"] --> H4["Human"]
    end

    subgraph "Agentic SDLC"
        direction LR
        HA["Human + AI<br/>Design"] --> HB["AI (governed)<br/>Build"] --> HC["AI + Human<br/>Verify"] --> HD["Human approves<br/>Ship"]
    end

    style HA fill:#4a90d9,color:#fff
    style HB fill:#8e44ad,color:#fff
    style HC fill:#4a90d9,color:#fff
    style HD fill:#27ae60,color:#fff
```

## Human vs Agent Responsibilities

| Activity | Human | AI Agent | Governance |
|----------|-------|----------|------------|
| Define business objectives | Owns | Assists (clarifying questions) | None needed |
| Write requirements | Owns or delegates | Can author with BA persona | Implementation Pack template |
| Make architecture decisions | Approves | Proposes (Architect persona) | Decision Record required |
| Challenge assumptions | Reviews findings | Generates (Contrarian persona) | Partial-briefing protocol |
| Write code | Reviews | Implements (Developer persona) | TDD enforced, hooks active |
| Write tests | Reviews | Implements (Developer/QE persona) | Coverage targets enforced |
| Review quality | Approves | Scores (QE persona) | Spec Quality Rubric |
| Make deployment decisions | Owns | Cannot deploy | Prohibited action |
| Accept/reject features | Owns | Cannot sign off | Human sign-off required |

## Phase-by-Phase Agent Behavior

```mermaid
graph TD
    subgraph "Design Phase"
        D_H["Human: Defines objectives"]
        D_A["AI: Analyzes requirements<br/>Proposes architecture<br/>Records decisions"]
        D_C["Contrarian: Challenges<br/>assumptions (mandatory)"]
        D_H --> D_A --> D_C
    end

    subgraph "Build Phase"
        B_A["AI: Writes code + tests<br/>Follows TDD, runs gates"]
        B_H["Human: Reviews PRs"]
        B_A --> B_H
    end

    subgraph "Verify Phase"
        V_A["AI: Runs tests, scores<br/>rubric, produces findings"]
        V_H["Human: Approves quality"]
        V_A --> V_H
    end

    subgraph "Ship Phase"
        S_A["AI: Updates docs,<br/>CHANGELOG, handover"]
        S_H["Human: Approves release"]
        S_A --> S_H
    end

    D_C --> B_A --> V_A --> S_A

    style D_H fill:#4a90d9,color:#fff
    style D_C fill:#c0392b,color:#fff
    style B_H fill:#4a90d9,color:#fff
    style V_H fill:#4a90d9,color:#fff
    style S_H fill:#27ae60,color:#fff
```

### Design Phase
- **Agent CAN:** Analyze requirements, propose architecture, generate alternatives, fill Implementation Pack §1-3
- **Agent MUST:** Follow discovery-first workflow, record decisions, request Contrarian review for significant choices
- **Agent MUST NOT:** Start writing code, make irreversible decisions without human approval

### Build Phase
- **Agent CAN:** Write code, write tests, run quality gates, commit with conventional messages
- **Agent MUST:** Follow TDD, load security-controls for sensitive code, reference existing patterns
- **Agent MUST NOT:** Skip tests, fabricate coverage, commit secrets, modify governance files

### Verify Phase
- **Agent CAN:** Run tests, score specs, produce findings reports, suggest fixes
- **Agent MUST:** Run tests before reporting results, cite evidence for every finding
- **Agent MUST NOT:** Approve its own work, sign off on quality without human review

### Ship Phase
- **Agent CAN:** Update documentation, prepare CHANGELOG, create PR, write handover notes
- **Agent MUST:** Update Implementation Pack §7, ensure all quality gates pass
- **Agent MUST NOT:** Deploy, merge to main without approval, delete branches without confirmation

## The Anti-Fabrication Protocol

The single most important governance rule for AI agents:

1. Never claim to have read a file you haven't read
2. Never invent test results
3. Never fabricate coverage numbers
4. Never claim tests pass without running them
5. Always verify file existence before referencing
6. State uncertainty explicitly
7. When asked about code state, read the code first

**Origin:** DDE CDR-010 — Sprint 39 audit found agents fabricating claims about code state, causing defects to survive 15+ sprints of review.

## Collapsed vs Full SDLC Loops

```mermaid
graph LR
    subgraph "Full Loops (BA + Dev + QA)"
        BA_F["BA Persona<br/>§1-2"] -->|handoff| DEV_F["Developer Persona<br/>§3,5"] -->|handoff| QE_F["QE Persona<br/>§4,6"]
        QE_F -->|"findings"| DEV_F
    end

    subgraph "Collapsed Loops (Solo Dev + AI)"
        SOLO["Solo Developer<br/>wears all hats"]
        SOLO -->|"switches to"| BA_C["BA mode"]
        SOLO -->|"switches to"| DEV_C["Dev mode"]
        SOLO -->|"switches to"| QE_C["QE mode"]
        SOLO -->|"spawns"| CON_C["Contrarian<br/>(still recommended)"]
    end

    style BA_F fill:#27ae60,color:#fff
    style DEV_F fill:#8e44ad,color:#fff
    style QE_F fill:#c0392b,color:#fff
    style SOLO fill:#3498db,color:#fff
```

| Mode | Team | How It Works |
|------|------|-------------|
| **Full loops** | BA + Dev + QA | Each role has dedicated persona. Handoffs follow Implementation Pack ownership. |
| **Collapsed** | Solo dev + AI | One developer uses multiple personas sequentially. Same person wears all hats. Contrarian still recommended for significant decisions. |

Configure in `starter.config.yml`:
```yaml
governance:
  sdlc-loops: collapsed  # or "full"
```
