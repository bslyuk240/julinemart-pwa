'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import { toast } from 'sonner';
import { Copy, Download, Link2, MoreVertical, Share, Smartphone, SquarePlus } from 'lucide-react';
import type { AppEnvironment as RunEnv } from '@/lib/mobile/platform';
import { isIOSDevice } from '@/lib/mobile/platform';
import { promptInstall, setCampaignGatewayVisible, subscribeInstallPrompt } from '@/lib/pwa/install-prompt';
import { logHuntEvent } from '@/lib/campaigns/hunt-analytics';
import type { AppEnvironment } from '@/types/campaigns';

// Verified listing for package com.julinemart.app.
const PLAY_STORE_URL = 'https://play.google.com/store/apps/details?id=com.julinemart.app';

async function copy(text: string, done: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(done);
  } catch {
    toast.error(`Couldn't copy. It's ${text}`);
  }
}

/**
 * Install / open-in-app guide for an app-exclusive (or app-recommended) hunt,
 * shown in place of joining when the page runs somewhere the hunt doesn't
 * allow. Never dismissible: it is the participation UI, and the rest of the
 * campaign page stays readable around it.
 */
export default function CampaignAppGateway({
  campaignId,
  slug,
  referenceCode,
  allowedEnvs,
  env,
  required,
}: {
  campaignId: string;
  slug: string;
  referenceCode?: string;
  allowedEnvs: AppEnvironment[];
  env: RunEnv;
  required: boolean;
}) {
  const [canPromptInstall, setCanPromptInstall] = useState(false);
  const [qr, setQr] = useState<string | null>(null);

  const ios = isIOSDevice();
  const inApp = env === 'in_app_browser';
  const android = env === 'android_browser' || (inApp && !ios);
  const iphone = env === 'ios_browser' || (inApp && ios);
  const desktop = !android && !iphone;
  const allows = (e: AppEnvironment) => allowedEnvs.includes(e);
  const link = typeof window === 'undefined' ? `/campaigns/${slug}` : `${window.location.origin}/campaigns/${slug}`;

  useEffect(() => {
    setCampaignGatewayVisible(true);
    logHuntEvent('hunt_gateway_shown', campaignId, { env });
    if (iphone && allows('ios_pwa')) logHuntEvent('hunt_ios_guide_shown', campaignId);
    const unsubscribe = subscribeInstallPrompt((e) => setCanPromptInstall(Boolean(e)));
    return () => {
      setCampaignGatewayVisible(false);
      unsubscribe();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [campaignId]);

  useEffect(() => {
    if (!desktop || allows('desktop_pwa')) return;
    import('qrcode')
      .then((QR) => QR.toDataURL(`${link}?src=desktop_qr`, { margin: 1, width: 220 }))
      .then(setQr)
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [desktop, link]);

  async function installWebApp() {
    logHuntEvent('hunt_pwa_install_click', campaignId);
    const outcome = await promptInstall();
    if (outcome === 'accepted') {
      logHuntEvent('hunt_pwa_install_accepted', campaignId);
      toast.success('Installed! Open JulineMart from your home screen to join.');
    }
  }

  const codeBlock = referenceCode && (
    <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-white p-3 text-sm text-gray-800">
      <span>
        Hunt code <span className="font-mono text-base font-bold tracking-widest text-purple-800">{referenceCode}</span>
      </span>
      <button
        type="button"
        onClick={() => {
          logHuntEvent('hunt_code_copied', campaignId);
          void copy(referenceCode, 'Hunt code copied');
        }}
        className="inline-flex items-center gap-1 rounded-full border border-purple-300 px-3 py-1 text-xs font-semibold text-purple-800"
      >
        <Copy className="h-3.5 w-3.5" aria-hidden /> Copy code
      </button>
      <p className="w-full text-xs text-gray-600">
        In the app, tap <strong>Find your treasure hunt</strong> on the home screen and enter this code.
      </p>
    </div>
  );

  const copyLink = (
    <button
      type="button"
      onClick={() => {
        logHuntEvent('hunt_link_copied', campaignId);
        void copy(link, 'Link copied');
      }}
      className="inline-flex items-center gap-1.5 rounded-full border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-800"
    >
      <Link2 className="h-4 w-4" aria-hidden /> Copy hunt link
    </button>
  );

  const step = (n: number, body: React.ReactNode) => (
    <li className="flex items-start gap-2">
      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-purple-700 text-xs font-bold text-white">{n}</span>
      <span>{body}</span>
    </li>
  );

  let body: React.ReactNode;
  if (android && (allows('android_native') || allows('android_pwa'))) {
    body = (
      <div className="space-y-3">
        {allows('android_native') && (
          <a
            href={PLAY_STORE_URL}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => logHuntEvent('hunt_play_store_click', campaignId)}
            className="flex items-center justify-center gap-2 rounded-full bg-purple-700 px-5 py-3 text-sm font-semibold text-white"
          >
            <Download className="h-4 w-4" aria-hidden /> Get JulineMart on Google Play
          </a>
        )}
        <p className="text-sm text-gray-700">
          <strong>Already installed?</strong> Open JulineMart and continue there. Your progress is saved to your account.
        </p>
        {allows('android_pwa') &&
          (canPromptInstall ? (
            <button
              type="button"
              onClick={installWebApp}
              className="flex w-full items-center justify-center gap-2 rounded-full border border-purple-300 bg-white px-5 py-2.5 text-sm font-semibold text-purple-800"
            >
              <SquarePlus className="h-4 w-4" aria-hidden /> Install as a web app instead
            </button>
          ) : (
            <p className="text-xs text-gray-600">
              {inApp ? 'Or open this page in Chrome first, then' : 'Or'} install it as a web app: Chrome menu{' '}
              <MoreVertical className="inline h-3.5 w-3.5" aria-label="three dots" /> then <strong>Add to Home screen</strong> or{' '}
              <strong>Install app</strong>.
            </p>
          ))}
      </div>
    );
  } else if (iphone && allows('ios_pwa')) {
    body = (
      <ol className="space-y-2 text-sm text-gray-800">
        {step(1, inApp || env === 'ios_browser' ? <>Open this page in <strong>Safari</strong>. In WhatsApp, tap the Safari or <strong>⋯</strong> button and choose Open in Safari.</> : <>Open this page in Safari.</>)}
        {step(2, <>Tap <Share className="inline h-4 w-4" aria-label="Share" /> <strong>Share</strong>.</>)}
        {step(3, <>Choose <strong>Add to Home Screen</strong> <SquarePlus className="inline h-4 w-4" aria-hidden />.</>)}
        {step(4, <>Leave <strong>Open as Web App</strong> on if you see it, then tap <strong>Add</strong>.</>)}
        {step(5, <>Open <strong>JulineMart</strong> from your Home Screen and find this hunt.</>)}
      </ol>
    );
  } else if (desktop && allows('desktop_pwa')) {
    body = canPromptInstall ? (
      <button type="button" onClick={installWebApp} className="flex items-center justify-center gap-2 rounded-full bg-purple-700 px-5 py-3 text-sm font-semibold text-white">
        <Download className="h-4 w-4" aria-hidden /> Install JulineMart
      </button>
    ) : (
      <p className="text-sm text-gray-700">
        In Chrome or Edge, click the install icon at the right end of the address bar (or the browser menu, then <strong>Install JulineMart</strong>), then open
        the installed app.
      </p>
    );
  } else if (desktop) {
    body = (
      <div className="flex flex-col items-center gap-3 text-center sm:flex-row sm:text-left">
        {qr && <Image src={qr} alt="QR code for this hunt" width={160} height={160} unoptimized className="rounded-xl bg-white p-2" />}
        <p className="text-sm text-gray-700">
          <strong>Continue on your phone.</strong> Scan this with your Android phone, iPhone or iPad camera, then install JulineMart there to join.
        </p>
      </div>
    );
  } else {
    // A phone whose platform this hunt doesn't take part on.
    body = (
      <p className="text-sm text-gray-700">
        This hunt is played in the JulineMart app on {allows('android_native') || allows('android_pwa') ? 'Android phones' : 'iPhone and iPad'}. You can still
        follow it here.
      </p>
    );
  }

  return (
    <div className="space-y-4 rounded-2xl border border-purple-200 bg-purple-50 p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <Smartphone className="mt-0.5 h-6 w-6 shrink-0 text-purple-700" aria-hidden />
        <div>
          <p className="font-semibold text-purple-900">
            {required ? 'This Treasure Hunt is exclusive to the JulineMart app!' : 'Play this Treasure Hunt in the JulineMart app'}
          </p>
          <p className="mt-0.5 text-sm text-purple-900/80">
            {desktop && !allows('desktop_pwa')
              ? 'Join from the app on your phone.'
              : 'Install JulineMart for free, open it and join the hunt for your chance to win.'}
          </p>
        </div>
      </div>
      {body}
      {codeBlock}
      <div className="flex flex-wrap gap-2">{copyLink}</div>
      {!required && <p className="text-xs text-gray-600">You can also play right here in your browser.</p>}
    </div>
  );
}
