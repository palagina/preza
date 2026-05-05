---
name: release-deployment-ops
description: Control releases with deterministic checks, environment hygiene, and rollback-safe deployment workflows.
level: organism
composedFrom:
- observability-incident-response
version: 1.0.0
status: stable
lastUpdated: 2026-04-19
---

# Release Deployment Ops

## Scope

Managing build, deployment, verification, and rollback for extension and backend releases.

Covers:
- Pre-release gates
- Environment parity
- Deployment sequencing
- Rollback decisions

## Preconditions

- CI pipeline exists
- Staging environment is deployable
- Release checklist is documented

## Signals

- Failed production deploys increase
- Runtime config drifts between environments
- Hotfixes bypass normal checks
- Rollback decisions are delayed

## Rules

1. Require green typecheck, lint, tests, and build before release.
2. Deploy backend before extension versions that depend on it.
3. Keep environment variables managed outside source control.
4. Validate production config against approved schema.
5. Use immutable version tags for deploy artifacts.
6. Run smoke tests immediately after deployment.
7. Roll back on sustained SLO breach.
8. Record release notes with risk and rollback plan.
9. Avoid manual production mutations outside runbooks.
10. Verify secret rotation and expiry schedule quarterly.

## Patterns

```bash
npm run typecheck && npm run lint && npm test && npm run build
npm run deploy:backend
npm run deploy:extension
```

## Anti-Patterns

- ❌ Deploying untested commits -> ✅ Gate releases with mandatory checks
- ❌ Environment values copied manually -> ✅ Managed config and schema checks
- ❌ No rollback trigger criteria -> ✅ Predefined rollback policy
