import { useMemo } from 'react';
import { Link } from 'react-router';
import { Button } from 'cim-atoms';
import { useAuthStore } from '@/store/auth';
import { useExamResults } from '@/hooks/useExamResults';
import { useGoToSection } from '@/hooks/useGoToSection';

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border border-border bg-background px-4 py-3">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="text-xl font-bold text-foreground">{value}</div>
    </div>
  );
}

export function StudentDashboardWidget() {
  const { user, loading: authLoading } = useAuthStore();
  const { results, loading } = useExamResults();
  const goTo = useGoToSection();

  // Real figures from the student's own saved results
  const stats = useMemo(() => {
    let attempted = 0;
    let correct = 0;
    results.forEach((r) => {
      attempted += Object.keys(r.result ?? {}).length;
      correct += Number(r.score) || 0;
    });
    return {
      tests: results.length,
      attempted,
      accuracy: attempted > 0 ? Math.round((correct / attempted) * 100) : null,
    };
  }, [results]);

  if (authLoading) return null;

  if (!user) {
    return (
      <>
        <section className="my-6 rounded-lg border border-border bg-card p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-semibold text-foreground">Save your results</h2>
            <p className="text-sm text-muted-foreground mt-0.5">
              Log in to keep your test history and revise the questions you got wrong.
            </p>
          </div>
          <Button asChild className="h-11 px-6 font-semibold">
            <Link to="/login">Login</Link>
          </Button>
        </section>
      </>
    );
  }

  return (
    <section className="my-6 rounded-lg border border-border bg-card p-5 sm:p-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
        <div>
          <h2 className="text-lg sm:text-xl font-bold text-foreground">
            Welcome back, {user.name || user.email?.split('@')[0]}
          </h2>
          <p className="text-sm text-muted-foreground mt-0.5">Your practice at a glance.</p>
        </div>

        <div className="grid grid-cols-3 gap-3 md:min-w-[22rem]">
          <Stat label="Practice tests" value={loading ? '–' : String(stats.tests)} />
          <Stat label="Questions" value={loading ? '–' : String(stats.attempted)} />
          <Stat
            label="Accuracy"
            value={loading || stats.accuracy === null ? '–' : `${stats.accuracy}%`}
          />
        </div>
      </div>

      <div className="mt-5 flex flex-col sm:flex-row gap-3">
        <Button className="h-11 px-5 font-semibold" onClick={() => goTo('subjects')}>
          Start a test
        </Button>
        <Button asChild variant="outline" className="h-11 px-5 font-semibold">
          <Link to="/student/library">My library</Link>
        </Button>
        <Button asChild variant="outline" className="h-11 px-5 font-semibold">
          <Link to="/student/history/wrong-answers">Revise wrong answers</Link>
        </Button>
      </div>
    </section>
  );
}
