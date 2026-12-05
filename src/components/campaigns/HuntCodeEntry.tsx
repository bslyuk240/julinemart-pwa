'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Map as MapIcon, ChevronRight } from 'lucide-react';
import { isNativeApp, isStandalonePWA } from '@/lib/mobile/platform';

/** Homepage "Find your treasure hunt" row, only inside the installed app while a hunt runs. */
export default function HuntCodeEntry() {
  const [inApp, setInApp] = useState(false);
  useEffect(() => setInApp(isNativeApp() || isStandalonePWA()), []);
  if (!inApp) return null;
  return (
    <section className="container-custom pt-3">
      <Link href="/hunt" className="flex items-center gap-3 rounded-2xl border border-purple-200 bg-purple-50 px-4 py-3 text-purple-900">
        <MapIcon className="h-5 w-5 shrink-0" aria-hidden />
        <span className="flex-1 text-sm">
          <strong>Find your treasure hunt</strong>
          <span className="block text-xs text-purple-900/80">Got a hunt code? Enter it here to join.</span>
        </span>
        <ChevronRight className="h-4 w-4" aria-hidden />
      </Link>
    </section>
  );
}
