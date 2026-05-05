# APEX — Process Improvement Module v1.0.0

> **Module:** process-improvement
> **Load:** Retrospectives, metrics review, improvement proposals
> **TIER:** TIER-2 (quality standard)

---

## 6 Success Metrics

| # | Metric | Target | Escalation | Review |
|---|--------|--------|-----------|--------|
| 1 | **Enforcement coverage** — % of TIER-0/1 rules with automated enforcement | >=80% | <60%: add missing checks | Monthly |
| 2 | **Hook bypass frequency** — uses of .hook-bypass per sprint | <=2 | >5: investigate root cause | Per sprint |
| 3 | **Phase compliance** — % of stories following phase workflow | >=90% | <70%: promote to TIER-0 | Per sprint |
| 4 | **Contrarian finding rate** — % of challenge gates with actionable findings | >=30% | <10%: review briefing quality | Per sprint |
| 5 | **Decision record creation** — decision YAMLs created per sprint | >=1 | 0 for 2+ sprints: investigate | Per sprint |
| 6 | **Spec quality average** — mean rubric score across specs this sprint | >=B (13/20) | <C (9/20): mandate Full review | Per sprint |

**First review:** After Sprint 3.

**Evidence-based escalation:** Rules promote tiers only with data. Origin: DDE CDR-001 — "13 sprints, 0 ADRs" despite templates led to hard gate escalation. Same pattern applies here.

---

## Improvement Cycle

```
Observe → Measure → Propose → Implement → Verify → Repeat
```

1. **Observe** — Watch for waste patterns during normal development
2. **Measure** — Quantify impact (time lost, rework frequency, defect rate)
3. **Propose** — Specific change with expected outcome and metric to track
4. **Implement** — Usually a governance rule update or process tweak
5. **Verify** — After 1-2 sprints, measure again. Did the metric improve?

## Waste Categories

| Waste | In Software Development | Signal |
|-------|------------------------|--------|
| Overproduction | Unrequested features, over-documentation | Code/docs nobody uses |
| Waiting | Blocked on context, approval, dependencies | Long gaps between commits |
| Transport | Unnecessary format conversions, copy-paste | Same info in multiple formats |
| Over-processing | Gold-plating, premature optimization | Perfect code for throwaway work |
| Inventory | Unmerged branches, stale PRs, draft specs | Growing backlog of unfinished items |
| Motion | Context switching between unrelated tasks | High WIP, scattered focus |
| Defects | Bugs, rework, compliance violations | Fix-cycle frequency |

## Retrospective Process

Use `.governance/templates/sprint-retrospective.v1.0.0.md`:

1. Review 6 success metrics with trend data
2. Celebrate what went well
3. Identify root causes (not symptoms) for what didn't
4. Create action items with owners and deadlines
5. Review improvement backlog — escalate items open 3+ sprints

## Action Item Lifecycle

```
Identified → Assigned → In Progress → Verified → Closed
                                    ↘ Carried Forward (next sprint)
```

Items carried forward 3+ sprints: escalate (prioritize or explicitly defer with rationale).

## Gate Fatigue Prevention

**Max 9 TIER-0 enforced rules** at any time (from DDE ADR-004). When everything is mandatory, people find workarounds. Keep TIER-0 focused on genuine safety-critical rules. Quality improvements belong at TIER-1/2.
