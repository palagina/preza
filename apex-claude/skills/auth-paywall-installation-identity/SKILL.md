---
name: auth-paywall-installation-identity
description: Secure installation identity, entitlement checks, and anti-abuse controls for monetized generation flows.
level: organism
composedFrom:
- backend-express-api-contracts
- extension-permissions-privacy
version: 1.0.0
status: stable
lastUpdated: 2026-04-19
---

# Auth Paywall Installation Identity

## Scope

Protecting paid and rate-limited flows using trusted installation identity and server-side entitlement enforcement.

Covers:
- Installation identity issuance
- Entitlement verification
- Abuse-resistant rate limiting
- Token lifecycle controls

## Preconditions

- Backend contract and storage schema exist
- Extension identity flow is implemented
- Billing or entitlement source is available

## Signals

- Client-provided identifiers bypass limits
- Free and paid paths are indistinguishable
- Entitlement revocation is delayed
- Abuse traffic increases

## Rules

1. Never trust client-provided installation identifiers alone.
2. Issue server-signed installation tokens after verification.
3. Validate token signature, expiry, and audience on every request.
4. Bind rate limits to verified installation identity.
5. Enforce entitlement checks before expensive generation calls.
6. Deny requests with missing or invalid identity context.
7. Rotate signing keys with documented overlap windows.
8. Revoke compromised installations and invalidate active sessions.
9. Audit all entitlement decision paths.
10. Test bypass attempts in automated suites.

## Patterns

```js
const identity = verifyInstallationToken(req.headers.authorization);
if (!identity) return sendApiError(res, requestId, "E_UNAUTHORIZED", "Invalid installation identity", 401);
if (!hasEntitlement(identity.installationId, "generate")) return sendApiError(res, requestId, "E_FORBIDDEN", "Entitlement required", 403);
```

## Anti-Patterns

- ❌ Trusting x-installation-id from client -> ✅ Signed token verification
- ❌ Rate limits on anonymous identifiers -> ✅ Limits on verified identity
- ❌ Client-side entitlement checks -> ✅ Server-side authorization gate
