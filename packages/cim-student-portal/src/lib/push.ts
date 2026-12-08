// Notifications from the browser, also when the site is closed.
import { get, post } from 'cim-cloud';

export const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

const bytes = (b64: string) => Uint8Array.from(atob(b64.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

export async function pushState(): Promise<'on' | 'off' | 'blocked' | 'unsupported'> {
  if (!pushSupported()) return 'unsupported';
  if (Notification.permission === 'denied') return 'blocked';
  const registration = await navigator.serviceWorker.getRegistration();
  return (await registration?.pushManager.getSubscription()) ? 'on' : 'off';
}

export async function enablePush() {
  const { key } = await get<{ key: string | null }>('/push/key');
  if (!key) throw new Error('Notifications are not set up on the server yet.');
  if ((await Notification.requestPermission()) !== 'granted') throw new Error('Allow notifications in your browser to turn this on.');
  await navigator.serviceWorker.register('/sw.js');
  const registration = await navigator.serviceWorker.ready;
  const subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(key) });
  await post('/push/subscribe', { endpoint: subscription.endpoint });
}

export async function disablePush() {
  const subscription = await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription();
  if (!subscription) return;
  await post('/push/unsubscribe', { endpoint: subscription.endpoint });
  await subscription.unsubscribe();
}
