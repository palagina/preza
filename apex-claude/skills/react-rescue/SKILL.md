---
composedFrom:
- diagnostics
- performance
description: Recover unstable, failing, or legacy React web applications
  under production constraints.
level: organism
name: react-rescue
---

# Rescue

## Scope

Stabilizing failing or inherited React (web) applications affected by: -
Broken deployments - Dependency conflicts - Runtime crashes -
Performance regressions - Legacy architecture decisions

Rescue prioritizes stability over new features. Minimal, controlled
fixes over rewrites.

------------------------------------------------------------------------

## Signals

-   Production errors increasing (Sentry/log spikes)
-   Blank screens or runtime crashes in browser
-   Broken deployments after dependency upgrades
-   Severe performance regression
-   Inherited legacy project with unclear architecture
-   Hydration or routing failures in production
-   CI passing but production failing

------------------------------------------------------------------------

## Rules

1.  Stabilize first --- freeze feature development.
2.  Reproduce issue before attempting fixes.
3.  Capture environment snapshot: Node version, package manager,
    lockfile, build tool version.
4.  Classify failure: build-time \| runtime \| routing \| performance \|
    environment.
5.  Roll back broken releases before attempting forward fixes.
6.  Apply minimal, targeted fixes --- no refactors during incident.
7.  Replace unstable dependencies one at a time.
8.  Add defensive guards around unstable async flows.
9.  Add monitoring before and after fix.
10. Document root cause and mitigation strategy.

------------------------------------------------------------------------

## Patterns

``` typescript
// Defensive async pattern
useEffect(() => {
  let active = true;

  async function load() {
    try {
      const data = await api.getData();
      if (active) setData(data);
    } catch (error) {
      if (active) setError(true);
    }
  }

  load();

  return () => {
    active = false;
  };
}, []);
```

``` bash
# Rollback example (conceptual)
git revert <bad_commit_hash>
npm run build
```

``` typescript
// Feature flag isolation
if (featureFlags.newFeatureEnabled) {
  return <NewComponent />;
}
return <LegacyComponent />;
```

------------------------------------------------------------------------

## Anti-Patterns

-   ❌ Full rewrite without evidence → ✅ Minimal targeted fix
-   ❌ Upgrading all dependencies at once → ✅ Isolate one change
-   ❌ Fixing without reproduction → ✅ Reproduce first
-   ❌ Refactoring during incident → ✅ Stabilize first
-   ❌ Ignoring monitoring → ✅ Verify fix with metrics

------------------------------------------------------------------------

## Rescue Checklist

1.  **Is production stable right now?**
2.  **Can we rollback safely?**
3.  **Is the issue reproducible locally?**
4.  **Which layer is failing?**
5.  **Is a dependency involved?**
6.  **Is performance measurable before/after fix?**
7.  **Have we added monitoring?**
8.  **Is root cause documented?**

------------------------------------------------------------------------
