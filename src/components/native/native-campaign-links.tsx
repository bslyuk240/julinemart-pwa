'use client';

import { useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { isNativeApp } from '@/lib/mobile/platform';
import { campaignPathFromAppLink } from '@/lib/native/campaign-link';

/**
 * Opens julinemart.com/campaigns/* App Links inside the Android app, on a
 * cold start (launch URL) and while running (appUrlOpen). Other links, such
 * as the Google sign-in callback, are left to their own handlers.
 */
export function NativeCampaignLinks() {
  const router = useRouter();
  const routerRef = useRef(router);
  useEffect(() => {
    routerRef.current = router;
  }, [router]);

  useEffect(() => {
    if (!isNativeApp()) return undefined;
    let remove: (() => void) | undefined;
    let cancelled = false;
    const open = (url?: string | null) => {
      const path = url ? campaignPathFromAppLink(url) : null;
      if (path && path !== window.location.pathname + window.location.search) routerRef.current.push(path);
    };

    import('@capacitor/app')
      .then(async ({ App }) => {
        open((await App.getLaunchUrl())?.url);
        return App.addListener('appUrlOpen', ({ url }) => open(url));
      })
      .then((listener) => {
        if (cancelled) void listener.remove();
        else remove = () => void listener.remove();
      })
      .catch(() => {
        /* App plugin unavailable */
      });

    return () => {
      cancelled = true;
      remove?.();
    };
  }, []);

  return null;
}
