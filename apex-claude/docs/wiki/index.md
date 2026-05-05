# APEX — Wiki

Knowledge base for cross-session learning. Human-readable views of `.governance/memory/` entities.

## Sections

- [decisions/](decisions/) — Architectural, context, and process decisions
- [patterns/](patterns/) — Established development patterns
- [entities/](entities/) — Project components and their relationships
- [concepts/](concepts/) — Domain concepts and explorations
- [synthesis/](synthesis/) — Cross-domain insights and summaries

## How It Works

**Phase 1 (current):** Wiki articles are written manually alongside YAML memory entities. Each decision, pattern, or entity in `.governance/memory/` can have a corresponding wiki article here for human-readable context.

**Phase 3 (future):** Wiki articles auto-generated from SurrealDB queries. The compilation layer reads the database and produces markdown.

## Convention

- One article per entity (matches YAML file in memory/)
- Article filename matches entity ID: `DEC-20260413-state-management.md`
- Cross-references use relative markdown links
- Keep articles concise — the YAML is the structured data, the wiki is the narrative
