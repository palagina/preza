# Decision Record Template v1.0.0

<!-- Template Version: 1.0.0 | Use for ADR, CDR, or PDR records -->
<!-- Output: YAML file in .governance/memory/decisions/ -->

## Record Types

| Type | Full Name | When to Use |
|------|-----------|-------------|
| **ADR** | Architecture Decision Record | Technology choices, architecture patterns, library selection |
| **CDR** | Context Decision Record | AI-specific findings, context engineering insights, agent behavior decisions |
| **PDR** | Process Decision Record | Workflow changes, governance rule changes, process improvements |

## YAML Output Format

```yaml
id: DEC-YYYYMMDD-short-name
type: decision
title: "[Brief descriptive title]"
status: accepted           # draft | proposed | accepted | deprecated | superseded
date: YYYY-MM-DD
context: |
  [Why this decision was needed. What problem or question prompted it.
  Include relevant constraints and background.]
decision: |
  [What was decided. Be specific about the choice made and its scope.]
alternatives:
  - name: "[Alternative A]"
    reason_rejected: "[Why this wasn't chosen — specific trade-off or evidence]"
  - name: "[Alternative B]"
    reason_rejected: "[Why this wasn't chosen]"
consequences:
  positive:
    - "[Benefit 1]"
    - "[Benefit 2]"
  negative:
    - "[Trade-off 1]"
    - "[Trade-off 2]"
  risks:
    - "[Risk that comes with this decision]"
relates_to:
  - type: ticket
    ref: "[PROJ-042]"
  - type: decision
    ref: "[DEC-20260412-previous-decision]"
tags: [category1, category2]
```

## Filing Convention

- File name: `DEC-YYYYMMDD-short-name.yml`
- Location: `.governance/memory/decisions/`
- Schema: validated against `.governance/schemas/decision.schema.json`

## Lifecycle

```
draft → proposed → accepted → [deprecated | superseded]
```

- **Draft:** Initial capture, may be incomplete
- **Proposed:** Complete, awaiting review/approval
- **Accepted:** Final, implementation can proceed
- **Deprecated:** No longer applies (record WHY in context)
- **Superseded:** Replaced by a newer decision (link to replacement)
