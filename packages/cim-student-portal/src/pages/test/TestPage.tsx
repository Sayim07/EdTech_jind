import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarClock, Clock, ListChecks, MinusCircle, ShieldCheck } from 'lucide-react';
import { Button, CimLoader } from 'cim-atoms';
import Logo from '@/assets/logo.png';
import { useMyAttempts, useSeries, useSeriesAccess } from '@/hooks/shop';
import { getSeriesTest, startTest, type TestReportData, type TestSession } from '@/lib/shop';
import ProctorSetup, { type SetupResult } from '@/components/Test/ProctorSetup';
import TestRunner from '@/components/Test/TestRunner';
import TestReportView from '@/components/Test/TestReportView';
import { enterFullscreen, exitFullscreen } from '@/lib/fullscreen';

type Stage = 'intro' | 'setup' | 'running' | 'done';

const when = (ms: number) =>
  new Date(ms).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

function Frame({ children, wide }: { children: React.ReactNode; wide?: boolean }) {
  return (
    <div className="min-h-dvh bg-background text-foreground">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4">
          <img src={Logo} alt="Central Institute of Management" className="h-9 w-auto" />
          <Link to="/student/library" className="text-sm text-muted-foreground hover:text-primary">
            Exit
          </Link>
        </div>
      </header>
      <main className={wide ? 'px-4 sm:px-6' : 'mx-auto max-w-3xl px-4 py-8 sm:px-6'}>{children}</main>
    </div>
  );
}

export default function TestPage() {
  const { seriesId, testId } = useParams();
  const courseId = useSearchParams()[0].get('course') || undefined;
  const qc = useQueryClient();

  const series = useSeries(seriesId);
  const access = useSeriesAccess(seriesId);
  const attempts = useMyAttempts();
  const test = useQuery({
    queryKey: ['series-test', seriesId, testId],
    queryFn: () => getSeriesTest(seriesId!, testId!),
    enabled: !!seriesId && !!testId,
  });

  const [stage, setStage] = useState<Stage>('intro');
  const [session, setSession] = useState<TestSession | null>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [report, setReport] = useState<TestReportData | null>(null);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState('');
  const [now] = useState(() => Date.now());

  // Closing the tab mid-test is easy to do by accident
  useEffect(() => {
    if (stage !== 'running') return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [stage]);

  if (series.isLoading || test.isLoading || access.isLoading || attempts.isLoading) return <CimLoader fullPage />;

  const s = series.data;
  const t = test.data;
  if (!s || !t) {
    return (
      <Frame>
        <h1 className="text-xl font-bold">Test not found</h1>
        <Button asChild className="mt-4 h-11 px-6">
          <Link to="/explore">Browse test series</Link>
        </Button>
      </Frame>
    );
  }

  const owned = !!access.data;
  const mine = (attempts.data ?? []).filter((a) => a.testId === t.id);
  const resume = mine.some((a) => a.status === 'in_progress' && a.deadlineAt > now);
  const proctored = s.proctored;

  const notYet = t.availableFrom && now < t.availableFrom && !resume;
  const closed = t.availableUntil && now > t.availableUntil && !resume;
  const used = mine.length >= (t.attemptsAllowed || 1) && !resume;
  // A test inside a course is opened with ?course=...; the server checks the enrolment
  const locked = !owned && !t.isFreePreview && !courseId;

  const begin = async (setup?: SetupResult) => {
    setError('');
    setStarting(true);
    try {
      const sess = await startTest({
        seriesId: s.id,
        testId: t.id,
        courseId,
        selfiePath: setup?.selfiePath,
        idPath: setup?.idPath,
        devBypass: setup?.devBypass,
      });
      setSession(sess);
      setStream(setup?.stream ?? null);
      setStage('running');
    } catch (e) {
      const message = e instanceof Error ? e.message.replace(/^[A-Za-z/-]+: /, '') : 'Could not start the test.';
      setError(message);
      throw Object.assign(new Error(message), { cause: e });
    } finally {
      setStarting(false);
    }
  };

  if (stage === 'running' && session) {
    return (
      <div className="min-h-dvh bg-background text-foreground">
        <TestRunner
          session={session}
          stream={stream}
          onFinished={(r) => {
            setReport(r);
            setStage('done');
            qc.invalidateQueries({ queryKey: ['attempts'] });
          }}
        />
      </div>
    );
  }

  if (stage === 'done' && report) {
    return (
      <Frame>
        <TestReportView report={report} />
      </Frame>
    );
  }

  if (stage === 'setup') {
    return (
      <Frame>
        <ProctorSetup testId={t.id} resume={resume} requireId={!!t.requireId} onReady={(r) => begin(r)} onCancel={() => setStage('intro')} />
      </Frame>
    );
  }

  const blocked = locked ? 'locked' : notYet ? 'upcoming' : closed ? 'closed' : used ? 'used' : null;

  return (
    <Frame>
      <p className="text-sm text-muted-foreground">{s.title}</p>
      <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">{t.title}</h1>

      <ul className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { icon: ListChecks, label: 'Questions', value: String(t.questionCount) },
          { icon: Clock, label: 'Minutes', value: String(t.durationMin) },
          { icon: ShieldCheck, label: 'Total marks', value: String(t.totalMarks) },
          { icon: MinusCircle, label: 'Wrong answer', value: `−${t.marksWrong}` },
        ].map(({ icon: Icon, label, value }) => (
          <li key={label} className="rounded-xl border border-border bg-card p-4">
            <Icon className="mb-2 h-5 w-5 text-primary" />
            <p className="text-2xl font-extrabold">{value}</p>
            <p className="text-sm text-muted-foreground">{label}</p>
          </li>
        ))}
      </ul>

      <section className="mt-6 rounded-lg border border-border bg-card p-5">
        <h2 className="font-bold">Instructions</h2>
        <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm text-muted-foreground">
          <li>Each right answer gives +{t.marksCorrect}. Each wrong answer takes off {t.marksWrong}. Unanswered questions score 0.</li>
          <li>The timer runs on our server. Changing your device clock does nothing.</li>
          <li>Your answers are saved as you go. If your connection drops, reopen the test to continue with the real time left.</li>
          <li>You can take this test {t.attemptsAllowed} time{t.attemptsAllowed === 1 ? '' : 's'}.</li>
          {t.instructions && <li>{t.instructions}</li>}
        </ul>
        {(t.availableFrom || t.availableUntil) && (
          <p className="mt-3 flex items-center gap-1.5 text-sm">
            <CalendarClock className="h-4 w-4" />
            {t.availableFrom ? `Opens ${when(t.availableFrom)}` : ''}
            {t.availableFrom && t.availableUntil ? ' · ' : ''}
            {t.availableUntil ? `Closes ${when(t.availableUntil)}` : ''}
          </p>
        )}
      </section>

      {proctored && (
        <section className="mt-4 rounded-lg border border-primary/30 bg-primary/5 p-5">
          <h2 className="flex items-center gap-2 font-bold">
            <ShieldCheck className="h-5 w-5 text-primary" /> This test is proctored
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            You will take a selfie{t.requireId ? ' and a photo of your ID card' : ''}, then the test opens in full screen. Switching tabs or leaving full screen is recorded, and after {s.maxViolations ?? 5} violations the test is submitted. A teacher reviews each attempt.
          </p>
        </section>
      )}

      {error && (
        <p role="alert" className="mt-4 text-sm text-destructive">
          {error}
        </p>
      )}

      <div className="mt-6">
        {blocked === 'locked' && (
          <p className="text-sm">
            Join this test series to take this test.{' '}
            <Link to={`/test-series/${s.id}`} className="font-semibold text-primary underline">
              View the series
            </Link>
          </p>
        )}
        {blocked === 'upcoming' && <p className="text-sm font-medium">This test opens on {when(t.availableFrom!)}.</p>}
        {blocked === 'closed' && <p className="text-sm font-medium">The window for this test has closed.</p>}
        {blocked === 'used' && (
          <p className="text-sm">
            You have used all your attempts.{' '}
            {mine.find((a) => a.status !== 'in_progress') && (
              <Link to={`/student/test-report/${mine.find((a) => a.status !== 'in_progress')!.id}`} className="font-semibold text-primary underline">
                See your report
              </Link>
            )}
          </p>
        )}

        {!blocked && (
          <Button
            className="h-12 px-8 text-base font-semibold"
            loading={starting}
            onClick={() => {
              if (proctored) return setStage('setup');
              // Full screen must be asked for straight from the click
              void enterFullscreen();
              begin().catch(() => void exitFullscreen());
            }}
          >
            {resume ? 'Resume test' : proctored ? 'Continue to proctoring check' : 'Start test'}
          </Button>
        )}
      </div>
    </Frame>
  );
}
