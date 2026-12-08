import { useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { ArrowRight, ArrowUpRight, Award, BadgeCheck, CalendarClock, MessagesSquare, PlayCircle, Search, ShieldCheck } from 'lucide-react';
import { Button, PROGRAMMES, PROGRAMME_AREAS, cn, type ProgrammeArea } from 'cim-atoms';
import { useHomeContent } from '@/hooks/useHomeContent';
import { Reveal } from './motion';
import Logo from '../../assets/logo.png';

const wrap = 'mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8';
const heading = 'text-3xl font-extrabold leading-[1.1] tracking-tight sm:text-4xl lg:text-5xl';

const matches = (query: string) => {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return (name: string) => words.every((w) => name.toLowerCase().includes(w));
};

/** Type a subject, pick a programme, go straight to its application. */
function Finder() {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const found = useMemo(() => (query.trim() ? PROGRAMMES.filter((p) => matches(query)(`${p.name} ${p.area}`)).slice(0, 5) : []), [query]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    navigate(found[0] ? `/apply?programme=${found[0].id}` : `/programmes?q=${encodeURIComponent(query.trim())}`);
  };

  return (
    <form onSubmit={submit} role="search" className="relative max-w-xl">
      <label className="flex h-14 items-center gap-3 rounded-2xl bg-white pl-4 pr-2 text-slate-900 shadow-2xl shadow-black/30 focus-within:ring-4 focus-within:ring-gold/60">
        <Search className="h-5 w-5 shrink-0 text-slate-500" />
        <span className="sr-only">Find a programme</span>
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="What do you want to study?"
          className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-slate-500"
        />
        <button type="submit" aria-label="Search programmes" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand text-brand-foreground transition-transform hover:scale-105 active:scale-95">
          <ArrowRight className="h-5 w-5" />
        </button>
      </label>

      {query.trim() && (
        <ul className="absolute inset-x-0 top-16 z-20 overflow-hidden rounded-2xl bg-white py-1 text-slate-900 shadow-2xl">
          {found.map((p) => (
            <li key={p.id}>
              <Link to={`/apply?programme=${p.id}`} className="flex min-h-12 items-center justify-between gap-3 px-4 py-2 hover:bg-slate-100 focus-visible:bg-slate-100">
                <span className="text-sm font-semibold">{p.name}</span>
                <span className="shrink-0 text-xs text-slate-500">{p.area}</span>
              </Link>
            </li>
          ))}
          {found.length === 0 && <li className="px-4 py-3 text-sm text-slate-600">No programme matches that. Try “finance” or “health”.</li>}
        </ul>
      )}
    </form>
  );
}

export function LandingHero() {
  const content = useHomeContent();
  return (
    <section className="relative isolate overflow-hidden bg-[#0b1433] text-white">
      {/* Soft red and blue light behind the type */}
      <div aria-hidden="true" className="pointer-events-none absolute -left-40 -top-40 -z-10 h-[34rem] w-[34rem] rounded-full bg-[radial-gradient(closest-side,rgb(200_16_46/0.45),transparent)]" />
      <div aria-hidden="true" className="pointer-events-none absolute -bottom-60 right-[-10rem] -z-10 h-[40rem] w-[40rem] rounded-full bg-[radial-gradient(closest-side,rgb(59_90_220/0.5),transparent)]" />

      <div className={cn(wrap, 'grid items-center gap-12 py-12 sm:py-16 lg:grid-cols-[1.25fr_1fr] lg:py-24')}>
        <div>
          <h1 className="text-[2.75rem] font-extrabold leading-[1.02] tracking-tight sm:text-6xl lg:text-7xl">
            {content.title}
            {content.highlight && <span className="mt-1 block font-serif font-medium italic text-gold">{content.highlight}.</span>}
          </h1>
          <p className="mt-5 max-w-xl text-base leading-relaxed text-white/80 sm:text-lg">{content.subtitle}</p>
          <div className="mt-8">
            <Finder />
          </div>
          <div className="mt-5 flex flex-wrap gap-3">
            <Button asChild className="h-12 rounded-xl bg-brand px-6 text-base font-semibold text-brand-foreground hover:bg-brand/90">
              <Link to="/apply">
                Apply online <ArrowRight />
              </Link>
            </Button>
            <Button asChild variant="outline" className="h-12 rounded-xl border-white/30 bg-transparent px-6 text-base font-semibold text-white hover:bg-white/10 hover:text-white">
              <Link to="/programmes">All {PROGRAMMES.length} programmes</Link>
            </Button>
          </div>
        </div>

        {/* The emblem, with the programme areas circling it */}
        <div aria-hidden="true" className="relative mx-auto hidden aspect-square w-full max-w-md lg:block">
          <div className="orbit absolute inset-0 rounded-full border border-white/15">
            <span className="absolute left-1/2 top-0 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-gold" />
            <span className="absolute bottom-[14%] left-[14%] h-2.5 w-2.5 rounded-full bg-brand" />
          </div>
          <div className="orbit-reverse absolute inset-[11%] rounded-full border border-dashed border-white/20">
            <span className="absolute right-0 top-1/2 h-2.5 w-2.5 -translate-y-1/2 translate-x-1/2 rounded-full bg-white" />
          </div>
          <div className="absolute inset-[22%] flex items-center justify-center rounded-full bg-white shadow-[0_30px_80px_-20px_rgb(0_0_0/0.7)]">
            <img src={Logo} alt="" className="w-[84%]" />
          </div>
        </div>
      </div>

      <Ticker />
    </section>
  );
}

/** Programme names sliding past under the hero. */
function Ticker() {
  const names = PROGRAMMES.filter((_, i) => i % 2 === 0).map((p) => p.name);
  return (
    <div aria-hidden="true" className="overflow-hidden border-t border-white/10 bg-white/5 py-3">
      <div className="ticker flex w-max whitespace-nowrap text-sm font-semibold text-white/70">
        {[...names, ...names].map((n, i) => (
          <span key={i} className="flex items-center">
            <span className="px-5">{n}</span>
            <span className="h-1.5 w-1.5 rounded-full bg-brand" />
          </span>
        ))}
      </div>
    </div>
  );
}

/** Every programme, filtered by area and search. Used on the home page and on /programmes. */
export function ProgrammeDirectory({ initialQuery = '', title = true }: { initialQuery?: string; title?: boolean }) {
  const [area, setArea] = useState<ProgrammeArea>(PROGRAMME_AREAS[0]);
  const [query, setQuery] = useState(initialQuery);
  const searching = query.trim().length > 0;
  const list = PROGRAMMES.filter((p) => (searching ? matches(query)(`${p.name} ${p.area}`) : p.area === area));

  return (
    <section id="programmes" aria-labelledby="programmes-heading" className="scroll-mt-20 py-14 sm:py-20">
      <div className={wrap}>
        <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
          <div className="max-w-xl">
            <h2 id="programmes-heading" className={cn(heading, !title && 'sr-only')}>
              Find your programme
            </h2>
            {title && <p className="mt-3 text-muted-foreground">{PROGRAMMES.length} programmes in {PROGRAMME_AREAS.length} areas. Pick an area or search by name.</p>}
          </div>
          <label className="relative block w-full md:w-80">
            <span className="sr-only">Search programmes</span>
            <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search programmes"
              className="h-12 w-full rounded-xl border border-input bg-card pl-10 pr-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </label>
        </div>

        <div className="mt-8 grid gap-6 lg:grid-cols-[17rem_1fr] lg:gap-12">
          <div role="group" aria-label="Programme areas" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] lg:mx-0 lg:flex-col lg:gap-1 lg:self-start lg:px-0">
            {PROGRAMME_AREAS.map((a) => {
              const selected = !searching && a === area;
              return (
                <button
                  key={a}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => {
                    setArea(a);
                    setQuery('');
                  }}
                  className={cn(
                    'flex min-h-11 shrink-0 items-center justify-between gap-4 rounded-full border px-4 text-sm font-semibold transition-colors lg:rounded-xl lg:py-3 lg:text-left',
                    selected ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card hover:bg-muted lg:border-transparent lg:bg-transparent',
                  )}
                >
                  {a}
                  <span className={cn('hidden tabular-nums lg:inline', selected ? 'text-gold' : 'text-muted-foreground')}>{PROGRAMMES.filter((p) => p.area === a).length}</span>
                </button>
              );
            })}
          </div>

          <div aria-live="polite">
            <ul className="border-t border-border">
              {list.map((p) => (
                <li key={p.id} className="border-b border-border">
                  <Link to={`/apply?programme=${p.id}`} className="group flex min-h-16 items-center justify-between gap-4 py-3 transition-colors hover:text-brand sm:py-4">
                    <span>
                      <span className="block text-lg font-bold leading-snug sm:text-xl">{p.name}</span>
                      {searching && <span className="text-sm text-muted-foreground">{p.area}</span>}
                    </span>
                    <span className="flex shrink-0 items-center gap-2 text-sm font-semibold">
                      <span className="hidden opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 sm:inline">Apply</span>
                      <span className="flex h-10 w-10 items-center justify-center rounded-full border border-border transition-all group-hover:rotate-45 group-hover:border-brand group-hover:bg-brand group-hover:text-brand-foreground">
                        <ArrowUpRight className="h-5 w-5" />
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
            {list.length === 0 && <p className="py-8 text-muted-foreground">No programme matches “{query}”. Try another word, or call us.</p>}
          </div>
        </div>
      </div>
    </section>
  );
}

const WAYS = [
  { Icon: PlayCircle, title: 'Video, audio, slides and notes', text: 'Every lesson in one player that remembers where you stopped, on your phone or computer.' },
  { Icon: ShieldCheck, title: 'Proctored online tests', text: 'Timed tests marked on our server, with your score, rank and a topic-by-topic report.' },
  { Icon: CalendarClock, title: 'Live classes and assignments', text: 'A class timetable, assignments with written feedback, and announcements for your batch.' },
  { Icon: MessagesSquare, title: 'Ask your teacher', text: 'Chat directly with faculty and raise doubts under the lesson you are watching.' },
  { Icon: Award, title: 'Certificates anyone can check', text: 'Each certificate carries a code that an employer can verify on this website.' },
];

export function StudyOnline() {
  return (
    <section aria-labelledby="study-heading" className="bg-secondary/60 py-14 sm:py-20">
      <div className={cn(wrap, 'grid gap-10 lg:grid-cols-[1fr_1.3fr] lg:gap-16')}>
        <div className="lg:sticky lg:top-28 lg:self-start">
          <h2 id="study-heading" className={heading}>
            Study around your job, not instead of it
          </h2>
          <p className="mt-4 max-w-md text-muted-foreground">One account holds your lessons, tests, fees, attendance and certificates.</p>
          <Button asChild className="mt-6 h-12 rounded-xl px-6 font-semibold">
            <Link to="/student/sign-up">
              Create a free account <ArrowRight />
            </Link>
          </Button>
        </div>
        <ul className="space-y-3">
          {WAYS.map(({ Icon, title, text }) => (
            <li key={title}>
              <Reveal>
                <div className="flex gap-4 rounded-2xl bg-card p-5 shadow-sm sm:p-6">
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary text-gold">
                    <Icon className="h-6 w-6" />
                  </span>
                  <div>
                    <h3 className="text-lg font-bold">{title}</h3>
                    <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{text}</p>
                  </div>
                </div>
              </Reveal>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

const STEPS = [
  ['Choose', 'Find the programme that fits your work and goals.'],
  ['Apply', 'Fill in one short form. No printing, no posting.'],
  ['Confirm', 'Our admissions team contacts you about fees and documents.'],
  ['Study', 'Learn online, take your tests and collect your certificate.'],
];

export function AdmissionSteps() {
  return (
    <section aria-labelledby="admission-heading" className="py-14 sm:py-20">
      <div className={wrap}>
        <h2 id="admission-heading" className={heading}>
          How admission works
        </h2>
        <ol className="mt-10 grid md:grid-cols-4">
          {STEPS.map(([title, text]) => (
            <li key={title} className="relative flex gap-4 pb-8 last:pb-0 md:block md:pb-0 md:pr-6">
              {/* Connecting line: down on phones, across on wider screens */}
              <span aria-hidden="true" className="absolute bottom-0 left-[0.6875rem] top-6 w-px bg-border md:bottom-auto md:left-6 md:right-0 md:top-3 md:h-px md:w-auto" />
              <span aria-hidden="true" className="relative mt-0.5 h-6 w-6 shrink-0 rounded-full border-[6px] border-brand bg-background" />
              <div className="md:mt-5">
                <h3 className="text-xl font-bold">{title}</h3>
                <p className="mt-1 max-w-xs text-sm leading-relaxed text-muted-foreground">{text}</p>
              </div>
            </li>
          ))}
        </ol>
        <Button asChild className="mt-10 h-12 w-full rounded-xl bg-brand px-8 text-base font-semibold text-brand-foreground hover:bg-brand/90 sm:w-auto">
          <Link to="/apply">
            Start your application <ArrowRight />
          </Link>
        </Button>
      </div>
    </section>
  );
}

const LEADERS = [
  { name: 'R N Shrivastava', role: 'Director General', note: 'Conceived the institute in 1978. Formerly General Manager with HAFED and a science faculty member.', email: 'dg@cimindia.co.in' },
  { name: 'Parmjit Shrivastava', role: 'Director Administration', note: 'With the institute from its inception, after beginning as a faculty of music and founding schools.', email: 'da@cimindia.co.in' },
  { name: 'Gaurav Shrivastava', role: 'Director Business Development', note: 'MBA, in charge of international strategy and business development.', email: 'dbd@cimindia.co.in' },
  { name: 'Vijay', role: 'Director Finance', note: 'Responsible for financial planning and controls.', email: 'df@cimindia.co.in' },
];

export function Leadership() {
  return (
    <section id="about" aria-labelledby="about-heading" className="scroll-mt-20 bg-primary py-14 text-primary-foreground sm:py-20">
      <div className={cn(wrap, 'grid gap-10 lg:grid-cols-[1fr_1.4fr] lg:gap-16')}>
        <div>
          <h2 id="about-heading" className={heading}>
            Professionals in management
          </h2>
          <p className="mt-4 max-w-md leading-relaxed text-primary-foreground/80">
            Central Institute of Management was set up as an autonomous body to add management skills to what working people already know, in India and abroad.
          </p>
        </div>
        <ul className="border-t border-white/15">
          {LEADERS.map((p) => (
            <li key={p.email} className="border-b border-white/15 py-5">
              <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                <h3 className="text-xl font-bold">{p.name}</h3>
                <p className="text-sm font-semibold text-gold">{p.role}</p>
              </div>
              <p className="mt-1.5 text-sm leading-relaxed text-primary-foreground/75">{p.note}</p>
              <a href={`mailto:${p.email}`} className="mt-1 inline-flex min-h-9 items-center text-sm underline-offset-4 hover:underline">
                {p.email}
              </a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function VerifyBox() {
  const navigate = useNavigate();
  const [code, setCode] = useState('');
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (code.trim()) navigate(`/verify/${encodeURIComponent(code.trim())}`);
  };
  return (
    <section aria-labelledby="verify-heading" className="py-10">
      <form onSubmit={submit} className="flex flex-col gap-4 rounded-3xl border border-border bg-card p-6 sm:p-8 md:flex-row md:items-center md:justify-between">
        <div className="flex items-start gap-4">
          <BadgeCheck className="mt-1 h-8 w-8 shrink-0 text-success" />
          <div>
            <h2 id="verify-heading" className="text-xl font-bold">Check a certificate</h2>
            <p className="text-sm text-muted-foreground">Enter the code printed on a CIM certificate.</p>
          </div>
        </div>
        <div className="flex gap-2">
          <label className="min-w-0 flex-1">
            <span className="sr-only">Certificate code</span>
            <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="Certificate code" className="h-12 w-full rounded-xl border border-input bg-background px-4 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring md:w-64" />
          </label>
          <Button type="submit" className="h-12 rounded-xl px-6 font-semibold">
            Verify
          </Button>
        </div>
      </form>
    </section>
  );
}
