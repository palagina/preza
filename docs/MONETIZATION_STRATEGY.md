# Monetization Strategy for Preza Chrome Extension

Date: 2026-04-09

## Business Context
- Current users: 2000+
- Current usage: about 40 presentations/day (~1200/month)
- Target market: US and other high-income countries

## Recommended Monetization Approach
Use a new-users-only freemium paywall.

Existing users remain permanently free regardless of country.

### Rollout Plan
1. Weeks 1-2: Enable paywall for new users only.
2. Weeks 3-4: Run controlled rollout (10% -> 50% -> 100%) for eligible new users.
3. Weeks 5-8: Optimize conversion and pricing within eligible new-user cohort only.

## New Users vs Existing Users
- New users: Monetization applies only to eligible new users.
- Existing users: Permanently free, regardless of country.
- Existing users are excluded from paywall logic and must never be migrated to paid by this strategy.

## Free Tier Recommendation
- For eligible new users only:
	- If unpaid: 20 presentations per month, 5 per hour.
	- If paid: 50 presentations per month.
- No monthly carry-over.

Rationale: strong onboarding value with clear upgrade pressure, while preserving predictable costs.

## Pricing Recommendation (USD)

Note: Current confirmed technical enforcement baseline is `paid = 50 presentations/month`.
The pricing table below is a business draft and can be revised later.

### Monthly
- Starter: $12/month (up to 10 presentations)
- Pro: $24/month (up to 40 presentations, priority generation, stronger quality/features)
- Team (later): $59/month (3 seats, pooled usage)

### Yearly (about 25% discount)
- Starter: $108/year
- Pro: $216/year
- Team: $540/year

### Lifetime
- Offer only as limited launch campaign.
- Suggested range: $249-$399 one-time.
- Must include fair-use cap (e.g., 15-20 presentations/month) and no guarantee of all future premium model upgrades.

## Grandfathering Strategy for Existing Users
- Not applicable.
- Existing users are permanently free under this policy.

## KPI Targets and Benchmarks
- 60-day conversion target: 2%-4% of active users.
- Month 6 target: 5%-8% with iteration.
- Paid annual mix target: 25%-40% of paid users.

## Experiment Plan (First 8 Weeks)
A/B test:
1. Free limit: 2 vs 3 presentations/month.
2. Starter price: $9 vs $12.
3. Upgrade trigger timing: export step vs generation step.
4. Trial framing: 7-day Pro trial vs first 5 presentations free.

Track:
- Activation rate (upload -> first export)
- Free-to-paid conversion
- ARPU
- 30/60/90-day churn
- Cost per generated presentation

## Core Principle
Monetize only eligible new users while preserving trust with the current user base by keeping all existing users permanently free.

## Implementation Audit: User Distinction and Paywall Bypass Risk

Date: 2026-04-09

### Current Status (Important)
- User distinction is not yet secure enough for monetization-grade enforcement.
- The backend currently trusts a client-provided `x-installation-id` value.
- A user can bypass limits by changing or omitting that identifier.

### Confirmed Risks
1. Generate endpoint allows untracked usage if ID is missing/invalid.
	- If tracking is skipped, generation can still be allowed.
	- Effect: paywall bypass without reinstall.

2. Header-based identity can be spoofed.
	- Any caller can rotate `x-installation-id` to appear as a new user.
	- Effect: easy quota reset by changing header value.

3. Local fallback identity is resettable.
	- Local ID persistence depends on extension/browser local storage.
	- Effect: uninstall/reinstall or storage clear can reset free quota for local users.

4. Google identity improves persistence but is not server-verified.
	- Client may send `google:<id>`, but backend does not verify ownership via token.
	- Effect: stronger UX identity, still weak as anti-abuse control.

### Practical Answer
- Yes, users can bypass the current paywall logic by reinstalling (for local IDs).
- Yes, users can also bypass without reinstall by sending no ID or rotating a custom ID.

### Priority Fixes (Before Broad Paywall Rollout)
1. Require valid identity on `/api/generate` (reject missing/invalid identity).
2. Do not trust raw installation IDs for billing/limits.
3. Introduce server-verified identity (for example, verified Google token subject).
4. Bind usage/quota records to verified server-side user identity.
5. Keep local ID only for convenience UX, not as monetization security control.

### Rollout Guidance
- Keep monetization experiments small until identity verification is enforced server-side.
- After identity hardening, run pricing/paywall A/B tests with confidence in quota integrity.

## Execution Plan: Authentication + US-Only New-User Paywall

Date: 2026-04-13

### Outcome to Achieve
- Paywall applies only to US users who are new after launch.
- Existing users remain permanently free, regardless of country.
- New non-US users are not paywalled in this phase.
- Monetization decisions are based on server-verified identity, not client headers.
- No install-time host permission warning is required for this flow.

### Product Rules (Source of Truth)
1. New user:
	- `firstSeenAt >= PAYWALL_START_AT`.
	- Placeholder currently set to: `2026-04-19T00:00:00Z` (to be updated later).
2. US user:
	- Country is exactly `US`.
3. Paywall eligible:
	- `isNewUser && country == US`.
4. Legacy/non-US behavior:
	- Legacy users (all existing users): always free, no migration to paid.
	- New non-US users: out of scope for paywall in this phase.
5. Eligible new-user quotas:
	- Unpaid: 20 presentations per month.
	- Paid: 50 presentations per month.
	- No product-level hourly quota.

### Architecture Decisions
- Keep first-run UX low friction:
  - Anonymous usage can start immediately.
  - Require sign-in when user hits paywall boundary or starts checkout.
- Use server-issued session identity:
  - Backend maps requests to internal `userId`.
  - Client-provided installation ID is only an auxiliary signal.
- Enforce entitlements only on backend:
  - Frontend displays backend decision.
  - Frontend cannot self-decide paid/free access.

### Data Model Changes (MongoDB)
Add/extend user fields:
- `userId` (internal immutable id)
- `firstSeenAt`
- `createdAt`
- `auth`: provider, providerSub, emailHash (optional)
- `acquisitionCountry`
- `countrySource` (`billing`, `edge_header`, `geoip`, `unknown`)
- `paywallCohort` (`new`, `legacy`)
- `paywallRegion` (`us`, `non_us`, `unknown`)
- `paywallEligible` (boolean snapshot)
- `plan` (`free`, `starter`, `pro`, `lifetime`)
- `subscriptionStatus` (`none`, `trial`, `active`, `past_due`, `canceled`)
- `trialEndsAt`, `currentPeriodEnd`

Indexes:
- Unique on provider identity (`auth.provider + auth.providerSub`).
- Index on `firstSeenAt`.
- Index on `paywallEligible` and `plan` for analytics.

### API Plan
1. `POST /api/session/bootstrap`
	- Input: optional local installation ID.
	- Server sets/returns signed session token and computed cohort metadata.
	- Output includes `paywallEligible`, limits, and paywall copy variant.

2. `POST /api/auth/google`
	- Input: Google ID token from extension sign-in flow.
	- Server verifies token signature and audience.
	- Server links or creates user and rotates session token.

3. `GET /api/entitlements`
	- Returns canonical entitlement state: plan, remaining free quota, paywall status.

4. `POST /api/generate`
	- Requires valid server session.
	- Enforces entitlement policy.
	- Rejects unverified identity fallback for monetization paths.

### Entitlement Decision Engine
Backend function order:
1. If user is legacy/existing -> allow (always free policy).
2. Else if user is not paywall-eligible (non-US) -> allow (current free policy).
3. Else if paid subscription active -> allow up to 50 per month.
4. Else -> unpaid path with 20/month limit.
5. Else if unpaid monthly limit exhausted -> block with paywall response payload.

Important:
- Rotating `x-installation-id` must never reset paid or paywalled quota.
- Missing/invalid identity must not become an unlimited path.

### Country Detection Strategy
Confidence order:
1. Billing country from payment provider (highest trust once available).
2. Trusted edge/header country (if infrastructure provides it).
3. GeoIP service lookup from request IP.
4. Unknown fallback.

Policy:
- Persist first reliable acquisition country at first session.
- Freeze `paywallRegion` for a defined window (for example 60-90 days) to avoid travel/VPN churn.

### Chrome Permission Strategy (Avoid Host Permission Popup)
- Remove static `host_permissions` for backend domain from extension manifest.
- Keep network calls as standard `fetch` with strict backend CORS for:
  - Production extension origin.
  - Local/dev extension origin.
  - Web frontend origin.
- If future site access is needed, use `optional_host_permissions` and request only when feature is invoked.

### Rollout Timeline
Phase 0 (Week 1): Identity hardening
- Add session bootstrap and server-side identity mapping.
- Add verified sign-in endpoint.
- Block generation when monetization identity is invalid.

Phase 1 (Week 2): Shadow mode
- Compute `paywallEligible` but do not block.
- Log decision outcomes and monitor false positives.

Phase 2 (Weeks 3-4): Controlled enforcement
- Enforce paywall for 10% of eligible (`new && us`) users.
- Then increase to 50%, then 100% if KPI and support metrics are healthy.

Phase 3 (Weeks 5-8): Optimization
- Run pricing and free-limit A/B tests only inside eligible segment.
- Tune conversion messaging and upgrade trigger timing.

### KPI and Guardrails
Track per cohort (`new-us`, `new-non-us`, `legacy-us`, `legacy-non-us`):
- Activation to first output
- Free-to-paid conversion
- 7/30-day retention
- Churn and refund rate
- Failed entitlement checks
- Identity verification failure rate

Stop conditions (automatic rollback to shadow mode):
- Conversion drops below target with simultaneous support-ticket spike.
- Elevated identity/auth failures after release.
- Unexpected paywall exposure for legacy users.

### Engineering Checklist
- Implement server session bootstrap and signed token validation.
- Verify Google tokens server-side before linking user identity.
- Refactor limits to key off internal `userId`.
- Introduce entitlement policy module with unit tests.
- Add cohort assignment and country persistence logic.
- Remove static host permissions and validate extension networking still works via CORS.
- Add analytics dashboard split by paywall cohort.
- Run staged rollout with feature flag and rollback switch.

### Definition of Done
- Paywall triggers only for `new && us` users.
- Legacy users are never paywalled under this policy.
- Eligible unpaid users receive 20/month.
- Paid users receive 50/month.
- Reinstall, storage clear, or header spoofing cannot reset entitlement state.
- Extension installs without host-permission warning related to backend domain access.
- Monitoring confirms stable auth success and expected conversion funnel behavior.

## Codebase Findings Snapshot (2026-04-19)

### Summary
- Current monetization enforcement is bypassable.
- The backend still allows generation without a valid tracked identity.
- The frontend relies on client-generated installation IDs, which are resettable/spoofable.
- CORS and extension-origin checks are already strict and can support a no-new-host-permission model.

### Verified Weak Points in Current Code
1. `/api/limits` treats missing/invalid identity as untracked and returns full limits.
	- `backend/server.js`:
	  - `app.get('/api/limits', ...)`
	  - `if (!installationId || !validateInstallationId(installationId))` returns `tracked: false` with full allowance.

2. `/api/generate` allows requests without valid tracked identity.
	- `backend/server.js`:
	  - `const shouldTrack = installationId && validateInstallationId(installationId);`
	  - If `shouldTrack` is false, request proceeds under "No tracking" path.

3. Identity currently originates from client-side local state.
	- `frontend/src/lib/limitsUtil.ts`:
	  - `getOrCreateInstallationId()` returns `google:<id>` if available, otherwise `local:<uuid>`.
	  - Local ID is persisted in `localStorage` and can be reset.

4. Header-based identity is reused across key endpoints.
	- `frontend/src/lib/geminiClient.ts`: sends `x-installation-id` for `/api/generate`.
	- `frontend/src/sidepanel/App.tsx`: sends `x-installation-id` for bonus and presentation upload.

5. Extension permissions and CORS baseline.
	- `frontend/public/manifest.json` currently includes:
	  - `permissions: ["identity", "identity.email"]`
	  - static `host_permissions` for backend domain.
	- `backend/server.js` includes strict extension allowlist and CORS origin checks.

### Required Technical Changes (Mapped to Findings)
1. Introduce server-issued identity/session.
	- Add session bootstrap endpoint.
	- Issue signed session token (short-lived access + refresh strategy).
	- Bind usage to internal `userId`, not `x-installation-id`.

2. Enforce entitlements server-side for both `/api/limits` and `/api/generate`.
	- Missing/invalid monetization identity must not yield unlimited generation.
	- Frontend displays server entitlement state only.

3. Implement durable quota model for eligible new users.
	- Monthly counter for unpaid 20/month.
	- Monthly counter for paid 50/month.

4. Keep existing users permanently free.
	- Persist `isLegacyUser` or equivalent immutable cohort marker.
	- Never route legacy users into paywall branch.

5. Country and eligibility logic.
	- Persist acquisition country once with confidence/source metadata.
	- US-only paywall eligibility: `country == US`.

6. Chrome Web Store safety.
	- Avoid adding any new host permissions.
	- If changing permissions, prefer reduction or migration to optional permissions.
	- Keep strict backend CORS for known extension IDs and app origins.

### Practical Security Note
- "Impossible to bypass" is not absolute in consumer clients.
- Practical target: cryptographically verified server identity + server-side entitlement checks + immutable cohort assignment + anti-replay/idempotency controls.

## Paywall Installation Checklist (Monetize.software) — Start Here

Date: 2026-04-19

### Scope for this rollout
- Monetization target: new US users only.
- Existing users: permanently free.
- Identity strategy: Option A (stable account identity) for durable legacy/free status and reinstall safety.

### Step 1: Monetize.software dashboard setup
- [ ] Create/verify project in Monetize.software.
- [ ] Create paywall.
- [ ] Create offers/plans mapped to Preza limits:
	- Paid plan -> 50 presentations/month entitlement.
- [ ] Configure local pricing and paywall copy for US audience.
- [ ] Enable Anonymous Sign In (for low-friction first run) if needed.

### Step 2: SDK integration (frontend)
- [ ] Install Monetize.software paywall SDK in extension frontend.
- [ ] Implement open paywall action on quota-exhausted states.
- [ ] Implement get user/get trial info flow after sign-in and after purchase.
- [ ] Track paywall events (open, close, purchase success, purchase failure).

### Step 3: Server-side integration (backend)
- [ ] Add webhook endpoint in backend for Monetize subscription events.
- [ ] Verify webhook signatures server-side.
- [ ] Map subscription events to internal user fields (`subscriptionStatus`, `plan`, `currentPeriodEnd`).
- [ ] Add idempotent webhook processing (event id dedupe).

### Step 4: Identity model (Option A)
- [ ] Define immutable internal `userId`.
- [ ] Link stable account identity (provider subject) to `userId`.
- [ ] Assign and persist `isLegacyUser` at first verified identification.
- [ ] Ensure reinstall returns the same account-linked identity and legacy status.

### Step 5: Entitlement engine
- [ ] Move all quota decisions to backend only.
- [ ] Implement policy:
	- Legacy users -> always free (20/month).
	- New non-US -> free (20/month).
	- New US unpaid -> 20/month.
	- New US paid -> 50/month.
- [ ] Remove product-level hourly quota enforcement branch.

### Step 6: Country and cohort assignment
- [ ] Persist `acquisitionCountry` once at onboarding.
- [ ] Define eligibility as `isNewUser && acquisitionCountry == US`.
- [ ] Keep region freeze window to avoid VPN/travel churn.

### Step 7: CWS permission safety
- [ ] Do not add new host permissions.
- [ ] Keep strict backend CORS allowlist for known extension IDs.
- [ ] If changing permissions later, prefer reduction or optional permissions.

### Step 8: Rollout controls
- [ ] Add feature flags: `US_PAYWALL_ENABLED`, `US_PAYWALL_PERCENT`, `LEGACY_ALWAYS_FREE`.
- [ ] Start at 10% of eligible new US users, then 50%, then 100%.
- [ ] Define rollback trigger metrics and instant kill switch.

### Step 9: Test checklist
- [ ] Existing installed user -> stays free after update and reinstall.
- [ ] New US user unpaid -> 20/month limit, paywall shown at limit.
- [ ] New US user paid -> 50/month.
- [ ] New non-US user -> free 20/month, no paywall.
- [ ] Header spoofing or missing identity -> no unlimited generation path.

### Step 10: Documentation and ops
- [ ] Document environment variables, secrets, and webhook setup.
- [ ] Document incident/rollback runbook.
- [ ] Document support playbook for "wrongly paywalled" reports.

