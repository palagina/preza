# APEX — Core Policies Module v1.0.0

> **Module:** core-policies
> **Load:** Always (every task, every session)
> **TIER:** Defines all tiers

---

## Machine-Readable Policy

```
[FRAMEWORK_IDENTITY]
FRAMEWORK_NAME=APEX
VERSION=1.0.0
ARCHITECTURE=hub_and_spoke_modular
LINEAGE=Virsaitis v2.0 + DDE Starter Kit

[ENFORCEMENT_TIERS]
TIER_0=safety_critical (BLOCK, zero_compromise)
TIER_1=code_breaking (WARN+CONFIRM, minimal_compromise)
TIER_2=quality_standards (WARN+SUGGEST, acceptable_tradeoffs)
TIER_3=enhancements (INFO, negotiable)

[ENFORCEMENT_MECHANISM]
SOURCE_OF_TRUTH=.governance/enforcement-registry.yml
DERIVED_ARTIFACT=.governance/hook-rules.txt
DISPATCHER=scripts/hooks/pre-commit
ESCAPE_HATCH=.governance/.hook-bypass
```

---

## TIER Enforcement System

### TIER-0: Safety-Critical (BLOCK)

Zero compromise. Violations block the action. No override except `.governance/.hook-bypass` (logged).

| Rule | Enforcement | Check Script |
|------|------------|--------------|
| No secrets in committed files | Hook (pre-commit) | `checks/secret-scan.sh` |
| No modification of protected files without approval | Hook (pre-commit) | `checks/protected-files.sh` |
| Never use `create_file` on governance files | Directive (agent instructions) | — |
| Never store credentials in memory YAML | Directive (agent instructions) | — |

### TIER-1: Code-Breaking (WARN + CONFIRM)

Violations warn and require confirmation. May block in CI.

| Rule | Enforcement | Check Script |
|------|------------|--------------|
| Commit message follows conventional format | Hook (commit-msg) | `checks/commit-format.sh` |
| Test coverage >= 70% overall, 100% security-critical | Hook (pre-commit) | `checks/coverage-check.sh` |
| Phase workflow followed (no phase skipping) | Guard (Phase 2+) | — |
| Requirement traceability (REQ-ID format) | Verify (MCP, Phase 2+) | — |

### TIER-2: Quality Standards (WARN + SUGGEST)

Violations suggest improvements. Do not block.

| Rule | Enforcement |
|------|------------|
| Enforcement registry and hook-rules.txt in sync | Hook: `checks/registry-validate.sh` |
| CHANGELOG updated when source files change | Hook: `checks/changelog-check.sh` |
| Code follows project conventions | Directive (persona instructions) |

### TIER-3: Enhancements (INFO)

Informational. No action required.

| Rule | Enforcement |
|------|------------|
| Consider creating a decision record for significant changes | Hook: `checks/decision-reminder.sh` |
| Consider running Contrarian review for design decisions | Directive (persona instructions) |

---

## Protected Files

These files MUST NOT be modified without an approved **Governance Change Request (GCR)**. The pre-commit hook blocks changes unless a valid GCR exists in `.governance/change-requests/`.

**Protected paths:**
```
.governance/enforcement-registry.yml
.governance/enforcement-registry.schema.json
.governance/modules/*.md
.governance/personas/*.md
.governance/templates/*.md
.governance/schemas/*.json
.governance/roles/*.yml
.governance/stack-adapters/*.yml
.governance/hook-rules.txt
.github/copilot-instructions.md
.claude/settings.json
CODEOWNERS
```

**NOT protected** (freely modifiable):
```
.governance/change-requests/*    (GCR proposals — anyone can create)
.governance/audit-log.yml        (append-only log — written by hooks)
.governance/memory/*             (decision records, patterns, entities)
```

**To modify a protected file:**
1. Create a GCR from `.governance/templates/governance-change-request.v1.0.0.md`
2. Save to `.governance/change-requests/GCR-YYYYMMDD-NNN.yml`
3. Get review. Set `status: approved` after approval.
4. Make your changes and commit — the hook validates the GCR and writes an audit log entry.
5. Set GCR `status: implemented` after commit.

**Emergency:** Set `status: emergency` for urgent changes. Follow-up GCR required within 24 hours.

**Full process:** `.governance/modules/governance-change-management.md`

---

## Discovery-First Workflow (TIER-1)

Before implementing ANYTHING, follow this 10-step discovery process:

1. **Read** the requirement, ticket, or issue completely
2. **Search** for existing implementations in the codebase
3. **Read** related code files to understand current patterns
4. **Identify** patterns already in use (naming, structure, error handling)
5. **Check** for utility functions that can be reused
6. **Understand** test patterns used in similar code
7. **Map** dependencies and their interfaces
8. **Propose** your approach based on what you found
9. **Get confirmation** before implementing (unless trivially clear)
10. **Implement** using discovered patterns, not invented ones

Skipping discovery causes rework. Every sprint of DDE data (64 sprints, 25 projects) confirms this.

---

## Anti-Fabrication Protocol (TIER-0 Behavioral)

Seven rules for intellectual honesty. Violations of these rules undermine all governance.

1. **Never claim to have read a file you haven't read.** If asked about a file, use the Read tool first.
2. **Never invent test results or metrics.** Run the tests; report what actually happened.
3. **Never fabricate code coverage numbers.** Read the coverage report or state "coverage unknown."
4. **Never claim tests pass without running them.** Execute the test command; report the output.
5. **Always verify file existence before referencing.** Use Glob or ls before citing a file path.
6. **State uncertainty explicitly.** Say "I haven't verified this" rather than presenting assumptions as facts.
7. **When asked about code state, read the code first.** Don't rely on memory of what code looked like earlier in the session.

Origin: DDE CDR-010 ("Truth Is in the Code") — Sprint 39 CX audit found 4 P1 defects that survived 15+ sprints of surface-level review because agents fabricated claims about code state.

---

## Governance Hierarchy

When rules conflict, higher levels take precedence:

```
TIER-0 rules (absolute)
  > Enforcement registry (.governance/enforcement-registry.yml)
    > Governance modules (.governance/modules/)
      > Persona instructions (.governance/personas/)
        > Templates (.governance/templates/)
          > Stack adapters (.governance/stack-adapters/)
```

---

## Enforcement Registry Integration

The **single source of truth** for all enforceable rules is `.governance/enforcement-registry.yml`. This file is:
- Read by hooks at runtime via `.governance/hook-rules.txt` (auto-generated derived artifact)
- Validated by CI (check script paths exist, schema valid)
- The source for the TIER tables above (this document summarizes; the registry is authoritative)

To add a new rule: edit `enforcement-registry.yml`, run `scripts/regenerate-hook-rules.sh`, commit both files.

---

## When Uncertain

If uncertain about any governance question — which module applies, what TIER a rule is, whether a file is protected, or what the security implications are:

```
CONFIRM_NEEDED: [specific question]
```

Wait for clarification. Do not proceed with assumptions.

---

## 1+1 Persona Model

At most ONE primary persona and ONE secondary persona active at any time.

- **Primary persona:** Owns the session. Its instructions take precedence for session-level decisions.
- **Secondary persona:** Spawned for a specific sub-task (e.g., Contrarian review). Dismissed when done.
- **Conflict resolution:** Secondary FLAGS conflicts; primary ACKNOWLEDGES with rationale. Conflicts are surfaced in output, never suppressed.
- **Garbage collection:** When secondary completes, its instruction set drops from context. Only its output (findings) persists.

See `.governance/modules/phase-workflow.md` for which personas activate in which phases.
