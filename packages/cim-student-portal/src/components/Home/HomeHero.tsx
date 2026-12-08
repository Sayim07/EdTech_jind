import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, CalendarClock, Gift, ShieldCheck, Zap } from 'lucide-react';
import { Button } from 'cim-atoms';
import { usePublishedSeries } from '@/hooks/shop';
import { listSeriesTests } from '@/lib/shop';
import { useGoToSection } from '@/hooks/useGoToSection';
import { useHomeContent } from '@/hooks/useHomeContent';

const pad = (n: number) => String(n).padStart(2, '0');

function useNow(ms = 1000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), ms);
    return () => window.clearInterval(t);
  }, [ms]);
  return now;
}

/** The soonest test that is open now or opens later, across live test series. */
function useNextTest() {
  const series = usePublishedSeries();
  const list = (series.data ?? []).slice(0, 6);
  return useQuery({
    queryKey: ['next-test', list.map((s) => s.id).join(',')],
    enabled: list.length > 0,
    queryFn: async () => {
      const now = Date.now();
      const all = await Promise.all(
        list.map(async (s) => (await listSeriesTests(s.id)).map((t) => ({ series: s, test: t }))),
      );
      return (
        all
          .flat()
          .filter(({ test }) => test.availableFrom && (!test.availableUntil || test.availableUntil > now) && test.availableFrom > now - 1)
          .sort((a, b) => (a.test.availableFrom ?? 0) - (b.test.availableFrom ?? 0))[0] ?? null
      );
    },
  });
}

function Countdown({ to }: { to: number }) {
  const now = useNow();
  const diff = Math.max(0, to - now);
  const d = Math.floor(diff / 86_400_000);
  const h = Math.floor((diff % 86_400_000) / 3_600_000);
  const m = Math.floor((diff % 3_600_000) / 60_000);
  const s = Math.floor((diff % 60_000) / 1000);

  const parts = d > 0 ? [[d, 'days'], [h, 'hrs'], [m, 'min']] : [[h, 'hrs'], [m, 'min'], [s, 'sec']];
  return (
    <div className="flex gap-2" role="timer" aria-label="Time until the test opens">
      {parts.map(([n, label]) => (
        <div key={label as string} className="min-w-14 rounded-lg bg-white/10 px-3 py-2 text-center">
          <p className="font-mono text-2xl font-extrabold tabular-nums">{pad(n as number)}</p>
          <p className="text-[10px] uppercase tracking-wide opacity-70">{label}</p>
        </div>
      ))}
    </div>
  );
}

function LivePanel() {
  const next = useNextTest();
  const series = usePublishedSeries();
  const now = useNow(30_000);
  const freeSeries = (series.data ?? []).find((s) => s.price === 0);

  const item = next.data;

  return (
    <aside className="relative overflow-hidden rounded-2xl bg-primary p-6 text-primary-foreground shadow-xl sm:p-7" aria-label="Upcoming test">
      <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full border-[18px] border-white/5" aria-hidden="true" />
      {item ? (
        <>
          <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-gold">
            <span className="relative flex h-2.5 w-2.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-gold opacity-75 motion-reduce:animate-none" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-gold" />
            </span>
            {item.test.availableFrom! > now ? 'Next live test' : 'Open now'}
          </p>
          <h2 className="mt-2 text-xl font-bold leading-snug">{item.test.title}</h2>
          <p className="text-sm opacity-80">{item.series.title}</p>
          <p className="mt-1 flex items-center gap-1.5 text-sm opacity-80">
            <CalendarClock className="h-4 w-4" />
            {new Date(item.test.availableFrom!).toLocaleString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}
            · {item.test.durationMin} min
          </p>
          <div className="mt-4">{item.test.availableFrom! > now ? <Countdown to={item.test.availableFrom!} /> : <p className="font-semibold">You can start it now.</p>}</div>
          <Button asChild className="mt-5 h-11 bg-gold px-5 font-semibold text-gold-foreground hover:bg-gold/90">
            <Link to={`/test-series/${item.series.id}`}>
              View test series <ArrowRight />
            </Link>
          </Button>
        </>
      ) : (
        <>
          <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-gold">
            <Gift className="h-4 w-4" /> Start free
          </p>
          <h2 className="mt-2 text-xl font-bold leading-snug">{freeSeries ? freeSeries.title : 'Practise a chapter in minutes'}</h2>
          <p className="mt-1 text-sm opacity-80">
            {freeSeries ? `${freeSeries.testCount} timed tests with rank and a chapter-wise report. No payment needed.` : 'Pick a subject below, set the time and start. Your answers come with hints.'}
          </p>
          <Button asChild className="mt-5 h-11 bg-gold px-5 font-semibold text-gold-foreground hover:bg-gold/90">
            <Link to={freeSeries ? `/test-series/${freeSeries.id}` : '/explore?price=free'}>
              {freeSeries ? 'Join free test series' : 'See free options'} <ArrowRight />
            </Link>
          </Button>
        </>
      )}
    </aside>
  );
}

const quick = [
  { label: 'Free test series', to: '/test-series?price=free', icon: Gift },
  { label: 'Free courses', to: '/courses?price=free', icon: Zap },
  { label: 'Proctored mock tests', to: '/test-series', icon: ShieldCheck },
  { label: 'Bundles', to: '/bundles', icon: ArrowRight },
];

export function HomeHero() {
  const goTo = useGoToSection();
  const content = useHomeContent();

  return (
    <section className="py-8 sm:py-12 lg:py-16">
      <div className="grid items-center gap-8 lg:grid-cols-[1.3fr_1fr] lg:gap-12">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-gold-foreground dark:text-gold">{content.eyebrow}</p>
          <h1 className="mt-3 text-4xl font-extrabold leading-[1.1] tracking-tight sm:text-5xl lg:text-6xl">
            {content.title} <span className="text-primary">{content.highlight}</span>
          </h1>
          <p className="mt-4 max-w-xl text-base text-muted-foreground sm:text-lg">{content.subtitle}</p>

          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <Button asChild className="h-12 px-6 text-base font-semibold">
              <Link to="/explore">
                Explore everything <ArrowRight />
              </Link>
            </Button>
            <Button variant="outline" className="h-12 px-6 text-base font-semibold" onClick={() => goTo('subjects')}>
              Practise a chapter
            </Button>
          </div>

          <ul className="mt-6 flex flex-wrap gap-2">
            {quick.map(({ label, to, icon: Icon }) => (
              <li key={label}>
                <Link
                  to={to}
                  className="inline-flex h-10 items-center gap-2 rounded-full border border-border bg-card px-4 text-sm font-medium transition-colors hover:border-primary hover:text-primary"
                >
                  <Icon className="h-4 w-4" /> {label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <LivePanel />
      </div>
    </section>
  );
}
