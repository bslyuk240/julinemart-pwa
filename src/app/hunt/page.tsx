import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Map as MapIcon } from 'lucide-react';
import { getTreasureHuntSlugByReference } from '@/lib/campaigns/get-campaign';

export const metadata: Metadata = { title: 'Find your treasure hunt | JulineMart', robots: { index: false } };

// Campaign recovery after installing the app: the hunt code is typed in, so it
// works without any storage shared between the browser and the app.
export default async function FindHuntPage({ searchParams }: { searchParams: Promise<{ code?: string }> }) {
  const raw = (await searchParams).code ?? '';
  const code = raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
  if (code) {
    const slug = await getTreasureHuntSlugByReference(code);
    if (slug) redirect(`/campaigns/${slug}?src=hunt_code`);
  }

  return (
    <div className="container-custom flex min-h-[60vh] items-start justify-center py-10">
      <form method="get" className="w-full max-w-sm space-y-4 rounded-3xl border border-purple-100 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-2 text-purple-700">
          <MapIcon className="h-5 w-5" aria-hidden />
          <h1 className="text-lg font-semibold">Find your treasure hunt</h1>
        </div>
        <p className="text-sm text-gray-700">Enter the 6-character hunt code from the hunt page or the message you were sent.</p>
        <input
          name="code"
          defaultValue={raw.slice(0, 12)}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          maxLength={12}
          placeholder="e.g. YAK7QP"
          aria-label="Hunt code"
          className="w-full rounded-xl border border-gray-300 px-4 py-3 text-center font-mono text-lg tracking-widest uppercase focus:border-purple-500 focus:outline-none"
          required
        />
        {code && (
          <p className="text-sm text-red-700" role="alert">
            No open hunt has that code. Check it and try again.
          </p>
        )}
        <button type="submit" className="w-full rounded-full bg-purple-700 px-5 py-3 text-sm font-semibold text-white">
          Find hunt
        </button>
      </form>
    </div>
  );
}
