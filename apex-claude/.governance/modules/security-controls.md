# APEX — Security Controls Module v1.0.0

> **Module:** security-controls
> **Load:** Security reviews, auth/encryption work, children's app development
> **TIER:** TIER-0 (secret management), TIER-1 (other controls)

---

## Secret Management (TIER-0)

**Absolute rule: No secrets in source code or committed files.**

Enforced by pre-commit hook `checks/secret-scan.sh`.

### Prohibited Patterns

Never commit any of the following:

| Category | Pattern | Example |
|----------|---------|---------|
| AWS keys | `AKIA[0-9A-Z]{16}` | `AKIAIOSFODNN7EXAMPLE` |
| Private keys | `-----BEGIN (RSA\|DSA\|EC\|OPENSSH) PRIVATE KEY-----` | PEM-encoded keys |
| GitHub tokens | `gh[ps]_[A-Za-z0-9_]{36}` | `ghp_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx` |
| Generic secrets | `(password\|secret\|api_key\|token)\s*[=:]\s*['"][^'"]{8,}` | `password = "mysecret123"` |
| Database URLs | `(mysql\|postgres\|mongodb)://[^@\s]+@` | `postgres://user:pass@host` |
| JWT tokens | `eyJ[A-Za-z0-9-_]+\.eyJ[A-Za-z0-9-_]+` | Base64 JWT |

### Safe Alternatives

| Instead of... | Use... |
|---------------|--------|
| Hardcoded API key | Environment variable or secrets manager |
| Database password in config | `.env` file (gitignored) or CI secrets |
| Private key in repo | Key management service or CI secrets |
| Token in source code | Runtime injection via environment |

---

## Input Validation (TIER-1)

### File Path Sanitization

- Reject paths containing `..` (directory traversal)
- Validate paths against an allowlist of directories
- Use absolute paths resolved from a known root

### Command Execution

- Whitelist allowed commands (never execute arbitrary user input)
- Escape shell arguments properly
- Prefer library APIs over shell commands

### Regex Safety

- Avoid unbounded repetition in patterns (ReDoS risk)
- Test regex against pathological inputs
- Set execution timeouts for regex operations

### Type and Bounds Validation

- Validate all inputs at system boundaries
- Check numeric ranges before arithmetic
- Validate string lengths before processing

---

## Error Handling (TIER-1)

### Never Expose

- Internal file paths or directory structure
- Stack traces or internal error details
- Database connection strings or query details
- Sensitive user data in error messages

### Always Do

- Log errors with full context (for debugging)
- Surface safe, user-friendly error messages
- Include error codes for programmatic handling
- Fail closed (deny by default on unexpected errors)

---

## COPPA Compliance (Children's Apps)

**Required for any application targeting users under 13.** School-o-lingo is a children's educational app — these rules are mandatory.

### 8 COPPA Requirements

| # | Requirement | Implementation |
|---|-------------|---------------|
| 1 | No collection of PII from children without verifiable parental consent | Parental gate before any data collection |
| 2 | No behavioral advertising | No ad SDKs, no tracking pixels, no analytics that profile behavior |
| 3 | No persistent identifiers without consent | No device ID tracking, no fingerprinting |
| 4 | Parental gate for settings and data access | Math puzzle or similar age-appropriate gate |
| 5 | Privacy policy link accessible from app | Visible in settings, written in plain language |
| 6 | Data minimization | Collect only what's needed for app function |
| 7 | Secure transmission | HTTPS only, certificate pinning for sensitive endpoints |
| 8 | Data deletion capability | Parents can request deletion of all child data |

### Parental Gate Pattern

```
User taps Settings → Parental gate appears (e.g., "What is 7 x 8?")
  → Correct answer → Access granted (timed session, auto-lock after 5 min)
  → Wrong answer → Access denied, friendly message
```

Requirements:
- Math problems should be beyond typical child ability but easy for adults
- Rotate questions (don't use the same one every time)
- No bypass via back button or gesture

---

## STRIDE Threat Model Summary

For security-sensitive features, evaluate threats using the STRIDE model:

| Threat | Question | Mitigation |
|--------|----------|------------|
| **S**poofing | Can someone pretend to be someone else? | Authentication, parental gate |
| **T**ampering | Can data be modified in transit or at rest? | HTTPS, input validation, integrity checks |
| **R**epudiation | Can actions be denied? | Audit logging |
| **I**nformation Disclosure | Can sensitive data leak? | Encryption, access controls, error handling |
| **D**enial of Service | Can the system be overwhelmed? | Rate limiting, input bounds |
| **E**levation of Privilege | Can a user gain unauthorized access? | Principle of least privilege, role checks |

Apply STRIDE to every new API endpoint, data flow, or authentication mechanism.

---

## Defense in Depth

Five layers of defense. No single layer is sufficient alone.

```
Layer 1: Input Validation         — Reject bad data at the boundary
Layer 2: Business Logic           — Enforce rules in application code
Layer 3: Enforcement Hooks        — Pre-commit checks catch issues before merge
Layer 4: MCP Validation (Phase 2) — Runtime governance checks
Layer 5: Audit Logging            — Record actions for review
```

---

## Cryptography Guidelines

| Use Case | Recommended | Avoid |
|----------|-------------|-------|
| Password hashing | bcrypt (work factor 12+) | MD5, SHA1, plain SHA256 |
| Data integrity | SHA-256 | MD5, CRC32 |
| Encryption at rest | AES-256-GCM | DES, 3DES, AES-ECB |
| TLS | TLS 1.2+ | SSL, TLS 1.0/1.1 |
| Key derivation | PBKDF2 or Argon2 | Simple hashing |

---

## Security Audit Checklist

Before releasing any feature handling user data:

- [ ] No hardcoded secrets in source code
- [ ] HTTPS enforced for all network calls
- [ ] Input validation on all user-facing inputs
- [ ] Error messages don't leak internal details
- [ ] COPPA requirements met (if children's app)
- [ ] Authentication and authorization verified
- [ ] Data at rest encrypted (if sensitive)
- [ ] Dependencies scanned for known vulnerabilities
- [ ] STRIDE analysis completed for new attack surfaces
