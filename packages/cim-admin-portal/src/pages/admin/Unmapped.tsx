import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, FolderInput, Search } from 'lucide-react';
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
  Skeleton,
  cn,
} from 'cim-atoms';
import {
  PROBLEM_LABEL,
  SUBJECTS,
  assignQuestions,
  loadUnmapped,
  type Problem,
  type UnmappedQuestion,
} from '@/lib/unmapped';
import { EmptyState, Field, NativeSelect, PageHeader } from '@/components/ui/kit';
import { panelPath } from '@/lib/panel';

type Filter = 'all' | Problem;

/**
 * Unmapped questions: every question is kept, but these ones are not under a valid
 * subject > chapter > topic, so they cannot be found by browsing. Give them a home here.
 */
export default function Unmapped() {
  const qc = useQueryClient();
  const { data, isLoading, isError } = useQuery({ queryKey: ['admin', 'unmapped'], queryFn: loadUnmapped });

  const [filter, setFilter] = useState<Filter>('all');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [targets, setTargets] = useState<string[] | null>(null);
  const [subject, setSubject] = useState('');
  const [chapter, setChapter] = useState('');
  const [topic, setTopic] = useState('');

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (data?.questions ?? []).filter(
      (x) => (filter === 'all' || x.problems.includes(filter)) && (!q || x.text.toLowerCase().includes(q)),
    );
  }, [data, filter, search]);

  const chaptersOf = (s: string) => (data?.chapters ?? []).filter((c) => c.subject === s);
  const topicsOf = (c: string) => (data?.topics ?? []).filter((t) => t.chapter === c);

  const save = useMutation({
    mutationFn: async () => {
      if (!targets) return;
      await assignQuestions(targets, { subject, chapter, topic });
    },
    onSuccess: () => {
      toast.success(`${targets?.length} question${targets?.length === 1 ? '' : 's'} moved`);
      setTargets(null);
      setSelected(new Set());
      qc.invalidateQueries({ queryKey: ['admin'] });
    },
    onError: () => toast.error('Could not move the questions'),
  });

  const open = (ids: string[], first?: UnmappedQuestion) => {
    setTargets(ids);
    const s = first?.subject && SUBJECTS.includes(first.subject as (typeof SUBJECTS)[number]) ? first.subject : '';
    setSubject(s);
    setChapter('');
    setTopic('');
  };

  const toggle = (id: string) =>
    setSelected((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const counts = useMemo(() => {
    const c: Partial<Record<Problem, number>> = {};
    data?.questions.forEach((q) => q.problems.forEach((p) => (c[p] = (c[p] ?? 0) + 1)));
    return c;
  }, [data]);

  const chip = (active: boolean) =>
    cn(
      'h-10 shrink-0 rounded-full border px-4 text-sm font-medium transition-colors',
      active ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card hover:bg-muted',
    );

  const allShownSelected = rows.length > 0 && rows.every((r) => selected.has(r.id));

  return (
    <div>
      <Link to={panelPath('/question-bank')} className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-primary">
        <ArrowLeft className="h-4 w-4" /> Question bank
      </Link>

      <PageHeader
        title="Unmapped questions"
        subtitle="These questions are safe in the database but are not under a valid subject, chapter and topic. Give each one a home."
        actions={
          selected.size > 0 && (
            <Button className="h-11 font-semibold" onClick={() => open([...selected])}>
              <FolderInput /> Move {selected.size} selected
            </Button>
          )
        }
      />

      {data && (
        <p className="mb-4 text-sm text-muted-foreground">
          {data.questions.length} of {data.total} questions need a home. The other {data.total - data.questions.length} are already filed correctly.
        </p>
      )}

      <div className="mb-4 flex gap-2 overflow-x-auto" role="group" aria-label="Filter by problem">
        <button className={chip(filter === 'all')} aria-pressed={filter === 'all'} onClick={() => setFilter('all')}>
          All ({data?.questions.length ?? 0})
        </button>
        {(Object.keys(PROBLEM_LABEL) as Problem[])
          .filter((p) => counts[p])
          .map((p) => (
            <button key={p} className={chip(filter === p)} aria-pressed={filter === p} onClick={() => setFilter(p)}>
              {PROBLEM_LABEL[p]} ({counts[p]})
            </button>
          ))}
      </div>

      <label className="relative mb-4 block max-w-md">
        <span className="sr-only">Search questions</span>
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search question text"
          className="h-11 w-full rounded-md border border-input bg-card pl-9 pr-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
      </label>

      {isLoading && <Skeleton className="h-64 w-full" />}
      {isError && <p role="alert" className="text-sm text-destructive">Could not load the questions.</p>}

      {data && rows.length === 0 && (
        <EmptyState
          title={data.questions.length === 0 ? 'Every question has a home' : 'Nothing matches'}
          text={data.questions.length === 0 ? 'All questions are filed under a subject, chapter and topic.' : 'Try another filter or search.'}
        />
      )}

      {rows.length > 0 && (
        <>
          <label className="mb-2 flex items-center gap-2 text-sm text-muted-foreground">
            <input
              type="checkbox"
              className="h-4 w-4"
              checked={allShownSelected}
              onChange={() => setSelected(allShownSelected ? new Set() : new Set(rows.map((r) => r.id)))}
            />
            Select all {rows.length} shown
          </label>

          <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
            {rows.map((q) => (
              <li key={q.id} className="flex items-start gap-3 p-4">
                <input
                  type="checkbox"
                  className="mt-1 h-4 w-4 shrink-0"
                  checked={selected.has(q.id)}
                  onChange={() => toggle(q.id)}
                  aria-label="Select question"
                />
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-2 text-sm">{q.text || '(no text)'}</p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    <Badge variant="outline">{q.type || 'no type'}</Badge>
                    {q.difficulty && <Badge variant="secondary">{q.difficulty}</Badge>}
                    {q.subject && <Badge variant="secondary">{q.subject}</Badge>}
                    {q.problems.map((p) => (
                      <Badge key={p} variant="warning">
                        {PROBLEM_LABEL[p]}
                      </Badge>
                    ))}
                  </div>
                </div>
                <div className="flex shrink-0 gap-2">
                  <Button size="sm" className="h-9" onClick={() => open([q.id], q)}>
                    Move
                  </Button>
                  <Button asChild size="sm" variant="outline" className="h-9">
                    <Link to={`${panelPath()}/questions/${q.id}`}>Edit</Link>
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}

      <Dialog open={!!targets} onOpenChange={(o) => !o && setTargets(null)}>
        <DialogContent className="p-6 sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              Move {targets?.length} question{targets?.length === 1 ? '' : 's'}
            </DialogTitle>
            <DialogDescription>Choose where they belong. The question text and answers are not changed.</DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <Field label="Subject" htmlFor="u-subject">
              <NativeSelect
                id="u-subject"
                value={subject}
                onChange={(e) => {
                  setSubject(e.target.value);
                  setChapter('');
                  setTopic('');
                }}
              >
                <option value="">Choose subject…</option>
                {SUBJECTS.map((s) => (
                  <option key={s} value={s}>
                    {s[0].toUpperCase() + s.slice(1)}
                  </option>
                ))}
              </NativeSelect>
            </Field>
            <Field label="Chapter" htmlFor="u-chapter">
              <NativeSelect
                id="u-chapter"
                value={chapter}
                disabled={!subject}
                onChange={(e) => {
                  setChapter(e.target.value);
                  setTopic('');
                }}
              >
                <option value="">Choose chapter…</option>
                {chaptersOf(subject).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </NativeSelect>
            </Field>
            <Field
              label="Topic"
              htmlFor="u-topic"
              hint={chapter && topicsOf(chapter).length === 0 ? 'This chapter has no topics yet. Create one under Question bank first.' : undefined}
            >
              <NativeSelect id="u-topic" value={topic} disabled={!chapter} onChange={(e) => setTopic(e.target.value)}>
                <option value="">Choose topic…</option>
                {topicsOf(chapter).map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </NativeSelect>
            </Field>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setTargets(null)}>
              Cancel
            </Button>
            <Button loading={save.isPending} disabled={!subject || !chapter || !topic} onClick={() => save.mutate()}>
              Move questions
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
