/**
 * Return `raw` only if it is a same-origin relative path ("/checkout?x=1"),
 * otherwise `fallback`. Blocks "//evil.com", "/\evil.com", "https://…" and
 * "javascript:" style values from ?redirect=.
 */
export function safeRedirect(raw: string | null | undefined, fallback = '/account'): string {
  if (!raw || raw[0] !== '/' || raw[1] === '/') return fallback;
  // Backslashes (browsers read "/\evil.com" as "//evil.com") and control characters.
  if (/[\\\u0000-\u001f]/.test(raw)) return fallback;
  return raw;
}

/** Remembers where to go after the sign-up confirmation email is clicked (same browser). */
export const SIGNUP_REDIRECT_KEY = 'jm_signup_redirect';
