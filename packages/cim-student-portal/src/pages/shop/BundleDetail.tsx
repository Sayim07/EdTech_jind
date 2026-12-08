import { useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { useQueryClient } from '@tanstack/react-query';
import { BookOpen, CheckCircle2, ClipboardList } from 'lucide-react';
import { toast } from 'sonner';
import { Badge, Button, CimLoader, percentOff } from 'cim-atoms';
import { useAuthStore } from '@/store/auth';
import { usePublishedCourses, useMyEnrollments } from '@/hooks/courses';
import { useBundle, useMySeriesAccess, usePublishedSeries } from '@/hooks/shop';
import { createOrder } from '@/lib/shop';

const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;

export default function BundleDetail() {
  const { bundleId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const qc = useQueryClient();
  const user = useAuthStore((s) => s.user);

  const bundle = useBundle(bundleId);
  const courses = usePublishedCourses();
  const series = usePublishedSeries();
  const myCourses = useMyEnrollments();
  const mySeries = useMySeriesAccess();
  const [joining, setJoining] = useState(false);

  if (bundle.isLoading) return <CimLoader fullPage />;
  const b = bundle.data;
  if (!b || b.status !== 'published') {
    return (
      <div className="py-20 text-center">
        <h1 className="text-xl font-bold">Bundle not found</h1>
        <Button asChild className="mt-5 h-11 px-6">
          <Link to="/bundles">Browse bundles</Link>
        </Button>
      </div>
    );
  }

  const ownedKeys = new Set([
    ...(myCourses.data ?? []).map((e) => `course:${e.courseId}`),
    ...(mySeries.data ?? []).map((a) => `series:${a.seriesId}`),
  ]);
  const ownedAll = b.items.length > 0 && b.items.every((i) => ownedKeys.has(`${i.kind}:${i.refId}`));

  // What the items cost on their own, for the "you save" line
  const priceOf = (kind: string, id: string) =>
    kind === 'course' ? courses.data?.find((c) => c.id === id)?.price ?? 0 : series.data?.find((s) => s.id === id)?.price ?? 0;
  const separate = b.items.reduce((sum, i) => sum + priceOf(i.kind, i.refId), 0);
  const saving = Math.max(0, separate - b.price);
  const free = b.price === 0;

  const buy = async () => {
    if (!user) return navigate('/login', { state: { from: location.pathname } });
    if (!free) return navigate(`/student/checkout/bundle/${b.id}`);
    setJoining(true);
    try {
      await createOrder('bundle', b.id);
      toast.success('Added to your library');
      qc.invalidateQueries();
      navigate('/student/library');
    } catch (e) {
      toast.error(e instanceof Error ? e.message.replace(/^.*?: /, '') : 'Could not add the bundle');
    } finally {
      setJoining(false);
    }
  };

  const off = percentOff(b.price, b.mrp);

  return (
    <div className="py-6 sm:py-8">
      <nav aria-label="Breadcrumb" className="mb-4 text-sm text-muted-foreground">
        <Link to="/bundles" className="hover:text-primary">
          Bundles
        </Link>{' '}
        / <span className="text-foreground">{b.title}</span>
      </nav>

      <div className="grid gap-8 lg:grid-cols-[1fr_22rem] lg:items-start">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline">{b.category}</Badge>
            <Badge variant="secondary">{b.items.length} items</Badge>
          </div>
          <h1 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">{b.title}</h1>
          <p className="mt-4 whitespace-pre-wrap leading-relaxed text-muted-foreground">{b.description}</p>

          <h2 className="mb-3 mt-8 text-xl font-bold">What is inside</h2>
          <ul className="space-y-3">
            {b.items.map((i) => {
              const own = ownedKeys.has(`${i.kind}:${i.refId}`);
              const Icon = i.kind === 'course' ? BookOpen : ClipboardList;
              return (
                <li key={`${i.kind}-${i.refId}`} className="flex items-center gap-4 rounded-lg border border-border bg-card p-4">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary">
                    <Icon className="h-5 w-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{i.title}</p>
                    <p className="text-sm text-muted-foreground">{i.kind === 'course' ? 'Course' : 'Test series'}</p>
                  </div>
                  {own ? (
                    <span className="flex items-center gap-1.5 text-sm font-medium text-success">
                      <CheckCircle2 className="h-4 w-4" /> You have this
                    </span>
                  ) : (
                    <span className="text-sm text-muted-foreground line-through">{priceOf(i.kind, i.refId) > 0 ? inr(priceOf(i.kind, i.refId)) : ''}</span>
                  )}
                </li>
              );
            })}
          </ul>
        </div>

        <aside className="rounded-lg border border-border bg-card p-5 lg:sticky lg:top-24">
          {ownedAll ? (
            <p className="mb-4 font-semibold text-success">You already have everything in this bundle</p>
          ) : (
            <div className="mb-4">
              {free ? (
                <p className="text-3xl font-extrabold text-success">Free</p>
              ) : (
                <p className="text-3xl font-extrabold">
                  {inr(b.price)} {b.mrp > b.price && <span className="text-base font-normal text-muted-foreground line-through">{inr(b.mrp)}</span>}
                </p>
              )}
              {off > 0 && <p className="text-sm font-semibold text-success">{off}% off</p>}
              {saving > 0 && <p className="mt-1 text-sm text-muted-foreground">You save {inr(saving)} compared with buying each separately.</p>}
            </div>
          )}

          {ownedAll ? (
            <Button asChild variant="outline" className="h-12 w-full text-base font-semibold">
              <Link to="/student/library">Open my library</Link>
            </Button>
          ) : (
            <Button className="h-12 w-full text-base font-semibold" loading={joining} onClick={buy}>
              {!user ? 'Log in to continue' : free ? 'Get for free' : 'Buy bundle'}
            </Button>
          )}
        </aside>
      </div>
    </div>
  );
}
