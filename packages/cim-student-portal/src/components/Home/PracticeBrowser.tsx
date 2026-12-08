import PhysicsImage from '../../assets/physics.webp';
import ChemistryImage from '../../assets/chemistry.webp';
import BiologyImage from '../../assets/biology.webp';
import MathsImage from '../../assets/maths.webp';
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from 'cim-atoms';
import { useMemo, useState } from 'react';
import clsx from 'clsx';
import { FormProvider, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigate } from 'react-router';
import { Search } from 'lucide-react';
import { useChaptersQuery } from '@/hooks/useChaptersQuery';
import { examSchema } from '@/types/formSchema';
import StartExamFormFields from '@/forms/StartExamFormFields';
import { Chapter } from '@/types/types';
import { getChapterCounts } from '@/lib/questionEnvironment';
import { enterFullscreen } from '@/lib/fullscreen';

type Subject = {
  name: string;
  label: string;
  image: string;
  blurb: string;
};

const SUBJECTS: Subject[] = [
  {
    name: 'physics',
    label: 'Physics',
    image: PhysicsImage,
    blurb: 'Mechanics, Electromagnetism, Optics and Modern Physics',
  },
  {
    name: 'chemistry',
    label: 'Chemistry',
    image: ChemistryImage,
    blurb: 'Physical, Organic and Inorganic Chemistry',
  },
  {
    name: 'mathematics',
    label: 'Mathematics',
    image: MathsImage,
    blurb: 'Algebra, Calculus, Coordinate Geometry and Vectors',
  },
  {
    name: 'biology',
    label: 'Biology',
    image: BiologyImage,
    blurb: 'Botany, Zoology, Cell Biology and Genetics',
  },
];

type DifficultyFilter = 'all' | 'easy' | 'medium' | 'hard';
const DIFFICULTIES: { value: DifficultyFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'easy', label: 'Easy' },
  { value: 'medium', label: 'Medium' },
  { value: 'hard', label: 'Hard' },
];

function CountPill({ label, count }: { label: string; count: number }) {
  if (count <= 0) return null;
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-secondary px-2.5 py-0.5 text-xs font-medium text-secondary-foreground">
      {label}
      <span className="font-bold">{count}</span>
    </span>
  );
}

function ChapterCard({
  chapter,
  onStart,
}: {
  chapter: Chapter;
  onStart: (c: Chapter) => void;
}) {
  const counts = getChapterCounts(chapter);
  const total = counts.easyQuestions + counts.mediumQuestions + counts.hardQuestions;

  return (
    <article className="flex flex-col rounded-lg border border-border bg-card p-4 sm:p-5">
      <h4 className="font-semibold text-foreground leading-snug">{chapter.name}</h4>
      <p className="mt-0.5 text-xs text-muted-foreground">{total} questions</p>

      <div className="mt-3 flex flex-wrap gap-1.5">
        <CountPill label="Easy" count={counts.easyQuestions} />
        <CountPill label="Medium" count={counts.mediumQuestions} />
        <CountPill label="Hard" count={counts.hardQuestions} />
      </div>

      <Button className="mt-4 h-11 font-semibold" variant="outline" onClick={() => onStart(chapter)}>
        Start test
      </Button>
    </article>
  );
}

export function PracticeBrowser() {
  const navigate = useNavigate();
  const [subject, setSubject] = useState<Subject>(SUBJECTS[0]);
  const [search, setSearch] = useState('');
  const [difficulty, setDifficulty] = useState<DifficultyFilter>('all');
  const [activeChapter, setActiveChapter] = useState<Chapter | null>(null);

  const { data, isFetching, isError } = useChaptersQuery(subject.name);
  const chapters = (data ?? []) as Chapter[];

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return chapters.filter((c) => {
      if (q && !c.name.toLowerCase().includes(q)) return false;
      if (difficulty === 'all') return true;
      const counts = getChapterCounts(c);
      return counts[`${difficulty}Questions` as const] >= 3;
    });
  }, [chapters, search, difficulty]);

  const form = useForm({ resolver: zodResolver(examSchema) });

  const openFor = (chapter: Chapter) => {
    form.reset({ chapter: { label: chapter.name, value: chapter.id } } as any);
    setActiveChapter(chapter);
  };

  const close = (open: boolean) => {
    if (!open) {
      setActiveChapter(null);
      form.reset();
    }
  };

  const submit = (values: any) => {
    const chapter = chapters.find((c) => c.id === values.chapter.value);
    // The test runs in full screen; it has to be asked for straight from the click
    void enterFullscreen();
    navigate('/exam', {
      state: {
        time: values.time.value,
        difficulty: values.difficulty.value,
        chapter,
        questionsCount: values.questions.value,
      },
    });
  };

  return (
    <section className="py-8 sm:py-12 scroll-mt-20" id="subjects" aria-labelledby="practice-heading">
      <div className="mb-6">
        <h2 id="practice-heading" className="text-xl sm:text-2xl font-bold tracking-tight">
          Practice by subject
        </h2>
        <p className="text-sm sm:text-base text-muted-foreground mt-1">
          Pick a subject, choose a chapter and start a timed test.
        </p>
      </div>

      <div className="rounded-lg border border-border bg-card overflow-hidden md:grid md:grid-cols-[14rem_1fr] lg:grid-cols-[16rem_1fr]">
        {/* Subject list: chips on phones, vertical list from tablet up */}
        <div
          role="tablist"
          aria-label="Subjects"
          aria-orientation="vertical"
          className="flex md:flex-col gap-2 md:gap-0 overflow-x-auto md:overflow-visible p-3 md:p-0 border-b md:border-b-0 md:border-r border-border bg-muted/40"
        >
          {SUBJECTS.map((s) => {
            const selected = s.name === subject.name;
            return (
              <button
                key={s.name}
                role="tab"
                aria-selected={selected}
                type="button"
                onClick={() => {
                  setSubject(s);
                  setSearch('');
                  setDifficulty('all');
                }}
                className={clsx(
                  'shrink-0 flex items-center gap-3 text-left transition-colors',
                  'rounded-full md:rounded-none px-4 py-2.5 md:px-5 md:py-4 md:border-b md:border-border md:last:border-b-0',
                  selected
                    ? 'bg-primary text-primary-foreground md:bg-secondary md:text-primary md:font-semibold'
                    : 'bg-card md:bg-transparent border border-border md:border-x-0 md:border-t-0 text-foreground hover:bg-muted',
                )}
              >
                <img
                  src={s.image}
                  alt=""
                  loading="lazy"
                  className="hidden md:block w-9 h-9 rounded-md object-cover"
                />
                <span className="text-sm font-medium whitespace-nowrap">{s.label}</span>
              </button>
            );
          })}
        </div>

        {/* Chapter panel */}
        <div className="p-4 sm:p-6 min-w-0" role="tabpanel" aria-label={`${subject.label} chapters`}>
          {/* Banner */}
          <div className="relative h-24 sm:h-28 rounded-lg overflow-hidden mb-5">
            <img src={subject.image} alt="" className="absolute inset-0 w-full h-full object-cover" />
            <div className="absolute inset-0 bg-primary/75" />
            <div className="relative h-full flex flex-col justify-center px-5 text-primary-foreground">
              <h3 className="text-xl sm:text-2xl font-bold">{subject.label}</h3>
              <p className="text-xs sm:text-sm opacity-90 mt-0.5">{subject.blurb}</p>
            </div>
          </div>

          {/* Search + difficulty filter */}
          <div className="flex flex-col sm:flex-row gap-3 sm:items-center mb-5">
            <label className="relative flex-1">
              <span className="sr-only">Search chapters</span>
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search chapters"
                className="w-full h-11 rounded-md border border-input bg-background pl-9 pr-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </label>

            <div className="flex gap-2 overflow-x-auto" role="group" aria-label="Difficulty">
              {DIFFICULTIES.map((d) => (
                <button
                  key={d.value}
                  type="button"
                  aria-pressed={difficulty === d.value}
                  onClick={() => setDifficulty(d.value)}
                  className={clsx(
                    'shrink-0 h-9 px-4 rounded-full border text-sm font-medium transition-colors',
                    difficulty === d.value
                      ? 'bg-primary text-primary-foreground border-primary'
                      : 'bg-background text-foreground border-border hover:bg-muted',
                  )}
                >
                  {d.label}
                </button>
              ))}
            </div>
          </div>

          {/* Chapter grid */}
          {isFetching && chapters.length === 0 && (
            <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4" role="status" aria-label="Loading chapters">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-36 rounded-lg bg-muted animate-pulse" />
              ))}
            </div>
          )}

          {isError && (
            <p role="alert" className="text-sm text-destructive">
              Could not load chapters. Please try again.
            </p>
          )}

          {!isFetching && !isError && visible.length === 0 && (
            <div className="rounded-lg border border-dashed border-border p-8 text-center">
              <p className="font-medium">No chapters to show</p>
              <p className="text-sm text-muted-foreground mt-1">
                {chapters.length === 0
                  ? 'Chapters for this subject will appear here once questions are added.'
                  : 'Try a different search or difficulty.'}
              </p>
            </div>
          )}

          {visible.length > 0 && (
            <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
              {visible.map((c) => (
                <ChapterCard key={c.id} chapter={c} onStart={openFor} />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Test set-up dialog */}
      <Dialog open={!!activeChapter} onOpenChange={close}>
        <DialogContent className="sm:max-w-md p-6">
          <DialogHeader>
            <DialogTitle>{activeChapter?.name}</DialogTitle>
            <DialogDescription>
              Choose difficulty, number of questions and time to begin.
            </DialogDescription>
          </DialogHeader>

          <FormProvider {...form}>
            <form onSubmit={form.handleSubmit(submit)} className="space-y-3 mt-2">
              <StartExamFormFields chapters={chapters} />
              <Button type="submit" className="w-full h-12 mt-4 font-semibold">
                Start test
              </Button>
            </form>
          </FormProvider>
        </DialogContent>
      </Dialog>
    </section>
  );
}
