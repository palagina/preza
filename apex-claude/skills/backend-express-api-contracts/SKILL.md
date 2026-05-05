---
name: backend-express-api-contracts
description: Enforce explicit API contracts, validation, and deterministic error semantics for Express endpoints.
level: atom
composedFrom: []
version: 1.0.0
status: stable
lastUpdated: 2026-04-19
---

# Backend Express API Contracts

## Scope

Defining stable request and response contracts for Express routes used by extension clients.

Covers:
- Request validation
- Response envelope consistency
- Error taxonomy
- Route versioning policy

## Preconditions

- Express server initialized
- JSON middleware configured
- Central route registration exists

## Signals

- New endpoint is added
- Existing response shape changes
- Client parsing breaks after deployment
- Error handling becomes inconsistent

## Rules

1. Validate all request bodies, params, and query fields.
2. Reject unknown required fields with 400 responses.
3. Return consistent JSON envelope for success and failure.
4. Include stable machine-readable error codes.
5. Never return stack traces to clients.
6. Assign requestId to every response.
7. Keep endpoint behavior backward compatible within a version.
8. Version breaking API changes explicitly.
9. Document limits, defaults, and nullable fields.
10. Test contract behavior for valid and invalid payloads.

## Patterns

```js
app.post("/api/generate", validateGenerateRequest, async (req, res) => {
  const requestId = req.requestId;
  const data = await generateSlides(req.body);
  return res.json({ ok: true, requestId, data });
});
```

```js
function sendApiError(res, requestId, code, message, status = 400) {
  return res.status(status).json({ ok: false, requestId, error: { code, message } });
}
```

## Anti-Patterns

- ❌ Ad-hoc response fields per route -> ✅ Shared response envelope
- ❌ Throwing raw errors to clients -> ✅ Typed, coded error responses
- ❌ Silent contract drift -> ✅ Versioned and tested contract changes
