---
name: governance-memory
description: "Memory and knowledge management skill. Manages YAML entities in .governance/memory/ and wiki compilation in docs/wiki/."
---

# Governance Memory Skill

## Memory System

Cross-session knowledge stored as YAML files:
- `.governance/memory/decisions/` — Decision records (validated by schemas/decision.schema.json)
- `.governance/memory/patterns/` — Established patterns (validated by schemas/pattern.schema.json)
- `.governance/memory/entities/` — Project components (validated by schemas/entity.schema.json)

## Session Start
1. Check `.governance/memory/` for entities related to current task
2. Load relevant decisions and patterns into context

## Recording Knowledge
- Use decision-record template for significant choices
- Use domain-only references in `relates_to` (not database IDs)

## Wiki Compilation
Human-readable views in `docs/wiki/`. Updated when memory entities change.
