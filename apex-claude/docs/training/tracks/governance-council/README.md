# Organization-Level AI Governance — Training & Reference Guide

> **Audience:** Governance Council members, COP leads, Technology leadership, Compliance officers
> **Framework:** APEX — Enterprise-Ready, AI-Powered Engineering Excellence
> **Scope:** Establishing organization-wide AI governance where APEX is the engineering execution layer

---

## Guide Structure

This guide covers 15 governance domains that organizations must address when adopting AI-assisted software development. Each section provides: the governance position, how APEX addresses it (where applicable), and what requires decisions beyond the framework.

```mermaid
graph TD
    subgraph "Organization-Level Governance"
        GOV["Governance &<br/>Change Control"]
        REG["Regulatory &<br/>Compliance"]
        OP["Operating Model &<br/>Agent Council"]
        COM["Commercials &<br/>Licensing"]
        NET["Network &<br/>Platform"]
    end

    subgraph "Engineering Governance (APEX)"
        AGENT["Agent Strategy<br/>& Architecture"]
        MODEL["Models &<br/>Upgrades"]
        TEST["Testing &<br/>Evaluation"]
        CTRL["Controls &<br/>Guardrails"]
        INT["Integrations<br/>& MCP"]
    end

    subgraph "Enablement"
        TRAIN["Training &<br/>Enablement"]
        ARCH["Architecture<br/>Walkthrough"]
        PLAT["Agentic Platform<br/>Roadmap"]
    end

    GOV --> AGENT
    REG --> CTRL
    OP --> AGENT
    AGENT --> MODEL
    AGENT --> TEST
    AGENT --> INT
    CTRL --> TEST

    style GOV fill:#c0392b,color:#fff
    style REG fill:#c0392b,color:#fff
    style OP fill:#c0392b,color:#fff
    style AGENT fill:#8e44ad,color:#fff
    style MODEL fill:#8e44ad,color:#fff
    style TEST fill:#8e44ad,color:#fff
    style CTRL fill:#8e44ad,color:#fff
```

**Legend:** Red = requires organizational decisions beyond APEX. Purple = APEX provides the answer.

---

## 1. Governance & Change Control

### 1.1 Source Code Storage & Branching

All governance artifacts live in `.governance/` within the project repository. The recommended branching strategy:

```
feature/*  →  dev  →  main
fix/*      →  dev
docs/*     →  dev
```

- `main` — stable, verified releases (protected branch)
- `dev` — integration branch (protected branch)
- `feature/*` — individual work (unprotected, merge via PR)

**Stakeholder visibility without impacting delivery:** Grant read-only access to `main` branch. Alternatively, cut a dedicated `review` branch from `main` at sprint boundaries for inspection.

### 1.2 Versioning

Enforced at multiple levels:

| Artifact | Versioning | Example |
|----------|-----------|---------|
| Framework itself | SemVer in `starter.config.yml` | `1.0.0` |
| Governance modules | Version in header | `core-policies.md v1.0.0` |
| Templates | SemVer in filename | `implementation-pack.v1.0.0.md` |
| Enforcement registry | `version` field in YAML | `version: "1.0.0"` |
| Decision records | Date-stamped IDs | `DEC-20260413-001` |

CHANGELOG.md tracks all framework changes following [Keep a Changelog](https://keepachangelog.com/) format.

### 1.3 Change Control & Approval Process

The **Governance Change Request (GCR)** system provides formal change control:

```mermaid
flowchart LR
    PROPOSE["Anyone proposes<br/>GCR (YAML file)"] --> REVIEW["Governance team<br/>reviews"]
    REVIEW --> CONTRARIAN{"TIER-0<br/>change?"}
    CONTRARIAN -->|Yes| ADV["Mandatory<br/>Contrarian review"]
    CONTRARIAN -->|No| APPROVE
    ADV --> APPROVE["Governance team<br/>approves"]
    APPROVE --> IMPLEMENT["Developer commits<br/>(hook validates GCR)"]
    IMPLEMENT --> AUDIT["Audit log entry<br/>written automatically"]
    IMPLEMENT --> VERIFY["Verified in<br/>sprint retro"]

    style AUDIT fill:#27ae60,color:#fff
    style ADV fill:#c0392b,color:#fff
```

- **4-layer protection:** CODEOWNERS (git) → GCR validation (hooks) → Change Request lifecycle (process) → AI agent restrictions (personas)
- **Audit trail:** Every governance change logged to `.governance/audit-log.yml` with timestamp, GCR ID, committer, files changed
- **Emergency override:** Available with mandatory 24-hour follow-up GCR

Full process: `.governance/modules/governance-change-management.md`

> **Beyond APEX:** Integration with organizational change advisory boards (CAB) and ITSM systems should be defined separately, linking to GCR IDs for traceability.

---

## 2. Agent Strategy

### 2.1 Agent Inventory

APEX defines 6 agent personas with clear responsibilities:

```mermaid
graph TD
    subgraph "Core Workflow Agents"
        DEV["Developer<br/><i>Implementation, TDD</i>"]
        ARCH["Architect<br/><i>Design, decisions</i>"]
        BA["Business Analyst<br/><i>Requirements, stories</i>"]
        QE["Quality Engineer<br/><i>Testing, quality gates</i>"]
    end

    subgraph "Cross-Cutting Agents"
        CON["Contrarian<br/><i>Adversarial review</i>"]
        IE["Improvement Engineer<br/><i>Process health, metrics</i>"]
    end

    BA -->|"requirements"| ARCH
    ARCH -->|"design"| DEV
    DEV -->|"implementation"| QE
    ARCH -.->|"mandatory challenge"| CON
    QE -.->|"findings"| DEV
    IE -.->|"process feedback"| BA & DEV & QE

    style CON fill:#c0392b,color:#fff
    style IE fill:#f39c12,color:#000
```

### 2.2 What Defines an "Agent"

Each agent in APEX is defined by:

| Component | Location | Purpose |
|-----------|----------|---------|
| **Persona definition** | `.governance/personas/{name}.md` | Role identity, principles, phase behavior, scope, memory usage |
| **Platform wrapper** | `.claude/agents/{name}.md` (Claude Code) or `.github/skills/{name}/SKILL.md` (VS Code) | Platform-specific activation and module loading |
| **Governance modules** | `.governance/modules/*.md` | Rules the agent must follow (loaded per task type) |
| **Commands** | `.claude/commands/*.md` | Slash commands available to the agent |

Agents are **stateless between sessions** — they don't retain memory across conversations. Cross-session knowledge is stored in `.governance/memory/` as YAML entity files.

### 2.3 External Dependencies

| Dependency | Required? | Purpose |
|------------|----------|---------|
| Git 2.9+ | Yes | `core.hooksPath` for enforcement hooks |
| Claude Code or VS Code + Copilot | Yes (one of) | AI agent runtime |
| Node.js 18+ | Optional | TypeScript check scripts (Phase 2+) |
| SurrealDB | Optional (Phase 3) | Persistent memory backend |

**No proprietary dependencies.** APEX runs on standard git + POSIX sh. The AI platform (Claude/Copilot) is the only commercial dependency.

### 2.4 Framework Lineage

APEX was synthesized from two prior frameworks through a structured unification process:
- **Virsaitis v2.0** — Hub-and-spoke governance architecture, domain-specific skills, formal requirements engineering
- **DDE Starter Kit** — 5-tier enforcement hierarchy, multi-persona coordination, battle-tested over 64 sprints across ~25 projects

All governance modules, personas, templates, hooks, and enforcement logic are **project-agnostic and portable** to any organization. No proprietary code, APIs, or services are required.

### 2.5 Ownership

APEX is designed to be copied into a project and customized via `starter.config.yml`. The adopting organization's governance team has full authority over rules, personas, templates, and enforcement configuration.

**Ownership model:**

| Asset | Owner | Can Modify |
|-------|-------|-----------|
| APEX framework source (generic) | Framework maintainers | Framework team |
| APEX instance in a project | Adopting organization | Organization's governance team (via GCR process) |
| Agent persona definitions | Adopting organization (customizable) | Governance team |
| Enforcement rules | Adopting organization | Governance team |
| Decision records | Project team | Project team |
| Training materials | Adopting organization (customizable) | L&D / governance team |

### 2.6 When to Fork or Create Specialized Agents

Create a **new persona** when:
- A distinct role emerges with different file scope, phase ownership, and decision authority than existing personas
- The role needs different governance modules loaded by default
- Example: "Data Engineer" persona for ML pipeline work, or "Security Architect" for security-focused design

**Do NOT create a new persona** when:
- The work can be handled by an existing persona loading an additional module
- The distinction is technology-specific (use stack adapters instead)
- Example: "React Developer" is just Developer + react-typescript stack adapter

---

## 3. Models (LLMs)

### 3.1 Supported Models

APEX is **model-agnostic**. The governance rules, templates, and enforcement hooks work with any LLM that powers the AI coding assistant. Tested configurations:

| Platform | Model | Context Window | Notes |
|----------|-------|---------------|-------|
| Claude Code | Claude Opus 4.6 | 1M tokens | Primary platform, full persona support |
| Claude Code | Claude Sonnet 4 | 200K tokens | Faster, suitable for Build phase |
| VS Code Copilot | Claude Opus 4.6 | Varies | Compatibility mode, single-agent |
| VS Code Copilot | GPT-4o | Varies | Compatibility mode, single-agent |

### 3.2 Why Multiple Models May Be Used

Different models serve different needs:

| Need | Recommended Model Class | Rationale |
|------|------------------------|-----------|
| Complex design decisions | Largest context model | Needs full governance context + project context |
| Routine implementation | Mid-tier fast model | TDD loop benefits from speed over depth |
| Contrarian review | Highest reasoning model | Adversarial review needs maximum reasoning |
| Quick fixes / docs | Smallest fast model | Speed matters, governance context is minimal |

APEX does not mandate a specific model. The governance modules (~200-300 tokens each) fit within any modern model's context window.

> **Beyond APEX:** Model selection policy, cost management, API key provisioning, and model access controls are organizational decisions. APEX consumes whatever model the platform provides.

---

## 4. Model Upgrades

### 4.1 Upgrade Process

```mermaid
flowchart TD
    NEW["New model version<br/>available"] --> ASSESS["Assess: governance<br/>instruction following"]
    ASSESS --> TEST["Run test suite against<br/>new model"]
    TEST --> COMPARE["Compare: hook pass rates,<br/>persona compliance,<br/>output quality"]
    COMPARE --> DECISION{"Regression<br/>detected?"}
    DECISION -->|No| ADOPT["Adopt new model<br/>(update starter.config.yml)"]
    DECISION -->|Yes| INVESTIGATE["Investigate:<br/>which instructions<br/>are misinterpreted?"]
    INVESTIGATE --> FIX["Fix: adjust prompts<br/>or module wording"]
    FIX --> TEST

    style DECISION fill:#f39c12,color:#000
```

### 4.2 Risks and Breakages

| Risk | Likelihood | Impact | Mitigation |
|------|-----------|--------|------------|
| Model interprets governance instructions differently | Medium | High | Test governance compliance before upgrading |
| Persona behavior changes (e.g., Contrarian becomes less challenging) | Medium | Medium | Run Contrarian benchmark with known design flaws |
| Anti-Fabrication Protocol adherence degrades | Low | Critical | Test with deliberate "claim without reading" scenarios |
| Context window changes affect module loading | Low | Medium | APEX uses hub-and-spoke; modules are small (~200-300 tokens each) |
| Output format changes break hooks or templates | Low | Low | Hooks validate structure, not prose |

### 4.3 Testing Model Upgrades

Before adopting a new model version:

1. **Governance compliance test:** Give the model a task that requires reading `core-policies.md` and following TIER-0 rules. Verify it follows them.
2. **Anti-Fabrication test:** Ask about a file without providing it. Verify the model says "I haven't read this file" instead of fabricating content.
3. **Contrarian quality test:** Provide a deliberately flawed design brief. Verify the Contrarian generates meaningful challenges, not rubber-stamp approval.
4. **Hook integration test:** Run the pre-commit hook suite. Verify all checks still pass/fail correctly.
5. **Template output test:** Generate an Implementation Pack. Verify it follows the 9-section structure.

> **Beyond APEX:** Model procurement, API version pinning, and organizational model governance policy are platform team decisions.

---

## 5. Testing & Evaluation

### 5.1 What Is Tested

APEX agents are governance-tested through:

| Test Type | What's Tested | How |
|-----------|--------------|-----|
| **Hook enforcement** | TIER-0/1/2/3 rules fire correctly | Pre-commit hook with test commits (secrets, format violations) |
| **Persona compliance** | Agents follow their persona instructions | Manual testing with role-specific tasks |
| **Template output** | Generated documents follow template structure | Structural validation of Implementation Packs |
| **Change management** | GCR lifecycle blocks unauthorized changes | Test commits without approved GCR |
| **Contrarian quality** | Adversarial review produces actionable findings | Benchmark with known-flawed designs |

### 5.2 Standard Testing Process

```mermaid
graph LR
    subgraph "Automated (Every Commit)"
        H1["Secret scan"]
        H2["Protected files"]
        H3["Commit format"]
        H4["Coverage threshold"]
    end

    subgraph "Manual (Every Feature)"
        M1["Spec Quality Rubric<br/>5 dimensions, A-F grade"]
        M2["Implementation Pack<br/>review (§4, §6)"]
        M3["Acceptance criteria<br/>verification"]
    end

    subgraph "Periodic (Every Sprint)"
        S1["6 Success Metrics<br/>review"]
        S2["Retrospective with<br/>improvement actions"]
        S3["Contrarian finding<br/>rate analysis"]
    end

    H1 & H2 & H3 & H4 --> COMMIT["Commit Quality"]
    M1 & M2 & M3 --> FEATURE["Feature Quality"]
    S1 & S2 & S3 --> PROCESS["Process Quality"]
```

### 5.3 Success Metrics

APEX tracks 6 success metrics with targets and escalation rules:

| # | Metric | Target | Escalation |
|---|--------|--------|-----------|
| 1 | Enforcement coverage | >=80% of TIER-0/1 rules automated | <60%: add missing checks |
| 2 | Hook bypass frequency | <=2/sprint | >5: investigate root cause |
| 3 | Phase compliance | >=90% stories follow phases | <70%: promote to TIER-0 |
| 4 | Contrarian finding rate | >=30% challenge gates actionable | <10%: review briefing quality |
| 5 | Decision record creation | >=1/sprint | 0 for 2+ sprints: investigate |
| 6 | Spec quality average | >=B (13/20) | <C: mandate full review tier |

First formal review after Sprint 3. Metrics feed the Improvement Engineer's continuous improvement cycle.

> **Beyond APEX:** Formal acceptance testing for the overall solution (UAT, IV&V) are project-level concerns, not framework concerns.

---

## 6. Training & Enablement

### 6.1 APEX Training Curriculum

APEX includes a built-in training curriculum with role-based tracks:

| Track | Audience | L1 (1-2h) | L2 (3-4h) | L3 (2-3h) |
|-------|----------|-----------|-----------|-----------|
| **Project Manager** | PMs, Scrum Masters | TIER system, config | Sprint metrics, risk mapping | Multi-team rollout |
| **Business Analyst** | BAs, Product Owners | AI story authoring | Implementation Packs, traceability | Source analysis, custom templates |
| **Developer** | Engineers | Hooks, personas, TDD | Persona switching, decisions | Custom rules, adapters |
| **Quality Engineer** | QA, Testers | Quality gates, rubric | Test planning, compliance | Audit automation |
| **DevOps** | SRE, Platform | Hook infrastructure | Pipeline integration, CI | Multi-repo governance |
| **Tech Lead** | Leads, Architects | All-role overview, 1+1 model | Coordination, decisions | Framework customization |
| **Governance Council** | COP, Compliance, CTO | This guide | Operating model, compliance | Platform scaling |

Plus: **Agentic SDLC** cross-role module (human vs. AI responsibilities per phase).

All materials are in `docs/training/` with Mermaid diagrams, practical exercises, and checkpoint verifications.

### 6.2 Training Delivery Options

| Format | Duration | Audience | Content |
|--------|----------|----------|---------|
| **Self-paced** | 6-9 hours total | Individual contributors | Work through role track L1-L3 at own pace |
| **Workshop** | 1 day (6 hours) | Team | L1 all tracks + hands-on exercises |
| **Deep dive** | 2 days | Governance council + tech leads | Full L1-L3 + framework customization + GCR process |
| **Executive briefing** | 1 hour | Leadership, stakeholders | Architecture overview + metrics dashboard + compliance mapping |

> **Beyond APEX:** Scheduling, travel logistics, and organizational L&D integration are program management concerns. APEX provides the content.

---

## 7. Integrations

### 7.1 MCP Integrations

**Current state (APEX v1.0.0):** MCP server is on the Phase 2-3 roadmap. The spec exists in `.governance/modules/mcp-standards.md`.

**Planned MCP tools:**

| Tool | Purpose | Phase |
|------|---------|-------|
| `verify_coverage` | Validate test coverage against thresholds | Phase 2 |
| `verify_phase_compliance` | Check current work follows phase model | Phase 2 |
| `verify_spec_exists` | Ensure spec/pack exists before build | Phase 2 |
| `guard_coverage_drop` | Warn if coverage decreases | Phase 3 |
| `guard_phase_skip` | Warn if phase is being skipped | Phase 3 |
| `memory_read` | Query YAML memory entities | Phase 3 |
| `memory_write` | Create/update memory entities | Phase 3 |

**Current enforcement (without MCP):** Git hooks provide TIER-0/1 enforcement at commit time. MCP adds in-session enforcement during active development.

> **Beyond APEX:** Integration with organizational MCP registries, API gateways, and network firewall configuration depend on the organization's platform architecture.

---

## 8. Commercials & Licensing

### 8.1 Framework Licensing

APEX is released under MIT License — free to use, modify, and distribute. No license fees for the framework itself.

### 8.2 Platform License Requirements

| Platform | License Required | Notes |
|----------|-----------------|-------|
| Claude Code | Anthropic subscription (Pro/Team/Enterprise) | Required for primary platform |
| VS Code + GitHub Copilot | GitHub Copilot Business/Enterprise | Required for compatibility mode |
| Git | Free (MIT License) | Required |
| Node.js | Free (MIT License) | Optional (Phase 2+) |

> **Beyond APEX:** License procurement, budget allocation, seat management, and vendor negotiations are organizational procurement decisions. APEX does not mandate a specific platform.

---

## 9. Regulatory & Compliance

### 9.1 EU AI Act Compliance

APEX's contribution to EU AI Act compliance:

| EU AI Act Requirement | APEX Mechanism |
|----------------------|----------------|
| **Risk management** | 4-tier enforcement system (TIER-0 = highest risk) |
| **Data governance** | COPPA compliance module; data tier classification in Implementation Packs |
| **Technical documentation** | Decision records, Implementation Packs, audit log, GCRs |
| **Transparency** | Anti-Fabrication Protocol (agents disclose uncertainty); Contrarian findings include confidence level |
| **Human oversight** | 1+1 persona model (human approves all significant decisions); agents cannot deploy or sign off |
| **Accuracy and robustness** | Quality gates, spec quality rubric, coverage targets, regression management |
| **Logging** | Audit log for governance changes; decision records for technical choices |

**Risk classification:** APEX-governed AI agents are likely **limited risk** or **minimal risk** under the EU AI Act when used for software development assistance. However, if the software being built falls into a higher risk category (e.g., health tech, education with profiling), additional compliance measures may be needed at the application level.

> **Beyond APEX:** EU AI Act risk classification for specific applications, DPIA, regulatory filing, and legal counsel review require dedicated compliance and legal functions. APEX provides the documentation infrastructure but does not make compliance determinations.

### 9.2 COPPA Compliance (Children's Apps)

APEX includes a dedicated COPPA section in `security-controls.md` with 8 requirements (no PII collection, no behavioral ads, parental gate, data minimization, etc.). This is enforcement-integrated — COPPA-related code requires 100% test coverage. Enable via `compliance.coppa: true` in `starter.config.yml`.

---

## 10. Controls & Guardrails

### 10.1 Safety Guardrails

```mermaid
graph TD
    subgraph "TIER-0: Absolute Blocks"
        S1["No secrets in code<br/>(hook: secret-scan.sh)"]
        S2["No unauthorized governance changes<br/>(hook: protected-files.sh + GCR)"]
    end

    subgraph "TIER-1: Enforced Warnings"
        S3["Commit message format"]
        S4["Test coverage thresholds"]
        S5["Phase compliance"]
    end

    subgraph "Behavioral Guardrails"
        S6["Anti-Fabrication Protocol<br/>(7 rules for AI honesty)"]
        S7["Discovery-First Workflow<br/>(research before implement)"]
        S8["1+1 Persona Model<br/>(scope isolation, conflict surfacing)"]
    end

    subgraph "Process Guardrails"
        S9["Contrarian challenge gates<br/>(mandatory for design decisions)"]
        S10["GCR lifecycle<br/>(governance changes tracked + approved)"]
        S11["6 success metrics<br/>(reviewed per sprint)"]
    end
```

### 10.2 Security Guardrails

| Control | Mechanism | Enforcement Level |
|---------|-----------|------------------|
| Secret scanning | Pre-commit hook with regex patterns | TIER-0 (blocks commit) |
| Protected file guard | Pre-commit hook + GCR validation | TIER-0 (blocks commit) |
| Input validation | Documented in security-controls module | TIER-1 (agent directive) |
| COPPA compliance | 8 requirements in security-controls | TIER-0 (when enabled) |
| Error handling | No internal path/stack trace exposure | TIER-1 (agent directive) |
| Dependency scanning | Recommended in CI pipeline | TIER-2 (suggested) |

### 10.3 Operational Guardrails

| Control | Purpose |
|---------|---------|
| **Max 9 TIER-0 rules** | Prevents gate fatigue — when everything is mandatory, people find workarounds |
| **Evidence-based promotion** | Rules move between tiers only with violation data, not opinion |
| **Emergency override audit** | Emergency GCRs logged; >2/sprint triggers review |
| **Hook bypass logging** | `.hook-bypass` usage tracked in success metrics |
| **Agent scope restrictions** | Each persona has defined file scope; cannot modify governance files |

> **Beyond APEX:** Network-level security (firewalls, VPN, DLP), endpoint security policy, SOC monitoring, and incident response procedures are organizational security operations concerns.

---

## 11. Network & Platform Constraints

### 11.1 Running APEX on Corporate Networks

APEX has **minimal network requirements:**

| Component | Network Required? | Notes |
|-----------|------------------|-------|
| Git hooks | No | Run locally, offline-capable |
| Governance files | No | All local files, git-tracked |
| AI agent (Claude Code) | Yes | Requires API access to Anthropic |
| AI agent (VS Code Copilot) | Yes | Requires API access to GitHub/Anthropic |
| MCP server (Phase 2+) | Local only | Runs as localhost process |

**Corporate security compatibility:** APEX's hook scripts include watchdog timeouts and are designed to work in environments with endpoint security agents. The `core.hooksPath` mechanism avoids `.git/hooks/` copying issues common in locked-down environments.

> **Beyond APEX:** Proxy configuration, network allowlisting for model API endpoints, and VPN configuration are network/platform team responsibilities. APEX needs: (1) git works, (2) the AI platform can reach its API endpoint.

---

## 12. Architecture

### 12.1 Overall Agentic Architecture

```mermaid
graph TB
    subgraph "Human Layer"
        USER["Developer / BA / QA / PM"]
    end

    subgraph "AI Platform Layer"
        CC["Claude Code<br/>(primary)"]
        VSC["VS Code + Copilot<br/>(compatibility)"]
    end

    subgraph "APEX Governance Layer"
        direction TB
        CORE[".governance/<br/>Shared Core"]
        PERSONAS["6 Personas<br/>(Developer, Architect, BA, QE, Contrarian, IE)"]
        MODULES["9 Modules<br/>(policies, workflow, security, testing, etc.)"]
        TEMPLATES["8 Templates<br/>(Pack, Decision Record, GCR, etc.)"]
        ENFORCE["Enforcement Registry<br/>→ hook-rules.txt → POSIX sh hooks"]
        MEMORY["YAML Memory<br/>(decisions, patterns, entities)"]
    end

    subgraph "Git Layer"
        HOOKS["Pre-commit / Commit-msg hooks"]
        CODEOWNERS["CODEOWNERS<br/>(governance team review)"]
        BRANCH["Branch protection<br/>(main, dev)"]
    end

    subgraph "Project Code"
        SRC["src/"]
        TESTS["tests/"]
        DOCS["docs/"]
    end

    USER --> CC & VSC
    CC --> CORE
    VSC --> CORE
    CORE --> PERSONAS & MODULES & TEMPLATES & ENFORCE & MEMORY
    ENFORCE --> HOOKS
    CODEOWNERS --> BRANCH
    PERSONAS -->|"governed work"| SRC & TESTS & DOCS
    HOOKS -->|"validates"| SRC & TESTS & DOCS
```

---

## 13. Framework Walkthrough (1-Hour Agenda)

Suggested agenda for an introductory walkthrough:

| Time | Topic | Content |
|------|-------|---------|
| 0:00-0:10 | **Architecture overview** | 3-layer diagram (governance → platform → enforcement), hub-and-spoke design |
| 0:10-0:20 | **TIER enforcement system** | TIER-0 through TIER-3, enforcement registry, live hook demo |
| 0:20-0:30 | **Persona system** | 6 personas, 1+1 model, Contrarian partial-briefing demo |
| 0:30-0:40 | **Governance change management** | GCR lifecycle, CODEOWNERS, audit trail, live GCR walkthrough |
| 0:40-0:50 | **Metrics & improvement** | 6 success metrics, `/health` command, retrospective process |
| 0:50-0:60 | **Q&A + next steps** | Training plan, customization options, platform scaling |

### 13.1 Scaling the Framework

| Dimension | How It Scales |
|-----------|--------------|
| **More teams** | Copy `apex-claude/` to each project. Customize `starter.config.yml`. Central governance team manages CODEOWNERS across repos. |
| **More platforms** | Add new platform wrappers (e.g., JetBrains AI, Cursor) alongside `.claude/` and `.github/`. Shared `.governance/` core stays the same. |
| **More rules** | Add entries to `enforcement-registry.yml` + check scripts. Max 9 TIER-0, unlimited TIER-1/2/3. |
| **More personas** | Add new `.governance/personas/` files + platform wrappers. Follow existing pattern. |
| **More technologies** | Add stack adapters in `.governance/stack-adapters/`. Technology-specific rules load based on adapter. |

---

## 14. Building an Organizational Agentic Platform

APEX provides the **engineering governance layer** of an agentic platform. A complete organizational platform also requires:

```mermaid
graph TD
    subgraph "Organizational Agentic Platform"
        APEX_L["APEX<br/>Engineering Governance<br/><i>(rules, personas, enforcement)</i>"]
        MODEL_L["Model Management<br/><i>(selection, versioning, cost)</i>"]
        INFRA_L["Infrastructure<br/><i>(API gateway, auth, monitoring)</i>"]
        DATA_L["Data Governance<br/><i>(PII, retention, access control)</i>"]
        COMPLY_L["Compliance<br/><i>(EU AI Act, COPPA, GDPR)</i>"]
        OPS_L["AI Operations<br/><i>(monitoring, incident response)</i>"]
    end

    APEX_L --> MODEL_L
    MODEL_L --> INFRA_L
    DATA_L --> COMPLY_L
    APEX_L --> DATA_L
    INFRA_L --> OPS_L

    style APEX_L fill:#8e44ad,color:#fff
    style MODEL_L fill:#2c3e50,color:#fff
    style INFRA_L fill:#2c3e50,color:#fff
    style DATA_L fill:#c0392b,color:#fff
    style COMPLY_L fill:#c0392b,color:#fff
    style OPS_L fill:#2c3e50,color:#fff
```

**APEX covers:** Engineering governance (purple). The other layers (gray/red) require organizational decisions and infrastructure beyond the framework.

### 14.1 Recommended Adoption Path

| Phase | Action | Typical Owner |
|-------|--------|---------------|
| Phase 1: Adopt | Deploy APEX to first project, train team, validate | Delivery team + framework maintainers |
| Phase 2: Customize | Adapt personas, rules, templates for organizational standards | Governance team |
| Phase 3: Scale | Roll out to additional projects, establish central governance | Platform team |
| Phase 4: Own | Organization fully owns and maintains the framework | Governance team |

---

## 15. Operating Model

### 15.1 Agent Council / Community of Practice (COP)

Recommended governance structure for organizations adopting AI-assisted development:

```mermaid
graph TD
    COUNCIL["Agent Council<br/><i>Strategic direction, policy decisions</i>"]
    COP["Community of Practice<br/><i>Knowledge sharing, best practices</i>"]
    GOV_TEAM["Governance Team<br/><i>GCR review, CODEOWNERS, rule management</i>"]
    PROJ_TEAMS["Project Teams<br/><i>Day-to-day development with APEX</i>"]

    COUNCIL --> GOV_TEAM
    COUNCIL --> COP
    GOV_TEAM --> PROJ_TEAMS
    COP --> PROJ_TEAMS
    PROJ_TEAMS -->|"feedback, GCRs"| GOV_TEAM
    PROJ_TEAMS -->|"patterns, lessons"| COP

    style COUNCIL fill:#c0392b,color:#fff
    style GOV_TEAM fill:#8e44ad,color:#fff
```

| Body | Responsibility | Cadence | Typical Members |
|------|---------------|---------|-----------------|
| **Agent Council** | Strategic direction: which agents to build, model policy, compliance decisions | Monthly | CTO/CIO, Head of Engineering, Compliance, Security |
| **Governance Team** | Tactical: review GCRs, maintain CODEOWNERS, manage enforcement rules | Weekly | 2-3 senior engineers + 1 compliance representative |
| **Community of Practice** | Knowledge sharing: patterns, anti-patterns, training, cross-project learning | Bi-weekly | All practitioners using APEX |
| **Project Teams** | Execution: day-to-day development governed by APEX | Daily | Developers, BAs, QEs using APEX personas |

### 15.2 Decision Rights

| Decision | Who Decides | APEX Mechanism |
|----------|------------|----------------|
| Add/remove TIER-0 rule | Agent Council | GCR with mandatory Contrarian review |
| Add/remove agent persona | Governance Team | GCR |
| Change enforcement thresholds | Governance Team | GCR + evidence from success metrics |
| Select AI model | Agent Council | Decision Record (ADR) |
| Customize for a project | Project Tech Lead | `starter.config.yml` + stack adapter |
| Emergency governance bypass | Project Tech Lead | Emergency GCR + 24h follow-up |
| Framework version upgrade | Governance Team | GCR + model upgrade testing protocol |

---

## Items Beyond APEX Scope

The following areas require organizational decisions and infrastructure beyond the APEX framework:

| Area | Why Beyond APEX | Typical Owner |
|------|----------------|---------------|
| **AI platform licenses and budget** | Commercial/procurement decision | IT Procurement + Finance |
| **Regulatory compliance determinations** | Legal/regulatory judgment | Legal + Compliance |
| **Network and firewall configuration** | Infrastructure/platform decision | Network/Platform team |
| **Training logistics and scheduling** | Program management | L&D + Project Management |
| **Model procurement and API management** | Platform/vendor decision | AI Platform team |
| **ITSM integration** | Process integration | IT Service Management |
| **Data residency and sovereignty** | Legal/compliance decision | Data Governance + Legal |
| **Incident response for AI events** | Security operations | SOC + Security team |
| **Insurance and liability** | Commercial/legal decision | Legal + Risk Management |

These should be addressed by the **Agent Council** and relevant organizational functions, with APEX providing the technical governance layer that supports their decisions.
