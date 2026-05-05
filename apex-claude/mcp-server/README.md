# APEX — MCP Server

> **Status:** Phase 2-3 Roadmap
> **Language:** TypeScript (Node.js 18+, MCP SDK)
> **Specification:** `.governance/modules/mcp-standards.md`

## Purpose

The MCP server provides in-session governance validation that git hooks cannot offer. Hooks run at lifecycle events (pre-commit). The MCP server validates during active development.

## Roadmap

### Phase 2: Foundation
- [ ] TypeScript project setup (Vitest, ESLint, Prettier)
- [ ] Verify gates from DDE rule specifications (~1-2K lines)
- [ ] Test fixture bridge validation against DDE Go test cases
- [ ] Guard evaluators for phase compliance and coverage

### Phase 3: Full Implementation
- [ ] SurrealDB integration (optional persistent memory backend)
- [ ] Real-time governance feedback
- [ ] Coverage threshold enforcement with JSON report parsing
- [ ] Wiki compilation from SurrealDB queries

## Implementation Approach

Per debate resolution DA-B-4 (Test Fixture Bridge):
1. Extract test fixtures (input→expected output) from DDE Go source as JSON/YAML
2. Implement TypeScript rules from specification
3. Validate against fixtures
4. Cross-reference fixture count with Go test count

## Reference

- DDE Go CLI source: `DDE_temp/tools/dde/internal/verify/` and `internal/guard/`
- Virsaitis TypeScript patterns: `.github/_virsaitis-archive/copilot-modules/mcp-standards.md`
- Framework MCP standards: `.governance/modules/mcp-standards.md`
