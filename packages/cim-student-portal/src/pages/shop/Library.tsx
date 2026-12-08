import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { useQueries } from '@tanstack/react-query';
import { BookOpen, ClipboardList, Layers, ReceiptIndianRupee } from 'lucide-react';
import { Badge, Button, Progress, Skeleton, cn } from 'cim-atoms';
import { useAuthStore } from '@/store/auth';
import { percentComplete, useMyEnrollments } from '@/hooks/courses';
import { useMyAttempts, useMyOrders, useMySeriesAccess } from '@/hooks/shop';
import { getCourse, getProgress } from '@/lib/courses';

type Tab = 'all' | 'free' | 'paid' | 'course' | 'series' | 'bundle' | 'orders';

interface Entry {
  key: string;
  kind: 'course' | 'series' | 'bundle';
  title: string;
  href: string;
  free: boolean;
  courseId?: string;
  seriesId?: string;
  at: number;
  expiresAt?: number | null;
}

const TABS: { id: Tab; label: string }[] = [
  { id: 'all', label: 'Everything' },
  { id: 'free', label: 'Free' },
  { id: 'paid', label: 'Paid' },
  { id: 'course', label: 'Courses' },
  { id: 'bundle', label: 'Bundles' },
  { id: 'orders', label: 'Orders' },
];

const ICON = { course: BookOpen, series: ClipboardList, bundle: Layers } as const;
const LABEL = { course: 'Course', series: 'Test series', bundle: 'Bundle' } as const;
const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;
const date = (ms: number) => new Date(ms).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

/** Everything the student has joined or bought, in one place. */
export default function Library() {
  const user = useAuthStore((s) => s.user)!;
  const [tab, setTab] = useState<Tab>('all');
  const [now] = useState(() => Date.now());

  const courses = useMyEnrollments();
  const series = useMySeriesAccess();
  const orders = useMyOrders();
  const attempts = useMyAttempts();

  const enrollList = courses.data ?? [];
  const progresses = useQueries({
    queries: enrollList.map((e) => ({
      queryKey: ['progress', user.id, e.courseId],
      queryFn: () => getProgress(user.id, e.courseId),
    })),
  });
  const courseDocs = useQueries({
    queries: enrollList.map((e) => ({ queryKey: ['course', e.courseId], queryFn: () => getCourse(e.courseId) })),
  });

  const loading = courses.isLoading || series.isLoading || orders.isLoading;

  const entries: Entry[] = useMemo(() => {
    const out: Entry[] = [];
    enrollList.forEach((e) =>
      out.push({
        key: `c-${e.courseId}`,
        kind: 'course',
        title: e.courseTitle || 'Course',
        href: `/student/learn/${e.courseId}`,
        free: e.source === 'free',
        courseId: e.courseId,
        at: e.createdAt,
        expiresAt: e.expiresAt,
      }),
    );
    (series.data ?? []).forEach((a) =>
      out.push({
        key: `s-${a.seriesId}`,
        kind: 'series',
        title: a.seriesTitle || 'Test series',
        href: `/test-series/${a.seriesId}`,
        free: a.source === 'free',
        seriesId: a.seriesId,
        at: a.createdAt,
        expiresAt: a.expiresAt,
      }),
    );
    (orders.data ?? [])
      .filter((o) => o.status === 'paid')
      .forEach((o) =>
        o.items
          .filter((i) => i.kind === 'bundle')
          .forEach((i) =>
            out.push({ key: `b-${o.id}`, kind: 'bundle', title: i.title, href: `/bundles/${i.refId}`, free: o.amount === 0, at: o.paidAt ?? o.createdAt }),
          ),
      );
    return out.sort((a, b) => b.at - a.at);
  }, [enrollList, series.data, orders.data]);

  const shown = entries.filter((e) => {
    if (tab === 'all') return true;
    if (tab === 'free') return e.free;
    if (tab === 'paid') return !e.free;
    return e.kind === tab;
  });

  const testsTaken = (seriesId?: string) =>
    (attempts.data ?? []).filter((a) => a.seriesId === seriesId && a.status !== 'in_progress').length;

  return (
    <div className="py-6 sm:py-8">
      <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">My library</h1>
      <p className="mt-1 text-muted-foreground">Everything you have joined or bought: full courses, single modules and bundles.</p>

      <div className="mt-6 flex gap-2 overflow-x-auto" role="tablist" aria-label="Library">
        {TABS.map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={cn(
              'h-10 shrink-0 rounded-full border px-4 text-sm font-medium transition-colors',
              tab === t.id ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-background hover:bg-muted',
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="mt-6">
        {loading && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-40" />
            ))}
          </div>
        )}

        {tab === 'orders' ? (
          (orders.data ?? []).length === 0 ? (
            <div className="rounded-lg border border-dashed border-border p-12 text-center text-sm text-muted-foreground">No orders yet.</div>
          ) : (
            <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-card">
              {orders.data!.map((o) => (
                <li key={o.id} className="flex flex-wrap items-center gap-3 p-4">
                  <ReceiptIndianRupee className="h-5 w-5 text-primary" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{o.items.map((i) => i.title).join(' + ')}</p>
                    <p className="text-sm text-muted-foreground">
                      {date(o.createdAt)}
                      {o.couponCode ? ` · coupon ${o.couponCode}` : ''}
                    </p>
                  </div>
                  <p className="font-bold">{o.amount > 0 ? inr(o.amount) : 'Free'}</p>
                  <Badge variant={o.status === 'paid' ? 'success' : o.status === 'failed' ? 'destructive' : o.status === 'refunded' ? 'secondary' : 'warning'}>
                    {o.status === 'created' ? 'Pending' : o.status}
                  </Badge>
                  {o.amount > 0 && (o.status === 'paid' || o.status === 'refunded' || o.gateway === 'manual') && (
                    <Button asChild variant="outline" size="sm" className="h-9">
                      <Link to={`/student/invoice/${o.id}`}>Invoice</Link>
                    </Button>
                  )}
                  {(o.status === 'created' || o.status === 'failed') && o.gateway !== 'manual' && o.items[0]?.refId && (
                    <Button asChild size="sm" className="h-9">
                      <Link to={`/student/checkout/${o.items[0].kind}/${o.items[0].refId}`}>Try payment again</Link>
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )
        ) : (
          <>
            {!loading && shown.length === 0 && (
              <div className="rounded-lg border border-dashed border-border p-12 text-center">
                <p className="font-medium">{entries.length === 0 ? 'Your library is empty' : 'Nothing here yet'}</p>
                <p className="mt-1 text-sm text-muted-foreground">Join a course to get started.</p>
                <Button asChild className="mt-5 h-11 px-6">
                  <Link to="/explore?price=free">Browse free</Link>
                </Button>
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {shown.map((e) => {
                const Icon = ICON[e.kind];
                const idx = enrollList.findIndex((x) => x.courseId === e.courseId);
                const total = (courseDocs[idx]?.data as { lessonCount?: number } | null | undefined)?.lessonCount ?? 0;
                const pct = e.kind === 'course' ? percentComplete(progresses[idx]?.data?.completed, total) : undefined;
                return (
                  <article key={e.key} className="flex flex-col rounded-lg border border-border bg-card p-5 transition-shadow hover:shadow-md">
                    <div className="flex items-start justify-between gap-3">
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary">
                        <Icon className="h-5 w-5" />
                      </span>
                      <div className="flex flex-wrap justify-end gap-1.5">
                        <Badge variant="outline">{LABEL[e.kind]}</Badge>
                        <Badge variant={e.free ? 'success' : 'default'}>{e.free ? 'Free' : 'Paid'}</Badge>
                      </div>
                    </div>
                    <h3 className="mt-3 line-clamp-2 font-bold leading-snug">{e.title}</h3>
                    <p className="mt-1 text-xs text-muted-foreground">Added {date(e.at)}</p>
                    {e.expiresAt ? (
                      <p className={cn('mt-1 text-xs font-semibold', e.expiresAt < now ? 'text-destructive' : 'text-muted-foreground')}>
                        {e.expiresAt < now ? 'Access ended' : 'Access until'} {date(e.expiresAt)}
                        {e.expiresAt < now && <Link className="ml-2 underline" to={`/student/checkout/${e.kind}/${e.courseId || e.seriesId}`}>Renew</Link>}
                      </p>
                    ) : null}

                    {pct !== undefined && (
                      <div className="mt-3">
                        <div className="mb-1 flex justify-between text-xs text-muted-foreground">
                          <span>Progress</span>
                          <span>{pct}%</span>
                        </div>
                        <Progress value={pct} label={`${e.title} progress`} />
                      </div>
                    )}
                    {e.kind === 'series' && <p className="mt-3 text-sm text-muted-foreground">{testsTaken(e.seriesId)} {testsTaken(e.seriesId) === 1 ? 'test' : 'tests'} taken</p>}

                    <Button asChild className="mt-auto h-11 font-semibold">
                      <Link to={e.href} className="mt-4">
                        {e.kind === 'course' ? (pct ? 'Continue' : 'Start learning') : e.kind === 'series' ? 'Open tests' : 'View bundle'}
                      </Link>
                    </Button>
                  </article>
                );
              })}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
