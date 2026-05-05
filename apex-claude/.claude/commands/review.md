# /review — Run Governance Review

Check current work against APEX governance rules.

## Usage
```
/review [optional: specific area to focus on]
```

## Checks Performed

1. **TIER-0 compliance** — No secrets, protected files intact
2. **Phase alignment** — Is work following the phase model?
3. **Anti-Fabrication** — Are claims backed by evidence?
4. **Template compliance** — Are templates filled correctly?
5. **Decision records** — Are significant decisions documented?
6. **Coverage status** — Current test coverage vs targets
7. **Commit hygiene** — Recent commits follow conventional format

## Output Format

```
=== APEX — Governance Review ===

TIER-0: [PASS/FAIL] — [details]
Phase:  [PASS/WARN] — Current phase: [phase], compliance: [status]
Anti-Fabrication: [PASS/WARN] — [any unverified claims noted]
Templates: [PASS/WARN] — [missing or incomplete sections]
Decisions: [PASS/WARN] — [undocumented significant decisions]
Coverage: [PASS/WARN/N/A] — [current % vs target]
Commits: [PASS/WARN] — [format compliance]

Overall: [PASS/WARN/FAIL]
```
