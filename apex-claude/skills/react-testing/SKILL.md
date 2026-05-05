---
description: Testing React web applications using Vitest/Jest and React
  Testing Library. Covers unit, integration, hooks, and async behavior.
level: atom
name: react-testing
---

# Testing

## Scope

Unit and integration testing for React (web) components and hooks using:

-   Vitest or Jest
-   React Testing Library (RTL)
-   @testing-library/user-event
-   MSW for API mocking

Focus on behavior-driven testing, accessibility-first queries, and async
reliability.

------------------------------------------------------------------------

## Signals

-   Writing component or hook tests
-   Testing user interactions and form submissions
-   Testing routing behavior
-   Mocking API requests
-   Preventing regressions before refactors
-   Setting up test infrastructure

------------------------------------------------------------------------

## Rules

1.  Query by accessibility: `getByRole` \> `getByLabelText` \>
    `getByText`.
2.  Use `screen` --- never destructure `render()` result.
3.  Use `findBy*` for async elements --- never `waitFor` + `getBy*`.
4.  Use `userEvent` over `fireEvent`.
5.  Mock network requests using MSW, not manual fetch mocks.
6.  Test behavior, not implementation details.
7.  Avoid snapshot-heavy tests.
8.  Do not test internal state --- test rendered output.
9.  Keep unit tests fast; use E2E for cross-page flows.
10. Fix flakiness by waiting for UI conditions, not timeouts.

------------------------------------------------------------------------

## Patterns

``` typescript
// component test
render(<MyComponent />);
expect(screen.getByText("Hello")).toBeInTheDocument();

await userEvent.click(
  screen.getByRole("button", { name: /submit/i })
);

expect(screen.getByText("Success")).toBeInTheDocument();
```

``` typescript
// async test
render(<ApiComponent />);
expect(await screen.findByText("Post Title")).toBeInTheDocument();
```

``` typescript
// hook test
const { result } = renderHook(() => useCounter(), {
  wrapper: CounterProvider,
});

act(() => result.current.increment());
expect(result.current.count).toBe(1);
```

``` typescript
// MSW setup example
import { setupServer } from "msw/node";

const server = setupServer(/* handlers */);

beforeAll(() => server.listen());
afterEach(() => server.resetHandlers());
afterAll(() => server.close());
```

------------------------------------------------------------------------

## Anti-Patterns

-   ❌ Using `getByTestId` as first choice → ✅ Accessible queries first
-   ❌ `waitFor(() => getByText(...))` → ✅ `findByText(...)`
-   ❌ Testing state variables directly → ✅ Assert rendered UI
-   ❌ Snapshot testing everything → ✅ Assert meaningful behavior
-   ❌ Real network calls in tests → ✅ Mock with MSW

------------------------------------------------------------------------

## Testing Checklist

1.  **Does the test reflect real user behavior?**
2.  **Are accessible queries used?**
3.  **Are async states handled properly?**
4.  **Is network mocked at boundary (MSW)?**
5.  **Are error states tested?**
6.  **Does test fail if feature breaks?**
7.  **Is flakiness eliminated?**
8.  **Is test readable and deterministic?**

------------------------------------------------------------------------
