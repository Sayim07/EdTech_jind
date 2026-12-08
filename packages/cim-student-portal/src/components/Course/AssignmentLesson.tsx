import { useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { CalendarClock, Download, FileUp, Paperclip } from 'lucide-react';
import { toast } from 'sonner';
import { Badge, Button, Textarea } from 'cim-atoms';
import type { Course, Lesson, LessonContent } from 'cim-atoms';
import { useAuthStore } from '@/store/auth';
import { useSubmission } from '@/hooks/courses';
import { downloadUrl, submitAssignment } from '@/lib/courses';
import SecurePdfViewer from './SecurePdfViewer';
import { ImageLesson } from './MediaLessons';

const MAX_BYTES = 15 * 1024 * 1024;

const dateText = (ms: number) =>
  new Date(ms).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });

interface Props {
  course: Course;
  lesson: Lesson;
  content: LessonContent;
  onSubmitted: () => void;
}

export default function AssignmentLesson({ course, lesson, content, onSubmitted }: Props) {
  const user = useAuthStore((s) => s.user)!;
  const qc = useQueryClient();
  const { data: submission, isLoading } = useSubmission(lesson.id);

  const fileRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  const graded = submission?.status === 'graded';
  const due = content.dueDate ? new Date(`${content.dueDate}T23:59:59`) : null;
  const [now] = useState(() => Date.now());
  const overdue = due ? due.getTime() < now : false;

  const send = useMutation({
    mutationFn: async () => {
      if (!file) throw new Error('Choose a file first.');
      await submitAssignment({
        user,
        course,
        lesson,
        maxMarks: content.maxMarks,
        file,
        note: note.trim() || undefined,
      });
    },
    onSuccess: () => {
      toast.success('Assignment submitted');
      setFile(null);
      setNote('');
      qc.invalidateQueries({ queryKey: ['submission'] });
      onSubmitted();
    },
    onError: (e: Error) => setError(e.message || 'Could not submit. Please try again.'),
  });

  const pick = (f?: File) => {
    setError('');
    if (!f) return setFile(null);
    if (f.size > MAX_BYTES) {
      setFile(null);
      return setError('That file is larger than 15 MB.');
    }
    setFile(f);
  };

  const [reading, setReading] = useState(false);
  const watermark = useAuthStore((x) => x.user?.email ?? '');

  const openSubmission = async () => {
    if (!submission) return;
    try {
      window.open(await downloadUrl(submission.filePath), '_blank', 'noopener');
    } catch {
      toast.error('Could not open your file');
    }
  };

  return (
    <div className="space-y-6">
      <section className="rounded-lg border border-border bg-card p-5">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          {content.maxMarks && <Badge variant="secondary">{content.maxMarks} marks</Badge>}
          {due && (
            <Badge variant={overdue ? 'destructive' : 'outline'}>
              <CalendarClock className="h-3 w-3" />
              Due {due.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
            </Badge>
          )}
        </div>
        <p className="whitespace-pre-wrap leading-relaxed">{content.instructions}</p>

        {content.attachmentPath && (
          <div className="mt-4">
            <Button variant="outline" className="h-10" aria-expanded={reading} onClick={() => setReading(!reading)}>
              <Paperclip /> {reading ? 'Close the question file' : 'Read the question file'}
            </Button>
            {reading && (
              <div className="mt-3">
                {/\.pdf$/i.test(content.attachmentPath) ? (
                  <SecurePdfViewer path={content.attachmentPath} watermark={watermark} />
                ) : (
                  <ImageLesson path={content.attachmentPath} title="Question file" watermark={watermark} />
                )}
              </div>
            )}
          </div>
        )}
      </section>

      {isLoading ? (
        <div className="h-24 animate-pulse rounded-lg bg-muted" />
      ) : (
        <>
          {submission && (
            <section className="rounded-lg border border-border bg-card p-5" aria-live="polite">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-semibold">Your submission</h3>
                <Badge variant={graded ? 'success' : 'warning'}>{graded ? 'Graded' : 'Waiting for marks'}</Badge>
              </div>
              <p className="mt-2 text-sm text-muted-foreground">Submitted {dateText(submission.submittedAt)}</p>
              <button type="button" onClick={openSubmission} className="mt-2 inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline">
                <Download className="h-4 w-4" /> {submission.fileName}
              </button>
              {submission.note && <p className="mt-2 text-sm">“{submission.note}”</p>}

              {graded && (
                <div className="mt-4 rounded-md bg-success/10 p-4">
                  <p className="text-2xl font-extrabold text-success">
                    {submission.marks}
                    <span className="text-base font-bold text-muted-foreground"> / {submission.maxMarks ?? content.maxMarks ?? 10}</span>
                  </p>
                  {submission.feedback && <p className="mt-1 whitespace-pre-wrap text-sm">{submission.feedback}</p>}
                </div>
              )}
            </section>
          )}

          {!graded && (
            <section className="rounded-lg border border-border bg-card p-5">
              <h3 className="font-semibold">{submission ? 'Replace your submission' : 'Submit your work'}</h3>
              <p className="mt-1 text-sm text-muted-foreground">PDF, image, Word or zip file up to 15 MB.</p>

              <input
                ref={fileRef}
                type="file"
                accept=".pdf,image/*,.doc,.docx,.zip"
                className="sr-only"
                onChange={(e) => pick(e.target.files?.[0])}
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="mt-4 flex min-h-16 w-full items-center gap-3 rounded-lg border border-dashed border-border p-3 text-left hover:bg-muted/50"
              >
                <FileUp className="h-6 w-6 shrink-0 text-primary" />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium">{file ? file.name : 'Choose a file'}</span>
                  <span className="block text-xs text-muted-foreground">
                    {file ? `${(file.size / 1024 / 1024).toFixed(1)} MB` : 'Tap to browse your device'}
                  </span>
                </span>
              </button>

              <Textarea
                className="mt-4"
                rows={3}
                placeholder="Add a note for your teacher (optional)"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                aria-label="Note for your teacher"
              />

              {error && (
                <p role="alert" className="mt-3 text-sm text-destructive">
                  {error}
                </p>
              )}

              <Button className="mt-4 h-11 px-6 font-semibold" disabled={!file} loading={send.isPending} onClick={() => send.mutate()}>
                {submission ? 'Replace submission' : 'Submit assignment'}
              </Button>
              {overdue && !submission && (
                <p className="mt-2 text-xs text-muted-foreground">The due date has passed. You can still submit, and your teacher will see the date.</p>
              )}
            </section>
          )}
        </>
      )}
    </div>
  );
}
