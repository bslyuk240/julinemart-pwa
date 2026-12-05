import { describe, expect, it } from 'vitest';
import { classifyAppEnvironment } from './platform';
import { campaignPathFromAppLink } from '@/lib/native/campaign-link';

const ANDROID_CHROME = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36';
const ANDROID_WEBVIEW = 'Mozilla/5.0 (Linux; Android 14; Pixel 8; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0 Mobile Safari/537.36';
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';
const IPAD_DESKTOP_UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15';
const DESKTOP = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';

const env = (o: Partial<Parameters<typeof classifyAppEnvironment>[0]>) =>
  classifyAppEnvironment({ native: false, standalone: false, userAgent: DESKTOP, ...o });

describe('classifyAppEnvironment', () => {
  it('puts the native app first, whatever the user agent says', () => {
    expect(env({ native: true, nativePlatform: 'android', userAgent: ANDROID_WEBVIEW })).toBe('android_native');
    expect(env({ native: true, nativePlatform: 'ios', userAgent: IPHONE, standalone: true })).toBe('ios_native');
  });

  it('tells installed web apps by OS', () => {
    expect(env({ standalone: true, userAgent: ANDROID_CHROME })).toBe('android_pwa');
    expect(env({ standalone: true, userAgent: IPHONE })).toBe('ios_pwa');
    expect(env({ standalone: true, userAgent: IPAD_DESKTOP_UA, platform: 'MacIntel', maxTouchPoints: 5 })).toBe('ios_pwa');
    expect(env({ standalone: true, userAgent: DESKTOP })).toBe('desktop_pwa');
  });

  it('tells browsers apart, including iPadOS desktop mode, a real Mac and in-app browsers', () => {
    expect(env({ userAgent: ANDROID_CHROME })).toBe('android_browser');
    expect(env({ userAgent: IPHONE })).toBe('ios_browser');
    expect(env({ userAgent: IPAD_DESKTOP_UA, platform: 'MacIntel', maxTouchPoints: 5 })).toBe('ios_browser');
    expect(env({ userAgent: IPAD_DESKTOP_UA, platform: 'MacIntel', maxTouchPoints: 0 })).toBe('desktop_browser');
    expect(env({ userAgent: ANDROID_WEBVIEW })).toBe('in_app_browser');
    expect(env({ userAgent: `${IPHONE} [FBAN/FBIOS;FBAV/450.0]` })).toBe('in_app_browser');
  });
});

describe('campaignPathFromAppLink', () => {
  it('keeps julinemart.com campaign links with their attribution', () => {
    expect(campaignPathFromAppLink('https://julinemart.com/campaigns/xmas-hunt?qr_source=uniben')).toBe('/campaigns/xmas-hunt?qr_source=uniben');
    expect(campaignPathFromAppLink('https://www.julinemart.com/campaigns/xmas-hunt/')).toBe('/campaigns/xmas-hunt/');
  });

  it('refuses anything else', () => {
    for (const url of [
      'http://julinemart.com/campaigns/xmas-hunt',
      'https://julinemart.com.evil.io/campaigns/xmas-hunt',
      'https://evil.io/campaigns/xmas-hunt',
      'https://julinemart.com@evil.io/campaigns/x',
      'https://julinemart.com/auth/google/callback?code=1',
      'https://julinemart.com/campaigns/../account',
      'https://julinemart.com/campaigns//evil.io',
      'javascript:alert(1)',
      'not a url',
    ]) {
      expect(campaignPathFromAppLink(url), url).toBeNull();
    }
  });
});
