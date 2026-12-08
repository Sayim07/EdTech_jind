import { useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Copy, MonitorSmartphone } from 'lucide-react';
import { toast } from 'sonner';
import { Button, Input, cn } from 'cim-atoms';
import { auth, deleteAccount, deleteAccountWithGoogle, endDevice, listDevices, sendVerification } from 'cim-cloud';
import { useAuthStore } from '@/store/auth';
import { LANGUAGES, useLanguage, useT } from '@/lib/i18n';
import { disablePush, enablePush, pushState } from '@/lib/push';
import GetApp from '@/components/GetApp';
import { GoogleButton } from '@/components/GoogleButton';

const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="rounded-xl border border-border bg-card p-5">
    <h2 className="mb-3 font-bold">{title}</h2>
    {children}
  </section>
);

const Choice = ({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) => (
  <button type="button" aria-pressed={on} onClick={onClick} className={cn('h-10 rounded-full border px-4 text-sm font-medium', on ? 'border-primary bg-primary text-primary-foreground' : 'border-border')}>
    {children}
  </button>
);

const fail = (e: unknown) => toast.error(e instanceof Error ? e.message : 'That did not work');

/** Email check, language, notifications, referral code, devices and account removal. */
export default function Account() {
  const t = useT();
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user)!;
  const account = auth.currentUser;
  const { lang, setLang } = useLanguage();
  const [password, setPassword] = useState('');

  const devices = useQuery({ queryKey: ['devices'], queryFn: listDevices });
  const push = useQuery({ queryKey: ['push-state'], queryFn: pushState });

  const verify = useMutation({ mutationFn: sendVerification, onSuccess: () => toast.success('Check your email for the link.'), onError: fail });
  const sign = useMutation({ mutationFn: endDevice, onSuccess: () => void devices.refetch(), onError: fail });
  const toggle = useMutation({
    mutationFn: () => (push.data === 'on' ? disablePush() : enablePush()),
    onSuccess: () => void push.refetch(),
    onError: fail,
  });
  const remove = useMutation({
    mutationFn: (credential?: string) => (credential ? deleteAccountWithGoogle(credential) : deleteAccount(user.email, password)),
    onSuccess: () => {
      toast.success('Your account has been deleted.');
      navigate('/', { replace: true });
    },
    onError: fail,
  });

  return (
    <div className="mx-auto max-w-2xl space-y-4 py-6">
      <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">{t('Account')}</h1>

      <Section title="Email">
        <p className="text-sm">{user.email}</p>
        {account?.verified ? (
          <p className="mt-1 text-sm font-medium text-success">Confirmed</p>
        ) : (
          <>
            <p className="mt-1 text-sm text-muted-foreground">Not confirmed yet.</p>
            <Button variant="outline" className="mt-3 h-10" loading={verify.isPending} onClick={() => verify.mutate()}>Send the confirmation link</Button>
          </>
        )}
      </Section>

      <Section title={t('Language')}>
        <div className="flex flex-wrap gap-2">
          {LANGUAGES.map((l) => <Choice key={l.id} on={lang === l.id} onClick={() => setLang(l.id)}>{l.label}</Choice>)}
        </div>
        <p className="mt-2 text-xs text-muted-foreground">Menus and main headings change. Lessons and questions stay as they were written.</p>
      </Section>

      <Section title={t('Notifications')}>
        {push.data === 'unsupported' && <p className="text-sm text-muted-foreground">This device or app cannot receive browser notifications. The bell at the top still shows everything.</p>}
        {push.data === 'blocked' && <p className="text-sm text-muted-foreground">Notifications are blocked for this site in your browser settings.</p>}
        {(push.data === 'on' || push.data === 'off') && (
          <Button variant="outline" className="h-10" loading={toggle.isPending} onClick={() => toggle.mutate()}>
            {push.data === 'on' ? 'Turn notifications off' : 'Turn notifications on'}
          </Button>
        )}
      </Section>

      <GetApp />

      {account?.refCode && user.role === 'student' && (
        <Section title="Your referral code">
          <p className="text-sm text-muted-foreground">A friend who types it at checkout on a first purchase gets a discount, when referrals are switched on.</p>
          <div className="mt-3 flex items-center gap-3">
            <code className="rounded-md bg-muted px-3 py-2 text-lg font-bold">{account.refCode}</code>
            <Button variant="outline" className="h-10" onClick={() => navigator.clipboard.writeText(account.refCode!).then(() => toast.success('Copied'), () => undefined)}>
              <Copy /> Copy
            </Button>
          </div>
        </Section>
      )}

      <Section title="Devices signed in">
        <ul className="divide-y divide-border">
          {devices.data?.map((d) => (
            <li key={d.id} className="flex items-center gap-3 py-2 text-sm">
              <MonitorSmartphone className="h-4 w-4 shrink-0 text-muted-foreground" />
              <span className="min-w-0 flex-1 truncate">
                {d.device || 'Unknown device'} <span className="text-muted-foreground">· since {new Date(d.since).toLocaleDateString('en-IN')}</span>
              </span>
              {d.current ? <span className="text-xs font-semibold text-success">This one</span> : <Button variant="ghost" size="sm" className="h-9" onClick={() => sign.mutate(d.id)}>Sign out</Button>}
            </li>
          ))}
        </ul>
      </Section>

      {user.role === 'student' && (
        <Section title="Delete my account">
          <p className="text-sm text-muted-foreground">Removes your login and profile for good. Courses you bought are lost. This cannot be undone.</p>
          <form
            className="mt-3 flex flex-wrap gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (window.confirm('Delete your account for good?')) remove.mutate(undefined);
            }}
          >
            <Input type="password" autoComplete="current-password" aria-label="Your password" placeholder="Your password" className="h-11 max-w-60" value={password} onChange={(e) => setPassword(e.target.value)} />
            <Button type="submit" variant="destructive" className="h-11" disabled={!password} loading={remove.isPending}>Delete account</Button>
          </form>
          <GoogleButton
            label="or, if you log in with Google, confirm with it to delete"
            onToken={(credential) => {
              if (window.confirm('Delete your account for good?')) remove.mutate(credential);
            }}
          />
        </Section>
      )}
    </div>
  );
}
