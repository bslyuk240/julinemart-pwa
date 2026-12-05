import { describe, expect, it } from 'vitest';
import { safeRedirect } from './safe-redirect';

describe('safeRedirect', () => {
  it('keeps same-origin relative paths', () => {
    expect(safeRedirect('/checkout')).toBe('/checkout');
    expect(safeRedirect('/campaigns/hunt?step=2#clue')).toBe('/campaigns/hunt?step=2#clue');
  });
  it('falls back for anything that could leave the site', () => {
    for (const bad of [null, '', 'checkout', '//evil.com', '/\\evil.com', '/foo\\bar', 'https://evil.com', 'javascript:alert(1)', '/\nfoo']) {
      expect(safeRedirect(bad)).toBe('/account');
    }
  });
});
