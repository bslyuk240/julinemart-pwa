'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { Map as MapIcon } from 'lucide-react';
import { useTreasureHunt } from '@/context/treasure-hunt-context';

/**
 * Product-page "Submit as my answer" for hunt mode (PRD §8.3). Final answer,
 * so it asks once to confirm. The reply never says whether it was right.
 */
export default function SubmitTreasureButton({ productId, productName }: { productId?: string; productName: string }) {
  const { hunt, progress, submit } = useTreasureHunt();
  const [confirming, setConfirming] = useState(false);
  const [sending, setSending] = useState(false);

  const clue = progress?.clue;
  if (!hunt || !productId || !progress?.is_open || progress.status !== 'in_progress' || !clue) return null;

  async function send() {
    setSending(true);
    const r = await submit(productId as string);
    setSending(false);
    setConfirming(false);
    if (!r.ok) {
      toast.error(r.message ?? 'Could not submit. Please try again.');
      return;
    }
    if (r.progress?.status === 'completed') {
      toast.success("All answers in! The winner is announced when the hunt closes.");
    } else if (r.progress?.clue) {
      toast.success(`Answer saved. Clue ${r.progress.clue.position} is ready.`);
    }
  }

  return (
    <div className="rounded-xl border border-purple-200 bg-purple-50 p-3">
      {confirming ? (
        <div className="space-y-2">
          <p className="text-sm text-gray-900">
            Submit <strong>{productName}</strong> as your answer to clue {clue.position}? You can&apos;t change it afterwards.
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={send}
              disabled={sending}
              className="flex-1 rounded-full bg-purple-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
            >
              {sending ? 'Submitting…' : 'Yes, submit'}
            </button>
            <button
              type="button"
              onClick={() => setConfirming(false)}
              disabled={sending}
              className="flex-1 rounded-full border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-800"
            >
              Keep looking
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setConfirming(true)}
          className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-purple-700 px-4 py-2.5 text-sm font-semibold text-white"
        >
          <MapIcon className="h-4 w-4" aria-hidden />
          Submit as my answer to clue {clue.position}
        </button>
      )}
    </div>
  );
}
