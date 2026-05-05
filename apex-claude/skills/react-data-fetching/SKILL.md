---
composedFrom:
- state
description: Fetch, cache, and synchronize server data in React web
  applications using TanStack Query with a unified API layer.
level: molecule
name: react-data-fetching
---

# Data Fetching

## Scope

Fetching and managing server state in React (web) applications using
TanStack Query.

Covers: - Query configuration - Mutations - Cache invalidation - Error
handling - Loading states - API client abstraction - Separation of
server vs client state

All server data must flow through a centralized API layer and TanStack
Query.

------------------------------------------------------------------------

## Signals

-   Calling REST or GraphQL endpoints
-   Loading lists or detail views
-   Submitting forms that update backend data
-   Handling loading, error, and empty states
-   Preventing duplicate network requests
-   Synchronizing UI after mutations

------------------------------------------------------------------------

## Rules

1.  All server state must use TanStack Query.
2.  Never use `useEffect` + `fetch` for server data.
3.  Centralize HTTP logic in `src/lib/http` or equivalent.
4.  Query keys must be stable and serializable.
5.  Always define `staleTime` intentionally.
6.  Use `select` for data transformation, not component-level mapping.
7.  Mutations must invalidate only affected query keys.
8.  Handle 401/403 responses centrally.
9.  Differentiate loading vs empty states.
10. Never duplicate server state in Context or Zustand.

------------------------------------------------------------------------

## Patterns

``` typescript
// API layer
export const api = {
  posts: {
    list: () => fetch("/api/posts").then(r => r.json()),
  },
};
```

``` typescript
// Query example
const { data, isLoading, error } = useQuery({
  queryKey: ["posts"],
  queryFn: api.posts.list,
  staleTime: 5 * 60 * 1000,
});
```

``` typescript
// Mutation example
const mutation = useMutation({
  mutationFn: api.posts.create,
  onSuccess: () => {
    queryClient.invalidateQueries({ queryKey: ["posts"] });
  },
});
```

``` tsx
// Loading + error handling
if (isLoading) return <Spinner />;
if (error) return <ErrorState />;
if (!data?.length) return <EmptyState />;
```

------------------------------------------------------------------------

## Anti-Patterns

-   ❌ `useEffect` + `fetch` + `useState` → ✅ `useQuery`
-   ❌ Global invalidation after every mutation → ✅ Target specific
    keys
-   ❌ Transforming data in multiple components → ✅ Use `select`
-   ❌ Mixing client and server state → ✅ Keep separation clear
-   ❌ Silent network failures → ✅ Explicit error states

------------------------------------------------------------------------

## Data Fetching Checklist

1.  **Is this server state?** → Use TanStack Query.
2.  **Is the query key stable?**
3.  **Is staleTime defined intentionally?**
4.  **Are loading, error, and empty states handled?**
5.  **Does mutation invalidate correct queries?**
6.  **Is API logic centralized?**
7.  **Are errors surfaced to user appropriately?**
8.  **Is authentication handled centrally?**

------------------------------------------------------------------------
