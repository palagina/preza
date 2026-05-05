# APEX — Glossary

## Framework Terms

| Term | Definition | Origin |
|------|-----------|--------|
| **APEX** | Unified AI governance framework combining structural governance (Virsaitis) with process enforcement (DDE) | Framework unification debate, 2026-04 |
| **TIER-0/1/2/3** | Enforcement severity levels from BLOCK (0) to INFO (3) | Virsaitis core-policies |
| **Enforcement Registry** | Machine-readable YAML file (.governance/enforcement-registry.yml) defining all governance rules | Debate resolution DA-4 |
| **Hook-rules.txt** | Derived pipe-delimited file auto-generated from the registry, consumed by git hooks | Debate resolution DA-4 |
| **Implementation Pack** | Living document per feature with 9 sections owned by different roles | Virsaitis story-implementation-pack |
| **1+1 Model** | Persona activation constraint: 1 primary + 0-1 secondary, never co-equal | Debate resolution DA-B-8 |
| **Scope Isolation** | Conflict resolution: secondary flags, primary acknowledges, neither suppresses | Debate resolution DA-B-8 |
| **Garbage Collection** | Secondary persona's context drops after sub-task; only output persists | Debate resolution DA-B-8 |
| **Anti-Fabrication Protocol** | 7 rules for AI intellectual honesty (never fake results, verify before claiming) | DDE CDR-010 |
| **Discovery-First** | 10-step workflow requiring research before implementation | Virsaitis development-workflow |
| **Phase Workflow** | Strictly sequential phases: Design → Build → Verify → Ship | DDE PDR-001, adapted |
| **Challenge Gate** | Mandatory Contrarian review after design phases | DDE CDR-005 |
| **Partial-Briefing Protocol** | Contrarian reads problem+constraints BEFORE seeing proposed solution | Debate resolution DA-B-3 |
| **Decision Record** | YAML file documenting a significant choice with context and alternatives | DDE ADR/CDR/PDR system |
| **Spec Quality Rubric** | 5-dimension scoring (0-20) for specification quality with A-F grades | DDE SPEC_QUALITY_RUBRIC |
| **Success Metrics** | 6 leading indicators tracked per sprint for governance health | Debate resolution DA-B-10 |
| **Gate Fatigue Prevention** | Max 9 TIER-0 rules to prevent workarounds | DDE ADR-004 |
| **Evidence-Based Promotion** | Rules change tiers only with violation data, not opinion | DDE CDR-001 |

## Renamed Terms (DDE Military Terminology → Accessible English)

| APEX Term | DDE Original | Meaning |
|--------------|-------------|---------|
| **Decisive Concentration** | Schwerpunkt | 2-3 agents converging on a critical decision point |
| **Quality Coalition** | Elastic Defense | Multi-agent triage for quality crises |
| **Reconnaissance** | Reconnaissance in Force | Exploratory investigation before committing |
| **Task Force** | Kampfgruppe | Temporary composite team for focused work |
| **Formation Review** | Musterung | Periodic inspection of process health |
| **Mission-Based Coordination** | Auftragstaktik | Intent-based commands (what, not how) |
| **Formal Objection** | Gegenvorstellung | Structural right to challenge decisions |
| **Improvement Engineer** | Industrial Engineer | Process health and continuous improvement role |

## Acronyms

| Acronym | Expansion |
|---------|-----------|
| ADR | Architecture Decision Record |
| CDR | Context Decision Record (AI-specific) |
| PDR | Process Decision Record |
| AC | Acceptance Criterion |
| TDD | Test-Driven Development |
| DDE | Discovery-Driven Engineering (source framework) |
| COPPA | Children's Online Privacy Protection Act |
| STRIDE | Spoofing, Tampering, Repudiation, Information Disclosure, Denial of Service, Elevation of Privilege |
| MCP | Model Context Protocol |
