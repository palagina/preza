# Copilot Instructions for CopilotReactDemo

## Project Overview

React 19 web application with TypeScript. Built with Vite. Uses modern
React architecture with strict typing, modular components, and Atomic
Design principles.

Primary stack: - React 19 - TypeScript - Vite - React Router - TanStack
Query - React Hook Form + Zod - ESLint + Prettier - Vitest + Testing
Library - Playwright (E2E)

------------------------------------------------------------------------

## Architecture

### Provider Hierarchy (main.tsx)

Maintain this provider order:

StrictMode\
→ ErrorBoundary\
→ QueryClientProvider\
→ AuthProvider\
→ RouterProvider

Do not reorder unless necessary.

------------------------------------------------------------------------

### Directory Structure

-   src/app/ -- Application shell (providers, router, layouts)
-   src/pages/ -- Route-level pages (thin composition layers)
-   src/components/
    -   atoms/ -- Primitive UI components
    -   molecules/ -- Composed UI blocks
    -   organisms/ -- Feature-level sections
-   src/features/ -- Domain logic (API, hooks, schemas, state)
-   src/lib/ -- Shared utilities (HTTP client, env, logger)
-   src/styles/ -- Design tokens, themes, global styles
-   src/tests/ -- Test utilities and setup

Follow Atomic Design strictly.

------------------------------------------------------------------------

## Routing Pattern

React Router defined in src/app/router.tsx.

Rules: 1. Pages remain thin --- compose organisms only 2. Never fetch
directly in pages --- use feature hooks 3. Use nested routes for layout
reuse 4. Use Link/NavLink instead of window.location 5. Validate route
params at the boundary

------------------------------------------------------------------------

## Development Commands

npm run dev \# Start development server\
npm run build \# Production build\
npm run preview \# Preview production build\
npm test \# Run unit tests\
npm run lint \# ESLint check\
npm run typecheck \# TypeScript check (no emit)\
npm run e2e \# Run Playwright tests

------------------------------------------------------------------------

## Code Patterns

### Component Structure

All components must explicitly declare return type:

export function MyComponent(): React.JSX.Element {

------------------------------------------------------------------------

### Styling

Use: - CSS Modules - Tailwind - Scoped CSS with design tokens

Rules: - No global style leaks - Always implement :focus-visible - Use
design tokens for spacing, radius, colors - Avoid inline styles unless
necessary

------------------------------------------------------------------------

### Forms

Schema first → infer type → pass to useForm.

Example:

const schema = z.object({ email: z.string().email(), });

type FormData = z.infer`<typeof schema>`{=html};

const form = useForm`<FormData>`{=html}({ resolver: zodResolver(schema),
});

Rules: - All inputs must have labels - Use aria-invalid - Show
accessible error messages - Disable submit while pending

------------------------------------------------------------------------

### Data Fetching

Use TanStack Query exclusively for server state.

Rules: - API client in src/lib/http.ts - Stable query keys - No fetch
inside useEffect - Mutations invalidate precise keys only

Example:

const query = useQuery({ queryKey: \["users"\], queryFn: api.users.list,
staleTime: 300000, });

------------------------------------------------------------------------

### Context Providers

All contexts must: - Export Provider component - Export custom hook -
Throw if used outside Provider

Example:

export function useAuth() { const ctx = useContext(AuthContext); if
(!ctx) throw new Error("useAuth must be used within AuthProvider");
return ctx; }

------------------------------------------------------------------------

## Security Standards

Rules: - Never store tokens in localStorage - Prefer HttpOnly cookies -
Sanitize all HTML (DOMPurify) - Avoid dangerouslySetInnerHTML - Protect
state-changing requests from CSRF - No secrets in client logs - Enforce
strict CSP

------------------------------------------------------------------------

## Performance

Rules: - Measure before optimizing - Route-level code splitting - Avoid
unnecessary memoization - Virtualize large lists - Lazy-load images

Example:

const SettingsPage = lazy(() =\> import("./SettingsPage"));

------------------------------------------------------------------------

## Testing

Unit + Integration: Vitest + Testing Library\
E2E: Playwright

Rules: - Test behavior, not implementation - Use getByRole - Avoid
snapshot-heavy tests - No arbitrary timeouts - Mock network at boundary
(MSW)

------------------------------------------------------------------------

## TypeScript

Strict mode enabled.

Rules: - No any - Infer from Zod schemas - Use as const for query keys -
Use discriminated unions for state machines - Explicit return type
React.JSX.Element

------------------------------------------------------------------------

## Error Handling

All runtime errors must: - Be caught by ErrorBoundary - Be logged with
release tag - Display fallback UI - Never leave blank screen

------------------------------------------------------------------------

## Release Discipline

Before merging: - Typecheck passes - Lint passes - Tests pass - Build
succeeds - No console errors - No security warnings
