import { Link } from 'react-router';
import {
  ArrowRight, Apple, Award, BarChart3, BellRing, BookOpenCheck, CalendarClock, Camera, Check, ClipboardCheck, Download,
  FileText, Gift, ListChecks, Lock, Maximize, MessagesSquare, PlayCircle, Save, Smartphone, Timer, Video,
} from 'lucide-react';
import { Button, telLink } from 'cim-atoms';
import { usePublishedSeries } from '@/hooks/shop';
import { usePublishedCourses } from '@/hooks/courses';
import { useAppLink } from '@/lib/appLink';
import { useGoToSection } from '@/hooks/useGoToSection';
import { useHomeContent } from '@/hooks/useHomeContent';
import { useAuthStore } from '@/store/auth';
import { Reveal } from './motion';

function Title({ id, kicker, title, text }: { id: string; kicker: string; title: string; text?: string }) {
  return (
    <Reveal>
      <div className="mb-6 max-w-2xl">
        <p className="text-xs font-semibold uppercase tracking-wide text-gold-foreground">{kicker}</p>
        <h2 id={id} className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">{title}</h2>
        {text && <p className="mt-2 text-sm text-muted-foreground sm:text-base">{text}</p>}
      </div>
    </Reveal>
  );
}

const card = 'flex h-full flex-col rounded-xl border border-border bg-card p-5';
const tile = 'flex h-12 w-12 items-center justify-center rounded-xl bg-secondary text-primary';

// ------------------------------------------------------------ free

/** Everything that costs nothing, in one place. Always shown. */
export function FreeZone() {
  const goTo = useGoToSection();
  const series = (usePublishedSeries().data ?? []).filter((s) => s.price === 0);
  const courses = (usePublishedCourses().data ?? []).filter((c) => c.price === 0);

  const names = (list: { title: string }[]) => list.slice(0, 3).map((i) => i.title);
  const offers = [
    {
      icon: ListChecks, title: 'Free chapter practice', action: 'Choose a chapter', onClick: () => goTo('subjects'),
      text: 'Pick a subject and chapter, choose Easy, Medium or Hard, set the time and start. No account needed.', list: ['Physics and Chemistry', 'Mathematics', 'Biology'],
    },
    {
      icon: Gift, title: 'Free test series', action: 'See free test series', to: '/test-series?price=free',
      text: series.length ? 'Timed tests with rank and a chapter-wise report.' : 'Timed tests with rank and a report. New free series appear here as our teachers publish them.', list: names(series),
    },
    {
      icon: PlayCircle, title: 'Free courses', action: 'See free courses', to: '/courses?price=free',
      text: courses.length ? 'Start learning today with lessons and notes.' : 'Lessons and notes at no cost. New free courses appear here as they are published.', list: names(courses),
    },
  ];

  return (
    <section id="free" className="scroll-mt-20 py-8 sm:py-12" aria-labelledby="free-heading">
      <Title id="free-heading" kicker="Start without paying" title="Free practice and free test series" text="Try how we teach and test before you decide anything." />
      <div className="grid gap-4 md:grid-cols-3">
        {offers.map(({ icon: Icon, title, text, list, action, to, onClick }, i) => (
          <Reveal key={title} delay={i * 100} className="h-full">
            <div className={`${card} border-gold/40`}>
              <div className="flex items-center justify-between">
                <span className={tile}><Icon className="h-6 w-6" /></span>
                <span className="rounded-full bg-success/15 px-3 py-1 text-xs font-bold text-success">FREE</span>
              </div>
              <h3 className="mt-4 text-lg font-bold">{title}</h3>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{text}</p>
              <ul className="mt-3 space-y-1.5">
                {list.map((item) => (
                  <li key={item} className="flex items-start gap-2 text-sm"><Check className="mt-0.5 h-4 w-4 shrink-0 text-success" /> {item}</li>
                ))}
              </ul>
              <div className="mt-auto pt-5">
                {to ? (
                  <Button asChild className="h-11 w-full font-semibold"><Link to={to}>{action} <ArrowRight /></Link></Button>
                ) : (
                  <Button className="h-11 w-full font-semibold" onClick={onClick}>{action} <ArrowRight /></Button>
                )}
              </div>
            </div>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

// ------------------------------------------------------------ features

const FEATURES = [
  { icon: Video, title: 'Video lessons', text: 'Organised course by course, picking up where you stopped.' },
  { icon: Lock, title: 'Locked notes', text: 'PDF notes open inside CIM India for enrolled students.' },
  { icon: ClipboardCheck, title: 'Assignments', text: 'Submit your work and get marks and comments from your teacher.' },
  { icon: CalendarClock, title: 'Live classes', text: 'A timetable with join links and recordings for your batch.' },
  { icon: MessagesSquare, title: 'Ask your teacher', text: 'Chat with teachers and your batch, and ask doubts under a lesson.' },
  { icon: FileText, title: 'Past papers', text: 'Question papers shared by our teachers, ready when you log in.' },
  { icon: BookOpenCheck, title: 'Wrong-answer revision', text: 'Questions you missed are collected so you can go over them again.' },
  { icon: Award, title: 'Progress and certificates', text: 'Streaks, weak chapters and a certificate when you finish a course.' },
];

export function Features() {
  return (
    <section className="py-8 sm:py-12" aria-labelledby="features-heading">
      <Title id="features-heading" kicker="Inside your student account" title="Everything you need to prepare" />
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {FEATURES.map(({ icon: Icon, title, text }, i) => (
          <li key={title}>
            <Reveal delay={(i % 4) * 80} className="h-full">
              <div className={card}>
                <span className={tile}><Icon className="h-6 w-6" /></span>
                <h3 className="mt-3 font-bold">{title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{text}</p>
              </div>
            </Reveal>
          </li>
        ))}
      </ul>
    </section>
  );
}

// ------------------------------------------------------------ goals

const GOALS = [
  { name: 'NEET', who: 'For future doctors', subjects: ['Physics', 'Chemistry', 'Biology'] },
  { name: 'JEE', who: 'For future engineers', subjects: ['Physics', 'Chemistry', 'Mathematics'] },
];

export function Goals() {
  const goTo = useGoToSection();
  return (
    <section className="py-8 sm:py-12" aria-labelledby="goals-heading">
      <Title id="goals-heading" kicker="Pick your goal" title="Prepare for NEET or JEE" />
      <div className="grid gap-4 md:grid-cols-2">
        {GOALS.map((g) => (
          <Reveal key={g.name} className="h-full">
            <div className="relative h-full overflow-hidden rounded-2xl bg-primary p-6 text-primary-foreground sm:p-8">
              <span className="pointer-events-none absolute -right-3 -top-6 text-8xl font-extrabold opacity-10" aria-hidden="true">{g.name}</span>
              <p className="text-xs font-semibold uppercase tracking-wide text-gold">{g.who}</p>
              <h3 className="mt-1 text-3xl font-extrabold">{g.name}</h3>
              <ul className="mt-4 flex flex-wrap gap-2">
                {g.subjects.map((s) => (
                  <li key={s} className="rounded-full bg-white/10 px-3 py-1.5 text-sm font-medium">{s}</li>
                ))}
              </ul>
              <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                <Button asChild className="h-11 bg-gold px-5 font-semibold text-gold-foreground hover:bg-gold/90"><Link to="/test-series">Test series <ArrowRight /></Link></Button>
                <Button variant="outline" className="h-11 border-primary-foreground/40 bg-transparent px-5 text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground" onClick={() => goTo('subjects')}>Practise chapters</Button>
              </div>
            </div>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

// ------------------------------------------------------------ proctored tests

const PROCTOR = [
  { icon: Camera, title: 'Continuous proctoring', text: 'In a proctored test you agree to the camera, and the test is monitored from start to submit.' },
  { icon: Maximize, title: 'Full screen', text: 'The paper fills the screen until you submit. Leaving it is recorded.' },
  { icon: Timer, title: 'Fair timer', text: 'Time and marking, including negative marks, are checked on our server.' },
  { icon: Save, title: 'Answers saved', text: 'Your answers save as you go, so a dropped connection does not lose them.' },
];

const REPORT = ['Score, rank and percentile', 'Section and chapter-wise strength', 'Time spent on each question', 'Correct answers, solutions and videos where added', 'Report any question you think is wrong'];

export function TestExperience() {
  return (
    <section className="py-8 sm:py-12" aria-labelledby="exam-heading">
      <Title id="exam-heading" kicker="Exam-hall practice" title="Tests that feel like the real day" />
      <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {PROCTOR.map(({ icon: Icon, title, text }, i) => (
          <li key={title}>
            <Reveal delay={i * 80} className="h-full">
              <div className={card}>
                <div className="flex items-center justify-between">
                  <span className={tile}><Icon className="h-6 w-6" /></span>
                  <span className="text-3xl font-extrabold text-muted-foreground/25" aria-hidden="true">{i + 1}</span>
                </div>
                <h3 className="mt-3 font-bold">{title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{text}</p>
              </div>
            </Reveal>
          </li>
        ))}
      </ol>
      <Reveal>
        <div className="mt-4 grid gap-5 rounded-xl border border-border bg-card p-6 md:grid-cols-[auto_1fr] md:items-center md:gap-8">
          <div className="flex items-center gap-3">
            <span className={tile}><BarChart3 className="h-6 w-6" /></span>
            <h3 className="text-lg font-bold">After you submit</h3>
          </div>
          <ul className="grid gap-2 sm:grid-cols-2">
            {REPORT.map((r) => (
              <li key={r} className="flex items-start gap-2 text-sm"><Check className="mt-0.5 h-4 w-4 shrink-0 text-success" /> {r}</li>
            ))}
          </ul>
        </div>
      </Reveal>
    </section>
  );
}

// ------------------------------------------------------------ app

const APP_POINTS = [
  { icon: Timer, text: 'Take tests, proctored ones included' },
  { icon: PlayCircle, text: 'Watch lessons and read your notes' },
  { icon: BellRing, text: 'Reminders and notices from your teachers' },
  { icon: Lock, text: 'Screenshots are blocked to protect the material' },
];

export function AppSection() {
  const link = useAppLink();
  return (
    <section id="app" className="scroll-mt-20 py-8 sm:py-12" aria-labelledby="app-heading">
      <Reveal>
        <div className="grid items-center gap-8 overflow-hidden rounded-2xl bg-primary p-6 text-primary-foreground sm:p-10 lg:grid-cols-[1.4fr_1fr]">
          <div>
            <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-gold"><Smartphone className="h-4 w-4" /> CIM India on your phone</p>
            <h2 id="app-heading" className="mt-2 text-2xl font-extrabold tracking-tight sm:text-4xl">Get the CIM India Android app</h2>
            <p className="mt-3 max-w-xl text-sm opacity-85 sm:text-base">The same account as the website. Log in and carry your classes and tests with you.</p>
            <ul className="mt-5 grid gap-3 sm:grid-cols-2">
              {APP_POINTS.map(({ icon: Icon, text }) => (
                <li key={text} className="flex items-start gap-2.5 text-sm"><Icon className="mt-0.5 h-5 w-5 shrink-0 text-gold" /> {text}</li>
              ))}
            </ul>
            <div className="mt-7 flex flex-col gap-3 sm:flex-row">
              {link.data ? (
                <Button asChild className="h-12 bg-gold px-6 text-base font-semibold text-gold-foreground hover:bg-gold/90">
                  <a href={link.data} target="_blank" rel="noopener noreferrer"><Download /> Download for Android</a>
                </Button>
              ) : (
                <Button asChild className="h-12 bg-gold px-6 text-base font-semibold text-gold-foreground hover:bg-gold/90"><Link to="/get-app"><Smartphone /> Get the app</Link></Button>
              )}
              <Button asChild variant="outline" className="h-12 border-primary-foreground/40 bg-transparent px-6 text-base text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground">
                <Link to="/get-app"><Apple /> iPhone and install help</Link>
              </Button>
            </div>
          </div>
          {/* A drawing of the app, not a screenshot */}
          <div className="mx-auto hidden w-56 rounded-[2.2rem] border-[7px] border-white/20 bg-background p-3 text-foreground shadow-2xl sm:block" aria-hidden="true">
            <div className="mx-auto mb-3 h-1.5 w-16 rounded-full bg-muted" />
            <p className="text-xs font-bold text-primary">CIM India</p>
            {[ListChecks, PlayCircle, MessagesSquare, BarChart3].map((Icon, i) => (
              <div key={i} className="mt-2.5 flex items-center gap-2.5 rounded-xl border border-border bg-card p-3">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-secondary text-primary"><Icon className="h-4 w-4" /></span>
                <span className="flex-1 space-y-1.5"><span className="block h-2 w-3/4 rounded bg-muted-foreground/30" /><span className="block h-2 w-1/2 rounded bg-muted" /></span>
              </div>
            ))}
            <div className="mt-3 h-9 rounded-lg bg-primary" />
          </div>
        </div>
      </Reveal>
    </section>
  );
}

// ------------------------------------------------------------ last call

export function JoinCall() {
  const user = useAuthStore((s) => s.user);
  const { phone } = useHomeContent();
  return (
    <section className="py-8 sm:py-12" aria-labelledby="join-heading">
      <Reveal>
        <div className="rounded-2xl border border-gold/50 bg-gold/10 p-6 text-center sm:p-10">
          <h2 id="join-heading" className="text-2xl font-extrabold tracking-tight sm:text-3xl">{user ? 'Ready for your next test?' : 'Start preparing today'}</h2>
          <p className="mx-auto mt-2 max-w-xl text-sm text-muted-foreground sm:text-base">
            {user ? 'Your courses and test series are waiting in your library.' : 'Create a free account in a minute, or call us to join at our centre.'}
          </p>
          <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
            <Button asChild className="h-12 px-7 text-base font-semibold">
              <Link to={user ? '/student/library' : '/student/sign-up'}>{user ? 'Open my library' : 'Create free account'} <ArrowRight /></Link>
            </Button>
            <Button asChild variant="outline" className="h-12 px-7 text-base"><a href={telLink(phone)}>Call {phone}</a></Button>
          </div>
        </div>
      </Reveal>
    </section>
  );
}
