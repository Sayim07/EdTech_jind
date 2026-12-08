import { useMemo, useState } from 'react';
import { useLocation } from 'react-router';
import { Search } from 'lucide-react';
import { Skeleton, cn } from 'cim-atoms';
import { usePublishedCourses } from '@/hooks/courses';
import { usePublishedBundles, usePublishedSeries } from '@/hooks/shop';
import { ProductCard, bundleProduct, courseProduct, seriesProduct, type Product } from '@/components/Shop/ProductCard';

type Tab = 'all' | 'course' | 'series' | 'bundle';
type Price = 'all' | 'free' | 'paid';

const TABS: { id: Tab; label: string }[] = [
  { id: 'all', label: 'Everything' },
  { id: 'course', label: 'Courses' },
  { id: 'series', label: 'Test series' },
  { id: 'bundle', label: 'Bundles' },
];

const PRICES: { id: Price; label: string }[] = [
  { id: 'all', label: 'Any price' },
  { id: 'free', label: 'Free' },
  { id: 'paid', label: 'Paid' },
];

function tabFromPath(pathname: string): Tab {
  if (pathname.startsWith('/test-series')) return 'series';
  if (pathname.startsWith('/bundles')) return 'bundle';
  if (pathname.startsWith('/courses')) return 'course';
  return 'all';
}

const chip = (active: boolean) =>
  cn(
    'h-10 shrink-0 rounded-full border px-4 text-sm font-medium transition-colors',
    active ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-background hover:bg-muted',
  );

/** One place to browse everything that can be joined or bought. */
export default function Explore() {
  const { pathname, search: qs } = useLocation();
  const params = new URLSearchParams(qs);

  const [tab, setTab] = useState<Tab>(tabFromPath(pathname));
  const [price, setPrice] = useState<Price>((params.get('price') as Price) || 'all');
  const [category, setCategory] = useState(params.get('category') || 'All');
  const [search, setSearch] = useState('');

  const courses = usePublishedCourses();
  const series = usePublishedSeries();
  const bundles = usePublishedBundles();
  const loading = courses.isLoading || series.isLoading || bundles.isLoading;
  const failed = courses.isError || series.isError || bundles.isError;

  const all: Product[] = useMemo(
    () =>
      [
        ...(courses.data ?? []).map(courseProduct),
        ...(series.data ?? []).map(seriesProduct),
        ...(bundles.data ?? []).map(bundleProduct),
      ].sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0)),
    [courses.data, series.data, bundles.data],
  );

  const categories = useMemo(() => ['All', ...Array.from(new Set(all.map((p) => p.category)))], [all]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return all.filter(
      (p) =>
        (tab === 'all' || p.kind === tab) &&
        (price === 'all' || (price === 'free' ? p.price === 0 : p.price > 0)) &&
        (category === 'All' || p.category === category) &&
        (!q || p.title.toLowerCase().includes(q) || (p.subtitle ?? '').toLowerCase().includes(q)),
    );
  }, [all, tab, price, category, search]);

  const countFor = (t: Tab) => (t === 'all' ? all.length : all.filter((p) => p.kind === t).length);

  return (
    <div className="py-6 sm:py-8">
      <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Explore</h1>
      <p className="mt-1 text-muted-foreground">Free and paid courses, proctored test series and bundles that save you money.</p>

      <div className="mt-6 flex gap-2 overflow-x-auto" role="tablist" aria-label="Type">
        {TABS.map((t) => (
          <button key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)} className={chip(tab === t.id)}>
            {t.label}
            <span className="ml-1.5 text-xs opacity-70">{countFor(t.id)}</span>
          </button>
        ))}
      </div>

      <div className="mt-4 flex flex-col gap-3 lg:flex-row lg:items-center">
        <label className="relative lg:w-80">
          <span className="sr-only">Search</span>
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search"
            className="h-11 w-full rounded-md border border-input bg-background pl-9 pr-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </label>
        <div className="flex gap-2 overflow-x-auto" role="group" aria-label="Price">
          {PRICES.map((p) => (
            <button key={p.id} aria-pressed={price === p.id} onClick={() => setPrice(p.id)} className={chip(price === p.id)}>
              {p.label}
            </button>
          ))}
        </div>
        <div className="flex gap-2 overflow-x-auto" role="group" aria-label="Category">
          {categories.map((c) => (
            <button key={c} aria-pressed={category === c} onClick={() => setCategory(c)} className={chip(category === c)}>
              {c}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-6">
        {loading && (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3" role="status" aria-label="Loading">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-72" />
            ))}
          </div>
        )}
        {failed && <p role="alert" className="text-sm text-destructive">Could not load everything. Please try again.</p>}

        {!loading && !failed && visible.length === 0 && (
          <div className="rounded-lg border border-dashed border-border p-12 text-center">
            <p className="font-medium">Nothing matches</p>
            <p className="mt-1 text-sm text-muted-foreground">Try a different type, price or search.</p>
          </div>
        )}

        {visible.length > 0 && (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {visible.map((p) => (
              <ProductCard key={`${p.kind}-${p.id}`} product={p} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
