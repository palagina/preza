---
name: observability-incident-response
description: Standardize logging, metrics, alerting, and incident handling across extension and backend services.
level: organism
composedFrom:
- backend-express-api-contracts
version: 1.0.0
status: stable
lastUpdated: 2026-04-19
---

# Observability Incident Response

## Scope

Establishing production observability and incident response workflows for cross-stack reliability.

Covers:
- Structured logging
- Metrics and traces
- Alert thresholds
- Incident triage runbooks

## Preconditions

- Production and staging environments exist
- Centralized log sink is configured
- On-call ownership is defined

## Signals

- Error rates rise above baseline
- Latency breaches user-facing SLO targets
- Extension-to-backend requests fail intermittently
- Unknown regressions appear after deploys

## Rules

1. Emit structured JSON logs with requestId and installationId.
2. Track golden signals: latency, traffic, errors, saturation.
3. Instrument critical paths with duration metrics.
4. Define SLOs and alert thresholds per user journey.
5. Page only on user-impacting conditions.
6. Link alerts to runbooks with first-response steps.
7. Capture timeline, impact, and root cause for incidents.
8. Create post-incident actions with accountable owners.
9. Verify alert quality quarterly.
10. Never ship without baseline dashboards.

## Patterns

```js
logger.info({ event: "generate.success", requestId, installationId, latencyMs }, "Generation completed");
metrics.observe("generate_latency_ms", latencyMs, { route: "/api/generate" });
```

## Anti-Patterns

- ❌ Unstructured console logs only -> ✅ Queryable structured logs
- ❌ Alerting on every minor blip -> ✅ SLO-aligned actionable alerts
- ❌ Incidents closed without follow-up -> ✅ RCA with tracked remediation
