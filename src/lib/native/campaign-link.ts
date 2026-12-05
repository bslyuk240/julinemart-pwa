const TRUSTED_HOSTS = new Set(['julinemart.com', 'www.julinemart.com']);
const CAMPAIGN_PATH = /^\/campaigns\/[a-z0-9][a-z0-9-]{0,99}\/?$/;

/**
 * In-app path for an App Link the Android app was opened with, or null.
 * Only https julinemart.com campaign pages pass, so no link can send the app
 * anywhere else (no open redirect). Query params (qr_source, src, utm_*)
 * are kept for attribution.
 */
export function campaignPathFromAppLink(url: string): string | null {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return null;
  }
  if (u.protocol !== 'https:' || !TRUSTED_HOSTS.has(u.hostname) || u.port || u.username || !CAMPAIGN_PATH.test(u.pathname)) return null;
  return u.pathname + u.search;
}
