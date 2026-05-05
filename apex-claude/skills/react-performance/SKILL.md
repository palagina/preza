---
composedFrom:
- styling
- state
description: Diagnose and resolve performance bottlenecks in React web
  applications including rendering, bundle size, re-renders, memory
  leaks, and web vitals.
level: molecule
name: react-performance
---

# Performance

## Scope

Identifying and resolving performance issues in React (web)
applications.

Covers: - Unnecessary re-renders - Memoization strategy - Bundle size
optimization - Code splitting - Web Vitals (LCP, INP, CLS) - Memory
leaks - Large list rendering - Network over-fetching

Performance improvements must be measurement-driven.

------------------------------------------------------------------------

## Signals

-   Slow initial page load
-   High bundle size
-   UI lag or delayed interactions
-   Repeated unnecessary re-renders
-   Memory growth over time
-   Lighthouse performance score drops
-   Long tasks in Chrome DevTools

------------------------------------------------------------------------

## Rules

1.  Measure before optimizing --- use React DevTools Profiler and
    Lighthouse.
2.  Optimize only components proven to re-render unnecessarily.
3.  Use `React.memo` only for components with stable props.
4.  Use `useCallback` only when passing functions to memoized children.
5.  Use `useMemo` only for expensive computations.
6.  Implement route-level code splitting.
7.  Lazy-load non-critical components.
8.  Virtualize large lists --- never render hundreds of DOM nodes
    unnecessarily.
9.  Abort in-flight requests on unmount.
10. Profile production build, not development mode.

------------------------------------------------------------------------

## Patterns

``` tsx
// Route-level code splitting
const SettingsPage = React.lazy(() => import("./SettingsPage"));

<Suspense fallback={<Spinner />}>
  <SettingsPage />
</Suspense>
```

``` tsx
// Memoized component
const Card = React.memo(function Card({ title }: { title: string }) {
  return <div>{title}</div>;
});
```

``` tsx
// AbortController cleanup
useEffect(() => {
  const controller = new AbortController();

  fetch("/api/data", { signal: controller.signal })
    .then(res => res.json())
    .then(setData);

  return () => controller.abort();
}, []);
```

``` tsx
// Virtualized list (conceptual example using react-window)
import { FixedSizeList as List } from "react-window";

<List height={400} itemCount={items.length} itemSize={50} width={300}>
  {({ index, style }) => (
    <div style={style}>{items[index].name}</div>
  )}
</List>
```

------------------------------------------------------------------------

## Anti-Patterns

-   ❌ Optimizing without profiling → ✅ Measure first
-   ❌ `React.memo` everywhere → ✅ Apply selectively
-   ❌ Inline objects/functions in hot paths → ✅ Memoize when necessary
-   ❌ Rendering entire large datasets → ✅ Virtualize
-   ❌ Testing performance in dev mode → ✅ Use production build

------------------------------------------------------------------------

## Performance Checklist

1.  **Has the issue been measured?**
2.  **Is the bottleneck rendering or network?**
3.  **Are unnecessary re-renders eliminated?**
4.  **Is bundle size reasonable?**
5.  **Are large lists virtualized?**
6.  **Are lazy-loaded routes implemented?**
7.  **Are requests cleaned up on unmount?**
8.  **Are Web Vitals within acceptable range?**

------------------------------------------------------------------------
