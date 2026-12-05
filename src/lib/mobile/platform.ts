// Runtime checks for native enhancements (haptics, Back button). Never use these
// to decide layout: layout is CSS-only (md: breakpoint) so SSR HTML stays identical.

type CapacitorGlobal = { isNativePlatform?: () => boolean };

/**
 * True inside the Android/iOS app. `window.Capacitor` is only injected by the
 * native bridge; importing @capacitor/core in a plain browser crashes some
 * in-app browsers (see StatusBarManager), so check the global first.
 */
export function isNativeApp(): boolean {
  if (typeof window === 'undefined') return false;
  const cap = (window as unknown as { Capacitor?: CapacitorGlobal }).Capacitor;
  return Boolean(cap?.isNativePlatform?.());
}

/** True for an installed PWA (home-screen launch), not the native app. */
export function isStandalonePWA(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(display-mode: standalone)').matches === true ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

/**
 * Where the storefront is running, for app-exclusive campaigns. Values match
 * campaigns.allowed_app_environments in JLO. The native app wins over any
 * user-agent reading. A best-effort signal: it shows where the page runs now
 * (an earlier "install accepted" proves nothing), and it can be faked.
 */
export type AppEnvironment =
  | 'android_native'
  | 'ios_native'
  | 'android_pwa'
  | 'ios_pwa'
  | 'desktop_pwa'
  | 'android_browser'
  | 'ios_browser'
  | 'desktop_browser'
  | 'in_app_browser';

export interface EnvironmentSignals {
  native: boolean;
  nativePlatform?: string;
  standalone: boolean;
  userAgent: string;
  platform?: string;
  maxTouchPoints?: number;
}

// Android System WebView ("; wv)") and the social apps' own in-app browsers,
// where neither Play nor PWA install works. iOS WhatsApp opens Safari View
// Controller, which looks exactly like Safari, so the iOS guide always says
// "open in Safari" too.
const IN_APP_BROWSER_RE = /FBAN|FBAV|FB_IAB|Instagram|WhatsApp|Snapchat|TikTok|musical_ly|Twitter|Line\/|; wv\)/i;

export function classifyAppEnvironment(s: EnvironmentSignals): AppEnvironment {
  if (s.native) return s.nativePlatform === 'ios' ? 'ios_native' : 'android_native';
  // iPadOS 13+ asks for desktop sites with a Mac user agent; touch gives it away.
  const ios = /iPad|iPhone|iPod/.test(s.userAgent) || (s.platform === 'MacIntel' && (s.maxTouchPoints ?? 0) > 1);
  const android = !ios && /Android/i.test(s.userAgent);
  if (s.standalone) return ios ? 'ios_pwa' : android ? 'android_pwa' : 'desktop_pwa';
  if (IN_APP_BROWSER_RE.test(s.userAgent)) return 'in_app_browser';
  return ios ? 'ios_browser' : android ? 'android_browser' : 'desktop_browser';
}

/** Client-only (returns desktop_browser on the server); call it in an effect. */
export function getAppEnvironment(): AppEnvironment {
  if (typeof window === 'undefined') return 'desktop_browser';
  const cap = (window as unknown as { Capacitor?: CapacitorGlobal & { getPlatform?: () => string } }).Capacitor;
  return classifyAppEnvironment({
    native: isNativeApp(),
    nativePlatform: cap?.getPlatform?.(),
    standalone: isStandalonePWA(),
    userAgent: navigator.userAgent,
    platform: navigator.platform,
    maxTouchPoints: navigator.maxTouchPoints,
  });
}

/** iPhone, iPod or iPad (including iPadOS's Mac-style user agent). */
export function isIOSDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}
