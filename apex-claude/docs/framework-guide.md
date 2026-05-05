# APEX — Framework Architecture Guide

## Architecture Overview

APEX uses a **three-layer architecture**: shared governance core, platform-specific wrappers, and enforcement infrastructure.

```
┌──────────────────────────────────────────────────────┐
│  .claude/ (Claude Code)    .github/ (VS Code Copilot) │  Platform Wrappers
│  ├── agents/               ├── skills/                │  (thin shims loading
│  ├── commands/             ├── agents/                │   shared core)
│  └── settings.json         └── copilot-instructions   │
├──────────────────────────────────────────────────────┤
│  .governance/ (Shared Core — Platform Independent)    │
│  ├── modules/         9 governance modules            │
│  ├── personas/        6 persona definitions           │
│  ├── templates/       7 versioned templates           │
│  ├── schemas/         JSON Schema validation          │
│  ├── memory/          YAML entity files               │
│  ├── roles/           Role-based config               │
│  ├── stack-adapters/  Tech stack configs              │
│  └── enforcement-registry.yml                         │
├──────────────────────────────────────────────────────┤
│  scripts/ (Enforcement Infrastructure)                │
│  ├── hooks/           Git hooks + check scripts       │
│  ├── setup.sh         Installation                    │
│  └── regenerate-hook-rules.sh                         │
└──────────────────────────────────────────────────────┘
```

## Key Design Decisions

### 1. Enforcement Registry as Runtime Config (not documentation)
The YAML registry drives hooks at runtime via auto-generated hook-rules.txt. This is not a documentation table — it's machine-readable configuration. Origin: debate resolution DA-4.

### 2. Severity and Enforcement Are Orthogonal
TIER-0/1/2/3 classifies SEVERITY (how bad is a violation). Hook/Guard/Verify/Directive/Advisory classifies ENFORCEMENT METHOD (how we prevent violations). A TIER-0 rule can be enforced by a hook OR by MCP — same severity, different mechanism. Origin: debate resolution Topic 10.

### 3. Shared Core + Platform Wrappers
Governance content lives once in `.governance/`. Claude Code agents and VS Code skills are thin wrappers that load the shared content. Content updates happen in ONE place. Origin: debate resolution DA-2.

### 4. 1+1 Persona Model with Scope Isolation
One primary persona + one secondary. Conflicts are surfaced (flagged by secondary, acknowledged by primary), never suppressed. Secondary context is garbage-collected after completion. Origin: debate resolution DA-B-8.

### 5. Partial-Briefing Contrarian Protocol
The Contrarian reads problem+constraints BEFORE seeing the proposed solution. Generates alternatives independently, then compares with the proposal. Prevents anchoring bias. Origin: debate resolution DA-B-3.

### 6. YAML Memory with JSON Schema
Cross-session knowledge stored as YAML files validated by JSON Schema. Domain-only references (no database record IDs). Future migration to SurrealDB via ~200-300 line TypeScript script. Origin: debate resolution DA-1.

## Module Loading Strategy

The hub-and-spoke pattern: always load `core-policies.md`, then load task-specific modules:

| Task | Additional Modules |
|------|-------------------|
| Implementation | development-workflow, testing-quality |
| Architecture | phase-workflow, integration-patterns |
| Requirements | requirements-engineering, phase-workflow |
| Security work | security-controls |
| Quality review | testing-quality, security-controls |
| Process review | process-improvement |
| MCP development | mcp-standards |

## Enforcement Flow

```
Developer commits
  → pre-commit hook fires
  → Reads hook-rules.txt
  → For each enabled rule matching "pre-commit":
    → Runs check script
    → TIER-0 failure? → BLOCK commit
    → TIER-1 failure? → WARN (commit proceeds)
    → TIER-2/3 failure? → INFO (commit proceeds)
  → commit-msg hook fires
    → Validates conventional format
```

## Template Versioning (SemVer)

- **MAJOR** (X.0.0): Section added, removed, or restructured
- **MINOR** (0.X.0): New fields or guidance within existing sections
- **PATCH** (0.0.X): Wording fixes, typo corrections
- Template filename includes version: `implementation-pack.v1.0.0.md`
- Version bump required in any PR that modifies a template

## Framework Lineage

```
Virsaitis v2.0                    DDE Starter Kit
(structural governance)    +    (process enforcement)
         ↓                              ↓
    Comparison Analysis (2 independent analyses)
         ↓                              ↓
    Structured Debate (4 rounds, 12 topics)
         ↓
    Devil's Advocate (22 critique points)
         ↓
    Counter-Response (6 final refinements)
         ↓
    APEX v1.0.0
```
