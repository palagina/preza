---
name: react-security-guard
description: Authentication, route protection, secure session handling, and OWASP-aligned client-side security practices for React web applications.
level: molecule
composedFrom: [state, forms]
---

# Security Guard

## Scope

Protecting React (web) applications from common client-side security risks.

Aligned with:
- OWASP Top 10 (2021)
- Secure session management practices
- Defense-in-depth principles

Client-side security supplements, but never replaces, server enforcement.

---

## Signals

- Implementing authentication flows
- Protecting private routes
- Handling access/refresh tokens
- Processing user input
- Preparing for security audit or SDLC review

---

## Rules

1. Never store access tokens in localStorage.
2. Prefer HttpOnly, Secure, SameSite cookies for sessions.
3. All authenticated routes must use a RequireAuth guard.
4. Validate all user input before processing.
5. Sanitize all HTML before rendering (prevent XSS).
6. Protect state-changing requests against CSRF.
7. Never expose API keys in client code.
8. Enforce HTTPS in all environments.
9. Clear session data on logout.
10. Never log credentials or sensitive data.

---

## OWASP Alignment

This skill mitigates:

- A01: Broken Access Control → Route guards + server enforcement
- A02: Cryptographic Failures → Secure cookies + HTTPS
- A03: Injection → Input validation + sanitization
- A05: Security Misconfiguration → HTTPS + proper headers
- A07: Identification and Authentication Failures → Session handling discipline

---

## Patterns

```tsx
// Route guard example
function RequireAuth({ children }: { children: React.ReactNode }) {
  const { status } = useAuth();

  if (status === "loading") return <Spinner />;
  if (status !== "authenticated") return <Navigate to="/login" replace />;

  return <>{children}</>;
}
```

```ts
// Secure fetch example
fetch("/api/profile", {
  method: "GET",
  credentials: "include",
});
```

---

## Anti-Patterns

- ❌ localStorage.setItem("token", jwt) → ✅ HttpOnly cookie
- ❌ Client-only role enforcement → ✅ Server-side authorization
- ❌ Rendering raw HTML → ✅ Sanitize before render
- ❌ Logging secrets → ✅ Never log credentials

---

## Security Checklist

1. Are sessions stored securely?
2. Are routes properly guarded?
3. Is HTTPS enforced?
4. Is input validated and sanitized?
5. Are CSRF protections enabled?
6. Is logout clearing all session data?
7. Are OWASP risks mitigated?
8. Is sensitive data excluded from logs?

---
