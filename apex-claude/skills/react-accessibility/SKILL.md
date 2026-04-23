---
name: react-accessibility
description: Enforce WCAG 2.1 AA accessibility standards in React web applications using semantic HTML, ARIA, keyboard operability, and measurable compliance rules.
level: atom
composedFrom: []
---

# Accessibility

## Scope

Ensuring React (web) interfaces comply with WCAG 2.1 AA and EN 301 549 standards.

Covers:
- Semantic HTML
- ARIA attributes
- Keyboard navigation
- Focus management
- Screen reader compatibility
- Accessible forms and interactive elements
- Measurable compliance requirements

Accessibility is mandatory and audit-relevant.

---

## Signals

- Creating interactive UI components (modals, dropdowns, tabs)
- Adding forms or validation
- Implementing navigation menus
- Rendering dynamic content
- Managing focus after route changes or modals
- Preparing for production release
- Undergoing accessibility or SDLC audit

---

## Rules

1. Always prefer semantic HTML over div-based structures.
2. Every interactive element must be keyboard accessible.
3. Use `button` for actions and `a` for navigation — never swap roles.
4. Every form input must have an associated `label`.
5. Use `aria-invalid` and `aria-describedby` for error states.
6. Manage focus explicitly for modals and route transitions.
7. Never remove focus outlines without replacing them.
8. Use ARIA only when semantic HTML is insufficient.
9. Maintain minimum contrast ratio 4.5:1 (normal text) and 3:1 (large text).
10. All functionality must be operable via keyboard alone.
11. No keyboard traps — focus must move predictably.
12. Test using keyboard-only navigation before release.

---

## WCAG Alignment

This skill enforces WCAG 2.1 AA principles:

- **Perceivable** → Contrast ratios, labels, alternative text
- **Operable** → Keyboard access, focus management
- **Understandable** → Clear instructions and error messaging
- **Robust** → Correct ARIA usage and semantic structure

Standard references:
- WCAG 2.1 Level AA
- EN 301 549 (where applicable)

---

## Compliance Enforcement

Minimum conformance level: **WCAG 2.1 AA**

Required practices:

- Automated accessibility scanning in CI (e.g., axe, Lighthouse)
- Manual keyboard-only testing before release
- Screen reader spot-check (NVDA/VoiceOver)
- Contrast validation using tooling
- No blocking critical user journeys for assistive tech users

Accessibility must be validated before production deployment.

---

## Patterns

```tsx
<button type="button" onClick={handleClick}>
  Save
</button>
```

```tsx
<label htmlFor="email">Email</label>
<input
  id="email"
  type="email"
  aria-invalid={!!errors.email}
  aria-describedby="email-error"
/>
<p id="email-error">Invalid email address</p>
```

```tsx
useEffect(() => {
  modalRef.current?.focus();
}, []);
```

---

## Anti-Patterns

- ❌ Clickable `div` elements → ✅ Use `button`
- ❌ Missing form labels → ✅ `label` + `htmlFor`
- ❌ Removing focus outline → ✅ Use `:focus-visible`
- ❌ Low contrast text → ✅ Meet WCAG AA ratios
- ❌ Relying only on color for meaning → ✅ Add text/icon indicators
- ❌ Keyboard traps in modals → ✅ Ensure escape and tab order works

---

## Accessibility Checklist

1. Can the feature be used without a mouse?
2. Are all inputs labeled properly?
3. Is focus managed when UI changes dynamically?
4. Does contrast meet WCAG 2.1 AA ratios?
5. Are error messages announced properly?
6. Does screen reader output match visual structure?
7. Are interactive elements announced with correct roles?
8. Have automated a11y tests passed?
9. Has manual keyboard-only testing passed?
10. Does it meet WCAG 2.1 AA conformance?

---
