import { useState } from 'react';
import { Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { CheckCircle2, Clock, ListChecks, MinusCircle, ShieldCheck } from 'lucide-react';
import { Badge, Button, Skeleton } from 'cim-atoms';
import { useMyAttempts, useSeries } from '@/hooks/shop';
import { getSeriesTest } from '@/lib/shop';

/** A timed MCQ test placed inside a course. It opens on the full-screen test page. */
export default function TestLesson({ courseId, seriesId, testId }: { courseId: string; seriesId: string; testId: string }) {
  const test = useQuery({ queryKey: ['series-test', seriesId, testId], queryFn: () => getSeriesTest(seriesId, testId) });
  const series = useSeries(seriesId);
  const attempts = useMyAttempts();
  const [now] = useState(() => Date.now());

  if (test.isLoading) return <Skeleton className="h-48 w-full" />;
  const t = test.data;
  if (!t) {
    return (
      <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
        This test is not available right now.
      </p>
    );
  }

  const mine = (attempts.data ?? []).filter((a) => a.testId === testId);
  const running = mine.find((a) => a.status === 'in_progress' && a.deadlineAt > now);
  const finished = mine.filter((a) => a.status !== 'in_progress').sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
  const left = (t.attemptsAllowed || 1) - mine.length;
  const href = `/student/test/${seriesId}/${testId}?course=${courseId}`;

  return (
    <section className="rounded-lg border border-border bg-card p-5 sm:p-6">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="secondary">MCQ test</Badge>
        {series.data?.proctored && (
          <Badge variant="secondary">
            <ShieldCheck className="h-3 w-3" /> Proctored
          </Badge>
        )}
      </div>
      <h2 className="mt-2 text-xl font-bold">{t.title}</h2>

      <ul className="mt-4 grid grid-cols-3 gap-3 text-center">
        {[
          { icon: ListChecks, v: t.questionCount, l: 'questions' },
          { icon: Clock, v: t.durationMin, l: 'minutes' },
          { icon: MinusCircle, v: `−${t.marksWrong}`, l: 'per wrong' },
        ].map(({ icon: Icon, v, l }) => (
          <li key={l} className="rounded-lg bg-muted/50 p-3">
            <Icon className="mx-auto mb-1 h-4 w-4 text-primary" />
            <p className="text-lg font-extrabold">{v}</p>
            <p className="text-xs text-muted-foreground">{l}</p>
          </li>
        ))}
      </ul>

      {finished[0] && (
        <p className="mt-4 flex items-center gap-2 text-sm font-semibold text-success">
          <CheckCircle2 className="h-4 w-4" /> Best score {finished[0].score}/{finished[0].maxScore}
        </p>
      )}

      <div className="mt-5 flex flex-wrap gap-3">
        {running && (
          <Button asChild className="h-11 px-6 font-semibold">
            <Link to={href}>Resume test</Link>
          </Button>
        )}
        {!running && left > 0 && (
          <Button asChild className="h-11 px-6 font-semibold">
            <Link to={href}>{finished.length ? 'Take it again' : 'Start test'}</Link>
          </Button>
        )}
        {finished[0] && (
          <Button asChild variant="outline" className="h-11">
            <Link to={`/student/test-report/${finished[0].id}`}>View report</Link>
          </Button>
        )}
      </div>
    </section>
  );
}
