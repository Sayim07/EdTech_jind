import { useState } from 'react';
import SecurePdfViewer from '@/components/Course/SecurePdfViewer';
import { Link, useParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { FileText, Trophy } from 'lucide-react';
import { toast } from 'sonner';
import { Button, CimLoader, cn } from 'cim-atoms';
import { ChatScreen } from 'cim-atoms/connected/chat';
import { InvoiceView, StudentReport, Timetable } from 'cim-atoms/connected/school';
import { collection, db, getDocs, query, rpc, where } from 'cim-cloud';
import { useAuthStore } from '@/store/auth';

const Title = ({ children, text }: { children: string; text?: string }) => (
  <div className="mb-5 print:hidden">
    <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">{children}</h1>
    {text && <p className="mt-1 text-muted-foreground">{text}</p>}
  </div>
);

export function Chat() {
  const me = useAuthStore((s) => s.user)!;
  return (
    <div className="py-6">
      <Title>Chat</Title>
      <ChatScreen meId={me.id} />
    </div>
  );
}

export function Classes() {
  return (
    <div className="mx-auto max-w-3xl py-6">
      <Title text="Your live classes and their recordings.">Classes</Title>
      <Timetable />
    </div>
  );
}

function Leaderboard() {
  const { data } = useQuery({ queryKey: ['leaderboard'], queryFn: () => rpc<{ rows: { name: string; points: number; tests: number; me: boolean }[] }>('leaderboard') });
  if (!data?.rows.length) return null;
  return (
    <section className="mt-4 rounded-xl border border-border bg-card p-4 sm:p-5">
      <h3 className="mb-3 flex items-center gap-2 font-bold"><Trophy className="h-5 w-5 text-amber-500" /> Leaderboard, last 30 days</h3>
      <ol className="divide-y divide-border">
        {data.rows.map((r, i) => (
          <li key={i} className={cn('flex items-center gap-3 py-2 text-sm', r.me && 'font-bold text-primary')}>
            <span className="w-6 tabular-nums">{i + 1}</span>
            <span className="flex-1 truncate">{r.name}{r.me && ' (you)'}</span>
            <span className="text-muted-foreground">{r.tests} {r.tests === 1 ? 'test' : 'tests'}</span>
            <span className="w-16 text-right tabular-nums">{r.points}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

function SavedLessons() {
  const me = useAuthStore((s) => s.user)!;
  const { data = [] } = useQuery({
    queryKey: ['bookmarks', me.id],
    queryFn: async () =>
      (await getDocs(query(collection(db, 'notes'), where('userId', '==', me.id)))).docs
        .map((d) => d.data() as { courseId: string; lessonId: string; lessonTitle?: string; courseTitle?: string; bookmarked?: boolean })
        .filter((n) => n.bookmarked),
  });
  if (!data.length) return null;
  return (
    <section className="mt-4 rounded-xl border border-border bg-card p-4 sm:p-5">
      <h3 className="mb-3 font-bold">Saved lessons</h3>
      <ul className="space-y-2 text-sm">
        {data.map((n) => (
          <li key={n.lessonId}>
            <Link className="font-semibold text-primary hover:underline" to={`/student/learn/${n.courseId}/${n.lessonId}`}>{n.lessonTitle}</Link>
            <span className="text-muted-foreground"> · {n.courseTitle}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function MyProgress() {
  return (
    <div className="py-6">
      <Title text="Scores, weak chapters, attendance, fees and certificates.">My progress</Title>
      <StudentReport
        feeAction={(fee) => (
          <Button asChild size="sm" className="h-9">
            <Link to={`/student/checkout/fee/${fee.id}`}>Pay online</Link>
          </Button>
        )}
      />
      <SavedLessons />
      <Leaderboard />
    </div>
  );
}

export function Invoice() {
  const { orderId = '' } = useParams();
  return (
    <div className="py-6">
      <InvoiceView orderId={orderId} />
    </div>
  );
}

interface Paper {
  id: string;
  title: string;
  exam: string;
  year: number;
  subject?: string;
  filePath: string;
}

export function Papers() {
  const { data, isLoading, error } = useQuery({
    queryKey: ['papers'],
    queryFn: async () =>
      (await getDocs(query(collection(db, 'papers'), where('status', '==', 'published')))).docs
        .map((d) => ({ ...d.data(), id: d.id }) as Paper)
        .sort((a, b) => b.year - a.year || a.title.localeCompare(b.title)),
  });

  const [reading, setReading] = useState<Paper | null>(null);
  const watermark = useAuthStore((x) => x.user?.email ?? '');

  const exams = [...new Set((data ?? []).map((p) => p.exam))].sort();

  return (
    <div className="mx-auto max-w-3xl py-6">
      <Title text="Question papers from earlier years.">Previous-year papers</Title>
      {reading && (
        <section className="mb-6 rounded-xl border border-border bg-card p-4">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 className="font-bold">{reading.title}</h2>
            <Button variant="outline" className="h-9" onClick={() => setReading(null)}>Close</Button>
          </div>
          <SecurePdfViewer key={reading.id} path={reading.filePath} watermark={watermark} />
        </section>
      )}
      {isLoading && <CimLoader />}
      {error && <p role="alert" className="text-sm text-destructive">{error.message}</p>}
      {data?.length === 0 && <p className="rounded-lg border border-dashed border-border p-10 text-center text-sm text-muted-foreground">No papers have been added yet.</p>}
      {exams.map((exam) => (
        <section key={exam} className="mb-6">
          <h2 className="mb-2 font-bold">{exam}</h2>
          <ul className="divide-y divide-border rounded-xl border border-border bg-card">
            {data!.filter((p) => p.exam === exam).map((p) => (
              <li key={p.id} className="flex items-center gap-3 p-4">
                <FileText className="h-5 w-5 shrink-0 text-primary" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{p.title}</p>
                  <p className="text-sm text-muted-foreground">{p.year}{p.subject ? ` · ${p.subject}` : ''}</p>
                </div>
                <Button variant="outline" className="h-10" onClick={() => setReading(p)}>Read</Button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
