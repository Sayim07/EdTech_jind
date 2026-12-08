import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { Search } from 'lucide-react';
import { Badge, Button, Input } from 'cim-atoms';
import { db, doc, get, getDoc } from 'cim-cloud';
import { toast } from 'sonner';
import { LEVELS, QuestionId } from './Difficulty';
import { panelPath } from '@/lib/panel';
import { NativeSelect } from '@/components/ui/kit';

interface Found {
  id: string;
  subject: string | null;
  chapter: string | null;
  topic: string | null;
  difficulty: string | null;
  type: string | null;
  text: string;
}

interface Answer {
  mode?: 'meaning' | 'words';
  results: Found[];
}

type Ask = { q: string; subject: string } | { similarTo: string };

const editorLink = (r: Found) =>
  `${panelPath(`/questions/${r.id}`)}?${new URLSearchParams({ subject: r.subject ?? '', chapter: r.chapter ?? '', topic: r.topic ?? '' })}`;

/** Search the whole question bank. Online it matches by meaning (Vectorize). */
export default function QuestionSearch() {
  const [text, setText] = useState('');
  const [subject, setSubject] = useState('');
  const [ask, setAsk] = useState<Ask | null>(null);
  const [level, setLevel] = useState('');
  const navigate = useNavigate();

  const { data, error, isFetching } = useQuery({
    queryKey: ['question-search', ask],
    enabled: !!ask,
    retry: false,
    queryFn: () => {
      const a = ask as Ask;
      if ('similarTo' in a) return get<Answer>(`/search/similar?id=${encodeURIComponent(a.similarTo)}`);
      return get<Answer>(`/search?${new URLSearchParams({ q: a.q, ...(a.subject ? { subject: a.subject } : {}) })}`);
    },
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const q = text.trim();
    if (/^[A-Za-z0-9]{20}$/.test(q)) return void openById(q);
    if (q) setAsk({ q, subject });
  };

  // A pasted question ID opens that question
  const openById = async (id: string) => {
    const found = await getDoc(doc(db, 'questions', id));
    if (!found.exists()) return void toast.error('No question has this ID.');
    const d = found.data() as Partial<Found>;
    navigate(editorLink({ ...(d as Found), id }));
  };

  const shown = data?.results.filter((r) => !level || r.difficulty?.toLowerCase() === level.toLowerCase()) ?? [];

  return (
    <section className="mb-6 rounded-lg border border-border bg-card p-4">
      <form onSubmit={submit} className="flex flex-col gap-2 sm:flex-row">
        <Input
          aria-label="Search questions"
          placeholder="Search by words or paste a question ID"
          className="h-11 flex-1"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <NativeSelect aria-label="Subject" className="sm:w-44" value={subject} onChange={(e) => setSubject(e.target.value)}>
          <option value="">All subjects</option>
          {['physics', 'chemistry', 'biology', 'mathematics'].map((s) => (
            <option key={s} value={s} className="capitalize">
              {s}
            </option>
          ))}
        </NativeSelect>
        <NativeSelect aria-label="Difficulty" className="sm:w-36" value={level} onChange={(e) => setLevel(e.target.value)}>
          <option value="">Any level</option>
          {LEVELS.map((l) => (
            <option key={l} value={l}>
              {l}
            </option>
          ))}
        </NativeSelect>
        <Button type="submit" className="h-11" loading={isFetching}>
          <Search /> Search
        </Button>
      </form>

      {error && <p role="alert" className="mt-3 text-sm text-destructive">{error.message}</p>}

      {data && (
        <div className="mt-3">
          <p className="text-xs text-muted-foreground">
            {shown.length} found
            {data.mode === 'words' && ' (matching words; search by meaning starts once the site is online)'}
            {data.mode === 'meaning' && ' by meaning'}
          </p>
          <ul className="mt-2 max-h-96 divide-y divide-border overflow-y-auto">
            {shown.map((r) => (
              <li key={r.id} className="py-3">
                <Link to={editorLink(r)} className="block text-sm hover:text-primary">
                  {r.text || 'Picture question'}
                </Link>
                <div className="mt-1.5 flex flex-wrap items-center gap-2">
                  {[r.subject, r.difficulty, r.type].filter(Boolean).map((label) => (
                    <Badge key={label} variant="secondary" className="capitalize">
                      {label}
                    </Badge>
                  ))}
                  <QuestionId id={r.id} />
                  {data.mode !== 'words' && (
                    <button type="button" className="text-xs font-medium text-primary hover:underline" onClick={() => setAsk({ similarTo: r.id })}>
                      Similar questions
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
