// Adding the website to the home screen. Chrome and Edge offer a prompt that has to be caught as
// soon as the page loads; iPhone and iPad have no prompt, so the steps are shown instead.

interface InstallPrompt extends Event {
  prompt: () => Promise<void>;
}

export type InstallState = 'installed' | 'ready' | 'ios' | 'none';

let offer: InstallPrompt | null = null;
let done = false;
const listeners = new Set<() => void>();
const changed = () => listeners.forEach((l) => l());

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    offer = event as InstallPrompt;
    changed();
  });
  window.addEventListener('appinstalled', () => {
    offer = null;
    done = true;
    changed();
  });
}

const standalone = () =>
  Boolean((navigator as Navigator & { standalone?: boolean }).standalone) || Boolean(window.matchMedia?.('(display-mode: standalone)').matches);

// iPadOS says it is a Mac, but a Mac has no touch screen
const isIos = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

export type Device = 'android' | 'ios' | 'computer';

/** Which instructions fit the device in hand. */
export function device(): Device {
  if (isIos()) return 'ios';
  return /Android/i.test(navigator.userAgent) ? 'android' : 'computer';
}

export function installState(): InstallState {
  if (done || standalone()) return 'installed';
  if (offer) return 'ready';
  return isIos() ? 'ios' : 'none';
}

export function subscribeInstall(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export async function install() {
  const prompt = offer;
  offer = null;
  await prompt?.prompt();
  changed();
}
