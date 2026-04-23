---
description: Styling React web applications using CSS Modules, design
  tokens, responsive layouts, and accessibility-safe patterns.
level: atom
name: react-styling
---

# Styling

## Scope

Styling React (web) components using scalable, maintainable CSS
architecture.

Covers: - CSS Modules or Tailwind - Design tokens (spacing, colors,
radius, typography) - Responsive layouts - Theming (light/dark) - Focus
states and accessibility-safe styling

Web styling must be predictable, scoped, and accessible.

------------------------------------------------------------------------

## Signals

-   Creating or updating component styles
-   Implementing responsive layouts
-   Adding themes (dark mode, brand variants)
-   Fixing layout or spacing inconsistencies
-   Implementing hover, focus, or interactive states

------------------------------------------------------------------------

## Rules

1.  Use CSS Modules or a scoped styling system --- never global leaks.
2.  Do not style components inline unless strictly dynamic.
3.  Centralize spacing, colors, radius, typography as design tokens.
4.  Always implement `:focus-visible` for interactive elements.
5.  Use media queries for responsive behavior.
6.  Avoid deeply nested selectors.
7.  Use `rem` or relative units for scalable typography.
8.  Do not remove focus outline without providing accessible
    alternative.
9.  Separate layout concerns from visual concerns.
10. Class names must reflect intent, not visual appearance.

------------------------------------------------------------------------

## Patterns

``` css
/* tokens.css */
:root {
  --space-2: 8px;
  --radius-2: 12px;
  --color-primary: #1a73e8;
}
```

``` tsx
import styles from "./Button.module.css";

export function Button(): React.JSX.Element {
  return <button className={styles.primary}>Save</button>;
}
```

``` css
.primary:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}
```

``` css
@media (min-width: 768px) {
  .container {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
  }
}
```

------------------------------------------------------------------------

## Anti-Patterns

-   ❌ Inline `style={{ margin: 10 }}` everywhere → ✅ Scoped CSS class
-   ❌ Global `.button {}` definitions → ✅ CSS Modules
-   ❌ Removing outline with `outline: none` → ✅ Use `:focus-visible`
-   ❌ Magic numbers in styles → ✅ Use design tokens
-   ❌ Styling based on element type only → ✅ Use explicit class names

------------------------------------------------------------------------

## Styling Checklist

1.  **Are styles scoped and isolated?**
2.  **Are design tokens used instead of magic numbers?**
3.  **Are focus states accessible?**
4.  **Is layout responsive?**
5.  **Are global styles minimized?**
6.  **Is dark mode/theme supported if required?**
7.  **Are hover/focus/active states implemented?**
8.  **Is CSS readable and maintainable?**

------------------------------------------------------------------------
