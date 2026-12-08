import { useSyncExternalStore } from 'react';

const listen = (change: () => void) => {
  window.addEventListener('online', change);
  window.addEventListener('offline', change);
  return () => {
    window.removeEventListener('online', change);
    window.removeEventListener('offline', change);
  };
};

export default function OfflineBanner() {
  const online = useSyncExternalStore(listen, () => navigator.onLine);
  if (online) return null;
  return (
    <p role="status" className="fixed inset-x-0 bottom-16 z-[80] bg-destructive px-4 py-2 text-center text-sm font-semibold text-white md:bottom-0">
      No internet connection
    </p>
  );
}
