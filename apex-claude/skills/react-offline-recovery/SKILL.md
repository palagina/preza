---
composedFrom:
- state
- data-fetching
description: Offline-aware patterns for React web applications including
  optimistic updates, retry queues, browser storage, and deterministic
  conflict handling.
level: molecule
name: react-offline-recovery
---

# Offline Recovery

## Scope

Making React (web) applications resilient to poor or absent network
connectivity.

Covers: - Online/offline detection - Optimistic updates with rollback -
Retry queues - Background revalidation - Browser storage persistence -
Deterministic conflict resolution

UI must remain usable even when network is unstable.

------------------------------------------------------------------------

## Signals

-   App used in unreliable connectivity environments
-   Users report lost data after failed submissions
-   Duplicate or inconsistent data after reconnect
-   Need for draft-saving behavior
-   Frequent timeouts or intermittent API failures

------------------------------------------------------------------------

## Rules

1.  Never assume network availability.
2.  Detect connectivity using `navigator.onLine` and `online/offline`
    events.
3.  Use optimistic updates with rollback on failure.
4.  Persist pending mutations in local storage before retrying.
5.  Replay queued operations when connection is restored.
6.  Show cached data immediately --- revalidate in background.
7.  Resolve conflicts deterministically (default: last-write-wins).
8.  Never silently drop failed mutations.
9.  Separate persistence logic from UI components.
10. Clearly communicate offline state to the user.

------------------------------------------------------------------------

## Patterns

``` typescript
// Online status hook
export function useOnline(): boolean {
  const [online, setOnline] = React.useState(navigator.onLine);

  React.useEffect(() => {
    const handleOnline = () => setOnline(true);
    const handleOffline = () => setOnline(false);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  return online;
}
```

``` typescript
// Optimistic update with rollback
const previous = queryClient.getQueryData(["items"]);

queryClient.setQueryData(["items"], optimisticData);

try {
  await api.update(data);
} catch {
  queryClient.setQueryData(["items"], previous);
}
```

``` typescript
// Deterministic conflict resolution
function resolve(local: Item, remote: Item): Item {
  return local.updatedAt > remote.updatedAt ? local : remote;
}
```

------------------------------------------------------------------------

## Anti-Patterns

-   ❌ Losing user input on network failure → ✅ Persist and retry
-   ❌ Blocking UI with spinners despite cached data → ✅ Show stale +
    refetch
-   ❌ Silent background failures → ✅ Explicit retry logic
-   ❌ Non-deterministic conflict resolution → ✅ Defined merge strategy

------------------------------------------------------------------------

## Persistence Options (Web)

  Solution         Best For
  ---------------- ------------------------------------
  localStorage     Small key-value data
  sessionStorage   Session-scoped persistence
  IndexedDB        Large structured offline data
  Service Worker   Advanced caching & background sync

------------------------------------------------------------------------

## Offline Checklist

1.  **Is online status detected?**
2.  **Are optimistic updates reversible?**
3.  **Are failed mutations persisted?**
4.  **Is retry triggered on reconnect?**
5.  **Is conflict resolution deterministic?**
6.  **Is user informed about offline state?**
7.  **Is persistence mechanism appropriate?**
8.  **Is stale data handled safely?**

------------------------------------------------------------------------
