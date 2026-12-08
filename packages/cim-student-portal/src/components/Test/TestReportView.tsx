import { Link } from 'react-router';
import { AlertTriangle, Award, Check, Clock, Target, Trophy, X } from 'lucide-react';
import { Badge, Button, Progress, cn } from 'cim-atoms';
import type { AttemptResultRow } from 'cim-atoms';
import { replaceLatexWithEquations } from '@/helpers/regexHelpers';
import YouTubePlayer from '@/components/Course/YouTubePlayer';
import { extractYoutubeId } from 'cim-atoms';
import { useState } from 'react';
import ReportQuestion from '@/components/Exam/ReportQuestion';
import type { TestReportData } from '@/lib/shop';

const fmtTime = (sec?: number) => {
  if (!sec && sec !== 0) return '–';
  return `${Math.floor(sec / 60)}m ${sec % 60}s`;
};

function Stat({ icon: Icon, label, value, note }: { icon: typeof Trophy; label: string; value: string; note?: string }) {
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <Icon className="mb-2 h-5 w-5 text-primary" />
      <p className="text-2xl font-extrabold">{value}</p>
      <p className="text-sm text-muted-foreground">{label}</p>
      {note && <p className="mt-0.5 text-xs text-muted-foreground">{note}</p>}
    </div>
  );
}

/** Text for an answer, using the option labels where there are options. */
function describe(row: AttemptResultRow, value: unknown): string {
  if (value === null || value === undefined || value === '') return 'Not answered';
  const options = row.options ?? [];
  const label = (id: unknown) => options.find((o) => o.id === id)?.value ?? String(id);
  const strip = (html: string) => html.replace(/<[^>]*>/g, '');
  if (Array.isArray(value)) return value.map((v) => strip(label(v))).join(', ');
  return strip(label(value));
}

function VideoSolution({ url }: { url: string }) {
  const [open, setOpen] = useState(false);
  const id = extractYoutubeId(url);
  if (!id) return null;
  return open ? (
    <YouTubePlayer videoId={id} watermark="CIM India" />
  ) : (
    <Button variant="outline" className="h-10" onClick={() => setOpen(true)}>Watch video solution</Button>
  );
}

/** Marks and time for each subject, when a paper has more than one */
function bySubject(rows: AttemptResultRow[]) {
  const out = new Map<string, { total: number; correct: number; marks: number; seconds: number }>();
  rows.forEach((r) => {
    if (!r.subject) return;
    const s = out.get(r.subject) ?? { total: 0, correct: 0, marks: 0, seconds: 0 };
    s.total += 1;
    s.correct += r.isCorrect ? 1 : 0;
    s.marks += r.marks;
    s.seconds += r.timeSec ?? 0;
    out.set(r.subject, s);
  });
  return out.size > 1 ? [...out] : [];
}

export default function TestReportView({ report }: { report: TestReportData }) {
  const a = report.attempt;
  const total = a.results?.length ?? 0;
  const accuracy = a.correct !== undefined && a.correct + (a.wrong ?? 0) > 0 ? Math.round((a.correct / (a.correct + (a.wrong ?? 0))) * 100) : 0;

  return (
    <div className="mx-auto w-full max-w-4xl py-6">
      <p className="text-sm text-muted-foreground">{a.seriesTitle}</p>
      <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">{a.testTitle}: your report</h1>

      {a.status === 'auto_submitted' && (
        <p role="status" className="mt-4 flex items-start gap-2 rounded-lg border border-gold/50 bg-gold/10 p-3 text-sm">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          This test was submitted automatically (time ran out or too many violations were recorded).
        </p>
      )}

      <div className="mt-6 rounded-2xl bg-primary p-6 text-primary-foreground sm:p-8">
        <p className="text-sm opacity-80">Your score</p>
        <p className="text-5xl font-extrabold">
          {a.score}
          <span className="text-2xl font-bold opacity-70"> / {a.maxScore}</span>
        </p>
        <p className="mt-2 text-sm opacity-90">
          {a.correct} right · {a.wrong} wrong · {a.skipped} skipped
        </p>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat icon={Trophy} label="Rank" value={`#${report.rank}`} note={`of ${report.totalStudents} student${report.totalStudents === 1 ? '' : 's'}`} />
        <Stat icon={Award} label="Percentile" value={report.percentile === null ? '–' : `${report.percentile}`} note={report.percentile === null ? 'needs more students' : 'above this share'} />
        <Stat icon={Target} label="Accuracy" value={`${accuracy}%`} note="right of attempted" />
        <Stat icon={Clock} label="Time taken" value={fmtTime(a.timeTakenSec)} />
      </div>

      <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
        <p className="rounded-lg border border-border bg-card p-3">
          Average score: <strong>{report.average}</strong>
        </p>
        <p className="rounded-lg border border-border bg-card p-3">
          Top score: <strong>{report.topper}</strong>
        </p>
      </div>

      {bySubject(a.results ?? []).length > 0 && (
        <section className="mt-8" aria-labelledby="by-subject">
          <h2 id="by-subject" className="mb-3 text-xl font-bold">Section-wise</h2>
          <ul className="grid gap-3 sm:grid-cols-2">
            {bySubject(a.results ?? []).map(([name, s]) => (
              <li key={name} className="rounded-lg border border-border bg-card p-4">
                <p className="font-semibold capitalize">{name}</p>
                <p className="text-sm text-muted-foreground">{s.correct}/{s.total} right · {s.marks} marks · {fmtTime(s.seconds)}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {report.chapters.length > 0 && (
        <section className="mt-8" aria-labelledby="by-chapter">
          <h2 id="by-chapter" className="mb-3 text-xl font-bold">
            Chapter-wise
          </h2>
          <ul className="space-y-3">
            {report.chapters.map((c) => (
              <li key={c.chapter} className="rounded-lg border border-border bg-card p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold">{c.name}</p>
                  <p className="text-sm text-muted-foreground">
                    {c.correct}/{c.total} right · {c.marks} marks
                  </p>
                </div>
                <Progress className="mt-2" value={c.total ? (c.correct / c.total) * 100 : 0} label={`${c.name} accuracy`} />
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-8" aria-labelledby="review">
        <h2 id="review" className="mb-3 text-xl font-bold">
          Review your answers ({total})
        </h2>
        <ol className="space-y-3">
          {a.results?.map((r, i) => (
            <li key={r.questionId}>
              <details className="group rounded-lg border border-border bg-card">
                <summary className="flex cursor-pointer list-none items-start gap-3 p-4 [&::-webkit-details-marker]:hidden">
                  <span
                    className={cn(
                      'mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-white',
                      r.isCorrect === true ? 'bg-success' : r.isCorrect === false ? 'bg-destructive' : 'bg-muted-foreground',
                    )}
                    aria-label={r.isCorrect === true ? 'Correct' : r.isCorrect === false ? 'Wrong' : 'Skipped'}
                  >
                    {r.isCorrect === true ? <Check className="h-3.5 w-3.5" /> : r.isCorrect === false ? <X className="h-3.5 w-3.5" /> : <span className="text-xs">–</span>}
                  </span>
                  <span className="min-w-0 flex-1 text-sm leading-relaxed">
                    <span className="mr-1 font-semibold">Q{i + 1}.</span>
                    <span dangerouslySetInnerHTML={{ __html: replaceLatexWithEquations(r.question ?? '') }} />
                  </span>
                  <Badge variant={r.marks > 0 ? 'success' : r.marks < 0 ? 'destructive' : 'secondary'}>{r.marks > 0 ? `+${r.marks}` : r.marks}</Badge>
                </summary>
                <div className="space-y-2 border-t border-border p-4 text-sm">
                  <p>
                    <span className="text-muted-foreground">Your answer: </span>
                    <strong>{describe(r, r.answer)}</strong>
                  </p>
                  <p>
                    <span className="text-muted-foreground">Correct answer: </span>
                    <strong className="text-success">{describe(r, r.correctAnswer)}</strong>
                  </p>
                  {r.timeSec != null && <p className="text-muted-foreground">Time on this question: {fmtTime(r.timeSec)}</p>}
                  {r.solution && (
                    <div className="rounded-md border border-success/30 bg-success/5 p-3">
                      <p className="mb-1 font-semibold">Solution</p>
                      <div dangerouslySetInnerHTML={{ __html: replaceLatexWithEquations(r.solution) }} />
                    </div>
                  )}
                  {r.solutionVideo && <VideoSolution url={r.solutionVideo} />}
                  {r.hint && (
                    <p className="rounded-md bg-muted/60 p-3">
                      <span className="font-semibold">Hint: </span>
                      <span dangerouslySetInnerHTML={{ __html: replaceLatexWithEquations(r.hint) }} />
                    </p>
                  )}
                  <ReportQuestion questionId={r.questionId} className="-ml-3" />
                </div>
              </details>
            </li>
          ))}
        </ol>
      </section>

      <div className="mt-8 flex flex-wrap gap-3">
        <Button asChild className="h-11 px-6 font-semibold">
          <Link to={`/test-series/${a.seriesId}`}>Back to the test series</Link>
        </Button>
        <Button asChild variant="outline" className="h-11 px-6">
          <Link to="/student/library">My library</Link>
        </Button>
      </div>
    </div>
  );
}
