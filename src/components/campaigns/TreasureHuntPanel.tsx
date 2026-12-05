'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Map as MapIcon, ChevronDown, X } from 'lucide-react';
import { useTreasureHunt } from '@/context/treasure-hunt-context';

function formatWhen(iso: string | null | undefined) {
  if (!iso) return '';
  return new Date(iso).toLocaleString('en-NG', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
}

/** Floating clue card shown across the storefront while hunt mode is on (PRD §8.2). */
export default function TreasureHuntPanel() {
  const { hunt, progress, leave } = useTreasureHunt();
  const [open, setOpen] = useState(false);
  if (!hunt || !progress || !progress.joined) return null;

  const done = progress.status === 'completed' || progress.status === 'disqualified';
  const label = progress.finalized
    ? 'Results are out'
    : done
      ? 'All answers in'
      : progress.clue
        ? `Clue ${progress.clue.position} of ${progress.total_clues}`
        : 'Treasure hunt';

  return (
    <div className="fixed bottom-24 left-3 z-40 max-w-[calc(100vw-1.5rem)] md:bottom-6 md:left-6">
      {open ? (
        <div className="w-80 max-w-full rounded-2xl border border-purple-200 bg-white p-4 shadow-xl">
          <div className="mb-2 flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-purple-700">{label}</p>
              <p className="text-sm font-medium text-gray-900">{hunt.title}</p>
            </div>
            <button type="button" onClick={() => setOpen(false)} aria-label="Minimise clue" className="rounded p-1 text-gray-500 hover:bg-gray-100">
              <ChevronDown className="h-4 w-4" aria-hidden />
            </button>
          </div>

          {progress.finalized ? (
            <p className="text-sm text-gray-700">The hunt has closed. See how you did on the hunt page.</p>
          ) : done ? (
            <p className="text-sm text-gray-700">
              You&apos;ve answered every clue. The winner is announced after the hunt closes
              {progress.ends_at ? ` on ${formatWhen(progress.ends_at)}` : ''}.
            </p>
          ) : progress.clue ? (
            <div className="space-y-2">
              <p className="text-base text-gray-900">{progress.clue.text}</p>
              {progress.clue.category_hint && <p className="text-xs text-gray-600">Hint: {progress.clue.category_hint}</p>}
              {progress.clue.instructions && <p className="text-xs text-gray-600">{progress.clue.instructions}</p>}
              <p className="text-xs text-gray-500">Found it? Open the product and tap &ldquo;Submit as my answer&rdquo;. You get one answer per clue.</p>
            </div>
          ) : (
            <p className="text-sm text-gray-700">The hunt isn&apos;t open right now.</p>
          )}

          <div className="mt-3 flex items-center justify-between gap-2 border-t pt-3 text-sm">
            <Link href={`/campaigns/${hunt.slug}`} className="font-medium text-purple-700 hover:underline">
              Hunt page
            </Link>
            <button type="button" onClick={leave} className="inline-flex items-center gap-1 text-gray-500 hover:text-gray-800">
              <X className="h-3.5 w-3.5" aria-hidden /> Leave hunt mode
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-2 rounded-full bg-purple-700 px-4 py-2.5 text-sm font-semibold text-white shadow-lg active:opacity-90"
        >
          <MapIcon className="h-4 w-4" aria-hidden />
          {label}
        </button>
      )}
    </div>
  );
}
