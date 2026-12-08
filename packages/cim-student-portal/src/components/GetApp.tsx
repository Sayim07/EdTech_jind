import { useSyncExternalStore } from 'react';
import { Link } from 'react-router';
import { Download, SquarePlus } from 'lucide-react';
import { Button } from 'cim-atoms';
import { useAppLink } from '@/lib/appLink';
import { inApp } from '@/lib/nativeApp';
import { device, install, installState, subscribeInstall } from '@/lib/install';

/** The short version on the account page: the one thing that fits this device, and where the help is. */
export default function GetApp() {
  const link = useAppLink();
  const state = useSyncExternalStore(subscribeInstall, installState);
  const kind = device();

  // Already in it
  if (inApp()) return null;

  return (
    <section className="space-y-3 rounded-xl border border-border bg-card p-5">
      <h2 className="font-bold">Get the app</h2>
      {state === 'installed' ? (
        <p className="text-sm font-medium text-success">CIM India is installed on this device.</p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {kind === 'android' && link.data && (
            <Button asChild className="h-11">
              <a href={link.data} target="_blank" rel="noopener noreferrer">
                <Download /> Download the Android app
              </a>
            </Button>
          )}
          {state === 'ready' && !(kind === 'android' && link.data) && (
            <Button className="h-11" onClick={() => void install()}>
              <SquarePlus /> Install on this device
            </Button>
          )}
        </div>
      )}
      <Link to="/get-app" className="inline-block text-sm font-semibold text-primary underline-offset-4 hover:underline">
        {kind === 'ios' ? 'How to add it to your iPhone or iPad' : 'Installing help for every device'}
      </Link>
    </section>
  );
}
