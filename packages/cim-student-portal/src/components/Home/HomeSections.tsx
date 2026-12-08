import { useState } from 'react';
import { Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, BookOpen, ClipboardList, Layers, ListChecks, PlayCircle, ShieldCheck, TrendingUp } from 'lucide-react';
import { Button, Skeleton } from 'cim-atoms';
import { usePublishedCourses } from '@/hooks/courses';
import { useMyAttempts, usePublishedBundles, usePublishedSeries } from '@/hooks/shop';
import { useAuthStore } from '@/store/auth';
import { getDb } from '@/backend/db';
import { getChapterCounts } from '@/lib/questionEnvironment';
import type { Chapter } from '@/types/types';
import { ProductCard, bundleProduct, courseProduct, seriesProduct, type Product } from '@/components/Shop/ProductCard';
import { CountUp, Rail, Reveal } from './motion';

// ------------------------------------------------------------- stats

function useQuestionTotal() {
  return useQuery({
    queryKey: ['question-total'],
    queryFn: async () => {
      const { database, collection, getDocs } = await getDb();
      const snap = await getDocs(collection(database, 'chapters'));
      return snap.docs.reduce((sum, d) => {
        const c = getChapterCounts({ id: d.id, ...d.data() } as Chapter);
        return sum + c.easyQuestions + c.mediumQuestions + c.hardQuestions;
      }, 0);
    },
  });
}

/** Real numbers from the platform. Hidden while they are all zero. */
export function StatsStrip() {
  const questions = useQuestionTotal();
  const series = usePublishedSeries();
  const courses = usePublishedCourses();
  const bundles = usePublishedBundles();

  const items = [
    { icon: ListChecks, value: questions.data ?? 0, label: 'practice questions' },
    { icon: ClipboardList, value: series.data?.length ?? 0, label: 'test series' },
    { icon: BookOpen, value: courses.data?.length ?? 0, label: 'courses' },
    { icon: Layers, value: bundles.data?.length ?? 0, label: 'bundles' },
  ].filter((i) => i.value > 0);

  if (items.length < 2) return null;

  return (
    <Reveal>
      <ul className="grid grid-cols-2 gap-3 py-4 sm:grid-cols-4">
        {items.map(({ icon: Icon, value, label }) => (
          <li key={label} className="flex items-center gap-3 rounded-xl border border-border bg-card p-4">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary">
              <Icon className="h-5 w-5" />
            </span>
            <div>
              <CountUp value={value} className="block text-2xl font-extrabold leading-none" />
              <span className="text-sm text-muted-foreground">{label}</span>
            </div>
          </li>
        ))}
      </ul>
    </Reveal>
  );
}

// ------------------------------------------------------------- rails

function ProductRail({
  title,
  blurb,
  products,
  loading,
  seeAll,
  ownedKeys,
}: {
  title: string;
  blurb: string;
  products: Product[];
  loading: boolean;
  seeAll: string;
  ownedKeys: Set<string>;
}) {
  if (!loading && products.length === 0) return null;

  return (
    <Reveal>
      <section className="py-6 sm:py-8" aria-label={title}>
        <div className="mb-4 flex items-end justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold tracking-tight sm:text-2xl">{title}</h2>
            <p className="mt-0.5 text-sm text-muted-foreground">{blurb}</p>
          </div>
          <Button asChild variant="ghost" className="h-10 shrink-0 text-primary">
            <Link to={seeAll}>
              See all <ArrowRight />
            </Link>
          </Button>
        </div>

        {loading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-72" />
            ))}
          </div>
        ) : (
          <Rail label={title}>
            {products.map((p) => (
              <div key={`${p.kind}-${p.id}`} className="w-[78%] shrink-0 snap-start sm:w-[calc(50%-0.5rem)] lg:w-[calc(33.333%-0.7rem)]">
                <ProductCard product={p} owned={ownedKeys.has(`${p.kind}:${p.id}`)} className="h-full" />
              </div>
            ))}
          </Rail>
        )}
      </section>
    </Reveal>
  );
}

/** Free and paid test series, courses and bundles, each in its own scrolling row. */
export function ProductRails() {
  const courses = usePublishedCourses();
  const series = usePublishedSeries();
  const bundles = usePublishedBundles();

  const c = (courses.data ?? []).map(courseProduct);
  const s = (series.data ?? []).map(seriesProduct);
  const b = (bundles.data ?? []).map(bundleProduct);
  const loading = courses.isLoading || series.isLoading || bundles.isLoading;

  const none = new Set<string>();

  return (
    <>
      <ProductRail title="Free test series" blurb="Timed MCQ tests with rank and a full report. No payment needed." products={s.filter((p) => p.price === 0)} loading={loading} seeAll="/test-series?price=free" ownedKeys={none} />
      <ProductRail title="Free courses" blurb="Start learning today. Videos, notes and assignments." products={c.filter((p) => p.price === 0)} loading={loading} seeAll="/courses?price=free" ownedKeys={none} />
      <ProductRail title="Proctored test series" blurb="Exam-hall conditions with marking like the real paper." products={s.filter((p) => p.price > 0)} loading={loading} seeAll="/test-series?price=paid" ownedKeys={none} />
      <ProductRail title="Bundles that save money" blurb="A course and its test series together at one price." products={b} loading={loading} seeAll="/bundles" ownedKeys={none} />
      <ProductRail title="Paid courses" blurb="Full video courses with locked PDFs and graded assignments." products={c.filter((p) => p.price > 0)} loading={loading} seeAll="/courses?price=paid" ownedKeys={none} />
    </>
  );
}

// ------------------------------------------------------ continue banner

/** For a logged-in student: jump straight back into an unfinished test. */
export function ContinueBanner() {
  const user = useAuthStore((s) => s.user);
  const attempts = useMyAttempts();
  const [now] = useState(() => Date.now());
  if (!user) return null;

  const running = (attempts.data ?? []).find((a) => a.status === 'in_progress' && a.deadlineAt > now);
  if (!running) return null;

  return (
    <Reveal>
      <div role="status" className="mb-2 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gold/50 bg-gold/10 p-4">
        <div className="min-w-0">
          <p className="text-sm font-semibold">You have a test in progress</p>
          <p className="truncate text-sm text-muted-foreground">{running.testTitle} · the timer is still running</p>
        </div>
        <Button asChild className="h-11 px-6 font-semibold">
          <Link to={`/student/test/${running.seriesId}/${running.testId}`}>Resume test</Link>
        </Button>
      </div>
    </Reveal>
  );
}

// ---------------------------------------------------------- how it works

const steps = [
  { icon: PlayCircle, title: 'Learn', text: 'Watch video lessons, read locked PDF notes, and submit assignments for your teacher to grade.' },
  { icon: ShieldCheck, title: 'Test', text: 'Take timed MCQ tests in exam conditions. Marking, negative marks and the timer are checked on our server.' },
  { icon: TrendingUp, title: 'Improve', text: 'See your rank, percentile and chapter-wise report, then revise the questions you got wrong.' },
];

export function HowItWorks() {
  return (
    <section className="py-8 sm:py-12" aria-labelledby="how-heading">
      <Reveal>
        <h2 id="how-heading" className="text-xl font-bold tracking-tight sm:text-2xl">
          How CIM India works
        </h2>
      </Reveal>
      <ol className="mt-5 grid gap-4 md:grid-cols-3">
        {steps.map(({ icon: Icon, title, text }, i) => (
          <li key={title}>
            <Reveal delay={i * 120} className="h-full">
              <div className="relative h-full rounded-xl border border-border bg-card p-6">
                <span className="absolute right-5 top-4 text-5xl font-extrabold text-muted/70" aria-hidden="true">
                  {i + 1}
                </span>
                <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary text-primary-foreground">
                  <Icon className="h-6 w-6" />
                </span>
                <h3 className="mt-4 text-lg font-bold">{title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{text}</p>
              </div>
            </Reveal>
          </li>
        ))}
      </ol>
    </section>
  );
}
