---
name: skill-name
description: One-line description for React web SDLC skill.
level: atom | molecule | organism
composedFrom: []

version: 1.0.0
status: stable # stable | experimental | deprecated
lastUpdated: YYYY-MM-DD
---

# Skill Name

## Scope

Define the exact responsibility boundary of this React (web) skill.

Scope must:
- Be narrow
- Not overlap other skills
- Clearly separate server vs client concerns (if relevant)
- Be deterministic and implementation-focused

---

## Preconditions

Define what must already exist before this skill is applied.

Examples:
- React project initialized
- TypeScript strict mode enabled
- Required libraries installed
- Routing configured (if relevant)
- Authentication context available (if relevant)

Preconditions prevent incorrect activation and enforce architectural stability.

---

## Signals

- Clear activation triggers
- Architectural symptoms
- Runtime errors or feature indicators
- Performance or production signals (if applicable)

Signals must map directly to when this skill activates.

---

## Rules

1. Use imperative language only.
2. Keep each rule ≤15 words.
3. Avoid ambiguous wording.
4. Prefer unified stack decisions.
5. Separate server state from client state.
6. Never introduce alternative libraries without justification.
7. Accessibility and security are mandatory when relevant.
8. Optimize only after measurement.

Rules must be enforceable and non-interpretive.

---

## Patterns

```tsx
// Minimal, copy-safe example
export function Example(): React.JSX.Element {
  return <div>Example</div>;
}
```

Patterns must:
- Be ≤10 lines
- Show only essential implementation
- Be syntactically complete
- Reflect project stack assumptions

---

## Anti-Patterns

- ❌ Vague instruction → ✅ Deterministic rule
- ❌ Mixing concerns → ✅ Single responsibility
- ❌ Inline workaround → ✅ Architectural solution
- ❌ Dev-only assumption → ✅ Production-safe behavior

---

## Versioning Policy

- Increment PATCH for wording clarifications.
- Increment MINOR for non-breaking rule additions.
- Increment MAJOR for breaking architectural changes.
- Update `lastUpdated` on every modification.
- Deprecate instead of silently modifying behavior.

Versioning ensures stability and traceability in SDLC automation.

---

## Checklist

1. Is scope clearly bounded?
2. Are preconditions explicit?
3. Are activation signals precise?
4. Are rules enforceable?
5. Are patterns minimal and valid?
6. Does this overlap another skill?
7. Is stack consistency preserved?
8. Would AgentAI apply this without interpretation?
9. Is version updated correctly?

---
