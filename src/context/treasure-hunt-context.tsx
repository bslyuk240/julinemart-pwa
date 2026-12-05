'use client';

import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useCustomerAuth } from '@/context/customer-auth-context';
import { getAuthHeader } from '@/lib/supabase/client';
import { getAppEnvironment } from '@/lib/mobile/platform';
import type { TreasureHuntProgress } from '@/types/campaigns';

// "Treasure Hunt Mode" (PRD §8): set when the player starts hunting from the
// campaign page, so the floating clue panel and the product-page submit
// button follow them around the normal storefront. Cleared on "Leave".
const STORAGE_KEY = 'jm_th_campaign';

export interface ActiveHunt {
  id: string;
  slug: string;
  title: string;
}

export interface HuntCallResult {
  ok: boolean;
  status: number;
  progress?: TreasureHuntProgress;
  error?: string;
  message?: string;
}

/** POST to the same-origin proxy with the customer's token. */
export async function huntCall(
  action: 'join' | 'progress' | 'submit-answer',
  body: Record<string, unknown>
): Promise<HuntCallResult> {
  const auth = await getAuthHeader();
  if (!auth.Authorization) return { ok: false, status: 401, error: 'unauthenticated', message: 'Please sign in to take part.' };
  try {
    const res = await fetch(`/api/treasure-hunt/${action}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...auth },
      // Where the page runs, for app-exclusive hunts (JLO decides; best-effort signal).
      body: JSON.stringify({ ...body, app_env: getAppEnvironment() }),
      cache: 'no-store',
    });
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok && data.success === true, status: res.status, progress: data.progress, error: data.error, message: data.message };
  } catch {
    return { ok: false, status: 0, error: 'network', message: 'Could not reach the server. Please try again.' };
  }
}

function readStored(): ActiveHunt | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const v = raw ? JSON.parse(raw) : null;
    return v && typeof v.id === 'string' && typeof v.slug === 'string' ? { id: v.id, slug: v.slug, title: String(v.title ?? '') } : null;
  } catch {
    return null;
  }
}

interface TreasureHuntContextValue {
  /** Set only while hunt mode is on and the player is signed in. */
  hunt: ActiveHunt | null;
  progress: TreasureHuntProgress | null;
  startHunting: (hunt: ActiveHunt, progress: TreasureHuntProgress) => void;
  leave: () => void;
  refresh: () => Promise<void>;
  submit: (productId: string) => Promise<HuntCallResult>;
}

const TreasureHuntContext = createContext<TreasureHuntContextValue>({
  hunt: null,
  progress: null,
  startHunting: () => {},
  leave: () => {},
  refresh: async () => {},
  submit: async () => ({ ok: false, status: 0 }),
});

export function TreasureHuntProvider({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading } = useCustomerAuth();
  const [stored, setStored] = useState<ActiveHunt | null>(null);
  const [progress, setProgress] = useState<TreasureHuntProgress | null>(null);

  useEffect(() => {
    setStored(readStored());
  }, []);

  const hunt = isAuthenticated ? stored : null;

  const leave = useCallback(() => {
    window.localStorage.removeItem(STORAGE_KEY);
    setStored(null);
    setProgress(null);
  }, []);

  const refresh = useCallback(async () => {
    if (!hunt) return;
    const r = await huntCall('progress', { campaign_id: hunt.id });
    if (r.ok && r.progress) setProgress(r.progress);
    else if (r.status === 404) leave(); // hunt deleted
  }, [hunt, leave]);

  // One fetch when hunt mode turns on (page load / sign-in); no polling.
  useEffect(() => {
    if (!isLoading && hunt) void refresh();
    if (!hunt) setProgress(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hunt?.id, isLoading]);

  const startHunting = useCallback((next: ActiveHunt, p: TreasureHuntProgress) => {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    setStored(next);
    setProgress(p);
  }, []);

  const submit = useCallback(
    async (productId: string): Promise<HuntCallResult> => {
      const position = progress?.clue?.position;
      if (!hunt || !position) return { ok: false, status: 0, message: 'No clue to answer right now.' };
      const r = await huntCall('submit-answer', { campaign_id: hunt.id, position, product_id: productId });
      if (r.ok && r.progress) setProgress(r.progress);
      else if (r.error === 'wrong_position' || r.error === 'already_completed' || r.error === 'campaign_not_open') await refresh();
      return r;
    },
    [hunt, progress?.clue?.position, refresh]
  );

  return (
    <TreasureHuntContext.Provider value={{ hunt, progress, startHunting, leave, refresh, submit }}>
      {children}
    </TreasureHuntContext.Provider>
  );
}

export function useTreasureHunt() {
  return useContext(TreasureHuntContext);
}
