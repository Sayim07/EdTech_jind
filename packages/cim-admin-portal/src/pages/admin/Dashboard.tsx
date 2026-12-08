import { Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { BookOpen, ClipboardCheck, IndianRupee, Layers, Plus, Users } from 'lucide-react';
import { Badge, Button, Skeleton, cn, LESSON_TYPE_LABEL } from 'cim-atoms';
import type { LessonType } from 'cim-atoms';
import { useAuthStore } from '@/store/auth';
import { getDashboardStats } from '@/lib/lms';
import { Card, EmptyState, formatDate } from '@/components/ui/kit';
import { panelPath } from '@/lib/panel';

function StatCard({
  tone,
  icon,
  value,
  label,
  note,
  loading,
}: {
  tone: 'primary' | 'info' | 'gold' | 'success';
  icon: React.ReactNode;
  value: string;
  label: string;
  note: string;
  loading: boolean;
}) {
  const tones = {
    primary: 'bg-primary text-primary-foreground',
    info: 'bg-primary/10',
    gold: 'bg-gold/20',
    success: 'bg-success/15',
  } as const;

  return (
    <div className={cn('rounded-2xl p-5 sm:p-6', tones[tone])}>
      <div className="flex items-start justify-between">
        {loading ? (
          <Skeleton className="h-10 w-20 bg-black/10" />
        ) : (
          <p className="text-4xl font-extrabold">{value}</p>
        )}
        <span
          className={cn(
            'flex h-11 w-11 items-center justify-center rounded-full',
            tone === 'primary' ? 'bg-white/20' : 'bg-card',
          )}
        >
          {icon}
        </span>
      </div>
      <p className="mt-3 font-medium">{label}</p>
      <p className={cn('mt-1 text-xs', tone === 'primary' ? 'opacity-80' : 'text-muted-foreground')}>{note}</p>
    </div>
  );
}

function EnrollmentChart({ data }: { data: { label: string; count: number }[] }) {
  const max = Math.max(1, ...data.map((d) => d.count));
  return (
    <div>
      <div className="flex h-48 items-end gap-2 sm:gap-3" role="img" aria-label="Enrollments per month for the last 12 months">
        {data.map((d, i) => (
          <div key={`${d.label}-${i}`} className="flex flex-1 flex-col items-center justify-end gap-1">
            <span className="text-[10px] font-medium text-muted-foreground">{d.count > 0 ? d.count : ''}</span>
            <div
              className={cn('w-full rounded-t-md', d.count > 0 ? 'bg-primary' : 'bg-muted')}
              style={{ height: `${Math.max(4, (d.count / max) * 100)}%` }}
            />
          </div>
        ))}
      </div>
      <div className="mt-2 flex gap-2 sm:gap-3">
        {data.map((d, i) => (
          <span key={`${d.label}-l-${i}`} className="flex-1 text-center text-[10px] text-muted-foreground sm:text-xs">
            {d.label}
          </span>
        ))}
      </div>
    </div>
  );
}

const DONUT_COLORS: Record<LessonType, string> = {
  video: 'var(--primary)',
  audio: 'var(--brand)',
  slides: 'oklch(0.65 0.12 220)',
  image: 'oklch(0.7 0.13 50)',
  pdf: 'var(--gold)',
  assignment: 'var(--success)',
  note: 'var(--muted-foreground)',
  test: 'oklch(0.55 0.15 300)',
};

function ContentDonut({ counts, total }: { counts: Record<LessonType, number>; total: number }) {
  const r = 52;
  const c = 2 * Math.PI * r;
  let offset = 0;

  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row lg:flex-col xl:flex-row">
      <svg viewBox="0 0 140 140" className="h-40 w-40 shrink-0 -rotate-90" role="img" aria-label={`${total} lessons by type`}>
        <circle cx="70" cy="70" r={r} fill="none" stroke="var(--muted)" strokeWidth="16" />
        {total > 0 &&
          (Object.keys(counts) as LessonType[]).map((t) => {
            const len = (counts[t] / total) * c;
            const el = (
              <circle
                key={t}
                cx="70"
                cy="70"
                r={r}
                fill="none"
                stroke={DONUT_COLORS[t]}
                strokeWidth="16"
                strokeDasharray={`${len} ${c - len}`}
                strokeDashoffset={-offset}
              />
            );
            offset += len;
            return el;
          })}
        <g className="rotate-90 origin-center">
          <text x="70" y="68" textAnchor="middle" className="fill-foreground text-[28px] font-extrabold">
            {total}
          </text>
          <text x="70" y="86" textAnchor="middle" className="fill-muted-foreground text-[10px]">
            lessons
          </text>
        </g>
      </svg>

      <ul className="space-y-2 text-sm">
        {(Object.keys(counts) as LessonType[]).map((t) => (
          <li key={t} className="flex items-center gap-2">
            <span className="h-3 w-3 rounded-sm" style={{ background: DONUT_COLORS[t] }} />
            <span className="text-muted-foreground">{LESSON_TYPE_LABEL[t]}</span>
            <span className="ml-auto pl-6 font-semibold">{counts[t]}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function Dashboard() {
  const { user } = useAuthStore();
  const { data, isLoading, isError } = useQuery({
    queryKey: ['admin', 'dashboard'],
    queryFn: getDashboardStats,
  });

  const first = (user?.name || user?.email || 'there').split(/[\s@]/)[0];

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Welcome back, {first}</h2>
          <p className="mt-1 text-sm text-muted-foreground">Here is how Central Institute of Management is doing today.</p>
        </div>
        <Button asChild className="h-12 rounded-full px-6 font-semibold">
          <Link to={panelPath('/courses/new')}>
            <Plus /> Create course
          </Link>
        </Button>
      </div>

      {isError && (
        <p role="alert" className="mb-4 text-sm text-destructive">
          Could not load the dashboard numbers.
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          tone="primary"
          icon={<IndianRupee className="h-5 w-5" />}
          value={`₹${(data?.revenue ?? 0).toLocaleString('en-IN')}`}
          label="Revenue collected"
          note={`${data?.paidOrders ?? 0} completed orders · ${data?.seriesLive ?? 0} test series live`}
          loading={isLoading}
        />
        <StatCard
          tone="info"
          icon={<Users className="h-5 w-5 text-primary" />}
          value={String(data?.students ?? 0)}
          label="Registered students"
          note={`${data?.studentsLast30 ?? 0} joined in the last 30 days`}
          loading={isLoading}
        />
        <StatCard
          tone="gold"
          icon={<BookOpen className="h-5 w-5 text-gold-foreground" />}
          value={String(data?.coursesLive ?? 0)}
          label="Courses live"
          note={`${data?.coursesTotal ?? 0} in total, ${data?.coursesHidden ?? 0} hidden`}
          loading={isLoading}
        />
        <StatCard
          tone="success"
          icon={<Layers className="h-5 w-5 text-success" />}
          value={String(data?.enrollments ?? 0)}
          label="Enrollments"
          note={`${data?.enrollmentsLast7 ?? 0} in the last 7 days`}
          loading={isLoading}
        />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <div className="mb-5 flex items-center justify-between">
            <h3 className="text-lg font-bold">Enrollments</h3>
            <span className="text-xs text-muted-foreground">Last 12 months</span>
          </div>
          {isLoading ? <Skeleton className="h-52 w-full" /> : <EnrollmentChart data={data?.monthly ?? []} />}
        </Card>

        <Card>
          <h3 className="mb-5 text-lg font-bold">Course content</h3>
          {isLoading ? (
            <Skeleton className="h-40 w-full" />
          ) : (data?.totalLessons ?? 0) === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">
              Add lessons to a course to see the mix.
            </p>
          ) : (
            <ContentDonut counts={data!.typeCounts} total={data!.totalLessons} />
          )}
        </Card>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-lg font-bold">Assignments to grade</h3>
            <Badge variant={data?.toGrade ? 'warning' : 'secondary'}>{data?.toGrade ?? 0} waiting</Badge>
          </div>
          {data && data.pendingSubmissions.length === 0 ? (
            <EmptyState icon={<ClipboardCheck className="h-8 w-8" />} title="Nothing to grade" text="New uploads from students appear here." />
          ) : (
            <ul className="divide-y divide-border">
              {data?.pendingSubmissions.map((s) => (
                <li key={s.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{s.lessonTitle || 'Assignment'}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {s.userName || s.userEmail} · {formatDate(s.submittedAt)}
                    </p>
                  </div>
                  <Button asChild variant="outline" size="sm">
                    <Link to={panelPath('/submissions')}>Review</Link>
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <h3 className="mb-4 text-lg font-bold">Recent enrollments</h3>
          {data && data.recentEnrollments.length === 0 ? (
            <EmptyState icon={<Users className="h-8 w-8" />} title="No enrollments yet" text="Students appear here once they join a course." />
          ) : (
            <ul className="divide-y divide-border">
              {data?.recentEnrollments.map((e) => (
                <li key={e.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{e.userName || e.userEmail || e.userId}</p>
                    <p className="truncate text-xs text-muted-foreground">{e.courseTitle}</p>
                  </div>
                  <span className="shrink-0 text-xs text-muted-foreground">{formatDate(e.createdAt)}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
