# /health — Governance Health Metrics

Check the 6 success metrics for APEX framework.

## Usage
```
/health
```

## Metrics Checked

| # | Metric | Target | How Measured |
|---|--------|--------|-------------|
| 1 | Enforcement coverage | >=80% TIER-0/1 rules automated | Count rules with `enabled: true` in enforcement-registry.yml / total TIER-0/1 rules |
| 2 | Hook bypass frequency | <=2/sprint | Count `.governance/.hook-bypass` usage in git log |
| 3 | Phase compliance | >=90% stories follow phases | Review Implementation Packs for phase tracking metadata |
| 4 | Contrarian finding rate | >=30% challenge gates actionable | Count challenge gates with CHALLENGE_SUSTAINED or CHALLENGE_NOTED / total gates |
| 5 | Decision record creation | >=1/sprint | Count files in `.governance/memory/decisions/` created this sprint |
| 6 | Spec quality average | >=B (13/20) | Average rubric scores from recent Implementation Packs |

## Output Format

```
=== APEX — Health Dashboard ===

1. Enforcement Coverage:  [X]% (target: >=80%) [PASS/WARN/FAIL]
2. Hook Bypass Frequency: [X] this sprint (target: <=2) [PASS/WARN/FAIL]
3. Phase Compliance:      [X]% (target: >=90%) [PASS/WARN/FAIL]
4. Contrarian Findings:   [X]% actionable (target: >=30%) [PASS/WARN/FAIL]
5. Decision Records:      [X] this sprint (target: >=1) [PASS/WARN/FAIL]
6. Spec Quality Average:  [Grade] (target: >=B) [PASS/WARN/FAIL]

Overall Health: [HEALTHY/NEEDS_ATTENTION/AT_RISK]
```

## Escalation Rules
- Any metric below target for 2+ sprints: flag for improvement action
- Enforcement coverage <60%: add missing check scripts immediately
- Phase compliance <70%: promote to TIER-0 enforcement
- Decision records at 0 for 2+ sprints: investigate per CDR-001 pattern
