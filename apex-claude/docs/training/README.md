# APEX — Training Curriculum

## Overview

Comprehensive role-based training for APEX AI governance framework. Each track has 3 levels:

| Level | Name | Duration | Focus |
|-------|------|----------|-------|
| **L1** | Starter | 1-2 hours | Core concepts, basic usage |
| **L2** | Practitioner | 3-4 hours | Full workflow, persona interaction |
| **L3** | Advanced | 2-3 hours | Customization, multi-team, extending the framework |

## Learning Paths

```mermaid
graph TD
    SDLC["Agentic SDLC Guide<br/><i>All Roles — Start Here</i>"]
    PM["Project Manager<br/>Track"]
    BA["Business Analyst<br/>Track"]
    DEV["Developer<br/>Track"]
    QE["Quality Engineer<br/>Track"]
    DO["DevOps<br/>Track"]
    TL["Tech Lead<br/>Track"]
    GOV["Governance Council<br/>Track"]

    SDLC --> PM & BA & DEV & QE & DO & TL
    SDLC --> GOV

    subgraph "Each Track"
        direction LR
        L1["L1 Starter<br/>1-2 hrs"] --> L2["L2 Practitioner<br/>3-4 hrs"] --> L3["L3 Advanced<br/>2-3 hrs"]
    end

    style SDLC fill:#4a90d9,color:#fff
    style PM fill:#e67e22,color:#fff
    style BA fill:#27ae60,color:#fff
    style DEV fill:#8e44ad,color:#fff
    style QE fill:#c0392b,color:#fff
    style DO fill:#2c3e50,color:#fff
    style TL fill:#f39c12,color:#000
    style GOV fill:#c0392b,color:#fff
```

## Track Map

| Track | Who | L1 Focus | L2 Focus | L3 Focus |
|-------|-----|----------|----------|----------|
| [Project Manager](tracks/project-manager/README.md) | PMs, Scrum Masters | Governance overview, TIER system | Sprint monitoring, metrics dashboard | Multi-team rollout, custom metrics |
| [Business Analyst](tracks/business-analyst/README.md) | BAs, Product Owners | AI story authoring, templates | Implementation Packs, traceability | Source analysis, custom templates |
| [Developer](tracks/developer/README.md) | Developers, Engineers | Hooks, personas, commit workflow | TDD with AI, persona switching | Custom checks, stack adapters |
| [Quality Engineer](tracks/quality-engineer/README.md) | QE, QA, Testers | Quality gates, TIER-to-quality map | Test planning, rubric scoring | Compliance audits, custom rules |
| [DevOps](tracks/devops/README.md) | DevOps, SRE, Platform | Hook infrastructure, setup.sh | Pipeline integration, CI validation | Multi-repo governance, scaling |
| [Tech Lead](tracks/tech-lead/README.md) | Tech Leads, Architects | All-role overview, 1+1 model | Persona coordination, decisions | Framework customization |
| [Governance Council](tracks/governance-council/README.md) | COP leads, Compliance, CTO/CIO | Org-level AI governance (15 domains) | Agent strategy, compliance, operating model | Platform scaling, Agent Council setup |

## Cross-Role Module

| Module | Who | Content |
|--------|-----|---------|
| [Agentic SDLC](agentic-sdlc/README.md) | Everyone | How AI agents participate across the SDLC |

## Exercises

Hands-on exercises are in [exercises/](exercises/README.md). Format: `EX-{TRACK}-{LEVEL}-{SEQ}`.

## Prerequisites

- Git basics (commits, branches, hooks concept)
- Familiarity with your role's standard practices
- Access to Claude Code or VS Code with Copilot
- APEX framework installed (`sh scripts/setup.sh`)

## Suggested Order

1. Start with your role's track (L1)
2. Read the Agentic SDLC module
3. Complete L1 exercises
4. Progress to L2 when comfortable with basics
5. L3 when you need to customize or scale
