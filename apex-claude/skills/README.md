# Skills — Atomic Design Hierarchy (React Web + Project Ops)

```
Organisms (system stabilization)
├── diagnostics ← [performance, routing]
└── rescue ← [diagnostics, performance]

Molecules (architectural concerns)
├── routing ← [styling]
├── data-fetching ← [state]
├── performance ← [styling, state]
├── security-guard ← [state, forms]
├── offline-recovery ← [state, data-fetching]
├── seo-metadata ← [routing]
├── caching-strategy ← [state, data-fetching]

Atoms (single-concern primitives)
├── styling
├── forms
├── state
├── accessibility
└── testing
```

```
Project Operations (Preza)

Organisms (cross-stack reliability)
├── auth-paywall-installation-identity ← [backend-express-api-contracts, extension-permissions-privacy]
├── observability-incident-response ← [backend-express-api-contracts]
└── release-deployment-ops ← [observability-incident-response]

Molecules (cross-stack architecture)
├── extension-permissions-privacy ← [extension-mv3-core]
├── ai-structured-output-gemini ← [backend-express-api-contracts]
├── llm-safety-guardrails ← [ai-structured-output-gemini]
├── file-ingestion-pipeline ← [backend-express-api-contracts]
├── pptx-generation-engine ← [file-ingestion-pipeline, ai-structured-output-gemini]
└── extension-e2e-testing ← [extension-mv3-core, backend-express-api-contracts]

Atoms (single-concern primitives)
├── extension-mv3-core
└── backend-express-api-contracts
```

---

# Purpose

This repository defines deterministic SDLC skill rules for React (web) and Preza project operations.

Goals:

- Unified and opinionated stack
- Deterministic architecture decisions
- Reduced ambiguity for AgentAI execution
- Production-safe defaults
- Audit-ready compliance alignment

---

# Stack Assumptions

React 19  
TypeScript (strict mode)  
Vite or modern bundler  
React Router  
TanStack Query  
React Hook Form + Zod  
Vitest/Jest + React Testing Library  
MSW for API mocking  
Chrome Extension Manifest V3  
Node.js + Express backend  
Google Gemini structured generation  
PptxGenJS export pipeline  

Stack is intentionally opinionated to reduce branching decisions.

---

# Compliance Alignment

## Security Standards

This skill system aligns with:

- OWASP Top 10 (2021)
- Secure session management best practices
- HTTPS enforcement and secure cookie handling

### OWASP Coverage Matrix

| OWASP Risk | Mitigating Skill |
|------------|------------------|
| A01 Broken Access Control | react-security-guard |
| A02 Cryptographic Failures | react-security-guard |
| A03 Injection | react-security-guard |
| A05 Security Misconfiguration | react-diagnostics |
| A07 Identification & Auth Failures | react-security-guard |

---

## Accessibility Standards

This skill system aligns with:

- WCAG 2.1 AA
- EN 301 549 (where applicable)

### WCAG Coverage Matrix

| WCAG Principle | Mitigating Skill |
|----------------|------------------|
| Perceivable | react-accessibility |
| Operable | react-accessibility |
| Understandable | react-accessibility |
| Robust | react-accessibility |

Accessibility compliance is mandatory for production readiness.

---

# Skill Specification Format

Each `SKILL.md` follows the unified template:

| Section | Purpose |
|---------|----------|
| Frontmatter | name, level, composedFrom |
| Scope | Strict responsibility boundary |
| Signals | Activation triggers |
| Rules | Deterministic constraints |
| Patterns | Minimal implementation examples |
| Anti-Patterns | Incorrect vs correct |
| Checklist | Validation before completion |

Rules must be enforceable and non-ambiguous.

---

# Design Philosophy

1. Be opinionated.
2. Separate server and client state.
3. Measure before optimizing.
4. Stabilize before refactoring.
5. Accessibility and security are mandatory.
6. Production behavior overrides development assumptions.
7. Minimal, reversible changes preferred.

---

# Activation Model

Skills activate based on problem signals.

Examples:

- API issue → react-data-fetching
- Broken deployment → react-rescue
- Performance regression → react-performance
- Authentication route → react-security-guard
- SEO issue → react-seo-metadata
- Accessibility requirement → react-accessibility

Only activate the skill matching the failure layer.

---

# Governance Readiness

This repository is structured to support:

- SDLC review
- MCP inclusion
- Security audit traceability
- Accessibility audit traceability
- Enterprise architectural governance

Compliance references are intentionally explicit to support review processes.

---
