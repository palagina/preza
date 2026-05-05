# /decide — Record a Decision

Record a significant technical or process decision as a YAML entity.

## Usage
```
/decide [brief description of the decision]
```

## Workflow

1. **Gather context:** What prompted this decision? What constraints apply?
2. **Document alternatives:** What options were considered? Why were they rejected?
3. **State the decision:** What was decided and why?
4. **Create the record:** Write a YAML file to `.governance/memory/decisions/`

## Output Format

```yaml
# .governance/memory/decisions/DEC-YYYYMMDD-short-name.yml
id: DEC-20260413-short-name
type: decision
title: "Brief descriptive title"
status: accepted
date: 2026-04-13
context: "Why this decision was needed"
decision: "What was decided"
alternatives:
  - name: "Alternative A"
    reason_rejected: "Why it was rejected"
  - name: "Alternative B"
    reason_rejected: "Why it was rejected"
relates_to:
  - type: ticket
    ref: "PROJ-042"
tags: [category1, category2]
```

## When to Use
- Technology or library selection
- Architecture pattern choice
- Data model design decisions
- API contract changes
- Security approach selection
- Any choice that would be expensive to reverse

## Validation
The YAML file must conform to `.governance/schemas/decision.schema.json`.
