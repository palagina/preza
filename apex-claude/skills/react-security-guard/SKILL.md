---
composedFrom:
- state
- forms
description: Authentication guards, secure token handling, route
  protection, and client-side security practices for React web
  applications.
level: molecule
name: react-security-guard
---

# Security Guard

## Scope

Protecting React (web) applications from common client-side security
risks.

Covers: - Authentication flows - Route protection - Token handling -
Secure storage decisions - CSRF and XSS mitigation - API request
hardening - Logout hygiene

Client-side security is defense-in-depth. Server enforcement is
mandatory.

------------------------------------------------------------------------

## Signals

-   Implementing login/logout flows
-   Protecting private routes
-   Handling access/refresh tokens
-   Calling authenticated APIs
-   Preparing for security review or audit
-   Storing user session data

------------------------------------------------------------------------

## Rules

1.  Never store access tokens in localStorage.
2.  Prefer HttpOnly cookies for session tokens.
3.  All authenticated routes must use a `RequireAuth` guard.
4.  Never trust client-side role checks without server validation.
5.  Always use HTTPS --- no exceptions.
6.  Sanitize all HTML content before rendering.
7.  Protect state-changing requests against CSRF.
8.  Clear all session data on logout.
9.  Never log tokens or credentials.
10. Validate user input before processing.

------------------------------------------------------------------------

## Patterns

``` tsx
// Route guard
function RequireAuth({ children }: { children: React.ReactNode }) {
  const { status } = useAuth();

  if (status === "loading") return <Spinner />;
  if (status !== "authenticated") return <Navigate to="/login" replace />;

  return <>{children}</>;
}
```

``` tsx
// Protected route usage
<Route
  path="/dashboard"
  element={
    <RequireAuth>
      <Dashboard />
    </RequireAuth>
  }
/>
```

``` typescript
// Safe API call
fetch("/api/profile", {
  method: "GET",
  credentials: "include",
});
```

``` typescript
// Input validation
const result = schema.safeParse(input);
if (!result.success) return handleError(result.error);
processData(result.data);
```

------------------------------------------------------------------------

## Anti-Patterns

-   ❌ `localStorage.setItem("token", jwt)` → ✅ HttpOnly cookie
    sessions
-   ❌ Client-only role enforcement → ✅ Server-side authorization
-   ❌ Logging tokens in console → ✅ Never log credentials
-   ❌ Rendering raw HTML → ✅ Sanitize before render
-   ❌ Ignoring CSRF protection → ✅ Use CSRF tokens or SameSite cookies

------------------------------------------------------------------------

## Security Checklist

1.  **Are tokens stored securely?**
2.  **Are protected routes guarded?**
3.  **Is HTTPS enforced?**
4.  **Is user input validated?**
5.  **Are CSRF protections in place?**
6.  **Is logout clearing all session data?**
7.  **Are roles verified server-side?**
8.  **Is sensitive data excluded from logs?**

------------------------------------------------------------------------
