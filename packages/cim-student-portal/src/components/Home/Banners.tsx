import { Link } from 'react-router';
import { ArrowRight, Megaphone } from 'lucide-react';
import { Button, cn, safeLink, type HomeBanner } from 'cim-atoms';
import { useHomeContent } from '@/hooks/useHomeContent';
import { Rail } from './motion';

function Go({ to, className, children }: { to: string; className?: string; children: React.ReactNode }) {
  return to.startsWith('/') ? (
    <Link to={to} className={className}>
      {children}
    </Link>
  ) : (
    <a href={to} target="_blank" rel="noopener noreferrer" className={className}>
      {children}
    </a>
  );
}

export function NoticeLine() {
  const { notice, noticeLink } = useHomeContent();
  if (!notice) return null;
  const to = safeLink(noticeLink);
  const body = (
    <>
      <Megaphone className="h-4 w-4 shrink-0" />
      <span className="min-w-0 flex-1">{notice}</span>
      {to && <ArrowRight className="h-4 w-4 shrink-0" />}
    </>
  );
  const look = 'mt-4 flex items-center gap-3 rounded-lg border border-gold/50 bg-gold/15 px-4 py-3 text-sm font-semibold';
  return to ? (
    <Go to={to} className={look}>
      {body}
    </Go>
  ) : (
    <p className={look}>{body}</p>
  );
}

function Banner({ banner }: { banner: HomeBanner }) {
  const to = safeLink(banner.link);
  const words = banner.title || banner.text || banner.buttonLabel;
  const picture = banner.image && <img src={banner.image} alt={words ? '' : 'Banner'} className="absolute inset-0 h-full w-full object-cover" />;
  const box = 'relative flex min-h-44 overflow-hidden rounded-2xl bg-primary text-primary-foreground aspect-[16/9] sm:aspect-[8/3]';

  // A picture on its own is the whole link
  if (!words) return to ? <Go to={to} className={box}>{picture}</Go> : <div className={box}>{picture}</div>;

  return (
    <div className={box}>
      {picture}
      <div className={cn('relative flex w-full flex-col justify-end gap-2 p-5 sm:p-8', banner.image && 'bg-gradient-to-t from-black/80 via-black/35 to-transparent text-white')}>
        {banner.title && <h2 className="text-xl font-extrabold leading-tight sm:text-3xl">{banner.title}</h2>}
        {banner.text && <p className="max-w-xl text-sm opacity-90 sm:text-base">{banner.text}</p>}
        {to && (
          <Button asChild className="h-11 self-start bg-gold px-5 font-semibold text-gold-foreground hover:bg-gold/90">
            <Go to={to}>
              {banner.buttonLabel || 'Open'} <ArrowRight />
            </Go>
          </Button>
        )}
      </div>
    </div>
  );
}

/** The admin's banners. Nothing is drawn while there are none. */
export function Banners() {
  const banners = useHomeContent().banners.filter((b) => !b.hidden && (b.image || b.title));
  if (!banners.length) return null;
  if (banners.length === 1)
    return (
      <section className="pt-4" aria-label="Banner">
        <Banner banner={banners[0]} />
      </section>
    );
  return (
    <section className="pt-4" aria-label="Banners">
      <Rail label="Banners">
        {banners.map((b, i) => (
          <div key={i} className="w-[88%] shrink-0 snap-start lg:w-[78%]">
            <Banner banner={b} />
          </div>
        ))}
      </Rail>
    </section>
  );
}
