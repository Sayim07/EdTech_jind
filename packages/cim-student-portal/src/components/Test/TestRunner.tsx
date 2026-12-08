import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, ChevronLeft, ChevronRight, Clock, Flag, LayoutGrid, ShieldCheck } from 'lucide-react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Input,
  cn,
} from 'cim-atoms';
import { AnswerStatus } from '@/types/exam';
import { replaceLatexWithEquations } from '@/helpers/regexHelpers';
import QuestionPalette from '@/components/Exam/QuestionPalette';
import {
  logViolation,
  registerSnapshot,
  saveAnswers,
  submitTest,
  uploadProctorPhoto,
  type ServedQuestion,
  type TestReportData,
  type TestSession,
} from '@/lib/shop';
import { useAuthStore } from '@/store/auth';
import { exitFullscreen } from '@/lib/fullscreen';
import { useExamLock } from '@/hooks/useExamLock';
import FullscreenGate from './FullscreenGate';
import ReportQuestion from '@/components/Exam/ReportQuestion';
import { captureFrame, useProctorGuards } from './useProctorGuards';

const pad = (n: number) => String(n).padStart(2, '0');
const clock = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(s / 3600);
  return `${h > 0 ? `${pad(h)}:` : ''}${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
};

const VIOLATION_TEXT: Record<string, string> = {
  tab_hidden: 'You switched to another tab',
  window_blur: 'You left the test window',
  left_fullscreen: 'You left full screen',
  app_backgrounded: 'You left the app',
  copy_paste: 'Copy and paste are not allowed',
};

type Answers = Record<string, unknown>;

function Choices({ q, value, onChange }: { q: ServedQuestion; value: unknown; onChange: (v: unknown) => void }) {
  const multi = q.type === 'MSQ';
  const chosen = new Set(multi ? ((value as string[]) ?? []) : value ? [String(value)] : []);

  return (
    <div className="grid gap-3" role={multi ? 'group' : 'radiogroup'} aria-label="Options">
      {multi && <p className="text-sm text-muted-foreground">Select all that apply.</p>}
      {q.options?.map((o) => {
        const on = chosen.has(o.id);
        return (
          <label
            key={o.id}
            className={cn(
              'flex min-h-14 cursor-pointer items-start gap-3 rounded-lg border bg-card p-4 transition-colors hover:bg-muted/60',
              on ? 'border-primary bg-primary/10 ring-1 ring-primary' : 'border-border',
            )}
          >
            <input
              type={multi ? 'checkbox' : 'radio'}
              name={q.id}
              className="mt-1 h-4 w-4 shrink-0"
              checked={on}
              onChange={() => {
                if (!multi) return onChange(o.id);
                const next = new Set(chosen);
                if (next.has(o.id)) next.delete(o.id);
                else next.add(o.id);
                onChange([...next]);
              }}
            />
            <span className="text-base leading-relaxed" dangerouslySetInnerHTML={{ __html: replaceLatexWithEquations(o.value) }} />
          </label>
        );
      })}
    </div>
  );
}

interface Props {
  session: TestSession;
  stream: MediaStream | null;
  onFinished: (report: TestReportData) => void;
}

export default function TestRunner({ session, stream, onFinished }: Props) {
  const user = useAuthStore((s) => s.user)!;
  const { attemptId, sessionToken, questions, proctored } = session;

  const [answers, setAnswers] = useState<Answers>(session.answers ?? {});
  const [marked, setMarked] = useState<Set<string>>(new Set());
  const [index, setIndex] = useState(0);
  const [confirm, setConfirm] = useState(false);
  const [palette, setPalette] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [violations, setViolations] = useState(session.violations);
  const [warning, setWarning] = useState('');
  const [replaced, setReplaced] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [saveState, setSaveState] = useState<'saved' | 'saving' | 'offline'>('saved');
  const [isDone, setIsDone] = useState(false);

  // Held on the paper until it is handed in (or taken over by another device)
  const lock = useExamLock(!replaced);

  // Server time, so changing the computer's clock does nothing
  const [offset] = useState(() => session.serverNow - Date.now());
  const remaining = session.deadlineAt - (now + offset);

  const videoRef = useRef<HTMLVideoElement>(null);
  const finished = useRef(false);
  const answersRef = useRef(answers);
  useEffect(() => {
    answersRef.current = answers;
  });

  // Seconds on each question, counted only while the paper is on screen
  const timings = useRef<Record<string, number>>({ ...session.timings });
  const shown = questions[index]?.id;
  useEffect(() => {
    if (!shown) return;
    const t = window.setInterval(() => {
      if (!document.hidden) timings.current[shown] = (timings.current[shown] ?? 0) + 1;
    }, 1000);
    return () => window.clearInterval(t);
  }, [shown]);

  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(t);
  }, []);

  // Live camera for snapshots
  useEffect(() => {
    if (stream && videoRef.current) {
      videoRef.current.srcObject = stream;
      void videoRef.current.play().catch(() => {});
    }
  }, [stream]);

  const finish = useCallback(
    async (report?: TestReportData) => {
      if (finished.current) return;
      finished.current = true;
      setIsDone(true);
      void exitFullscreen();
      stream?.getTracks().forEach((t) => t.stop());
      if (report) return onFinished(report);
      try {
        onFinished(await submitTest(attemptId, sessionToken, answersRef.current, timings.current));
      } catch (e) {
        finished.current = false;
        setSubmitting(false);
        if (String(e).includes('session-replaced')) setReplaced(true);
      }
    },
    [attemptId, sessionToken, onFinished, stream],
  );

  const submit = useCallback(async () => {
    setConfirm(false);
    setSubmitting(true);
    await finish();
  }, [finish]);

  // Time is up
  useEffect(() => {
    if (remaining <= 0 && !finished.current && !submitting) {
      setSubmitting(true);
      void finish();
    }
  }, [remaining, finish, submitting]);

  // Autosave
  useEffect(() => {
    if (finished.current) return;
    setSaveState('saving');
    const t = window.setTimeout(async () => {
      try {
        const r = await saveAnswers(attemptId, sessionToken, answers, timings.current);
        setSaveState('saved');
        if (r.closed && !finished.current) void finish();
      } catch (e) {
        if (String(e).includes('session-replaced')) setReplaced(true);
        else setSaveState('offline');
      }
    }, 1200);
    return () => window.clearTimeout(t);
  }, [answers, attemptId, sessionToken, finish]);

  // Proctoring: violations
  const onViolation = useCallback(
    async (type: string) => {
      if (finished.current) return;
      setWarning(VIOLATION_TEXT[type] ?? 'That action is not allowed during the test');
      try {
        const r = await logViolation(attemptId, sessionToken, type);
        setViolations(r.count);
        if (r.autoSubmitted && r.report) void finish(r.report);
      } catch (e) {
        if (String(e).includes('session-replaced')) setReplaced(true);
      }
    },
    [attemptId, sessionToken, finish],
  );
  useProctorGuards({ enabled: proctored, onViolation });

  // Proctoring: at most 10 photos an hour. One just after the start, then one at a random
  // moment inside each following six-minute stretch.
  useEffect(() => {
    if (!proctored || !stream) return;
    let timer: number;
    const SLOT = 6 * 60_000;
    const opened = Date.now();
    const snap = async () => {
      const blob = await captureFrame(videoRef.current);
      if (blob) {
        try {
          const path = await uploadProctorPhoto(`proctoring/${user.id}/${attemptId}/snap-${Date.now()}.jpg`, blob);
          await registerSnapshot(attemptId, sessionToken, path);
        } catch {
          /* a missed photo must never break the test */
        }
      }
    };
    const schedule = (slot: number) => {
      const at = slot === 0 ? 4_000 : (slot - 1) * SLOT + 60_000 + Math.random() * (SLOT - 60_000);
      timer = window.setTimeout(async () => {
        await snap();
        schedule(slot + 1);
      }, Math.max(1_000, opened + at - Date.now()));
    };
    schedule(0);
    return () => window.clearTimeout(timer);
  }, [proctored, stream, attemptId, sessionToken, user.id]);

  const q = questions[index];

  // Papers with more than one subject get a button for each, so they can be answered section by section
  const sections = useMemo(() => {
    const first = new Map<string, number>();
    questions.forEach((x, i) => {
      const name = x.subject || '';
      if (name && !first.has(name)) first.set(name, i);
    });
    return first.size > 1 ? [...first] : [];
  }, [questions]);

  const status = useMemo(() => {
    const out: Record<string, AnswerStatus> = {};
    questions.forEach((x) => {
      const a = answers[x.id];
      const has = Array.isArray(a) ? a.length > 0 : a !== undefined && a !== null && a !== '';
      out[x.id] = marked.has(x.id) ? AnswerStatus.Marked : has ? AnswerStatus.Answered : AnswerStatus.UnAnswered;
    });
    return out;
  }, [questions, answers, marked]);

  const answered = Object.values(status).filter((s) => s !== AnswerStatus.UnAnswered).length;
  const toggleMark = (id: string) =>
    setMarked((m) => {
      const next = new Set(m);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const set = (v: unknown) => setAnswers((a) => ({ ...a, [q.id]: v }));
  const clear = () =>
    setAnswers((a) => {
      const next = { ...a };
      delete next[q.id];
      return next;
    });

  const low = remaining < 5 * 60_000;
  const left = session.maxViolations - violations;

  if (replaced) {
    return (
      <div className="mx-auto max-w-md py-20 text-center">
        <AlertTriangle className="mx-auto h-10 w-10 text-destructive" />
        <h1 className="mt-4 text-xl font-bold">This test was opened somewhere else</h1>
        <p className="mt-2 text-muted-foreground">Only one window can take a test at a time. Close this one and continue in the newer window.</p>
      </div>
    );
  }

  return (
    <div className="pb-24 lg:pb-8">
      {/* Always-visible bar */}
      <div className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="min-w-0">
            <h1 className="truncate font-bold">{session.title}</h1>
            <p className="truncate text-xs text-muted-foreground">
              {session.seriesTitle} · Question {index + 1} of {questions.length}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {proctored && (
              <span className="hidden items-center gap-1.5 rounded-md bg-success/15 px-2.5 py-1.5 text-xs font-semibold text-success sm:flex" role="status">
                <span className="h-2 w-2 animate-pulse rounded-full bg-success" aria-hidden="true" />
                <ShieldCheck className="h-3.5 w-3.5" /> Proctoring in progress
              </span>
            )}
            <div
              role="timer"
              aria-label="Time remaining"
              className={cn(
                'inline-flex h-10 items-center gap-2 rounded-md border px-3 font-mono text-lg font-bold tabular-nums',
                low ? 'border-destructive bg-destructive/10 text-destructive' : 'border-border bg-card',
              )}
            >
              <Clock className="h-4 w-4" aria-hidden="true" /> {clock(remaining)}
            </div>
            <Button variant="outline" className="h-10 px-3 lg:hidden" aria-label="Open question list" onClick={() => setPalette(true)}>
              <LayoutGrid />
            </Button>
          </div>
        </div>

        {proctored && (
          <div className="border-t border-border bg-card/60">
            <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-4 gap-y-1 px-4 py-1.5 text-xs text-muted-foreground sm:px-6">
              <span className={cn(violations > 0 && 'font-semibold text-destructive')}>
                Violations: {violations} of {session.maxViolations}
              </span>
              <span>{saveState === 'saved' ? 'All answers saved' : saveState === 'saving' ? 'Saving…' : 'Offline. Answers will save when you are back online.'}</span>
            </div>
          </div>
        )}
      </div>

      {/* Always in view, so the student knows the camera is on them */}
      {proctored && stream && !isDone && (
        <div className="fixed bottom-24 right-3 z-30 w-28 overflow-hidden rounded-lg border-2 border-destructive bg-black shadow-lg sm:w-40 lg:bottom-4 lg:right-4">
          <video ref={videoRef} muted playsInline className="aspect-[4/3] w-full -scale-x-100 object-cover" aria-label="Your camera" />
          <p className="flex items-center justify-center gap-1.5 bg-destructive px-1 py-1 text-[11px] font-bold uppercase tracking-wide text-white">
            <span className="h-2 w-2 animate-pulse rounded-full bg-white" aria-hidden="true" /> Proctoring on
          </p>
          <p className="hidden bg-black px-2 py-1 text-center text-[10px] leading-tight text-white/80 sm:block">
            Stay in view. Proctoring continues until you submit.
          </p>
        </div>
      )}

      {warning && proctored && (
        <div role="alert" className="mx-auto mt-4 flex max-w-7xl items-start gap-3 rounded-lg border border-destructive/40 bg-destructive/10 p-4 text-sm px-4 sm:mx-6 lg:mx-auto">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-destructive" />
          <p className="flex-1">
            <strong>{warning}.</strong> This was recorded. {left > 0 ? `${left} more and the test is submitted automatically.` : 'The test is being submitted.'}
          </p>
          <button className="text-xs underline" onClick={() => setWarning('')}>
            Dismiss
          </button>
        </div>
      )}

      <div className="mx-auto mt-5 grid max-w-7xl gap-6 px-4 sm:px-6 lg:grid-cols-[1fr_18rem] lg:gap-8">
        <main className="min-w-0 max-w-3xl select-none" style={{ WebkitUserSelect: 'none' }}>
          {sections.length > 0 && (
            <div className="mb-4 flex gap-2 overflow-x-auto" role="tablist" aria-label="Sections">
              {sections.map(([name, at]) => (
                <button key={name} type="button" role="tab" aria-selected={q?.subject === name} onClick={() => setIndex(at)} className={cn('h-10 shrink-0 rounded-full border px-4 text-sm font-medium capitalize', q?.subject === name ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card')}>
                  {name}
                </button>
              ))}
            </div>
          )}
          {q && (
            <>
              <div className="mb-5 text-lg leading-relaxed" dangerouslySetInnerHTML={{ __html: replaceLatexWithEquations(q.question) }} />

              {(q.type === 'MCQ' || q.type === 'MSQ') && <Choices q={q} value={answers[q.id]} onChange={set} />}
              {q.type === 'Numerical' && (
                <div className="max-w-xs">
                  <label htmlFor="num" className="mb-1.5 block text-sm font-medium">
                    Your answer{q.decimalPrecision ? ` (${q.decimalPrecision} decimal places)` : ''}
                  </label>
                  <Input id="num" inputMode="decimal" className="h-12 text-lg" value={String(answers[q.id] ?? '')} onChange={(e) => set(e.target.value)} autoComplete="off" />
                </div>
              )}
              {q.type === 'Text' && (
                <div className="max-w-md">
                  <label htmlFor="txt" className="mb-1.5 block text-sm font-medium">
                    Your answer
                  </label>
                  <Input id="txt" className="h-12 text-lg" value={String(answers[q.id] ?? '')} onChange={(e) => set(e.target.value)} autoComplete="off" />
                </div>
              )}

              <ReportQuestion key={q.id} questionId={q.id} className="mt-4 -ml-3" />

              <div className="mt-4 hidden gap-2 lg:flex">
                <Button variant="outline" className="h-11" disabled={index === 0} onClick={() => setIndex(index - 1)}>
                  <ChevronLeft /> Previous
                </Button>
                <Button
                  variant="outline"
                  className={cn('h-11', marked.has(q.id) && 'border-gold bg-gold/20')}
                  aria-pressed={marked.has(q.id)}
                  onClick={() => toggleMark(q.id)}
                >
                  <Flag /> {marked.has(q.id) ? 'Unmark' : 'Mark for review'}
                </Button>
                <Button variant="ghost" className="h-11" onClick={clear}>
                  Clear answer
                </Button>
                <div className="flex-1" />
                {index < questions.length - 1 ? (
                  <Button className="h-11 px-5 font-semibold" onClick={() => setIndex(index + 1)}>
                    Next <ChevronRight />
                  </Button>
                ) : (
                  <Button className="h-11 px-6 font-semibold" onClick={() => setConfirm(true)}>
                    Submit test
                  </Button>
                )}
              </div>
            </>
          )}
        </main>

        <aside aria-label="Question list" className="sticky top-32 hidden h-fit rounded-lg border border-border bg-card p-5 lg:block">
          <h2 className="mb-3 font-semibold">Questions</h2>
          <QuestionPalette examState={status} currentQuestion={index} onSelect={setIndex} />
          <Button className="mt-5 h-11 w-full font-semibold" onClick={() => setConfirm(true)}>
            Submit test
          </Button>
        </aside>
      </div>

      {/* Bottom bar on phones and tablets */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card pb-safe lg:hidden">
        <div className="mx-auto flex max-w-3xl items-center gap-2 px-4 py-3">
          <Button variant="outline" className="h-12 px-3" aria-label="Previous question" disabled={index === 0} onClick={() => setIndex(index - 1)}>
            <ChevronLeft />
          </Button>
          <Button
            variant="outline"
            className={cn('h-12 px-4', marked.has(q?.id) && 'border-gold bg-gold/20')}
            onClick={() => q && toggleMark(q.id)}
          >
            <Flag /> {q && marked.has(q.id) ? 'Marked' : 'Mark'}
          </Button>
          <div className="flex-1" />
          {index < questions.length - 1 ? (
            <Button className="h-12 px-5 font-semibold" onClick={() => setIndex(index + 1)}>
              Next <ChevronRight />
            </Button>
          ) : (
            <Button className="h-12 px-5 font-semibold" onClick={() => setConfirm(true)}>
              Submit
            </Button>
          )}
        </div>
      </div>

      {lock.outside && !isDone && <FullscreenGate onReturn={lock.goFullscreen} />}

      <Dialog open={palette} onOpenChange={setPalette}>
        <DialogContent className="p-6 sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Questions</DialogTitle>
            <DialogDescription>
              {answered} of {questions.length} answered
            </DialogDescription>
          </DialogHeader>
          <QuestionPalette
            examState={status}
            currentQuestion={index}
            onSelect={(i) => {
              setIndex(i);
              setPalette(false);
            }}
          />
          <Button className="mt-2 h-11 w-full font-semibold" onClick={() => { setPalette(false); setConfirm(true); }}>
            Submit test
          </Button>
        </DialogContent>
      </Dialog>

      <AlertDialog open={confirm} onOpenChange={setConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Submit your test?</AlertDialogTitle>
            <AlertDialogDescription>
              You answered {answered} of {questions.length} questions. {questions.length - answered > 0 ? `${questions.length - answered} unanswered ${questions.length - answered === 1 ? 'question scores' : 'questions score'} zero. ` : ''}
              You cannot change answers after submitting.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep working</AlertDialogCancel>
            <AlertDialogAction onClick={submit}>Submit test</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {submitting && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-background/90" role="status">
          <p className="text-lg font-semibold">Submitting your test…</p>
        </div>
      )}
    </div>
  );
}
