# Domain Analysis Template v1.0.0

<!-- Template Version: 1.0.0 | Use for DDD-oriented domain modeling -->

> **Domain:** [Name]
> **Bounded Context:** [Context name]
> **Date:** [YYYY-MM-DD]
> **Author:** [persona/role]

---

## Domain Overview

### What is this domain?
[Business domain description in plain language]

### Key Business Rules
1. [Rule 1 — e.g., "A child account must have a parent/guardian linked"]
2. [Rule 2]

---

## Domain Model

### Entities (have identity, lifecycle)

| Entity | Key Attributes | Invariants |
|--------|---------------|------------|
| [Entity] | [attributes] | [business rules that must always hold] |

### Value Objects (no identity, immutable)

| Value Object | Attributes | Validation |
|-------------|-----------|------------|
| [VO] | [attributes] | [validation rules] |

### Domain Events

| Event | Trigger | Data | Consumers |
|-------|---------|------|-----------|
| [Event] | [what causes it] | [payload] | [who listens] |

---

## Bounded Context Relationships

| This Context | Relationship | Other Context | Integration |
|-------------|-------------|---------------|-------------|
| [this] | [upstream/downstream/partnership] | [other] | [API/events/shared kernel] |

---

## Ubiquitous Language

| Term | Definition | NOT to be confused with |
|------|-----------|----------------------|
| [term] | [precise definition in this context] | [common misunderstanding] |

---

## Next Steps
- [ ] Validate model with stakeholder
- [ ] Identify aggregates and transaction boundaries
- [ ] Promote to Implementation Pack when ready for implementation
