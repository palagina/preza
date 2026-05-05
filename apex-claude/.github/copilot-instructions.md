# APEX — Copilot Instructions Hub v1.0.0

**Framework:** APEX (AI Governance)
**Version:** 1.0.0
**Platform:** VS Code Copilot compatibility mode

---

## Governance Core

All governance rules, personas, and templates live in `.governance/` (shared with Claude Code).

**Always load:** `.governance/modules/core-policies.md`

**Load by task type:**

| Task | Modules | Skills |
|------|---------|--------|
| Implementation | development-workflow, testing-quality | developer |
| Architecture | phase-workflow, integration-patterns | architect |
| Requirements | requirements-engineering, phase-workflow | business-analyst |
| QA / Testing | testing-quality, security-controls | quality-engineer |
| Security review | security-controls | quality-engineer |
| Adversarial review | core-policies | contrarian |
| Process review | process-improvement | improvement-engineer (via governance-memory skill) |

## Personas (via Skills)

On VS Code Copilot, personas load as skills. Activate the relevant skill for your task.

Available skills in `.github/skills/`:
- `architect/` — System design and decisions
- `business-analyst/` — Requirements and stories
- `contrarian/` — Adversarial review (NOTE: same-agent mode, less powerful than Claude Code sub-agent)
- `developer/` — Implementation with TDD
- `quality-engineer/` — Testing and quality gates
- `governance-memory/` — Memory management and wiki

## TIER-0 Rules (Always Active)

- No secrets in code
- No modification of protected files without approval
- Anti-Fabrication Protocol (7 rules — see core-policies.md)

## When Uncertain

```
CONFIRM_NEEDED: [specific question]
```
