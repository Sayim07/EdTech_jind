import { Link } from 'react-router';
import { BookOpen, ClipboardList, Layers, ShieldCheck } from 'lucide-react';
import { Badge, cn, percentOff } from 'cim-atoms';
import type { Bundle, Course, ProductKind, TestSeries } from 'cim-atoms';

const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;

export interface Product {
  kind: ProductKind;
  id: string;
  title: string;
  subtitle?: string;
  category: string;
  price: number;
  mrp: number;
  coverUrl?: string;
  href: string;
  /** Short facts shown under the title */
  facts: string[];
  proctored?: boolean;
  createdAt?: number;
}

export const courseProduct = (c: Course): Product => ({
  kind: 'course',
  id: c.id,
  title: c.title,
  subtitle: c.subtitle,
  category: c.category,
  price: c.price,
  mrp: c.mrp,
  coverUrl: c.coverUrl,
  href: `/courses/${c.id}`,
  facts: [`${c.lessonCount ?? 0} lessons`, c.language],
  createdAt: c.createdAt,
});

export const seriesProduct = (s: TestSeries): Product => ({
  kind: 'series',
  id: s.id,
  title: s.title,
  subtitle: s.subtitle,
  category: s.category,
  price: s.price,
  mrp: s.mrp,
  coverUrl: s.coverUrl,
  href: `/test-series/${s.id}`,
  facts: [`${s.testCount ?? 0} tests`, 'MCQ'],
  proctored: s.proctored,
  createdAt: s.createdAt,
});

export const bundleProduct = (b: Bundle): Product => ({
  kind: 'bundle',
  id: b.id,
  title: b.title,
  subtitle: b.subtitle,
  category: b.category,
  price: b.price,
  mrp: b.mrp,
  coverUrl: b.coverUrl,
  href: `/bundles/${b.id}`,
  facts: [`${b.items.length} items`],
  createdAt: b.createdAt,
});

const KIND = {
  course: { label: 'Course', icon: BookOpen, banner: 'bg-primary' },
  series: { label: 'Test series', icon: ClipboardList, banner: 'bg-[oklch(0.28_0.12_300)]' },
  bundle: { label: 'Bundle', icon: Layers, banner: 'bg-[oklch(0.3_0.08_90)]' },
} as const;

export function ProductCard({ product, owned, className }: { product: Product; owned?: boolean; className?: string }) {
  const meta = KIND[product.kind];
  const Icon = meta.icon;
  const off = percentOff(product.price, product.mrp);
  const free = product.price === 0;

  return (
    <article
      className={cn(
        'group flex flex-col overflow-hidden rounded-xl border border-border bg-card transition-all duration-200 hover:-translate-y-1 hover:shadow-lg motion-reduce:transition-none motion-reduce:hover:translate-y-0',
        className,
      )}
    >
      <Link to={product.href} className="block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <div className={cn('relative aspect-[16/9] overflow-hidden text-white', meta.banner)}>
          {product.coverUrl ? (
            <img src={product.coverUrl} alt="" loading="lazy" className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105 motion-reduce:transform-none" />
          ) : (
            <div className="relative flex h-full flex-col justify-end p-4">
              <Icon className="absolute -bottom-2 -right-2 h-24 w-24 opacity-15" aria-hidden="true" />
              <p className="text-xs font-semibold uppercase tracking-wide text-gold">{product.category}</p>
              <p className="mt-0.5 text-lg font-bold">{meta.label}</p>
            </div>
          )}
          <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
            {free ? (
              <Badge className="border-transparent bg-success text-white">Free</Badge>
            ) : (
              off > 0 && <Badge className="border-transparent bg-gold text-gold-foreground">{off}% off</Badge>
            )}
            {owned && <Badge className="border-transparent bg-white text-primary">Yours</Badge>}
          </div>
        </div>
      </Link>

      <div className="flex flex-1 flex-col p-4 sm:p-5">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <span className="font-semibold text-gold-foreground dark:text-gold">{meta.label}</span>
          <span aria-hidden="true">·</span>
          <span>{product.category}</span>
        </div>

        <h3 className="mt-1.5 line-clamp-2 font-bold leading-snug">
          <Link to={product.href} className="hover:text-primary">
            {product.title}
          </Link>
        </h3>
        {product.subtitle && <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{product.subtitle}</p>}

        <ul className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
          {product.facts.map((f) => (
            <li key={f}>{f}</li>
          ))}
          {product.proctored && (
            <li className="flex items-center gap-1">
              <ShieldCheck className="h-4 w-4 text-primary" /> Proctored
            </li>
          )}
        </ul>

        <div className="mt-auto flex items-end justify-between gap-3 pt-4">
          <div>
            {free ? (
              <p className="text-xl font-extrabold text-success">Free</p>
            ) : (
              <p className="text-xl font-extrabold">
                {inr(product.price)}{' '}
                {product.mrp > product.price && <span className="text-sm font-normal text-muted-foreground line-through">{inr(product.mrp)}</span>}
              </p>
            )}
          </div>
          <Link
            to={product.href}
            className="inline-flex h-10 items-center rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
          >
            {owned ? 'Open' : 'View'}
          </Link>
        </div>
      </div>
    </article>
  );
}
