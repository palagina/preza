---
description: State management in React web applications using useState,
  Context API, Zustand (optional), and TanStack Query for server state.
level: atom
name: react-state
---

# State Management

## Scope

Choosing and implementing correct state solutions in React (web):

-   Local component state (`useState`, `useReducer`)
-   Context API for global UI state
-   Zustand (optional) for complex client state
-   TanStack Query for all server state

Server state and client state must remain clearly separated.

------------------------------------------------------------------------

## Signals

-   Sharing state between components
-   Avoiding prop drilling
-   Caching API responses
-   Persisting UI preferences
-   Managing complex client-side logic
-   Choosing between Context, Zustand, or local state

------------------------------------------------------------------------

## Rules

1.  Start with `useState` --- escalate only when necessary.
2.  Use `useReducer` for complex local state transitions.
3.  Use Context API for auth, theme, and simple global state.
4.  Use TanStack Query for all server data --- never `useEffect` +
    `fetch`.
5.  Use Zustand only if Context becomes difficult to maintain.
6.  Never mix server state into client state stores.
7.  Provider must export custom hook; hook throws outside Provider.
8.  Memoize context values to prevent unnecessary re-renders.
9.  Avoid storing derived state --- compute during render.
10. Never duplicate the same state in multiple locations.

------------------------------------------------------------------------

## Patterns

``` typescript
// Context pattern
const MyContext = createContext<MyState | undefined>(undefined);

export function useMyContext() {
  const ctx = useContext(MyContext);
  if (!ctx) throw new Error("useMyContext must be used within MyProvider");
  return ctx;
}
```

``` typescript
// TanStack Query for server state
const { data, isLoading, error } = useQuery({
  queryKey: ["posts"],
  queryFn: () => api.posts.list(),
});
```

``` typescript
// useReducer example
function reducer(state: State, action: Action): State {
  switch (action.type) {
    case "increment":
      return { count: state.count + 1 };
    default:
      return state;
  }
}

const [state, dispatch] = useReducer(reducer, { count: 0 });
```

------------------------------------------------------------------------

## Anti-Patterns

-   ❌ `useEffect` + `fetch` + `useState` → ✅ `useQuery`
-   ❌ Prop drilling 3+ levels → ✅ Context or Zustand
-   ❌ Storing server responses in Redux unnecessarily → ✅ TanStack
    Query
-   ❌ Recreating context value every render → ✅ `useMemo`
-   ❌ Storing derived data in state → ✅ Compute during render

------------------------------------------------------------------------

## Decision Table

  Need                                 Solution
  ------------------------------------ --------------------
  Local component state                `useState`
  Complex local transitions            `useReducer`
  Auth / theme / simple global         Context API
  Complex client state + persistence   Zustand (optional)
  Server data + caching + sync         TanStack Query

------------------------------------------------------------------------
