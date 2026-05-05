# Governance Change Request Template v1.0.0

<!-- Template Version: 1.0.0 | MAJOR: section changes | MINOR: new fields | PATCH: wording -->
<!-- Output: YAML file in .governance/change-requests/GCR-YYYYMMDD-NNN.yml -->

## GCR ID Format

`GCR-YYYYMMDD-NNN` — Date of proposal + sequence number (e.g., `GCR-20260413-001`)

## YAML Output Format

```yaml
# .governance/change-requests/GCR-YYYYMMDD-NNN.yml
id: GCR-YYYYMMDD-NNN
title: "Brief descriptive title of the governance change"
status: draft              # draft | proposed | under-review | approved | implemented | verified | rejected | emergency

proposer: "name or role"
date_proposed: YYYY-MM-DD
approver: ""               # Blank until approved. Name of governance team member.
date_approved: ""           # Blank until approved.

change_scope:
  files_affected:
    - ".governance/modules/core-policies.md"
    - ".governance/personas/developer.md"
  change_type: policy       # policy | enforcement | persona | template | module | configuration | schema
  tier_impact: false        # true if this changes TIER-0 rules or core policies

proposal:
  what: |
    What is being changed. Be specific about which sections, rules, or behaviors change.
  why: |
    Why this change is needed. Reference evidence: metrics, incidents, feedback, or decision records.
  impact_assessment: |
    Who/what is affected by this change.
    Risk level: low | medium | high
    Affected roles: [list roles]
    Affected personas: [list personas]
  rollback_plan: |
    How to revert if the change causes problems.
    Specific steps, not "revert the commit."

review:
  contrarian_review_required: false   # true if tier_impact=true or change_type=policy
  contrarian_findings: ""             # Paste Contrarian output here after review
  reviewer_notes: |
    Notes from the governance team reviewer.
  rejection_reason: ""                # If rejected, document why

relates_to:
  - type: decision
    ref: "DEC-..."                    # Related decision record
  - type: ticket
    ref: "PROJ-..."                   # Related ticket/issue
```

## Lifecycle

```
draft → proposed → under-review → approved → implemented → verified
                                ↘ rejected (document reason)
```

## Rules

1. **Anyone can create a GCR** with status `draft` or `proposed`
2. **Only governance team can approve** (set status to `approved`) — except solo developers who can self-approve
3. **Contrarian review is REQUIRED** when `tier_impact: true` or `change_type: policy`
4. **Contrarian review is RECOMMENDED** for all other GCRs
5. **Approved GCR must exist** before the pre-commit hook allows governance file changes
6. **Commit message must reference GCR:** `governance: description (GCR-YYYYMMDD-NNN)`
7. **After commit:** proposer manually sets status to `implemented`
8. **Emergency override:** set `status: emergency` with justification. Follow-up GCR required within 24 hours.

## Filing Convention

- **File name:** `GCR-YYYYMMDD-NNN.yml`
- **Location:** `.governance/change-requests/`
- **Naming:** use the date of proposal + a 3-digit sequence number
- **One GCR per logical change** (don't bundle unrelated changes)

## Validation

The pre-commit hook validates:
1. GCR file exists in `.governance/change-requests/`
2. GCR `status` is `approved` or `emergency`
3. Every staged governance file appears in the GCR's `files_affected` list
4. If all checks pass: audit log entry is written and commit proceeds
