import { getOrCreateAnonymousId } from '@/lib/analytics/anonymous-id';
import { getAppEnvironment } from '@/lib/mobile/platform';

// App-gateway funnel events, stored in pwa_install_events (metadata.campaign_id)
// and read by JLO's hunt monitor. Clicks are intent, not installs: only
// hunt_pwa_install_accepted is a confirmed (web app) install.
export type HuntEvent =
  | 'hunt_gateway_shown'
  | 'hunt_play_store_click'
  | 'hunt_pwa_install_click'
  | 'hunt_pwa_install_accepted'
  | 'hunt_ios_guide_shown'
  | 'hunt_code_copied'
  | 'hunt_link_copied'
  | 'hunt_code_recovered'
  | 'hunt_opened_in_app';

/** Once per event, campaign and browser session, so repeat visits don't inflate counts. */
export function logHuntEvent(event: HuntEvent, campaignId: string, extra?: Record<string, string>) {
  const key = `jm_hunt_ev:${event}:${campaignId}`;
  try {
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, '1');
  } catch {
    // storage blocked: log anyway
  }
  const env = getAppEnvironment();
  fetch('/api/analytics/pwa-install', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    keepalive: true,
    body: JSON.stringify({
      event_name: event,
      platform: env,
      is_standalone: env.endsWith('_pwa'),
      anonymous_id: getOrCreateAnonymousId(),
      source_page: window.location.pathname,
      metadata: { campaign_id: campaignId, ...extra },
    }),
  }).catch(() => {});
}
