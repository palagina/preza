import { db } from '../db/mongo.js';

/**
 * Verify a Google OAuth access token via Google's tokeninfo endpoint.
 * Returns { sub, email } on success, or null if the token is invalid/expired.
 */
export async function verifyGoogleToken(token) {
  try {
    const resp = await fetch(
      `https://oauth2.googleapis.com/tokeninfo?access_token=${encodeURIComponent(token)}`
    );
    if (!resp.ok) return null;
    const info = await resp.json();
    if (info.error || !info.sub) return null;
    return { sub: String(info.sub), email: String(info.email || '') };
  } catch {
    return null;
  }
}

/**
 * Check paid status from MongoDB — set by webhooks when subscriptions change.
 * No external API call needed.
 */
export async function isUserPaid(installationId) {
  if (!installationId || !db.usersCollection) return false;
  try {
    const user = await db.usersCollection.findOne(
      { installationId },
      { projection: { plan: 1 } }
    );
    return user?.plan === 'paid';
  } catch {
    return false;
  }
}

/**
 * Detect the request's country.
 * 1. Checks the cf-ipcountry header (Cloudflare / Render).
 * 2. Falls back to ip-api.com (rate-limited free tier).
 * Returns a 2-letter ISO country code (e.g. 'US'), or null if unknown.
 */
export async function getCountryFromRequest(req) {
  if (process.env.MOCK_COUNTRY) return process.env.MOCK_COUNTRY;

  const cfCountry = req.headers['cf-ipcountry'];
  if (cfCountry && /^[A-Z]{2}$/.test(cfCountry) && cfCountry !== 'XX') {
    return cfCountry;
  }

  const ip = req.ip || req.socket?.remoteAddress;
  if (!ip || ip === '127.0.0.1' || ip === '::1') return null;

  try {
    const geoResp = await fetch(
      `http://ip-api.com/json/${encodeURIComponent(ip)}?fields=countryCode`,
      { signal: AbortSignal.timeout(2000) }
    );
    if (!geoResp.ok) return null;
    const geo = await geoResp.json();
    return geo.countryCode || null;
  } catch {
    return null;
  }
}
