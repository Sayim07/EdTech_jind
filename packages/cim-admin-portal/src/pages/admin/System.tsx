import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Badge, Button } from 'cim-atoms';
import { API, get, post } from 'cim-cloud';

interface Health {
  ok: boolean;
  questions: number;
  search: 'meaning' | 'words';
  mail: boolean;
  payments: boolean;
}

interface MailLog {
  ready: boolean;
  recent: { at: number; to: string; subject: string; status: string }[];
}

/** Developer area: is the server answering, what is switched on, and what happened to emails. */
export default function System() {
  const qc = useQueryClient();
  const health = useQuery({ queryKey: ['system', 'health'], queryFn: () => get<Health>('/health'), retry: false });
  const mail = useQuery({ queryKey: ['system', 'mail'], queryFn: () => get<MailLog>('/developer/mail'), retry: false });
  const [progress, setProgress] = useState('');
  const [indexing, setIndexing] = useState(false);
  const data = health.data;

  // The free plan allows only small requests, so the index is built a few questions at a time
  const buildIndex = async () => {
    setIndexing(true);
    try {
      let done = 0;
      for (;;) {
        const r = await post<{ indexed: number; remaining: number }>('/developer/index');
        done += r.indexed;
        setProgress(`${done.toLocaleString('en-IN')} added, ${r.remaining.toLocaleString('en-IN')} to go`);
        if (!r.remaining || !r.indexed) break;
      }
      toast.success('The search index is up to date.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Indexing stopped. Press the button to continue.');
    } finally {
      setIndexing(false);
    }
  };

  const rows: [string, string][] = data
    ? [
        ['Questions', data.questions.toLocaleString('en-IN')],
        ['Question search', data.search === 'meaning' ? 'By meaning (Vectorize)' : 'By matching words'],
        ['Email (Resend)', data.mail ? 'Set up' : 'Not set up'],
        ['Online payments (Razorpay)', data.payments ? 'Set up' : 'Not set up'],
      ]
    : [];

  return (
    <div className="max-w-2xl space-y-5">
      <section className="rounded-lg border border-border bg-card p-5">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-bold">Server</h2>
          <Badge variant={data ? 'default' : 'secondary'}>{data ? 'Online' : health.isFetching ? 'Checking' : 'Offline'}</Badge>
        </div>
        <p className="mt-1 break-all text-sm text-muted-foreground">{API}</p>
        {rows.length > 0 && (
          <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
            {rows.map(([label, value]) => (
              <div key={label} className="contents">
                <dt className="text-muted-foreground">{label}</dt>
                <dd className="font-semibold">{value}</dd>
              </div>
            ))}
          </dl>
        )}
        {health.error && <p role="alert" className="mt-4 text-sm text-destructive">{health.error.message}</p>}
        <Button
          variant="outline"
          className="mt-4"
          loading={health.isFetching}
          onClick={() => qc.invalidateQueries({ queryKey: ['system'] })}
        >
          Check again
        </Button>
      </section>

      <section className="rounded-lg border border-border bg-card p-5">
        <h2 className="font-bold">Search index</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Run this after importing or adding many questions. It works only on the online site.
        </p>
        <Button className="mt-3" onClick={buildIndex} loading={indexing} disabled={indexing || data?.search !== 'meaning'}>
          Build search index
        </Button>
        {progress && <p role="status" className="mt-2 text-sm">{progress}</p>}
      </section>

      <section className="rounded-lg border border-border bg-card p-5">
        <h2 className="font-bold">Recent emails</h2>
        {mail.error && <p role="alert" className="mt-2 text-sm text-destructive">{mail.error.message}</p>}
        {mail.data?.recent.length === 0 && <p className="mt-2 text-sm text-muted-foreground">Nothing sent yet.</p>}
        <ul className="mt-2 divide-y divide-border">
          {mail.data?.recent.map((m) => (
            <li key={`${m.at}-${m.to}-${m.subject}`} className="py-2 text-sm">
              <p className="font-medium">{m.subject}</p>
              <p className="break-all text-muted-foreground">
                {m.to} · {new Date(m.at).toLocaleString('en-IN')} · {m.status}
              </p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
