---
composedFrom:
- state
- data-fetching
description: Define and enforce client-side and HTTP caching strategies
  for React web applications, including React Query, browser cache, and
  CDN behavior.
level: molecule
name: react-caching-strategy
---

# Caching Strategy

## Scope

Designing and enforcing predictable caching behavior in React web
applications.

This includes: - TanStack Query caching - HTTP cache headers - Browser
cache behavior - CDN caching - Cache invalidation discipline - Local
storage/session storage decisions

This skill ensures data freshness, performance, and consistency across
environments.

------------------------------------------------------------------------

## Signals

-   Repeated API calls for unchanged data
-   Stale data displayed after mutation
-   Performance regressions due to over-fetching
-   Inconsistent behavior between local and production
-   Users reporting outdated content
-   Need for offline-first or resilient UX

------------------------------------------------------------------------

## Rules

1.  All server state must be managed with TanStack Query.
2.  Every query must define an intentional `staleTime`.
3.  Never use default cache behavior implicitly --- be explicit.
4.  Mutations must invalidate only affected query keys.
5.  Do not overuse `invalidateQueries()` without filters.
6.  Use HTTP cache headers intentionally (`Cache-Control`, `ETag`).
7.  Never store sensitive data in localStorage.
8.  Distinguish between cache and persistence --- they are not the same.
9.  Avoid duplicating server state in global stores.
10. Document cache lifetimes per feature.

------------------------------------------------------------------------

## Patterns

``` ts
const usersQuery = useQuery({
  queryKey: ["users"],
  queryFn: api.users.list,
  staleTime: 5 * 60 * 1000, // 5 minutes
});
```

``` ts
const mutation = useMutation({
  mutationFn: api.users.create,
  onSuccess: () => {
    queryClient.invalidateQueries({ queryKey: ["users"] });
  },
});
```

``` http
Cache-Control: public, max-age=300
ETag: "user-list-v1"
```

------------------------------------------------------------------------

## Anti-Patterns

-   ❌ No `staleTime` defined → ✅ Explicit cache duration
-   ❌ Global cache invalidation → ✅ Targeted query key invalidation
-   ❌ Storing API responses in Redux unnecessarily → ✅ Use React Query
-   ❌ Mixing persistence and caching logic → ✅ Separate concerns
    clearly
-   ❌ Caching sensitive data in browser storage → ✅ Use secure session
    mechanisms

------------------------------------------------------------------------

## Caching Checklist

1.  **Is this server state?** → Use React Query.
2.  **How long can this data stay fresh?** → Define `staleTime`.
3.  **What invalidates this data?** → Define mutation invalidation.
4.  **Does backend define cache headers?** → Verify `Cache-Control`.
5.  **Is CDN involved?** → Confirm TTL and invalidation policy.
6.  **Is this persistence or caching?** → Choose correct storage.
7.  **Can stale data cause business risk?** → Reduce TTL or refetch
    strategy.
8.  **Does this feature require offline tolerance?** → Add retry/backoff
    strategy.

------------------------------------------------------------------------
