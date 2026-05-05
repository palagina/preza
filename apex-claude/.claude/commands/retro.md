# /retro — Sprint Retrospective

Facilitate a structured sprint retrospective using APEX's improvement framework.

## Usage
```
/retro [sprint number or "current"]
```

## Workflow

1. **Review 6 success metrics** — enforcement coverage, bypass frequency, phase compliance, Contrarian finding rate, decision records, spec quality
2. **What went well** — practices to continue, effective patterns
3. **What didn't go well** — pain points with root causes (not symptoms)
4. **Action items** — each with ID, description, owner, deadline
5. **Improvement backlog review** — carried-forward items from previous retros

## Output

Creates a retrospective using `.governance/templates/sprint-retrospective.v1.0.0.md` and saves to `docs/retros/` directory.

## Metric Review Format

| Metric | Target | Actual | Trend | Status |
|--------|--------|--------|-------|--------|
| Enforcement coverage | >=80% | ? | — | ? |
| Hook bypasses | <=2 | ? | — | ? |
| Phase compliance | >=90% | ? | — | ? |
| Contrarian findings | >=30% | ? | — | ? |
| Decision records | >=1/sprint | ? | — | ? |
| Spec quality avg | >=B | ? | — | ? |
