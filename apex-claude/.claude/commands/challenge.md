# /challenge — Spawn Contrarian Review

Spawn the Contrarian persona for adversarial review of a design decision.

## Usage
```
/challenge [brief description of what to review]
```

## Protocol

1. **Prepare the Contrarian Briefing** using `.governance/templates/contrarian-briefing.v1.0.0.md`
   - Part A: Problem + Constraints + Focus Areas
   - Part B: Proposed Solution + Rejected Alternatives + Accepted Risks

2. **Spawn the Contrarian** as a secondary persona using the Agent tool
   - Provide Part A FIRST (partial briefing)
   - Contrarian generates up-to-3 classified alternatives
   - Then provide Part B (full briefing)

3. **Review findings**
   - Acknowledge each finding with rationale (accept or reject with evidence)
   - Record any accepted changes as decision amendments

4. **Save the briefing** as Implementation Pack §3.5

## When to Use
- After completing a Design or Blueprint phase (mandatory in 7-phase model)
- Before significant architectural decisions
- When you're uncertain about an approach and want structured adversarial feedback
- When the team is in strong agreement (groupthink check)

## Output
The Contrarian produces a findings document with:
- Independently generated alternatives (classified)
- Challenges with severity ratings
- Assumptions identified
- Unasked questions
- Verdict (CHALLENGE_SUSTAINED / CHALLENGE_NOTED / NO_SIGNIFICANT_ISSUES)
