---
name: extension-e2e-testing
description: Validate end-to-end extension workflows across sidepanel, service worker, backend, and export output.
level: molecule
composedFrom:
- extension-mv3-core
- backend-express-api-contracts
version: 1.0.0
status: stable
lastUpdated: 2026-04-19
---

# Extension E2E Testing

## Scope

Testing user-critical flows from input ingestion to generated PPTX download in realistic extension contexts.

Covers:
- Sidepanel interactions
- Background messaging behavior
- Backend contract integration
- Download and error flows

## Preconditions

- Extension build is runnable in test environment
- Backend test mode or mocks are available
- Deterministic fixtures for input files exist

## Signals

- Regressions escape unit test coverage
- Cross-context messaging fails silently
- Downloads break in production only
- Locales or themes alter generation behavior

## Rules

1. Test full happy-path generation using stable fixtures.
2. Include failure-path tests for API, parsing, and quota limits.
3. Assert runtime message contracts between panel and worker.
4. Verify download filename, extension, and content generation.
5. Use deterministic mock responses for non-network suites.
6. Run locale and theme smoke matrix for critical paths.
7. Capture artifacts for failed end-to-end runs.
8. Avoid brittle selectors; prefer role and test-id strategies.
9. Keep test runtime bounded with parallel shards.
10. Gate release on critical E2E suite pass.

## Patterns

```ts
await panel.click("generate");
await expect(workerMessage("GENERATE_PRESENTATION")).resolves.toMatchObject({ ok: true });
await expect(downloadedFile()).resolves.toMatch(/\.pptx$/);
```

## Anti-Patterns

- ❌ Unit tests only for integration-heavy features -> ✅ Critical-path E2E coverage
- ❌ Network-dependent flaky tests -> ✅ Deterministic mocks and fixtures
- ❌ Asserting implementation details -> ✅ Asserting user-visible outcomes
