import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Badge, Button, Input, Skeleton } from 'cim-atoms';
import { rpc } from 'cim-cloud';
import { Card, Field } from '@/components/ui/kit';

interface Saved {
  name: string;
  secret: boolean;
  source: 'site' | 'cloudflare' | null;
  value: string;
  ending: string;
}

const GROUPS = [
  {
    title: 'Sign in with Google',
    text: 'At console.cloud.google.com, under Credentials, make an OAuth client ID of type "Web application" and add your site address under "Authorised JavaScript origins". Paste its Client ID here. No secret is needed.',
    fields: [['GOOGLE_CLIENT_ID', 'Google Web client ID']],
  },
  {
    title: 'Email (Resend)',
    text: 'In Resend, first verify your domain, then make an API key. Do not save these until the domain shows Verified: new students must confirm their email once email is on.',
    fields: [
      ['RESEND_API_KEY', 'Resend API key'],
      ['MAIL_FROM', 'Send from (for example noreply@cimindia.co.in)'],
    ],
  },
  {
    title: 'Online payments (Razorpay)',
    text: 'Try test keys first. The webhook address is your site address followed by /api/razorpay/webhook.',
    fields: [
      ['RAZORPAY_KEY_ID', 'Key ID'],
      ['RAZORPAY_KEY_SECRET', 'Key secret'],
      ['RAZORPAY_WEBHOOK_SECRET', 'Webhook secret'],
    ],
  },
  {
    title: 'Website',
    text: 'Contact-form messages go to this email. Links inside emails start with this address.',
    fields: [
      ['ADMIN_EMAIL', 'Email for website messages'],
      ['SITE_URL', 'Site address'],
      ['APP_DOWNLOAD_URL', 'Android app link (shown to students)'],
    ],
  },
] as const;

const SOURCE = { site: 'Saved here', cloudflare: 'Set in Cloudflare' };
const failed = (e: unknown) => toast.error(e instanceof Error ? e.message : 'That did not work');

/** Keys and addresses, changed without opening Cloudflare. Secret values are never shown again. */
export default function Connections() {
  const qc = useQueryClient();
  const config = useQuery({ queryKey: ['config'], queryFn: () => rpc<{ fields: Saved[] }>('getConfig') });
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [to, setTo] = useState('');
  const [answer, setAnswer] = useState('');

  const save = useMutation({
    mutationFn: (body: { values?: Record<string, string>; clear?: string[] }) => rpc('saveConfig', body),
    onSuccess: () => {
      toast.success('Saved');
      setDraft({});
      void qc.invalidateQueries({ queryKey: ['config'] });
    },
    onError: failed,
  });
  const test = useMutation({
    mutationFn: () => rpc<{ to: string; status: string }>('testMail', { to }),
    onSuccess: ({ to: sentTo, status }) => {
      if (status === 'sent') setAnswer(`Sent to ${sentTo}. Look in the inbox and the spam folder.`);
      else if (status === 'not set up') setAnswer('Fill in the Resend key and the "send from" address first, then save.');
      else setAnswer(`Not sent. The email service answered: ${status}`);
    },
    onError: failed,
  });

  if (config.error) return <p role="alert" className="text-sm text-destructive">{config.error.message}</p>;
  if (!config.data) return <Skeleton className="h-64 w-full" />;
  const byName = new Map(config.data.fields.map((f) => [f.name, f]));
  const dirty = Object.values(draft).some((v) => v.trim());

  return (
    <Card className="space-y-6">
      <div>
        <h3 className="text-lg font-bold">Keys and connections</h3>
        <p className="text-sm text-muted-foreground">Leave a box empty to keep what is there. Changes work within a few seconds.</p>
      </div>
      <form
        className="space-y-6"
        autoComplete="off"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate({ values: draft });
        }}
      >
        {GROUPS.map((group) => (
          <fieldset key={group.title} className="space-y-3">
            <legend className="font-semibold">{group.title}</legend>
            <p className="text-xs text-muted-foreground">{group.text}</p>
            <div className="grid gap-3 sm:grid-cols-2">
              {group.fields.map(([name, label]) => {
                const f = byName.get(name);
                const shown = f?.secret ? `Hidden${f.ending ? ` (ends in ${f.ending})` : ''}` : f?.value;
                return (
                  <Field key={name} label={label} htmlFor={`c-${name}`}>
                    <Input
                      id={`c-${name}`}
                      className="h-11"
                      type={f?.secret ? 'password' : 'text'}
                      autoComplete="new-password"
                      spellCheck={false}
                      placeholder={f?.source ? shown : 'Not set'}
                      value={draft[name] ?? ''}
                      onChange={(e) => setDraft((all) => ({ ...all, [name]: e.target.value }))}
                    />
                    <span className="mt-1 flex items-center gap-2">
                      <Badge variant="secondary">{f?.source ? SOURCE[f.source] : 'Not set'}</Badge>
                      {f?.source === 'site' && (
                        <button type="button" className="text-xs font-medium text-destructive hover:underline" onClick={() => save.mutate({ clear: [name] })}>
                          Remove
                        </button>
                      )}
                    </span>
                  </Field>
                );
              })}
            </div>
          </fieldset>
        ))}
        <Button type="submit" className="h-11" disabled={!dirty} loading={save.isPending}>
          Save keys
        </Button>
      </form>

      <div className="space-y-2 border-t border-border pt-4">
        <p className="font-semibold">Send a test email</p>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Input aria-label="Send the test to" type="email" className="h-11 sm:max-w-sm" placeholder="Leave empty to send to yourself" value={to} onChange={(e) => setTo(e.target.value)} />
          <Button
            type="button"
            variant="outline"
            className="h-11"
            loading={test.isPending}
            onClick={() => {
              setAnswer('');
              test.mutate();
            }}
          >
            Send test
          </Button>
        </div>
        {answer && <p role="status" className="break-words text-sm">{answer}</p>}
      </div>
    </Card>
  );
}
