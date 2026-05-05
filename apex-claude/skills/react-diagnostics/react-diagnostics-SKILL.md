---
composedFrom:
- performance
- routing
description: Diagnose and fix Vite/Webpack, TypeScript, routing,
  runtime, and CI build failures in React web applications.
level: organism
name: react-diagnostics
---

# Diagnostics

## Scope

Troubleshooting build failures, runtime crashes, routing issues,
hydration mismatches, and CI pipeline inconsistencies in React web
applications.

Focused on web tooling: Vite/Webpack, TypeScript, ESLint, Node, browser
runtime, and CI environments.

------------------------------------------------------------------------

## Signals

-   Dev server fails to start
-   Production build fails
-   TypeScript compilation errors
-   Blank screen in browser
-   Console runtime errors
-   Hydration mismatch warnings
-   Route navigation fails or 404 on refresh
-   CI builds fail but local builds work
-   Environment variables not resolving
-   Unexpected performance regression

------------------------------------------------------------------------

## Rules

1.  Classify failure first: Build-time \| Runtime \| Routing \|
    CI-specific \| Performance.
2.  Read the first error in terminal or browser console.
3.  Never delete `node_modules` as the first step.
4.  Run `npm run typecheck` to isolate TypeScript errors.
5.  Reproduce issues in production mode before debugging further.
6.  Verify Node and package manager versions between local and CI.
7.  Confirm environment variables are correctly prefixed and loaded.
8.  For routing issues, verify server-side SPA fallback configuration.
9.  Hydration mismatches must be reproduced using a production build.
10. Measure performance regressions before optimizing.

------------------------------------------------------------------------

## Patterns

``` bash
# Clear Vite cache only
rm -rf node_modules/.vite
```

``` bash
# Run TypeScript check separately
npm run typecheck
```

``` bash
# Reproduce production build locally
npm run build && npm run preview
```

``` bash
# Verify Node version
node -v
```

------------------------------------------------------------------------

## Anti-Patterns

-   ❌ Deleting all caches blindly → ✅ Identify failing layer first
-   ❌ Ignoring first error in console → ✅ Fix root error before
    side-effects
-   ❌ Upgrading all dependencies blindly → ✅ Resolve specific version
    conflict
-   ❌ Debugging only in development mode → ✅ Reproduce in production
    build
-   ❌ Assuming CI issue is random → ✅ Compare versions and lockfiles

------------------------------------------------------------------------

## Diagnostic Checklist

1.  **What changed?** --- Last commit, dependency update, env variable
    change.
2.  **Build or runtime?** --- Compile error vs browser crash.
3.  **Dev or production only?** --- Does it fail after `npm run build`?
4.  **Local or CI?** --- Version mismatch, OS difference, cache issue.
5.  **Routing configured correctly?** --- SPA rewrite enabled on server?
6.  **Environment variables loaded?** --- Correct prefix and
    availability?
7.  **Hydration involved?** --- SSR/CSR mismatch?
8.  **Performance measured?** --- Profiler or Lighthouse used?
