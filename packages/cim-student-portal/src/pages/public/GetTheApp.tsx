import { useState, useSyncExternalStore } from 'react';
import { Apple, Download, Monitor, PhoneCall, Share, Smartphone, SquarePlus } from 'lucide-react';
import { Button, telLink } from 'cim-atoms';
import { useHomeContent } from '@/hooks/useHomeContent';
import { useAppLink } from '@/lib/appLink';
import { Device, device, install, installState, subscribeInstall } from '@/lib/install';

const TABS: { id: Device; label: string; Icon: typeof Apple }[] = [
  { id: 'android', label: 'Android', Icon: Smartphone },
  { id: 'ios', label: 'iPhone & iPad', Icon: Apple },
  { id: 'computer', label: 'Computer', Icon: Monitor },
];

const HELP = [
  ['Which one is mine?', 'The tab for the device you are using is already open. Samsung, Xiaomi, Vivo, Oppo, Realme, OnePlus and Pixel phones are Android. iPhone and iPad have their own tab.'],
  ['I cannot see “Add to Home Screen” on my iPhone', `Open ${window.location.host} in Safari itself, not inside WhatsApp, Instagram or another app. Then tap Share and scroll down the list.`],
  ['Do I need a new account?', 'No. Log in with the same email and password everywhere.'],
  ['Does it work without internet?', 'Tests, videos and chat need a connection.'],
];

function Steps({ children }: { children: React.ReactNode }) {
  return <ol className="list-decimal space-y-2 pl-5 text-sm text-muted-foreground">{children}</ol>;
}

export default function GetTheApp() {
  const link = useAppLink();
  const { phone } = useHomeContent();
  const state = useSyncExternalStore(subscribeInstall, installState);
  const mine = device();
  const [tab, setTab] = useState<Device>(mine);

  const installButton = tab === mine && state === 'ready' && (
    <Button className="h-11" variant={tab === 'android' && link.data ? 'outline' : 'default'} onClick={() => void install()}>
      <SquarePlus /> Install on this device
    </Button>
  );

  return (
    <div className="mx-auto max-w-2xl space-y-6 py-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-bold sm:text-3xl">Get the app</h1>
        <p className="text-muted-foreground">CIM India on your phone, tablet or computer. Pick your device.</p>
      </header>

      {state === 'installed' && <p className="rounded-lg border border-border bg-card p-4 text-sm font-medium text-success">CIM India is installed on this device.</p>}

      <div role="tablist" aria-label="Your device" className="grid grid-cols-3 gap-2">
        {TABS.map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={`flex min-h-20 flex-col items-center justify-center gap-1 rounded-xl border p-2 text-center text-sm font-semibold ${tab === id ? 'border-primary bg-secondary text-primary' : 'border-border bg-card text-muted-foreground'}`}
          >
            <Icon className="h-5 w-5" />
            {label}
            {id === mine && <span className="text-[11px] font-medium">This device</span>}
          </button>
        ))}
      </div>

      <section role="tabpanel" className="space-y-4 rounded-xl border border-border bg-card p-5">
        {tab === 'android' && (
          <>
            <h2 className="font-bold">Android app</h2>
            {link.data ? (
              <>
                <Button asChild className="h-11">
                  <a href={link.data} target="_blank" rel="noopener noreferrer">
                    <Download /> Download the Android app
                  </a>
                </Button>
                <Steps>
                  <li>Tap the button above.</li>
                  <li>Install it. If your phone asks, allow installing from that source.</li>
                  <li>Open CIM India and log in.</li>
                </Steps>
                <p className="text-xs text-muted-foreground">This is an early version. If something does not work, use the website and tell us.</p>
              </>
            ) : (
              <>
                <p className="text-sm text-muted-foreground">The Android app is coming soon. Until then, add CIM India to your home screen:</p>
                {installButton}
                <Steps>
                  <li>Open {window.location.host} in Chrome.</li>
                  <li>Tap the ⋮ menu.</li>
                  <li>Choose “Add to Home screen” or “Install app”.</li>
                </Steps>
              </>
            )}
          </>
        )}

        {tab === 'ios' && (
          <>
            <h2 className="font-bold">iPhone and iPad</h2>
            <p className="text-sm text-muted-foreground">No App Store needed. Add CIM India to your home screen and it opens like an app.</p>
            <Steps>
              <li>Open {window.location.host} in Safari.</li>
              <li>
                Tap the Share button <Share className="inline h-4 w-4 align-text-bottom" aria-hidden />.
              </li>
              <li>Choose “Add to Home Screen”, then “Add”.</li>
              <li>Open CIM India from the new icon, log in, and turn notifications on under Account.</li>
            </Steps>
          </>
        )}

        {tab === 'computer' && (
          <>
            <h2 className="font-bold">Computer</h2>
            <p className="text-sm text-muted-foreground">The website works as it is. To give it its own window:</p>
            {installButton}
            <Steps>
              <li>Open {window.location.host} in Chrome or Edge.</li>
              <li>Click the install icon at the right of the address bar, or find “Install” in the browser menu.</li>
            </Steps>
          </>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="font-bold">Help</h2>
        {HELP.map(([q, a]) => (
          <details key={q} className="rounded-lg border border-border bg-card p-4">
            <summary className="cursor-pointer text-sm font-semibold">{q}</summary>
            <p className="mt-2 text-sm text-muted-foreground">{a}</p>
          </details>
        ))}
        <Button asChild variant="outline" className="h-11">
          <a href={telLink(phone)}>
            <PhoneCall /> Call us: {phone}
          </a>
        </Button>
      </section>
    </div>
  );
}
