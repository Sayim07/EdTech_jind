import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { Search } from 'lucide-react';
import { collection, db, get, getDocs } from 'cim-cloud';
import { useAuthStore } from '@/store/auth';
import { useMine } from '@/lib/mine';
import { panelPath } from '@/lib/panel';

interface Hit {
  group: string;
  label: string;
  note?: string;
  href: string;
}

interface Row {
  id: string;
  title?: string;
  name?: string;
  email?: string;
  role?: string;
  ownerId?: string;
  facultyIds?: string[];
}

interface Found {
  id: string;
  text: string;
  subject?: string;
  chapter?: string;
  topic?: string;
}

const rows = async (name: string): Promise<Row[]> => (await getDocs(collection(db, name))).docs.map((d) => ({ ...(d.data() as Omit<Row, 'id'>), id: d.id }));

/** One search box for the whole staff site: pages, people, courses, test series and questions. */
export default function GlobalSearch({ pages }: { pages: { label: string; href: string }[] }) {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const mine = useMine();
  const [text, setText] = useState('');
  const [settled, setSettled] = useState('');
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLFormElement>(null);

  const may = (area: string) => user?.role !== 'faculty' || !user.areas || user.areas.includes(area);
  const isAdmin = user?.role === 'admin' || user?.role === 'developer';
  const q = text.trim().toLowerCase();

  // Questions are searched on the server, so wait until typing pauses
  useEffect(() => {
    const wait = setTimeout(() => setSettled(text.trim()), 350);
    return () => clearTimeout(wait);
  }, [text]);

  useEffect(() => {
    const outside = (e: MouseEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', outside);
    return () => document.removeEventListener('mousedown', outside);
  }, []);

  const wanted = open && q.length >= 2;
  const people = useQuery({ queryKey: ['find', 'users'], enabled: wanted && isAdmin, staleTime: 60_000, queryFn: () => rows('users') });
  const courses = useQuery({ queryKey: ['find', 'courses'], enabled: wanted && may('courses'), staleTime: 60_000, queryFn: () => rows('courses') });
  const series = useQuery({ queryKey: ['find', 'testSeries'], enabled: wanted && may('courses'), staleTime: 60_000, queryFn: () => rows('testSeries') });
  const questions = useQuery({
    queryKey: ['find', 'questions', settled],
    enabled: open && settled.length >= 3 && may('questions'),
    staleTime: 60_000,
    retry: false,
    queryFn: () => get<{ results: Found[] }>(`/search?${new URLSearchParams({ q: settled, limit: '5' })}`),
  });

  const has = (...values: (string | undefined)[]) => values.some((v) => v?.toLowerCase().includes(q));
  const hits: Hit[] = !q
    ? []
    : [
        ...pages.filter((p) => has(p.label)).slice(0, 4).map((p) => ({ group: 'Pages', label: p.label, href: p.href })),
        ...(people.data ?? [])
          .filter((p) => has(p.name, p.email))
          .slice(0, 5)
          .map((p) => {
            const staff = ['faculty', 'admin', 'developer'].includes(p.role ?? '');
            return { group: 'People', label: p.name || p.email || 'No name', note: staff ? p.role : p.email, href: panelPath(staff ? '/users' : `/students/${p.id}`) };
          }),
        ...mine(courses.data ?? []).filter((c) => has(c.title)).slice(0, 4).map((c) => ({ group: 'Courses', label: c.title || 'Untitled', href: panelPath(`/courses/${c.id}`) })),
        ...mine(series.data ?? []).filter((c) => has(c.title)).slice(0, 4).map((c) => ({ group: 'Test series', label: c.title || 'Untitled', href: panelPath(`/test-series/${c.id}`) })),
        ...(settled.toLowerCase() === q ? (questions.data?.results ?? []) : []).slice(0, 5).map((r) => ({
          group: 'Questions',
          label: r.text || 'Picture question',
          note: r.subject,
          href: `${panelPath(`/questions/${r.id}`)}?${new URLSearchParams({ subject: r.subject ?? '', chapter: r.chapter ?? '', topic: r.topic ?? '' })}`,
        })),
      ];

  const go = (href: string) => {
    setOpen(false);
    setText('');
    void navigate(href);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (hits[0]) go(hits[0].href);
  };

  const searching = people.isFetching || courses.isFetching || questions.isFetching || settled.toLowerCase() !== q;

  return (
    <form ref={box} onSubmit={submit} role="search" className="relative mr-1 w-full max-w-md">
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
      <input
        type="search"
        aria-label="Search everything"
        placeholder="Search everything"
        autoComplete="off"
        value={text}
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          setText(e.target.value);
          setOpen(true);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Escape') setOpen(false);
        }}
        className="h-10 w-full rounded-md border border-input bg-card pl-9 pr-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
      />
      {open && q && (
        <ul className="fixed inset-x-2 top-16 z-50 max-h-[70dvh] overflow-y-auto rounded-lg border border-border bg-card py-1 shadow-xl sm:absolute sm:inset-x-0 sm:top-12">
          {hits.map((h, i) => (
            <li key={`${h.group}-${h.href}-${h.label}`}>
              {h.group !== hits[i - 1]?.group && <p className="px-3 pt-2 text-xs font-semibold uppercase text-muted-foreground">{h.group}</p>}
              <button type="button" onClick={() => go(h.href)} className="block w-full px-3 py-2 text-left text-sm hover:bg-muted">
                <span className="line-clamp-2">{h.label}</span>
                {h.note && <span className="block truncate text-xs text-muted-foreground">{h.note}</span>}
              </button>
            </li>
          ))}
          {!hits.length && <li className="px-3 py-3 text-sm text-muted-foreground">{searching ? 'Searching…' : 'Nothing found.'}</li>}
        </ul>
      )}
    </form>
  );
}
