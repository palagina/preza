---
name: extension-mv3-core
description: Define deterministic Chrome Extension Manifest V3 runtime patterns for sidepanel, service worker, and messaging.
level: atom
composedFrom: []
version: 1.0.0
status: stable
lastUpdated: 2026-04-19
---

# Extension MV3 Core

## Scope

Implementing Chrome Extension MV3 runtime behavior for sidepanel UI, service worker, storage, and messaging.

Covers:
- Service worker lifecycle
- Message contracts
- Extension storage boundaries
- Startup and migration logic

## Preconditions

- Manifest V3 extension scaffold exists
- Sidepanel and background entrypoints exist
- TypeScript build passes

## Signals

- Adding background workflows
- Sidepanel needs backend communication
- Worker state disappears after idle termination
- Runtime message handlers become inconsistent

## Rules

1. Keep sidepanel UI-only and move background logic to service worker.
2. Use typed message contracts as discriminated unions.
3. Return true for async runtime message listeners.
4. Guard all chrome API calls with explicit error handling.
5. Persist only minimal durable state in chrome.storage.local.
6. Version storage schema and apply deterministic migrations.
7. Rehydrate required state during startup and install events.
8. Never use window globals in service worker code.
9. Add timeouts for all network requests.
10. Validate sender context before privileged operations.

## Patterns

```ts
type RuntimeMessage =
  | { type: "GENERATE_PRESENTATION"; payload: { requestId: string } }
  | { type: "PING" };

chrome.runtime.onMessage.addListener((msg: RuntimeMessage, _sender, sendResponse) => {
  if (msg.type === "PING") sendResponse({ ok: true });
  return true;
});
```

## Anti-Patterns

- ❌ Business logic in sidepanel components -> ✅ Service worker orchestration
- ❌ Untyped message payloads -> ✅ Discriminated message unions
- ❌ Broad persistent state -> ✅ Minimal storage footprint
