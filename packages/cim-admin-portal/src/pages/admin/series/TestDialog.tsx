import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Shuffle, Trash2 } from 'lucide-react';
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
  Switch,
  Textarea,
  cn,
} from 'cim-atoms';
import type { SeriesTest } from 'cim-atoms';
import {
  TEST_TYPES,
  getPaper,
  getQuestionsByIds,
  listChapters,
  listQuestionsByChapter,
  newTestId,
  saveTest,
  type BankQuestion,
} from '@/lib/sales';
import { Field, NativeSelect } from '@/components/ui/kit';

const toLocal = (ms?: number | null) =>
  ms ? new Date(ms - new Date(ms).getTimezoneOffset() * 60000).toISOString().slice(0, 16) : '';
const fromLocal = (v: string) => (v ? new Date(v).getTime() : null);

// ------------------------------------------------------- question picker

function QuestionPicker({
  open,
  onOpenChange,
  already,
  onAdd,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  already: Set<string>;
  onAdd: (q: BankQuestion[]) => void;
}) {
  const chapters = useQuery({ queryKey: ['admin', 'chapters'], queryFn: listChapters, enabled: open });
  const [chapter, setChapter] = useState('');
  const [difficulty, setDifficulty] = useState('all');
  const [search, setSearch] = useState('');
  const [picked, setPicked] = useState<Map<string, BankQuestion>>(new Map());
  const [randomCount, setRandomCount] = useState('10');

  useEffect(() => {
    if (open) setPicked(new Map());
  }, [open]);

  const questions = useQuery({
    queryKey: ['admin', 'bank', chapter],
    queryFn: () => listQuestionsByChapter(chapter),
    enabled: open && !!chapter,
  });

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (questions.data ?? []).filter(
      (x) =>
        !already.has(x.id) &&
        (difficulty === 'all' || x.difficulty === difficulty) &&
        (!q || x.text.toLowerCase().includes(q)),
    );
  }, [questions.data, already, difficulty, search]);

  const usable = shown.filter((x) => TEST_TYPES.includes(x.type));

  const toggle = (q: BankQuestion) =>
    setPicked((m) => {
      const next = new Map(m);
      if (next.has(q.id)) next.delete(q.id);
      else next.set(q.id, q);
      return next;
    });

  const addRandom = () => {
    const n = Math.max(1, Number(randomCount) || 0);
    const pool = usable.filter((q) => !picked.has(q.id)).sort(() => Math.random() - 0.5).slice(0, n);
    if (pool.length === 0) return toast.error('No more usable questions match these filters.');
    setPicked((m) => {
      const next = new Map(m);
      pool.forEach((q) => next.set(q.id, q));
      return next;
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[90dvh] flex-col p-6 sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Pick questions from the question bank</DialogTitle>
          <DialogDescription>Choose a chapter, then tick questions or add a random set. Matching (table) questions are not used in timed tests.</DialogDescription>
        </DialogHeader>

        <div className="grid gap-3 sm:grid-cols-3">
          <NativeSelect value={chapter} onChange={(e) => setChapter(e.target.value)} aria-label="Chapter">
            <option value="">Choose chapter…</option>
            {chapters.data?.map((c) => (
              <option key={c.id} value={c.id}>
                {c.subject} · {c.name}
              </option>
            ))}
          </NativeSelect>
          <NativeSelect value={difficulty} onChange={(e) => setDifficulty(e.target.value)} aria-label="Difficulty">
            <option value="all">All difficulties</option>
            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
            <option value="hard">Hard</option>
          </NativeSelect>
          <Input className="h-11" placeholder="Search text" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search questions" />
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Input type="number" min={1} className="h-10 w-20" value={randomCount} onChange={(e) => setRandomCount(e.target.value)} aria-label="Random count" />
          <Button type="button" variant="outline" className="h-10" disabled={!chapter} onClick={addRandom}>
            <Shuffle /> Add random
          </Button>
          <Button type="button" variant="ghost" className="h-10" disabled={usable.length === 0} onClick={() => setPicked(new Map([...picked, ...usable.map((q) => [q.id, q] as const)]))}>
            Select all shown ({usable.length})
          </Button>
        </div>

        <div className="mt-3 min-h-40 flex-1 overflow-y-auto rounded-lg border border-border">
          {!chapter && <p className="p-8 text-center text-sm text-muted-foreground">Choose a chapter to see its questions.</p>}
          {chapter && questions.isLoading && <p className="p-8 text-center text-sm text-muted-foreground">Loading…</p>}
          {chapter && !questions.isLoading && shown.length === 0 && (
            <p className="p-8 text-center text-sm text-muted-foreground">No questions match, or they are all already in this test.</p>
          )}
          <ul className="divide-y divide-border">
            {shown.map((q) => {
              const ok = TEST_TYPES.includes(q.type);
              return (
                <li key={q.id}>
                  <label className={cn('flex cursor-pointer items-start gap-3 p-3', !ok && 'cursor-not-allowed opacity-50')}>
                    <input
                      type="checkbox"
                      className="mt-1 h-4 w-4"
                      disabled={!ok}
                      checked={picked.has(q.id)}
                      onChange={() => toggle(q)}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="line-clamp-2 text-sm">{q.text || '(no text)'}</span>
                      <span className="mt-1 flex gap-1.5">
                        <Badge variant="outline">{q.type}</Badge>
                        <Badge variant="secondary">{q.difficulty}</Badge>
                        {!ok && <Badge variant="warning">Not for timed tests</Badge>}
                      </span>
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            disabled={picked.size === 0}
            onClick={() => {
              onAdd([...picked.values()]);
              onOpenChange(false);
            }}
          >
            Add {picked.size} question{picked.size === 1 ? '' : 's'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ------------------------------------------------------------ test dialog

interface Props {
  seriesId: string;
  open: boolean;
  test?: SeriesTest;
  nextOrder: number;
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
}

interface FormState {
  title: string;
  durationMin: string;
  marksCorrect: string;
  marksWrong: string;
  attemptsAllowed: string;
  availableFrom: string;
  availableUntil: string;
  isFreePreview: boolean;
  requireId: boolean;
  instructions: string;
}

const EMPTY: FormState = {
  title: '',
  durationMin: '60',
  marksCorrect: '4',
  marksWrong: '1',
  attemptsAllowed: '1',
  availableFrom: '',
  availableUntil: '',
  isFreePreview: false,
  requireId: false,
  instructions: '',
};

export default function TestDialog({ seriesId, open, test, nextOrder, onOpenChange, onSaved }: Props) {
  const [form, setForm] = useState<FormState>(EMPTY);
  const [questions, setQuestions] = useState<BankQuestion[]>([]);
  const [picker, setPicker] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    setForm(
      test
        ? {
            title: test.title,
            durationMin: String(test.durationMin),
            marksCorrect: String(test.marksCorrect),
            marksWrong: String(test.marksWrong),
            attemptsAllowed: String(test.attemptsAllowed),
            availableFrom: toLocal(test.availableFrom),
            availableUntil: toLocal(test.availableUntil),
            isFreePreview: test.isFreePreview,
            requireId: !!test.requireId,
            instructions: test.instructions ?? '',
          }
        : EMPTY,
    );
    setQuestions([]);
    if (test) {
      getPaper(seriesId, test.id)
        .then((ids) => getQuestionsByIds(ids))
        .then((found) => {
          // keep the saved order
          setQuestions(found);
        })
        .catch(() => setError('Could not load this test’s questions.'));
    }
  }, [open, test, seriesId]);

  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => setForm((f) => ({ ...f, [k]: v }));
  const already = useMemo(() => new Set(questions.map((q) => q.id)), [questions]);

  const totalMarks = questions.length * (Number(form.marksCorrect) || 0);

  const submit = async () => {
    setError('');
    if (!form.title.trim()) return setError('Give the test a title.');
    if (!(Number(form.durationMin) > 0)) return setError('Set how many minutes the test lasts.');
    if (questions.length === 0) return setError('Add at least one question.');
    const from = fromLocal(form.availableFrom);
    const until = fromLocal(form.availableUntil);
    if (from && until && until <= from) return setError('The closing time must be after the opening time.');

    setSaving(true);
    try {
      const id = test?.id ?? (await newTestId(seriesId));
      await saveTest(
        seriesId,
        {
          id,
          title: form.title.trim(),
          order: test?.order ?? nextOrder,
          durationMin: Number(form.durationMin),
          marksCorrect: Number(form.marksCorrect) || 4,
          marksWrong: Math.max(0, Number(form.marksWrong) || 0),
          attemptsAllowed: Math.max(1, Number(form.attemptsAllowed) || 1),
          availableFrom: from,
          availableUntil: until,
          isFreePreview: form.isFreePreview,
          requireId: form.requireId,
          instructions: form.instructions.trim() || undefined,
        },
        questions.map((q) => q.id),
      );
      toast.success(test ? 'Test updated' : 'Test added');
      onSaved();
    } catch (e) {
      console.error(e);
      setError('Could not save the test. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-h-[92dvh] overflow-y-auto p-6 sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{test ? 'Edit test' : 'Add test'}</DialogTitle>
            <DialogDescription>Set the timing and marking, then choose the questions.</DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <Field label="Title" htmlFor="t-title">
              <Input id="t-title" className="h-11" value={form.title} onChange={(e) => set('title', e.target.value)} />
            </Field>

            <div className="grid gap-4 sm:grid-cols-4">
              <Field label="Minutes" htmlFor="t-dur">
                <Input id="t-dur" type="number" min={1} className="h-11" value={form.durationMin} onChange={(e) => set('durationMin', e.target.value)} />
              </Field>
              <Field label="Marks if right" htmlFor="t-c">
                <Input id="t-c" type="number" min={1} className="h-11" value={form.marksCorrect} onChange={(e) => set('marksCorrect', e.target.value)} />
              </Field>
              <Field label="Marks off if wrong" htmlFor="t-w">
                <Input id="t-w" type="number" min={0} className="h-11" value={form.marksWrong} onChange={(e) => set('marksWrong', e.target.value)} />
              </Field>
              <Field label="Attempts" htmlFor="t-a">
                <Input id="t-a" type="number" min={1} className="h-11" value={form.attemptsAllowed} onChange={(e) => set('attemptsAllowed', e.target.value)} />
              </Field>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Opens at" htmlFor="t-from" hint="Leave empty to open straight away.">
                <Input id="t-from" type="datetime-local" className="h-11" value={form.availableFrom} onChange={(e) => set('availableFrom', e.target.value)} />
              </Field>
              <Field label="Closes at" htmlFor="t-until" hint="Leave empty for no closing time.">
                <Input id="t-until" type="datetime-local" className="h-11" value={form.availableUntil} onChange={(e) => set('availableUntil', e.target.value)} />
              </Field>
            </div>

            <Field label="Instructions for students" htmlFor="t-ins" hint="Shown before the test starts (optional).">
              <Textarea id="t-ins" rows={3} value={form.instructions} onChange={(e) => set('instructions', e.target.value)} />
            </Field>

            <label className="flex items-center justify-between gap-4 rounded-lg border border-border p-3">
              <span>
                <span className="block text-sm font-medium">Free test</span>
                <span className="block text-xs text-muted-foreground">Any logged-in student can take it without buying the series.</span>
              </span>
              <Switch checked={form.isFreePreview} onCheckedChange={(v) => set('isFreePreview', v)} />
            </label>

            <label className="flex items-center justify-between gap-4 rounded-lg border border-border p-3">
              <span>
                <span className="block text-sm font-medium">Ask for an ID card photo</span>
                <span className="block text-xs text-muted-foreground">
                  Optional, set per test. A selfie is always taken for proctored tests; the ID card photo is asked only when this is on.
                </span>
              </span>
              <Switch checked={form.requireId} onCheckedChange={(v) => set('requireId', v)} />
            </label>

            <section className="rounded-lg border border-border">
              <header className="flex flex-wrap items-center justify-between gap-2 bg-muted/50 px-3 py-2.5">
                <p className="text-sm font-semibold">
                  {questions.length} question{questions.length === 1 ? '' : 's'} · {totalMarks} marks
                </p>
                <Button type="button" size="sm" className="h-9" onClick={() => setPicker(true)}>
                  Add questions
                </Button>
              </header>
              {questions.length === 0 ? (
                <p className="p-6 text-center text-sm text-muted-foreground">No questions yet.</p>
              ) : (
                <ul className="max-h-56 divide-y divide-border overflow-y-auto">
                  {questions.map((q, i) => (
                    <li key={q.id} className="flex items-start gap-3 p-3">
                      <span className="w-6 shrink-0 pt-0.5 text-xs text-muted-foreground">{i + 1}</span>
                      <span className="line-clamp-2 min-w-0 flex-1 text-sm">{q.text || '(no text)'}</span>
                      <Badge variant="outline">{q.type}</Badge>
                      <Button type="button" variant="ghost" className="size-8 p-0 text-destructive" aria-label="Remove question" onClick={() => setQuestions((l) => l.filter((x) => x.id !== q.id))}>
                        <Trash2 />
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </section>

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
              {test ? 'Save test' : 'Add test'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <QuestionPicker open={picker} onOpenChange={setPicker} already={already} onAdd={(q) => setQuestions((l) => [...l, ...q])} />
    </>
  );
}
