# APEX — Governance Change Management Module v1.0.0

> **Module:** governance-change-management
> **Load:** When proposing or reviewing changes to governance files
> **TIER:** TIER-0 (change process enforcement)

---

## Purpose

Governance files define the rules that AI agents and developers follow. Unauthorized or untracked changes to these files can silently weaken protections, introduce inconsistencies, or create security gaps. This module ensures every governance change is proposed, reviewed, approved, and audited.

**Origin:** The old mechanism (`touch .governance/.override-approved`) provided zero audit trail and no identity verification. Anyone could bypass protection with no record of what changed or why.

---

## Scope: What Is Governance-Controlled

All files in these paths require a Governance Change Request (GCR) before modification:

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

**NOT governance-controlled** (freely modifiable):
- `.governance/change-requests/*` — GCR proposals (anyone can create)
- `.governance/audit-log.yml` — append-only log (written by hooks)
- `.governance/memory/*` — decision records, patterns, entities

---

## Governance Change Request (GCR) Lifecycle

```mermaid
stateDiagram-v2
    [*] --> draft: Anyone creates
    draft --> proposed: Proposal complete
    proposed --> under_review: Governance team picks up
    under_review --> approved: Review passes
    under_review --> rejected: Review fails
    approved --> implemented: Developer commits changes
    implemented --> verified: Confirmed in next retro
    rejected --> [*]: Documented with reason

    note right of approved: Hook allows governance<br/>changes when GCR exists<br/>with status: approved
    note right of under_review: Contrarian review REQUIRED<br/>if changing TIER-0 rules<br/>or core policies
```

| Status | Who Sets It | What Happens |
|--------|------------|--------------|
| **draft** | Anyone | Initial proposal, may be incomplete |
| **proposed** | Proposer | Complete, ready for governance team review |
| **under-review** | Governance team | Being reviewed. Contrarian review required for TIER-0/policy changes |
| **approved** | Governance team | Authorized. Pre-commit hook will allow governance file changes |
| **implemented** | Developer | Changes committed. Set manually after successful commit |
| **verified** | Governance team | Confirmed working. Can be set during sprint retro |
| **rejected** | Governance team | Declined with documented reason |

---

## How to Propose a Governance Change

1. **Create a GCR** from the template:
   ```
   .governance/templates/governance-change-request.v1.0.0.md
   ```

2. **Fill the YAML fields** — what's changing, why, impact assessment, rollback plan

3. **Save to** `.governance/change-requests/GCR-YYYYMMDD-NNN.yml`
   - ID format: `GCR-YYYYMMDD-NNN` (date + sequence number)
   - Set `status: proposed`

4. **Submit for review** — create a PR or notify the governance team

5. **Review process:**
   - Governance team reviews the GCR
   - If TIER-0 rules or core policies are affected: Contrarian review is REQUIRED
   - Reviewer sets `status: approved` and adds their name as `approver`

6. **Implement** — make the governance file changes and commit
   - The pre-commit hook validates the GCR: approved + matching files
   - An audit log entry is automatically written
   - Commit message must reference the GCR: `governance: description (GCR-YYYYMMDD-NNN)`

7. **Update GCR** — set `status: implemented` after commit succeeds

---

## Roles

| Role | Can Propose | Can Approve | Can Review |
|------|------------|------------|-----------|
| Any team member | Yes | No | No |
| Governance team member | Yes | Yes | Yes |
| Tech Lead | Yes | Yes | Yes |
| Solo developer (team.size: solo) | Yes | Yes (self-approve) | Yes |
| AI Agent | Draft only | No | Contrarian can review |

**AI Agent behavior:** Agents MUST NOT modify governance files directly. If an agent identifies a needed governance change, it creates a GCR with `status: draft` and notifies the human. The human decides whether to propose and approve it.

---

## Emergency Override

For genuine emergencies where governance changes cannot wait for the full GCR lifecycle:

1. Create a GCR with `status: emergency` and brief justification
2. The hook accepts `emergency` status but flags it in the audit log as `EMERGENCY_OVERRIDE`
3. Make the changes and commit
4. **Within 24 hours:** file a proper follow-up GCR documenting the change fully
5. The Improvement Engineer reviews emergency overrides during retrospectives

**Emergency is NOT a shortcut for convenience.** Frequent emergency overrides (>2 per sprint) trigger an escalation review.

---

## Audit Trail

Every governance file modification is logged to `.governance/audit-log.yml`:

```yaml
entries:
  - timestamp: "2026-04-13T14:30:00Z"
    gcr_id: "GCR-20260413-001"
    action: "approved_override"
    files_changed:
      - ".governance/modules/core-policies.md"
    committer: "atis.kaksis"
    notes: "Expanded protected file list"
```

The audit log is:
- **Append-only** — entries are added, never removed
- **Written by the hook** — `governance-change-guard.sh` appends entries automatically
- **NOT protected** — it must be writable by the hook during pre-commit

---

## Hook Enforcement

The `protected-files.sh` check (T0-PROTECTED) enforces this module:

1. Detects staged governance files
2. Calls `governance-change-guard.sh` to validate:
   - An approved GCR exists in `.governance/change-requests/`
   - The GCR's `files_affected` list covers all staged governance files
   - The GCR status is `approved` or `emergency`
3. If valid: writes audit log entry, allows commit
4. If invalid: blocks commit with instructions to create a GCR

---

## Integration Points

- **core-policies.md** — references this module for the Protected Files section
- **enforcement-registry.yml** — T0-PROTECTED rule description references GCR
- **contrarian.md** — Governance Change Review Protocol for TIER-0/policy GCRs
- **CODEOWNERS** — Git-level review requirement for governance file PRs
- **process-improvement.md** — Emergency override count is a metric the IE tracks
