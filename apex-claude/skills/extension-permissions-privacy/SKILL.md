---
name: extension-permissions-privacy
description: Apply least-privilege extension permissions and privacy-safe data handling for Manifest V3.
level: molecule
composedFrom:
- extension-mv3-core
version: 1.0.0
status: stable
lastUpdated: 2026-04-19
---

# Extension Permissions Privacy

## Scope

Managing extension permissions, host access, and data handling boundaries for safe distribution.

Covers:
- Manifest permissions minimization
- Host permission strategy
- Storage sensitivity
- User disclosure alignment

## Preconditions

- Manifest V3 extension exists
- Runtime flows requiring permissions are identified
- Data categories are documented

## Signals

- New host permissions are requested
- Install warning severity increases
- Sensitive values are stored in client context
- Privacy review blocks release

## Rules

1. Request only permissions required for active features.
2. Prefer optional permissions over default broad permissions.
3. Restrict host permissions to exact required origins.
4. Never embed long-lived secrets in extension bundle.
5. Store only non-sensitive user settings in local storage.
6. Purge transient processing artifacts after completion.
7. Declare data usage clearly in release documentation.
8. Gate privileged operations behind explicit user actions.
9. Review permission changes before every release.
10. Log permission-related failures without exposing personal data.

## Patterns

```json
{
  "permissions": ["storage", "sidePanel"],
  "optional_permissions": ["identity"],
  "host_permissions": ["https://api.preza.app/*"]
}
```

## Anti-Patterns

- ❌ Wildcard host permissions by default -> ✅ Narrow host origin list
- ❌ Bundled API keys in frontend -> ✅ Server-side secret ownership
- ❌ Permanent raw content storage -> ✅ Temporary in-memory processing
