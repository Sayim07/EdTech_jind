import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ClipboardCheck, Download } from 'lucide-react';
import { toast } from 'sonner';
import {
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Skeleton,
  Textarea,
  cn,
} from 'cim-atoms';
import type { Submission } from 'cim-atoms';
import { gradeSubmission, listSubmissions, storageDownloadUrl } from '@/lib/lms';
import { EmptyState, Field, PageHeader, formatDate } from '@/components/ui/kit';

type Filter = 'submitted' | 'graded' | 'all';

export default function Submissions() {
  const qc = useQueryClient();
  const [filter, setFilter] = useState<Filter>('submitted');
  const [target, setTarget] = useState<Submission | null>(null);
  const [marks, setMarks] = useState('');
  const [feedback, setFeedback] = useState('');

  const { data = [], isLoading, isError } = useQuery({
    queryKey: ['admin', 'submissions'],
    queryFn: listSubmissions,
  });

  const rows = data.filter((s) => filter === 'all' || s.status === filter);
  const waiting = data.filter((s) => s.status === 'submitted').length;

  const open = (s: Submission) => {
    setTarget(s);
    setMarks(s.marks !== undefined ? String(s.marks) : '');
    setFeedback(s.feedback ?? '');
  };

  const grade = useMutation({
    mutationFn: async () => {
      if (!target) return;
      await gradeSubmission(target.id, { marks: Number(marks), feedback: feedback.trim() });
    },
    onSuccess: () => {
      toast.success('Grade saved');
      setTarget(null);
      qc.invalidateQueries({ queryKey: ['admin'] });
    },
    onError: () => toast.error('Could not save the grade'),
  });

  const download = async (s: Submission) => {
    try {
      window.open(await storageDownloadUrl(s.filePath), '_blank', 'noopener');
    } catch {
      toast.error('Could not open the file');
    }
  };

  const max = target?.maxMarks ?? 10;
  const marksNum = Number(marks);
  const marksValid = marks !== '' && marksNum >= 0 && marksNum <= max;

  const tabs: { id: Filter; label: string }[] = [
    { id: 'submitted', label: `To grade (${waiting})` },
    { id: 'graded', label: 'Graded' },
    { id: 'all', label: 'All' },
  ];

  return (
    <div>
      <PageHeader title="Assignments" subtitle="Work uploaded by students. Open it, then give marks and feedback." />

      <div className="mb-4 flex gap-2 overflow-x-auto" role="tablist" aria-label="Filter submissions">
        {tabs.map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={filter === t.id}
            onClick={() => setFilter(t.id)}
            className={cn(
              'h-10 shrink-0 rounded-full border px-4 text-sm font-medium transition-colors',
              filter === t.id ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card hover:bg-muted',
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {isLoading && <Skeleton className="h-48 w-full" />}
      {isError && <p role="alert" className="text-sm text-destructive">Could not load submissions.</p>}

      {!isLoading && rows.length === 0 && (
        <EmptyState
          icon={<ClipboardCheck className="h-10 w-10" />}
          title={filter === 'submitted' ? 'Nothing waiting' : 'No submissions here'}
          text="When a student uploads an assignment it shows up in this list."
        />
      )}

      {rows.length > 0 && (
        <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
          {rows.map((s) => (
            <li key={s.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{s.lessonTitle || 'Assignment'}</p>
                <p className="truncate text-sm text-muted-foreground">
                  {s.userName || s.userEmail} · {s.courseTitle} · {formatDate(s.submittedAt)}
                </p>
                {s.note && <p className="mt-1 line-clamp-2 text-sm">“{s.note}”</p>}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {s.status === 'graded' ? (
                  <Badge variant="success">
                    {s.marks}/{s.maxMarks ?? 10}
                  </Badge>
                ) : (
                  <Badge variant="warning">Waiting</Badge>
                )}
                <Button variant="outline" size="sm" className="h-9" onClick={() => download(s)}>
                  <Download /> {s.fileName.length > 18 ? `${s.fileName.slice(0, 15)}…` : s.fileName}
                </Button>
                <Button size="sm" className="h-9" onClick={() => open(s)}>
                  {s.status === 'graded' ? 'Edit grade' : 'Grade'}
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <Dialog open={!!target} onOpenChange={(o) => !o && setTarget(null)}>
        <DialogContent className="p-6 sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Grade submission</DialogTitle>
            <DialogDescription>
              {target?.userName || target?.userEmail} · {target?.lessonTitle}
            </DialogDescription>
          </DialogHeader>

          <Field label={`Marks (out of ${max})`} htmlFor="marks" error={marks !== '' && !marksValid ? `Enter a number from 0 to ${max}` : undefined}>
            <Input id="marks" type="number" min={0} max={max} className="h-11" value={marks} onChange={(e) => setMarks(e.target.value)} />
          </Field>
          <Field label="Feedback for the student" htmlFor="feedback">
            <Textarea id="feedback" rows={4} value={feedback} onChange={(e) => setFeedback(e.target.value)} />
          </Field>

          <DialogFooter>
            <Button variant="outline" onClick={() => setTarget(null)}>
              Cancel
            </Button>
            <Button loading={grade.isPending} disabled={!marksValid} onClick={() => grade.mutate()}>
              Save grade
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
