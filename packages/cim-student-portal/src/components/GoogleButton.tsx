import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { API } from 'cim-cloud';
import { Button } from 'cim-atoms';
import { toast } from 'sonner';
import { nativeGoogle } from '@/lib/nativeApp';

interface GoogleId {
  initialize: (options: { client_id: string; callback: (answer: { credential: string }) => void }) => void;
  renderButton: (holder: HTMLElement, options: Record<string, string | number>) => void;
}
declare global {
  interface Window {
    google?: { accounts: { id: GoogleId } };
  }
}

const clientId = () =>
  fetch(`${API}/health`)
    .then((r) => r.json())
    .then((h: { googleClientId?: string | null }) => h.googleClientId ?? null);

let script: Promise<void> | null = null;
function loadGoogle() {
  script ??= new Promise<void>((done, failed) => {
    const tag = document.createElement('script');
    tag.src = 'https://accounts.google.com/gsi/client';
    tag.async = true;
    tag.onload = () => done();
    tag.onerror = () => {
      script = null;
      tag.remove();
      failed(new Error('Google sign-in could not load'));
    };
    document.head.appendChild(tag);
  });
  return script;
}

/** Google's own button. Shows nothing until an admin saves a Google client ID under Settings. */
export function GoogleButton({ label, onToken, children }: { label: string; onToken: (credential: string) => void; children?: React.ReactNode }) {
  const { data: id } = useQuery({ queryKey: ['google-client'], queryFn: clientId });
  const holder = useRef<HTMLDivElement>(null);
  const latest = useRef(onToken);
  latest.current = onToken;
  const [broken, setBroken] = useState(false);

  useEffect(() => {
    if (!id || nativeGoogle()) return;
    let active = true;
    loadGoogle().then(
      () => {
        const google = window.google?.accounts.id;
        const box = holder.current;
        if (!active || !google || !box) return;
        google.initialize({ client_id: id, callback: (answer) => latest.current(answer.credential) });
        google.renderButton(box, { theme: 'outline', size: 'large', text: 'continue_with', width: Math.min(400, box.clientWidth || 320) });
      },
      () => active && setBroken(true),
    );
    return () => {
      active = false;
    };
  }, [id]);

  if (!id || broken) return null;
  const native = nativeGoogle();
  return (
    <div className="mt-5 space-y-3">
      <div className="flex items-center gap-3 text-xs text-muted-foreground">
        <span className="h-px flex-1 bg-border" />
        {label}
        <span className="h-px flex-1 bg-border" />
      </div>
      {native ? (
        <Button
          type="button"
          variant="outline"
          className="h-12 w-full text-base font-semibold"
          onClick={() =>
            native.signIn({ clientId: id }).then(
              ({ credential }) => credential && latest.current(credential),
              (err: Error) => toast.error(err.message),
            )
          }
        >
          Continue with Google
        </Button>
      ) : (
        <div ref={holder} className="flex min-h-11 justify-center" />
      )}
      {children}
    </div>
  );
}
