// One shared capture of Chrome's beforeinstallprompt, so the promotional
// install sheet and the campaign app gateway can both use it. The event fires
// once, early, and can be used once; this module listens from first import.

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

type Listener = (event: BeforeInstallPromptEvent | null) => void;

let deferred: BeforeInstallPromptEvent | null = null;
const listeners = new Set<Listener>();
const notify = () => listeners.forEach((l) => l(deferred));

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferred = e as BeforeInstallPromptEvent;
    notify();
  });
  window.addEventListener('appinstalled', () => {
    deferred = null;
    notify();
  });
}

/** Calls back now if the prompt is already available, and on every change. */
export function subscribeInstallPrompt(listener: Listener): () => void {
  listeners.add(listener);
  if (deferred) listener(deferred);
  return () => {
    listeners.delete(listener);
  };
}

/** Shows the browser's install dialog (needs a user gesture). */
export async function promptInstall(): Promise<'accepted' | 'dismissed' | 'unavailable'> {
  const event = deferred;
  if (!event) return 'unavailable';
  deferred = null;
  notify();
  await event.prompt();
  return (await event.userChoice).outcome;
}

// While a campaign app gateway is on screen it is the install UI, so the
// promotional install sheet stays away (no second install modal).
let gatewaysOnScreen = 0;
export function setCampaignGatewayVisible(visible: boolean) {
  gatewaysOnScreen = Math.max(0, gatewaysOnScreen + (visible ? 1 : -1));
}
export function isCampaignGatewayVisible() {
  return gatewaysOnScreen > 0;
}
