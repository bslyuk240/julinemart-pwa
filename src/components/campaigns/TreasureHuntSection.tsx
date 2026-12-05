'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Map as MapIcon, Share2, Trophy, Users } from 'lucide-react';
import { huntShareText, loadHuntShareImage, shareHunt } from '@/lib/campaigns/share-hunt';
import { useCustomerAuth } from '@/context/customer-auth-context';
import { huntCall, useTreasureHunt } from '@/context/treasure-hunt-context';
import { getAppEnvironment, type AppEnvironment as RunEnv } from '@/lib/mobile/platform';
import { logHuntEvent } from '@/lib/campaigns/hunt-analytics';
import CampaignAppGateway from '@/components/campaigns/CampaignAppGateway';
import type { AppEnvironment, AppParticipationMode, TreasureHuntProgress, TreasureHuntPublicStatus } from '@/types/campaigns';

function formatWhen(iso: string | null | undefined) {
  if (!iso) return '';
  return new Date(iso).toLocaleString('en-NG', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
}

/** Campaign-page block for a treasure hunt: rules, join (with opt-in), current clue, results. */
export default function TreasureHuntSection({
  campaignId,
  slug,
  publicTitle,
  rules,
  appMode = 'off',
  allowedEnvs = [],
  referenceCode,
  shareMessage,
  hasShareImage = false,
}: {
  campaignId: string;
  slug: string;
  publicTitle: string;
  rules?: string;
  appMode?: AppParticipationMode;
  allowedEnvs?: AppEnvironment[];
  referenceCode?: string;
  shareMessage?: string;
  hasShareImage?: boolean;
}) {
  const router = useRouter();
  const { isAuthenticated, isLoading } = useCustomerAuth();
  const { hunt, startHunting } = useTreasureHunt();
  const [status, setStatus] = useState<TreasureHuntPublicStatus | null>(null);
  const [progress, setProgress] = useState<TreasureHuntProgress | null>(null);
  const [optIn, setOptIn] = useState(false); // unticked: consent must be an active choice
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Detected after mount (null until then) so server and client HTML match.
  const [env, setEnv] = useState<RunEnv | null>(null);
  const [serverSaysApp, setServerSaysApp] = useState(false);
  const [shareImage, setShareImage] = useState<File | null>(null);

  useEffect(() => {
    if (hasShareImage) loadHuntShareImage(`/api/campaigns/${slug}/share-image`).then(setShareImage);
  }, [hasShareImage, slug]);

  async function share() {
    const r = await shareHunt(huntShareText(shareMessage, `${window.location.origin}/campaigns/${slug}?src=share`), shareImage);
    if (r === 'copied') toast.success('Hunt message and link copied. Paste it anywhere.');
  }

  useEffect(() => {
    const e = getAppEnvironment();
    setEnv(e);
    if (new URLSearchParams(window.location.search).get('src') === 'hunt_code') logHuntEvent('hunt_code_recovered', campaignId, { env: e });
    if (appMode !== 'off' && (allowedEnvs as string[]).includes(e)) logHuntEvent('hunt_opened_in_app', campaignId, { env: e });
  }, [campaignId, appMode, allowedEnvs]);

  const envAllowed = env !== null && (allowedEnvs as string[]).includes(env);
  const showGateway = appMode !== 'off' && env !== null && (!envAllowed || serverSaysApp);
  // 'require' blocks play here; until detection finishes, hold the join UI back.
  const playBlocked = appMode === 'require' && (env === null || showGateway);

  useEffect(() => {
    fetch(`/api/treasure-hunt/public-status?slug=${encodeURIComponent(slug)}`)
      .then((r) => r.json())
      .then((d) => d?.success && setStatus(d.status))
      .catch(() => {});
  }, [slug]);

  useEffect(() => {
    if (isLoading || !isAuthenticated) return;
    // Results stay viewable anywhere; a live restricted hunt is only played in the app.
    if (playBlocked && !status?.finalized) return;
    huntCall('progress', { campaign_id: campaignId }).then((r) => {
      if (r.ok && r.progress) setProgress(r.progress);
      else if (r.error === 'app_environment_required') setServerSaysApp(true);
      else if (r.status === 403) setError(r.message ?? null);
    });
  }, [campaignId, isAuthenticated, isLoading, playBlocked, status?.finalized]);

  const source = useMemo(() => {
    if (typeof window === 'undefined') return undefined;
    const p = new URLSearchParams(window.location.search);
    return (p.get('qr_source') ?? p.get('src') ?? p.get('utm_source') ?? p.get('ref'))?.trim().slice(0, 60) || undefined;
  }, []);

  const here = `/campaigns/${slug}`;
  const huntRef = { id: campaignId, slug, title: publicTitle };

  async function join() {
    setJoining(true);
    setError(null);
    const r = await huntCall('join', { campaign_id: campaignId, marketing_opt_in: optIn, source });
    setJoining(false);
    if (r.error === 'app_environment_required') {
      setServerSaysApp(true);
      return;
    }
    if (!r.ok || !r.progress) {
      setError(r.message ?? 'Could not join. Please try again.');
      return;
    }
    setProgress(r.progress);
    startHunting(huntRef, r.progress);
    toast.success("You're in! Your first clue is ready.");
  }

  function goHunt() {
    if (progress) startHunting(huntRef, progress);
    router.push('/');
  }

  const result = status?.result;
  const finalized = status?.finalized || progress?.finalized;
  const notStarted = status && !status.is_open && !finalized && status.starts_at && new Date(status.starts_at).getTime() > Date.now();
  const closedAwaitingResults = Boolean(status && !status.is_open && !finalized && !notStarted);

  return (
    <section id="treasure-hunt" className="scroll-mt-20 rounded-3xl border border-purple-100 bg-white p-5 shadow-sm sm:p-8" aria-labelledby="th-heading">
      <div className="mb-4 flex items-center gap-2 text-purple-700">
        <MapIcon className="h-5 w-5" aria-hidden />
        <h2 id="th-heading" className="text-lg font-semibold sm:text-xl">
          Treasure hunt{status?.community_name ? ` with ${status.community_name}` : ''}
        </h2>
      </div>

      {rules && <p className="mb-4 whitespace-pre-line text-sm text-gray-700 sm:text-base">{rules}</p>}

      {status && (
        <div className="mb-5 flex flex-wrap gap-x-6 gap-y-1 text-sm text-gray-600">
          <span className="inline-flex items-center gap-1">
            <Users className="h-4 w-4" aria-hidden /> {status.participants} taking part
          </span>
          <span>{status.total_clues} clue{status.total_clues === 1 ? '' : 's'}</span>
          {status.ends_at && !finalized && <span>Closes {formatWhen(status.ends_at)}</span>}
        </div>
      )}

      {finalized ? (
        <div className="space-y-3">
          <div className="rounded-2xl bg-purple-50 p-4">
            <p className="flex items-center gap-2 font-semibold text-purple-900">
              <Trophy className="h-5 w-5" aria-hidden />
              {result?.winner_display_name ? `Winner: ${result.winner_display_name}` : 'No one found every treasure this time.'}
            </p>
            {result?.prize_description && <p className="mt-1 text-sm text-purple-900">Prize: {result.prize_description}</p>}
            {result && (
              <p className="mt-1 text-sm text-purple-800">
                {result.participants} took part · {result.completed} finished
              </p>
            )}
          </div>
          {progress?.joined && (
            <div className="rounded-2xl border p-4 text-sm text-gray-800">
              {progress.is_winner ? (
                <>
                  <p className="font-semibold">You won! 🎉</p>
                  {progress.voucher_code && (
                    <p className="mt-1">
                      Your prize code: <span className="font-mono font-semibold">{progress.voucher_code}</span>. It only works on your
                      account, once. We&apos;ve emailed you the details too.
                    </p>
                  )}
                </>
              ) : (
                <p>
                  You got {progress.correct_count ?? 0} of {progress.total_clues} right. Thanks for playing!
                </p>
              )}
              {progress.answers && progress.answers.length > 0 && (
                <ul className="mt-2 flex flex-wrap gap-2">
                  {progress.answers.map((a) => (
                    <li key={a.position} className={`rounded-full px-2.5 py-0.5 text-xs ${a.correct ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-600'}`}>
                      Clue {a.position}: {a.correct ? 'correct' : 'missed'}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      ) : playBlocked && !closedAwaitingResults ? (
        env && showGateway ? (
          <CampaignAppGateway campaignId={campaignId} slug={slug} referenceCode={referenceCode} allowedEnvs={allowedEnvs} env={env} required />
        ) : (
          <div className="h-24 animate-pulse rounded-2xl bg-gray-50" aria-hidden />
        )
      ) : notStarted ? (
        <p className="rounded-2xl bg-gray-50 p-4 text-sm text-gray-700">The hunt starts {formatWhen(status?.starts_at)}. Come back then for your first clue.</p>
      ) : status && !status.is_open ? (
        <p className="rounded-2xl bg-gray-50 p-4 text-sm text-gray-700">The hunt has closed. Results will appear here shortly.</p>
      ) : !isAuthenticated ? (
        <div className="space-y-3">
          <p className="text-sm text-gray-700">Sign in to join. Each player needs a JulineMart account with a verified email.</p>
          <div className="flex flex-wrap gap-3">
            <Link href={`/login?redirect=${encodeURIComponent(here)}`} className="rounded-full bg-purple-700 px-5 py-2.5 text-sm font-semibold text-white">
              Sign in to join
            </Link>
            <Link href={`/signup?redirect=${encodeURIComponent(here)}`} className="rounded-full border border-purple-300 px-5 py-2.5 text-sm font-semibold text-purple-800">
              Create an account
            </Link>
          </div>
        </div>
      ) : progress && progress.joined ? (
        progress.status === 'in_progress' && progress.clue ? (
          <div className="space-y-3">
            <div className="rounded-2xl bg-purple-50 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-purple-700">
                Clue {progress.clue.position} of {progress.total_clues}
              </p>
              <p className="mt-1 text-base text-gray-900">{progress.clue.text}</p>
              {progress.clue.category_hint && <p className="mt-1 text-xs text-gray-600">Hint: {progress.clue.category_hint}</p>}
              {progress.clue.instructions && <p className="mt-1 text-xs text-gray-600">{progress.clue.instructions}</p>}
            </div>
            <button type="button" onClick={goHunt} className="rounded-full bg-purple-700 px-5 py-2.5 text-sm font-semibold text-white">
              {hunt?.id === campaignId ? 'Keep hunting' : 'Start hunting'}
            </button>
          </div>
        ) : (
          <p className="rounded-2xl bg-gray-50 p-4 text-sm text-gray-700">
            You&apos;ve answered every clue. The winner is announced here after the hunt closes{status?.ends_at ? ` on ${formatWhen(status.ends_at)}` : ''}.
          </p>
        )
      ) : (
        <div className="space-y-3">
          <label className="flex items-start gap-2 text-sm text-gray-700">
            <input type="checkbox" className="mt-0.5 h-4 w-4" checked={optIn} onChange={(e) => setOptIn(e.target.checked)} />
            <span>Be the first to get offers like this. Send me JulineMart deals and new hunts.</span>
          </label>
          <button
            type="button"
            onClick={join}
            disabled={joining || !progress}
            className="rounded-full bg-purple-700 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
          >
            {joining ? 'Joining…' : 'Join the hunt'}
          </button>
        </div>
      )}

      {!finalized && !closedAwaitingResults && !playBlocked && showGateway && env && !progress?.joined && (
        <div className="mt-4">
          <CampaignAppGateway campaignId={campaignId} slug={slug} referenceCode={referenceCode} allowedEnvs={allowedEnvs} env={env} required={false} />
        </div>
      )}

      {!finalized && (
        <button
          type="button"
          onClick={share}
          className="mt-4 inline-flex items-center gap-2 rounded-full border border-purple-300 px-4 py-2 text-sm font-semibold text-purple-800"
        >
          <Share2 className="h-4 w-4" aria-hidden /> Share this hunt
        </button>
      )}

      {error && <p className="mt-3 text-sm text-red-700" role="alert">{error}</p>}
    </section>
  );
}
