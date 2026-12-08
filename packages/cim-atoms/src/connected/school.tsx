import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { Award, Bell, CalendarClock, Flame, Printer, Video } from 'lucide-react';
import { rpc } from 'cim-cloud';
import { Button } from '../components/ui/button';
import { cn } from '../lib/utils';

const day = (ms?: number | string) => (ms ? new Date(ms).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '–');
const dateTime = (ms: number) => new Date(ms).toLocaleString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
const rupees = (n: number) => `₹${Number(n || 0).toLocaleString('en-IN')}`;

// ------------------------------------------------------------ notifications

interface Feed {
  announcements: { id: string; title: string; body?: string; createdAt: number; byName?: string }[];
  notices: { at: number; title: string; body?: string; link?: string }[];
  unreadChat: number;
}

const SEEN = 'cimindia:bell-seen';

/** The bell: announcements and personal notifications. */
export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [seen, setSeen] = useState(() => Number(localStorage.getItem(SEEN) || 0));
  const { data } = useQuery({ queryKey: ['feed'], queryFn: () => rpc<Feed>('feed'), refetchInterval: 60000, retry: false });

  const items = [
    ...(data?.announcements ?? []).map((a) => ({ key: a.id, at: a.createdAt, title: a.title, body: a.body, link: '', tag: 'Announcement' })),
    ...(data?.notices ?? []).map((n) => ({ key: `${n.at}${n.title}`, at: n.at, title: n.title, body: n.body, link: n.link || '', tag: '' })),
  ].sort((a, b) => b.at - a.at);
  const unread = items.filter((i) => i.at > seen).length;

  const toggle = () => {
    setOpen((v) => !v);
    if (!open && items.length) {
      localStorage.setItem(SEEN, String(items[0].at));
      setTimeout(() => setSeen(items[0].at), 4000);
    }
  };

  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [open]);

  return (
    <div className="relative">
      <button type="button" aria-label={`Notifications${unread ? `, ${unread} new` : ''}`} aria-expanded={open} onClick={toggle} className="relative flex h-10 w-10 items-center justify-center rounded-md hover:bg-muted">
        <Bell className="h-5 w-5" />
        {unread > 0 && <span className="absolute right-1 top-1 min-w-4 rounded-full bg-destructive px-1 text-[10px] font-bold leading-4 text-white">{unread > 9 ? '9+' : unread}</span>}
      </button>
      {open && (
        <>
          <button type="button" aria-label="Close notifications" className="fixed inset-0 z-40 cursor-default" onClick={() => setOpen(false)} />
          <div className="fixed inset-x-3 top-16 z-50 max-h-[70dvh] overflow-y-auto rounded-xl border border-border bg-card text-foreground shadow-xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-12 sm:w-96">
            {!items.length && <p className="p-5 text-sm text-muted-foreground">Nothing new.</p>}
            <ul className="divide-y divide-border">
              {items.slice(0, 40).map((i) => {
                const content = (
                  <>
                    <p className="text-sm font-semibold">{i.title}</p>
                    {i.body && <p className="mt-0.5 whitespace-pre-wrap text-sm text-muted-foreground">{i.body}</p>}
                    <p className="mt-1 text-xs text-muted-foreground">
                      {i.tag && `${i.tag} · `}
                      {dateTime(i.at)}
                    </p>
                  </>
                );
                return (
                  <li key={i.key} className={cn(i.at > seen && 'bg-secondary/60')}>
                    {i.link.startsWith('/') ? (
                      // A full page load, because the link may belong to the other website
                      <a href={i.link} className="block p-4 hover:bg-muted">{content}</a>
                    ) : (
                      <div className="p-4">{content}</div>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        </>
      )}
    </div>
  );
}

// ------------------------------------------------------------ timetable

interface LiveClass {
  id: string;
  title: string;
  startsAt: number;
  durationMin?: number;
  teacher?: string;
  joinUrl?: string | null;
  recordingUrl?: string;
}

const safeUrl = (url?: string | null) => (url && /^https:\/\//.test(url) ? url : null);

export function Timetable({ studentId }: { studentId?: string }) {
  const { data, error, isLoading } = useQuery({ queryKey: ['schedule', studentId], queryFn: () => rpc<{ classes: LiveClass[] }>('schedule', { studentId }) });
  const [now] = useState(() => Date.now());
  if (isLoading) return <p className="text-sm text-muted-foreground">Loading…</p>;
  if (error) return <p role="alert" className="text-sm text-destructive">{error.message}</p>;

  const all = data?.classes ?? [];
  const ends = (c: LiveClass) => c.startsAt + (c.durationMin || 60) * 60000;
  const coming = all.filter((c) => ends(c) >= now);
  const past = all.filter((c) => ends(c) < now).reverse();

  const row = (c: LiveClass, over: boolean) => {
    const join = safeUrl(c.joinUrl);
    const recording = safeUrl(c.recordingUrl);
    const live = !over && c.startsAt - 10 * 60000 <= now;
    return (
      <li key={c.id} className="flex flex-wrap items-center gap-3 p-4">
        <CalendarClock className="h-5 w-5 shrink-0 text-primary" />
        <div className="min-w-0 flex-1">
          <p className="font-semibold">
            {c.title} {live && <span className="ml-1 rounded bg-destructive px-1.5 py-0.5 text-[11px] font-bold uppercase text-white">Live now</span>}
          </p>
          <p className="text-sm text-muted-foreground">
            {dateTime(c.startsAt)} · {c.durationMin || 60} min{c.teacher ? ` · ${c.teacher}` : ''}
          </p>
        </div>
        {!over && join && (
          <Button asChild variant={live ? 'default' : 'outline'} className="h-10">
            <a href={join} target="_blank" rel="noreferrer noopener"><Video /> Join</a>
          </Button>
        )}
        {over && recording && (
          <Button asChild variant="outline" className="h-10">
            <a href={recording} target="_blank" rel="noreferrer noopener">Recording</a>
          </Button>
        )}
      </li>
    );
  };

  return (
    <div className="space-y-6">
      <section>
        <h3 className="mb-2 font-bold">Coming up</h3>
        {coming.length ? <ul className="divide-y divide-border rounded-xl border border-border bg-card">{coming.map((c) => row(c, false))}</ul> : <p className="text-sm text-muted-foreground">No classes scheduled.</p>}
      </section>
      {past.length > 0 && (
        <section>
          <h3 className="mb-2 font-bold">Last two weeks</h3>
          <ul className="divide-y divide-border rounded-xl border border-border bg-card">{past.map((c) => row(c, true))}</ul>
        </section>
      )}
    </div>
  );
}

// ------------------------------------------------------------ a student's report

export interface Fee {
  id: string;
  title: string;
  amount: number;
  dueDate?: string;
  status: 'due' | 'paid';
  paidAt?: number;
  orderId?: string;
}

export interface Overview {
  student: { id: string; name: string; email: string };
  tests: { id: string; title: string; score: number; maxScore: number; correct: number; wrong: number; at: number }[];
  practiceRounds: number;
  chapters: { chapter: string; name: string; correct: number; total: number; accuracy: number }[];
  weak: { chapter: string; name: string; accuracy: number; total: number }[];
  streak: number;
  badges: string[];
  courses: { courseId: string; title: string; done: number; total: number }[];
  attendance: { batchId: string; name: string; present: number; total: number; recent: { date: string; mark: string }[] }[];
  fees: Fee[];
  certificates: { id: string; courseTitle: string; issuedAt: number }[];
}

const Panel = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="rounded-xl border border-border bg-card p-4 sm:p-5">
    <h3 className="mb-3 font-bold">{title}</h3>
    {children}
  </section>
);

const Bar = ({ value }: { value: number }) => (
  <div className="h-2 overflow-hidden rounded-full bg-muted" role="img" aria-label={`${value}%`}>
    <div className={cn('h-full rounded-full', value < 40 ? 'bg-destructive' : value < 70 ? 'bg-amber-500' : 'bg-success')} style={{ width: `${value}%` }} />
  </div>
);

/** Progress, weak chapters, attendance, fees and certificates of one student. */
export function StudentReport({ studentId, feeAction }: { studentId?: string; feeAction?: (fee: Fee) => ReactNode }) {
  const { data, error, isLoading } = useQuery({ queryKey: ['overview', studentId], queryFn: () => rpc<Overview>('overview', { studentId }) });
  if (isLoading) return <p className="text-sm text-muted-foreground">Loading…</p>;
  if (error || !data) return <p role="alert" className="text-sm text-destructive">{error?.message || 'Could not load the report.'}</p>;
  const none = <p className="text-sm text-muted-foreground">Nothing here yet.</p>;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          ['Day streak', data.streak, <Flame key="f" className="h-5 w-5 text-amber-500" />],
          ['Tests taken', data.tests.length, null],
          ['Practice rounds', data.practiceRounds, null],
          ['Badges', data.badges.length, <Award key="a" className="h-5 w-5 text-primary" />],
        ].map(([label, value, icon]) => (
          <div key={label as string} className="rounded-xl border border-border bg-card p-4">
            <p className="flex items-center gap-2 text-2xl font-extrabold tabular-nums">{value as number} {icon as ReactNode}</p>
            <p className="text-xs text-muted-foreground">{label as string}</p>
          </div>
        ))}
      </div>

      {data.badges.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {data.badges.map((b) => (
            <span key={b} className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1 text-sm font-medium"><Award className="h-4 w-4 text-primary" /> {b}</span>
          ))}
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Chapters to work on">
          {data.weak.length ? (
            <ul className="space-y-3">
              {data.weak.map((c) => (
                <li key={c.chapter}>
                  <div className="mb-1 flex justify-between gap-3 text-sm"><span className="truncate">{c.name}</span><span className="shrink-0 font-semibold">{c.accuracy}% of {c.total}</span></div>
                  <Bar value={c.accuracy} />
                </li>
              ))}
              {!studentId && <li><Link to="/exam" className="text-sm font-semibold text-primary hover:underline">Practise these chapters</Link></li>}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">{data.chapters.length ? 'No weak chapter. Keep going.' : 'Take a test or practise to see this.'}</p>
          )}
        </Panel>

        <Panel title="Recent tests">
          {data.tests.length ? (
            <ul className="divide-y divide-border">
              {data.tests.slice(0, 8).map((t) => (
                <li key={t.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                  <span className="min-w-0"><span className="block truncate font-medium">{t.title}</span><span className="text-xs text-muted-foreground">{day(t.at)} · {t.correct} right, {t.wrong} wrong</span></span>
                  <span className="shrink-0 font-bold tabular-nums">{t.score}/{t.maxScore}</span>
                </li>
              ))}
            </ul>
          ) : none}
        </Panel>

        <Panel title="Courses">
          {data.courses.length ? (
            <ul className="space-y-3">
              {data.courses.map((c) => (
                <li key={c.courseId}>
                  <div className="mb-1 flex justify-between gap-3 text-sm"><span className="truncate">{c.title}</span><span className="shrink-0 text-muted-foreground">{c.done}/{c.total} lessons</span></div>
                  <Bar value={c.total ? Math.round((c.done / c.total) * 100) : 0} />
                </li>
              ))}
            </ul>
          ) : none}
        </Panel>

        <Panel title="Attendance">
          {data.attendance.length ? (
            <ul className="space-y-3">
              {data.attendance.map((a) => (
                <li key={a.batchId}>
                  <p className="text-sm font-medium">{a.name}: {a.total ? Math.round((a.present / a.total) * 100) : 0}% <span className="text-muted-foreground">({a.present} of {a.total} classes)</span></p>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {a.recent.map((r) => (
                      <span key={r.date} title={r.date} className={cn('rounded px-1.5 py-0.5 text-[11px] font-bold text-white', r.mark === 'A' ? 'bg-destructive' : r.mark === 'L' ? 'bg-amber-500' : 'bg-success')}>{r.mark}</span>
                    ))}
                  </div>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-muted-foreground">Shown for students in a classroom batch.</p>}
        </Panel>

        <Panel title="Fees">
          {data.fees.length ? (
            <ul className="divide-y divide-border">
              {data.fees.map((f) => (
                <li key={f.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                  <span><span className="block font-medium">{f.title}</span><span className="text-xs text-muted-foreground">{f.status === 'paid' ? `Paid ${day(f.paidAt)}` : `Due ${day(f.dueDate)}`}</span></span>
                  <span className="flex items-center gap-2 font-bold">{rupees(f.amount)} {f.status === 'due' && feeAction?.(f)}</span>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-muted-foreground">No fees recorded.</p>}
        </Panel>

        <Panel title="Certificates">
          {data.certificates.length ? (
            <ul className="space-y-2">
              {data.certificates.map((c) => (
                <li key={c.id} className="flex items-center justify-between gap-3 text-sm">
                  <span>{c.courseTitle} <span className="text-muted-foreground">· {day(c.issuedAt)}</span></span>
                  <a href={`/verify/${c.id}`} className="font-semibold text-primary hover:underline">View</a>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-muted-foreground">Finish every lesson of a course to get its certificate.</p>}
        </Panel>
      </div>
    </div>
  );
}

// ------------------------------------------------------------ invoice

interface InvoiceData {
  order: { id: string; invoiceNo?: string; userName?: string; userEmail?: string; items: { title: string; price: number }[]; subtotal: number; discount: number; amount: number; status: string; gateway: string; method?: string; paidAt?: number; createdAt: number; note?: string };
  seller: { name: string; address: string; gstin: string };
  gst: { rate: number; taxable: number; tax: number };
}

export function InvoiceView({ orderId }: { orderId: string }) {
  const { data, error, isLoading } = useQuery({ queryKey: ['invoice', orderId], queryFn: () => rpc<InvoiceData>('invoice', { orderId }), retry: false });
  if (isLoading) return <p className="text-sm text-muted-foreground">Loading…</p>;
  if (error || !data) return <p role="alert" className="text-sm text-destructive">{error?.message || 'Invoice not found.'}</p>;
  const { order, seller, gst } = data;
  const paidHow = order.gateway === 'manual' ? `Manual payment (${order.method})` : order.gateway === 'razorpay' ? 'Online (Razorpay)' : order.gateway === 'test' ? 'Test payment' : 'Free';
  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-3 flex justify-end print:hidden">
        <Button variant="outline" onClick={() => window.print()}><Printer /> Print or save as PDF</Button>
      </div>
      <article className="print-sheet rounded-xl border border-border bg-white p-6 text-sm text-black sm:p-8">
        <header className="flex flex-wrap justify-between gap-4 border-b border-neutral-300 pb-4">
          <div>
            <h1 className="text-xl font-extrabold">{seller.name}</h1>
            {seller.address && <p className="whitespace-pre-wrap">{seller.address}</p>}
            {seller.gstin && <p>GSTIN: {seller.gstin}</p>}
          </div>
          <div className="text-right">
            <p className="text-lg font-bold">{seller.gstin ? 'Tax invoice' : 'Receipt'}</p>
            <p>{order.invoiceNo || order.id}</p>
            <p>{day(order.paidAt || order.createdAt)}</p>
            <p className="font-bold uppercase">{order.status === 'created' ? 'Unpaid' : order.status}</p>
          </div>
        </header>
        <p className="mt-4">Billed to: <strong>{order.userName}</strong> · {order.userEmail}</p>
        <table className="mt-4 w-full text-left">
          <thead><tr className="border-b border-neutral-300"><th className="py-2">Item</th><th className="py-2 text-right">Price</th></tr></thead>
          <tbody>
            {order.items.map((i) => (
              <tr key={i.title} className="border-b border-neutral-200"><td className="py-2">{i.title}</td><td className="py-2 text-right">{rupees(order.items.length === 1 ? order.subtotal : i.price)}</td></tr>
            ))}
          </tbody>
        </table>
        <dl className="ml-auto mt-4 w-64 space-y-1">
          {order.discount > 0 && <div className="flex justify-between"><dt>Discount</dt><dd>−{rupees(order.discount)}</dd></div>}
          {gst.rate > 0 && (
            <>
              <div className="flex justify-between"><dt>Taxable value</dt><dd>{rupees(gst.taxable)}</dd></div>
              <div className="flex justify-between"><dt>GST {gst.rate}% (included)</dt><dd>{rupees(gst.tax)}</dd></div>
            </>
          )}
          <div className="flex justify-between border-t border-neutral-300 pt-1 text-base font-bold"><dt>Total</dt><dd>{rupees(order.amount)}</dd></div>
        </dl>
        <p className="mt-4">Payment: {paidHow}{order.note ? ` · ${order.note}` : ''}</p>
      </article>
    </div>
  );
}
