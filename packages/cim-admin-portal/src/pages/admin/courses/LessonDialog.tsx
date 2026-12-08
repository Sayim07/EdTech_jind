import { useEffect, useRef, useState } from 'react';
import { BookOpen, ClipboardList, FileText, ListChecks, PlayCircle, Upload, Headphones, Presentation, Image as ImageIcon } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Switch,
  Textarea,
  cn,
  extractYoutubeId,
  youtubeThumbnail,
  LESSON_TYPE_LABEL,
} from 'cim-atoms';
import type { Lesson, LessonContent, LessonType, Section } from 'cim-atoms';
import { newLessonId, saveLesson, uploadCourseFile } from '@/lib/lms';
import { listSeries, listTests } from '@/lib/sales';
import { Field, NativeSelect } from '@/components/ui/kit';

const TYPES: { type: LessonType; icon: typeof PlayCircle; hint: string }[] = [
  { type: 'video', icon: PlayCircle, hint: 'Unlisted YouTube link' },
  { type: 'audio', icon: Headphones, hint: 'Recording or podcast' },
  { type: 'slides', icon: Presentation, hint: 'PDF or PowerPoint' },
  { type: 'image', icon: ImageIcon, hint: 'Infographic picture' },
  { type: 'pdf', icon: FileText, hint: 'Locked PDF notes' },
  { type: 'assignment', icon: ClipboardList, hint: 'Students upload work' },
  { type: 'note', icon: BookOpen, hint: 'Plain reading text' },
  { type: 'test', icon: ListChecks, hint: 'MCQ test from a series' },
];

/** Lesson types that are one uploaded file */
const MEDIA: Partial<Record<LessonType, { label: string; accept: string; ending: RegExp }>> = {
  audio: { label: 'Audio file', accept: '.mp3,.m4a,audio/*', ending: /\.(mp3|m4a|aac|ogg|wav)$/i },
  slides: { label: 'Slides (PDF works on website and app)', accept: '.pdf,.pptx', ending: /\.(pdf|pptx)$/i },
  image: { label: 'Infographic', accept: 'image/png,image/jpeg,image/webp', ending: /\.(png|jpe?g|webp)$/i },
};

interface Props {
  courseId: string;
  sections: Section[];
  open: boolean;
  sectionId?: string;
  lesson?: Lesson;
  content?: LessonContent;
  nextOrder: number;
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
}

interface FormState {
  title: string;
  type: LessonType;
  sectionId: string;
  isFreePreview: boolean;
  durationMin: string;
  youtubeUrl: string;
  noteText: string;
  instructions: string;
  dueDate: string;
  maxMarks: string;
  seriesId: string;
  testId: string;
}

const EMPTY: FormState = {
  title: '',
  type: 'video',
  sectionId: '',
  isFreePreview: false,
  durationMin: '',
  youtubeUrl: '',
  noteText: '',
  instructions: '',
  dueDate: '',
  maxMarks: '10',
  seriesId: '',
  testId: '',
};

function FilePicker({
  label,
  accept,
  file,
  existing,
  onPick,
}: {
  label: string;
  accept: string;
  file: File | null;
  existing?: string;
  onPick: (f: File | null) => void;
}) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <div>
      <input ref={ref} type="file" accept={accept} className="sr-only" onChange={(e) => onPick(e.target.files?.[0] ?? null)} />
      <button
        type="button"
        onClick={() => ref.current?.click()}
        className="flex min-h-14 w-full items-center gap-3 rounded-lg border border-dashed border-border p-3 text-left hover:bg-muted/50"
      >
        <Upload className="h-5 w-5 shrink-0 text-muted-foreground" />
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-medium">{file ? file.name : existing ? existing : label}</span>
          <span className="block text-xs text-muted-foreground">
            {file ? `${(file.size / 1024 / 1024).toFixed(1)} MB selected` : existing ? 'Current file. Choose another to replace it.' : 'Click to choose a file'}
          </span>
        </span>
      </button>
    </div>
  );
}

export default function LessonDialog({
  courseId,
  sections,
  open,
  sectionId,
  lesson,
  content,
  nextOrder,
  onOpenChange,
  onSaved,
}: Props) {
  const [form, setForm] = useState<FormState>(EMPTY);
  const [pdf, setPdf] = useState<File | null>(null);
  const [attachment, setAttachment] = useState<File | null>(null);
  const [media, setMedia] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setPdf(null);
    setAttachment(null);
    setMedia(null);
    setError('');
    setForm({
      ...EMPTY,
      sectionId: lesson?.sectionId ?? sectionId ?? sections[0]?.id ?? '',
      title: lesson?.title ?? '',
      type: lesson?.type ?? 'video',
      isFreePreview: lesson?.isFreePreview ?? false,
      durationMin: lesson?.durationMin ? String(lesson.durationMin) : '',
      youtubeUrl: content?.youtubeId ? `https://youtu.be/${content.youtubeId}` : '',
      noteText: content?.noteText ?? '',
      instructions: content?.instructions ?? '',
      dueDate: content?.dueDate ?? '',
      maxMarks: String(content?.maxMarks ?? 10),
      seriesId: content?.seriesId ?? '',
      testId: content?.testId ?? '',
    });
  }, [open, lesson, content, sectionId, sections]);

  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => setForm((f) => ({ ...f, [k]: v }));
  const youtubeId = extractYoutubeId(form.youtubeUrl);
  const seriesList = useQuery({ queryKey: ['admin', 'series'], queryFn: listSeries, enabled: open });
  const testList = useQuery({
    queryKey: ['admin', 'tests', form.seriesId],
    queryFn: () => listTests(form.seriesId),
    enabled: open && !!form.seriesId,
  });

  const submit = async () => {
    setError('');
    const title = form.title.trim();
    if (!title) return setError('Give the lesson a title.');
    if (!form.sectionId) return setError('Choose a section.');

    const kind = MEDIA[form.type];
    const keep = lesson?.type === form.type ? content?.filePath : undefined;
    if (kind && !media && !keep) return setError(`Choose the ${kind.label.toLowerCase()}.`);
    if (kind && media && !kind.ending.test(media.name)) return setError('That file type does not match this lesson.');
    if (form.type === 'video' && !youtubeId) return setError('Paste a valid YouTube link.');
    if (form.type === 'pdf' && !pdf && !content?.pdfPath) return setError('Choose a PDF file.');
    if (form.type === 'pdf' && pdf && pdf.type !== 'application/pdf') return setError('That file is not a PDF.');
    if (form.type === 'assignment' && !form.instructions.trim()) return setError('Write the assignment instructions.');
    if (form.type === 'note' && !form.noteText.trim()) return setError('Write the reading text.');
    if (form.type === 'test' && (!form.seriesId || !form.testId)) return setError('Choose a test series and a test.');

    setSaving(true);
    try {
      const id = lesson?.id ?? (await newLessonId(courseId));
      let body: LessonContent = {};

      if (form.type === 'video') body = { youtubeId: youtubeId! };

      if (kind) {
        body = { filePath: keep, fileName: content?.fileName };
        if (form.type === 'slides' && keep && content?.pdfPath) body.pdfPath = content.pdfPath;
        if (media) {
          const up = await uploadCourseFile(courseId, id, media);
          body = { filePath: up.path, fileName: up.name };
          // The apps show slides from a PDF
          if (form.type === 'slides' && /\.pdf$/i.test(media.name)) body.pdfPath = up.path;
        }
      }

      if (form.type === 'pdf') {
        body = { pdfPath: content?.pdfPath, pdfName: content?.pdfName };
        if (pdf) {
          const up = await uploadCourseFile(courseId, id, pdf);
          body = { pdfPath: up.path, pdfName: up.name };
        }
      }

      if (form.type === 'assignment') {
        body = {
          instructions: form.instructions.trim(),
          dueDate: form.dueDate || undefined,
          maxMarks: Number(form.maxMarks) > 0 ? Number(form.maxMarks) : 10,
          attachmentPath: content?.attachmentPath,
          attachmentName: content?.attachmentName,
        };
        if (attachment) {
          const up = await uploadCourseFile(courseId, id, attachment);
          body.attachmentPath = up.path;
          body.attachmentName = up.name;
        }
      }

      if (form.type === 'note') body = { noteText: form.noteText.trim() };
      if (form.type === 'test') body = { seriesId: form.seriesId, testId: form.testId };

      await saveLesson(
        courseId,
        {
          id,
          sectionId: form.sectionId,
          title,
          type: form.type,
          order: lesson?.order ?? nextOrder,
          durationMin: Number(form.durationMin) > 0 ? Number(form.durationMin) : undefined,
          isFreePreview: form.isFreePreview,
        },
        body,
      );
      toast.success(lesson ? 'Lesson updated' : 'Lesson added');
      onSaved();
    } catch (e) {
      console.error(e);
      setError('Could not save the lesson. Check your connection and try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto p-6 sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{lesson ? 'Edit lesson' : 'Add lesson'}</DialogTitle>
          <DialogDescription>Choose what kind of lesson this is, then fill in its content.</DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" role="radiogroup" aria-label="Lesson type">
          {TYPES.map(({ type, icon: Icon, hint }) => (
            <button
              key={type}
              type="button"
              role="radio"
              aria-checked={form.type === type}
              onClick={() => {
                setMedia(null);
                set('type', type);
              }}
              className={cn(
                'flex flex-col items-center gap-1 rounded-lg border p-3 text-center transition-colors',
                form.type === type ? 'border-primary bg-primary/10' : 'border-border hover:bg-muted',
              )}
            >
              <Icon className="h-5 w-5 text-primary" />
              <span className="text-sm font-semibold">{LESSON_TYPE_LABEL[type]}</span>
              <span className="text-[11px] leading-tight text-muted-foreground">{hint}</span>
            </button>
          ))}
        </div>

        <div className="space-y-4">
          <Field label="Title" htmlFor="lesson-title">
            <Input id="lesson-title" className="h-11" value={form.title} onChange={(e) => set('title', e.target.value)} />
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Section" htmlFor="lesson-section">
              <NativeSelect id="lesson-section" value={form.sectionId} onChange={(e) => set('sectionId', e.target.value)}>
                {sections.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.title}
                  </option>
                ))}
              </NativeSelect>
            </Field>
            <Field label="Duration (minutes)" htmlFor="lesson-duration" hint="Optional">
              <Input id="lesson-duration" type="number" min={0} className="h-11" value={form.durationMin} onChange={(e) => set('durationMin', e.target.value)} />
            </Field>
          </div>

          {form.type === 'video' && (
            <Field label="YouTube link" htmlFor="lesson-yt" hint="Upload the video to YouTube as Unlisted, then paste its link here.">
              <Input id="lesson-yt" className="h-11" placeholder="https://youtu.be/..." value={form.youtubeUrl} onChange={(e) => set('youtubeUrl', e.target.value)} />
              {form.youtubeUrl && (
                <div className="mt-2 flex items-center gap-3 rounded-lg border border-border p-2">
                  {youtubeId ? (
                    <>
                      <img src={youtubeThumbnail(youtubeId)} alt="" className="h-14 w-24 rounded object-cover" />
                      <span className="text-sm text-success">Video found. Students will see it inside the course player.</span>
                    </>
                  ) : (
                    <span className="text-sm text-destructive">That is not a valid YouTube link.</span>
                  )}
                </div>
              )}
            </Field>
          )}

          {MEDIA[form.type] && (
            <Field label={MEDIA[form.type]!.label} hint="Only enrolled students can open it.">
              <FilePicker key={form.type} label="Choose a file" accept={MEDIA[form.type]!.accept} file={media} existing={lesson?.type === form.type ? content?.fileName : undefined} onPick={setMedia} />
            </Field>
          )}

          {form.type === 'pdf' && (
            <Field label="PDF file" hint="Students can read it in the course but cannot download it from the viewer.">
              <FilePicker label="Choose a PDF" accept="application/pdf" file={pdf} existing={content?.pdfName} onPick={setPdf} />
            </Field>
          )}

          {form.type === 'assignment' && (
            <>
              <Field label="Instructions" htmlFor="lesson-instr">
                <Textarea id="lesson-instr" rows={5} value={form.instructions} onChange={(e) => set('instructions', e.target.value)} />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Due date" htmlFor="lesson-due" hint="Optional">
                  <Input id="lesson-due" type="date" className="h-11" value={form.dueDate} onChange={(e) => set('dueDate', e.target.value)} />
                </Field>
                <Field label="Maximum marks" htmlFor="lesson-marks">
                  <Input id="lesson-marks" type="number" min={1} className="h-11" value={form.maxMarks} onChange={(e) => set('maxMarks', e.target.value)} />
                </Field>
              </div>
              <Field label="Question paper or attachment" hint="Optional PDF or picture. Students read it on screen; it cannot be downloaded.">
                <FilePicker label="Attach a file" accept=".pdf,image/png,image/jpeg,image/webp" file={attachment} existing={content?.attachmentName} onPick={setAttachment} />
              </Field>
            </>
          )}

          {form.type === 'test' && (
            <>
              <Field label="Test series" htmlFor="lesson-series" hint="Students take the test inside this course. The series itself can stay unsold.">
                <NativeSelect id="lesson-series" value={form.seriesId} onChange={(e) => setForm((f) => ({ ...f, seriesId: e.target.value, testId: '' }))}>
                  <option value="">Choose a test series…</option>
                  {seriesList.data?.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.title} {s.status !== 'published' ? '(draft: publish it so students can open the test)' : ''}
                    </option>
                  ))}
                </NativeSelect>
              </Field>
              <Field label="Test" htmlFor="lesson-test">
                <NativeSelect id="lesson-test" value={form.testId} disabled={!form.seriesId} onChange={(e) => set('testId', e.target.value)}>
                  <option value="">Choose a test…</option>
                  {testList.data?.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.title} ({t.questionCount} questions, {t.durationMin} min)
                    </option>
                  ))}
                </NativeSelect>
              </Field>
            </>
          )}

          {form.type === 'note' && (
            <Field label="Reading text" htmlFor="lesson-note">
              <Textarea id="lesson-note" rows={8} value={form.noteText} onChange={(e) => set('noteText', e.target.value)} />
            </Field>
          )}

          <label className="flex items-center justify-between gap-4 rounded-lg border border-border p-3">
            <span>
              <span className="block text-sm font-medium">Free preview</span>
              <span className="block text-xs text-muted-foreground">Anyone logged in can open this lesson without enrolling.</span>
            </span>
            <Switch checked={form.isFreePreview} onCheckedChange={(v) => set('isFreePreview', v)} />
          </label>

          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button loading={saving} className="font-semibold" onClick={submit}>
            {lesson ? 'Save lesson' : 'Add lesson'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
