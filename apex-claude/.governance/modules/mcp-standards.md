# APEX — MCP Standards Module v1.0.0

> **Module:** mcp-standards
> **Load:** MCP server development, verify gate implementation
> **TIER:** TIER-2 (quality standard)
> **Status:** KEPT + UPDATED per debate resolution DA-5

---

## MCP Server Roadmap

The MCP server provides in-session governance validation beyond what git hooks can offer. Hooks run at lifecycle events (pre-commit, commit-msg). The MCP server validates during active development.

### Phase 2: Foundation
- TypeScript MCP server (Node.js 18+, MCP SDK)
- Verify gates ported from DDE rule specifications (~1-2K lines)
- Guard evaluators for phase compliance and coverage

### Phase 3: Full Implementation
- SurrealDB integration for persistent memory
- Real-time governance feedback during coding
- Coverage threshold enforcement with JSON parsing

---

## Verify Gates (to be implemented)

Rule specifications extracted from DDE's Go source. Each gate is a pass/fail check.

| Gate | Rule | Threshold | Source |
|------|------|-----------|--------|
| coverage-overall | Test coverage >= minimum | 70% | Virsaitis testing-quality |
| coverage-security | Security code coverage | 100% | Virsaitis security-controls |
| phase-compliance | Current work follows phase model | Phase metadata present | DDE PDR-001 |
| spec-exists | Spec/Pack exists before build phase | File exists | DDE spec-first |
| decision-documented | Significant decisions have records | YAML exists | DDE CDR-001 |

## Guard Evaluators (to be implemented)

Event-driven checks that fire on specific conditions:

| Guard | Trigger | Urgency | Action |
|-------|---------|---------|--------|
| phase-skip | Build without Design | WARN | Prompt for confirmation |
| coverage-drop | Coverage decreased | SUGGEST | Show delta and affected files |
| stale-decision | Decision >30 days without review | INFO | Remind to review |

## TypeScript Patterns

Follow these standards for MCP server implementation:

- **TypeScript 5.0+** with strict mode
- **2-space indentation**, 100-char line limit
- **Single quotes**, semicolons, trailing commas
- **Vitest** for testing (>=70% coverage)
- **ESLint + Prettier** for formatting

## Test Fixture Bridge

When implementing verify gates from DDE specifications:
1. Extract test fixtures (input→expected output) from DDE Go test source as JSON/YAML
2. Implement TypeScript rules from specification
3. Write TypeScript tests that validate against fixtures
4. Cross-reference fixture count with Go test count to catch dropped edge cases

See debate resolution DA-B-4 for full methodology.
