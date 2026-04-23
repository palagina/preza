# Wiki Schema

## Entity Types

| Type | YAML Location | Schema | Wiki Location |
|------|-------------|--------|---------------|
| Decision | `.governance/memory/decisions/` | `schemas/decision.schema.json` | `wiki/decisions/` |
| Pattern | `.governance/memory/patterns/` | `schemas/pattern.schema.json` | `wiki/patterns/` |
| Entity | `.governance/memory/entities/` | `schemas/entity.schema.json` | `wiki/entities/` |
| Concept | (no YAML — wiki only) | — | `wiki/concepts/` |
| Synthesis | (no YAML — wiki only) | — | `wiki/synthesis/` |

## Naming Convention

Wiki articles use the same ID as their YAML entity:
- `DEC-20260413-enforcement-strategy.md` matches `DEC-20260413-enforcement-strategy.yml`
- `PAT-20260413-tdd-compose.md` matches `PAT-20260413-tdd-compose.yml`

## Cross-References

Use relative markdown links: `[related decision](../decisions/DEC-20260413-other.md)`

Domain references in YAML `relates_to` fields link to wiki articles of the same ID.
