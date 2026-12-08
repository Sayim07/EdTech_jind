import { useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { useQueryClient } from '@tanstack/react-query';
import { CalendarClock, Camera, CheckCircle2, ClipboardList, Lock, Maximize, ShieldCheck, Timer } from 'lucide-react';
import { toast } from 'sonner';
import { Badge, Button, CimLoader, Skeleton, percentOff } from 'cim-atoms';
import type { SeriesTest, TestAttempt } from 'cim-atoms';
import { useAuthStore } from '@/store/auth';
import { useMyAttempts, useSeries, useSeriesAccess, useSeriesTests } from '@/hooks/shop';
import { createOrder } from '@/lib/shop';
import Reviews from '@/components/Shop/Reviews';

const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;
const when = (ms: number) =>
  new Date(ms).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

type State =
  | { kind: 'locked' }
  | { kind: 'upcoming'; at: number }
  | { kind: 'closed' }
  | { kind: 'resume'; attempt: TestAttempt }
  | { kind: 'done'; attempt: TestAttempt }
  | { kind: 'start' };

/** Where this student stands with one test. */
function testState(test: SeriesTest, hasAccess: boolean, attempts: TestAttempt[], now: number): State {
  if (!hasAccess && !test.isFreePreview) return { kind: 'locked' };

  const running = attempts.find((a) => a.status === 'in_progress' && a.deadlineAt > now);
  if (running) return { kind: 'resume', attempt: running };

  const finished = attempts.filter((a) => a.status !== 'in_progress');
  const attemptsLeft = (test.attemptsAllowed || 1) - attempts.length;

  if (attemptsLeft <= 0 && finished.length > 0) {
    return { kind: 'done', attempt: finished.sort((a, b) => (b.score ?? 0) - (a.score ?? 0))[0] };
  }
  if (test.availableFrom && now < test.availableFrom) return { kind: 'upcoming', at: test.availableFrom };
  if (test.availableUntil && now > test.availableUntil) {
    return finished.length > 0 ? { kind: 'done', attempt: finished[0] } : { kind: 'closed' };
  }
  return { kind: 'start' };
}

export default function SeriesDetail() {
  const { seriesId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const qc = useQueryClient();
  const user = useAuthStore((s) => s.user);

  const series = useSeries(seriesId);
  const tests = useSeriesTests(seriesId);
  const access = useSeriesAccess(seriesId);
  const attempts = useMyAttempts();
  const [joining, setJoining] = useState(false);
  const [now] = useState(() => Date.now());

  if (series.isLoading) return <CimLoader fullPage />;
  const s = series.data;
  if (!s) {
    return (
      <div className="py-20 text-center">
        <h1 className="text-xl font-bold">Test series not found</h1>
        <Button asChild className="mt-5 h-11 px-6">
          <Link to="/test-series">Browse test series</Link>
        </Button>
      </div>
    );
  }

  const owned = !!access.data;
  const early = s.earlyPrice != null && (s.earlyUntil ?? 0) > now;
  const price = early ? s.earlyPrice! : s.price;
  const free = s.price === 0;
  const off = percentOff(price, s.mrp);

  const join = async () => {
    if (!user) return navigate('/login', { state: { from: location.pathname } });
    if (!free) return navigate(`/student/checkout/series/${s.id}`);
    setJoining(true);
    try {
      await createOrder('series', s.id);
      toast.success('You have joined this test series');
      qc.invalidateQueries({ queryKey: ['series-access'] });
      qc.invalidateQueries({ queryKey: ['series-access-all'] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message.replace(/^.*?: /, '') : 'Could not join');
    } finally {
      setJoining(false);
    }
  };

  const forTest = (id: string) => (attempts.data ?? []).filter((a) => a.testId === id);

  return (
    <div className="py-6 sm:py-8">
      <nav aria-label="Breadcrumb" className="mb-4 text-sm text-muted-foreground">
        <Link to="/test-series" className="hover:text-primary">
          Test series
        </Link>{' '}
        / <span className="text-foreground">{s.title}</span>
      </nav>

      <div className="grid gap-8 lg:grid-cols-[1fr_22rem] lg:items-start">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline">{s.category}</Badge>
            <Badge variant="secondary">
              <ClipboardList className="h-3 w-3" /> {s.testCount} tests
            </Badge>
            {s.proctored && (
              <Badge variant="secondary">
                <ShieldCheck className="h-3 w-3" /> Proctored
              </Badge>
            )}
          </div>
          <h1 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">{s.title}</h1>
          {s.subtitle && <p className="mt-2 text-lg text-muted-foreground">{s.subtitle}</p>}
          <p className="mt-4 whitespace-pre-wrap leading-relaxed text-muted-foreground">{s.description}</p>

          {s.proctored && (
            <section className="mt-6 rounded-lg border border-border bg-card p-5" aria-labelledby="proctor-info">
              <h2 id="proctor-info" className="flex items-center gap-2 font-bold">
                <ShieldCheck className="h-5 w-5 text-primary" /> How proctoring works
              </h2>
              <ul className="mt-3 grid gap-3 text-sm text-muted-foreground sm:grid-cols-3">
                <li className="flex gap-2">
                  <Camera className="mt-0.5 h-4 w-4 shrink-0 text-primary" /> A selfie before the test starts. Some tests also ask for a photo of your ID card.
                </li>
                <li className="flex gap-2">
                  <Maximize className="mt-0.5 h-4 w-4 shrink-0 text-primary" /> Full screen only. Switching tabs or leaving full screen is recorded.
                </li>
                <li className="flex gap-2">
                  <Timer className="mt-0.5 h-4 w-4 shrink-0 text-primary" /> Continuous proctoring, no video recording. After {s.maxViolations ?? 5} violations the test is submitted.
                </li>
              </ul>
              <p className="mt-3 text-xs text-muted-foreground">You need a device with a camera. Photos are used only to check the attempt and are deleted after a set period.</p>
            </section>
          )}

          <section className="mt-8" aria-labelledby="tests-heading">
            <h2 id="tests-heading" className="mb-3 text-xl font-bold">
              Tests
            </h2>
            {tests.isLoading && <Skeleton className="h-40 w-full" />}
            {tests.data && tests.data.length === 0 && <p className="text-sm text-muted-foreground">Tests are being added.</p>}

            <ul className="space-y-3">
              {tests.data?.map((t, i) => {
                const mine = forTest(t.id);
                const state = testState(t, owned, mine, now);
                const href = `/student/test/${s.id}/${t.id}`;
                return (
                  <li key={t.id} className="flex flex-wrap items-center gap-4 rounded-lg border border-border bg-card p-4">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-secondary text-lg font-extrabold text-primary">{i + 1}</span>
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-2 font-semibold">
                        {t.title}
                        {t.isFreePreview && <Badge variant="success">Free test</Badge>}
                      </p>
                      <p className="mt-0.5 text-sm text-muted-foreground">
                        {t.questionCount} questions · {t.durationMin} min · {t.totalMarks} marks · −{t.marksWrong} for a wrong answer
                      </p>
                      {(t.availableFrom || t.availableUntil) && (
                        <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                          <CalendarClock className="h-3.5 w-3.5" />
                          {t.availableFrom ? `Opens ${when(t.availableFrom)}` : ''}
                          {t.availableFrom && t.availableUntil ? ' · ' : ''}
                          {t.availableUntil ? `Closes ${when(t.availableUntil)}` : ''}
                        </p>
                      )}
                    </div>

                    {state.kind === 'locked' && (
                      <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
                        <Lock className="h-4 w-4" /> Join to unlock
                      </span>
                    )}
                    {state.kind === 'upcoming' && <Badge variant="warning">Opens {when(state.at)}</Badge>}
                    {state.kind === 'closed' && <Badge variant="secondary">Closed</Badge>}
                    {state.kind === 'start' && (
                      <Button asChild className="h-11 px-5 font-semibold">
                        <Link to={user ? href : '/login'} state={user ? undefined : { from: href }}>
                          Start test
                        </Link>
                      </Button>
                    )}
                    {state.kind === 'resume' && (
                      <Button asChild className="h-11 px-5 font-semibold">
                        <Link to={href}>Resume</Link>
                      </Button>
                    )}
                    {state.kind === 'done' && (
                      <div className="flex items-center gap-3">
                        <span className="flex items-center gap-1.5 text-sm font-semibold text-success">
                          <CheckCircle2 className="h-4 w-4" /> {state.attempt.score}/{state.attempt.maxScore}
                        </span>
                        <Button asChild variant="outline" className="h-10">
                          <Link to={`/student/test-report/${state.attempt.id}`}>Report</Link>
                        </Button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>

          <Reviews kind="series" refId={s.id} owned={owned} />
        </div>

        <aside className="rounded-lg border border-border bg-card p-5 lg:sticky lg:top-24">
          {owned ? (
            <p className="mb-4 font-semibold text-success">You have this test series</p>
          ) : (
            <div className="mb-4">
              {free ? (
                <p className="text-3xl font-extrabold text-success">Free</p>
              ) : (
                <p className="text-3xl font-extrabold">
                  {inr(price)} {s.mrp > price && <span className="text-base font-normal text-muted-foreground line-through">{inr(s.mrp)}</span>}
                </p>
              )}
              {off > 0 && <p className="text-sm font-semibold text-success">{off}% off</p>}
              {early && <p className="text-sm text-muted-foreground">Early-bird price until {new Date(s.earlyUntil!).toLocaleDateString('en-IN')}</p>}
              {s.validityDays ? <p className="text-sm text-muted-foreground">Access for {s.validityDays} days</p> : null}
            </div>
          )}

          {!owned && (
            <Button className="h-12 w-full text-base font-semibold" loading={joining} onClick={join}>
              {!user ? (free ? 'Log in to join free' : 'Log in to buy') : free ? 'Join for free' : 'Buy now'}
            </Button>
          )}
          {owned && (
            <Button asChild variant="outline" className="h-12 w-full text-base font-semibold">
              <Link to="/student/library">Open my library</Link>
            </Button>
          )}

          <ul className="mt-5 space-y-2.5 border-t border-border pt-4 text-sm text-muted-foreground">
            <li>Marks for each right answer and a deduction for wrong ones</li>
            <li>Score, rank and percentile after every test</li>
            <li>Chapter-wise report, hints and solutions</li>
          </ul>
        </aside>
      </div>
    </div>
  );
}
