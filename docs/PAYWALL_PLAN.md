# Paywall Feature Plan — Preza

> Branch: `paywall-2`
> Status: In progress
> Payment provider: **Dodo Payments** (Merchant of Record)

## 1. Goals

1. Introduce a **paywall** gated by usage limits.
2. Use a **stronger user identity** than the anonymous `installationId` — capture the user's **email**.
3. Apply the paywall **only to US users** (geo-detected). Non-US users keep current generous free limits.
4. Freemium structure for US users:
   - **First 5 presentations**: free (lifetime allowance for a brand-new user).
   - **After the first 5**: **2 presentations per month** free.
   - Beyond that: requires a **paid subscription**.
5. Process payments through **Dodo Payments** (checkout link + webhook for subscription state).

## 2. Current State (baseline)

- **Identity**: anonymous UUID `installationId` stored in `chrome.storage.local` ([frontend/src/lib/limitsUtil.ts](../frontend/src/lib/limitsUtil.ts)).
- **Limits**: hourly + monthly counters per `installationId` in the Mongo `users` collection, enforced in `/api/generate` and reported by `/api/limits` ([backend/server.js](../backend/server.js)).
- **Limit values**: `LIMITS = { hourly, monthly }` in [backend/constants.js](../backend/constants.js).
- **No geo logic, no email, no payments today.**

## 3. Architecture Overview

```
┌──────────────┐     generate / limits      ┌──────────────┐
│  Side Panel  │ ─────────────────────────▶ │   Backend    │
│  (React)     │  x-installation-id          │  (Express)   │
│              │  x-user-email (new)         │              │
│  - email     │                             │  - geo (IP)  │
│    capture   │ ◀───────────────────────── │  - tier calc │
│  - paywall   │   limits + paywall state    │  - Dodo API  │
│    modal     │                             │              │
└──────────────┘                             └──────┬───────┘
        │ upgrade click                              │ webhook
        ▼                                            ▼
┌──────────────┐                             ┌──────────────┐
│ Dodo Hosted  │ ──── payment success ─────▶ │ /api/dodo/   │
│  Checkout    │                             │   webhook    │
└──────────────┘                             └──────────────┘
```

## 4. Data Model Changes

### `users` collection — new fields

| Field | Type | Description |
|-------|------|-------------|
| `email` | string \| null | Verified email captured via Chrome identity. |
| `emailVerifiedAt` | Date | When email was captured. |
| `country` | string \| null | ISO country code from last request IP (e.g. `US`). |
| `lifetimeGenerations` | number | Total successful presentations ever (drives the "first 5" rule). |
| `subscriptionStatus` | string | `none` \| `active` \| `past_due` \| `canceled`. |
| `plan` | string \| null | Dodo plan/product id. |
| `dodoCustomerId` | string \| null | Dodo customer id. |
| `dodoSubscriptionId` | string \| null | Dodo subscription id. |
| `currentPeriodEnd` | Date \| null | When the paid period ends. |

Existing `hourlyUsed` / `monthlyUsed` / reset timestamps stay for abuse-prevention; the **paywall tier** is computed separately.

## 5. Tier / Limit Logic (US users)

Computed server-side on every `/api/generate` and `/api/limits`:

```
if country != 'US'           -> NOT gated (existing free limits)
else if subscription active  -> unlimited (or high cap)
else if lifetimeGenerations < 5            -> allow (free intro)
else if monthlyUsed < 2                     -> allow (2 / month)
else                                        -> PAYWALL (402-style response)
```

- New constants in [backend/constants.js](../backend/constants.js):
  - `PAYWALL_INTRO_FREE = 5`
  - `PAYWALL_MONTHLY_FREE = 2`
  - `PAYWALL_COUNTRIES = ['US']`

## 6. Geo Detection (US-only)

- Use **`geoip-lite`** (offline DB, no external API latency) to map request IP → country.
- Resolve the real client IP behind Render's proxy via `X-Forwarded-For` (already `trust proxy` aware).
- Helper `getCountryFromRequest(req)` returns ISO code; default to non-US (ungated) if lookup fails, to avoid false paywalls.

## 7. Stronger Identity — Email Capture

- Add manifest permissions: `identity`, `identity.email`.
- Use `chrome.identity.getProfileUserInfo({ accountStatus: 'ANY' })` to read the signed-in Chrome user's email (no popup when available).
- Send email to backend via new `x-user-email` header on `/api/generate` and `/api/limits`; backend stores it on the user doc.
- Email is **required to upgrade** (prefilled into Dodo checkout). If empty, prompt the user to sign in to Chrome / provide email before checkout.

## 8. Dodo Payments Integration

### Backend
- `POST /api/dodo/create-checkout` — creates a Dodo checkout/payment-link for the installation, prefilled with email; embeds `installationId` + `email` in metadata; returns the checkout URL.
- `POST /api/dodo/webhook` — verifies Dodo webhook signature, handles:
  - `subscription.active` / `payment.succeeded` → set `subscriptionStatus=active`, store ids + `currentPeriodEnd`.
  - `subscription.canceled` / `payment.failed` → downgrade.
- Env vars: `DODO_API_KEY`, `DODO_WEBHOOK_SECRET`, `DODO_PRODUCT_ID`, `DODO_MODE` (test/live).

### Frontend
- Paywall modal "Upgrade" button → calls `create-checkout` → opens returned URL in a new tab (`chrome.tabs.create`).
- After return, side panel re-fetches `/api/limits`; backend reflects active subscription once the webhook lands.

## 9. Frontend Paywall UI

- When `/api/limits` returns `paywalled: true` (US + over free allotment), show a **paywall modal** instead of generating:
  - Explains free allotment used.
  - Shows price + "Upgrade" CTA.
  - Email display / sign-in prompt.
- Limits banner shows remaining free intro (e.g. "3 of 5 free left") and then monthly ("1 of 2 this month").
- i18n strings added to `_locales/en` (and propagated to other locales later).

## 10. Backend Response Contract

`/api/limits` and `/api/generate` add:

```json
{
  "paywalled": false,
  "tier": "intro_free | monthly_free | subscribed | ungated",
  "country": "US",
  "lifetimeGenerations": 3,
  "introFreeLeft": 2,
  "monthlyFreeLeft": 2,
  "subscriptionStatus": "none"
}
```

`/api/generate` returns **HTTP 402** with `paywalled: true` when blocked.

## 11. Rollout Steps

1. [x] Write this plan.
2. [ ] Backend: data model + constants + tier helper.
3. [ ] Backend: geo detection (`geoip-lite`).
4. [ ] Backend: enforce tier in `/api/limits` + `/api/generate`.
5. [ ] Frontend: email capture (manifest perms + identity util + headers).
6. [ ] Backend: Dodo checkout + webhook.
7. [ ] Frontend: paywall modal + limits banner.
8. [ ] Tests + manual end-to-end.

## 12. Open Questions / Decisions

- **Price point**: TBD (recommend $4.99/mo). Set in Dodo dashboard via `DODO_PRODUCT_ID`.
- **Email source**: Chrome identity is simplest; fallback manual email entry if Chrome account has no email.
- **Geo accuracy**: `geoip-lite` is ~99% country-accurate; VPN users may bypass — acceptable for v1.
- **Existing users**: `lifetimeGenerations` backfilled from `presentations` array length where available, else starts at 0.

## 13. Security Notes

- Verify Dodo webhook signatures; never trust client-sent subscription state.
- Email treated as PII — stored only for billing/identity, not exposed in the public viewer.
- `.env` must stay git-ignored; rotate any leaked MongoDB/admin keys.
