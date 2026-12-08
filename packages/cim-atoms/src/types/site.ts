// What an admin can change on the public website, saved as settings/home.

export interface HomeBanner {
  /** Picture address. A banner needs a picture or a heading. */
  image?: string;
  title?: string;
  text?: string;
  buttonLabel?: string;
  /** A page on this site (/test-series) or a full https:// address */
  link?: string;
  hidden?: boolean;
}

export interface HomeContent {
  eyebrow: string;
  title: string;
  highlight: string;
  subtitle: string;
  /** A one-line notice across the top of the home page. Empty hides it. */
  notice: string;
  noticeLink: string;
  banners: HomeBanner[];
  about: string;
  phone: string;
  whatsapp: string;
  email: string;
  address: string;
  facebook: string;
  instagram: string;
  youtube: string;
}

export const MAX_BANNERS = 8;

export const HOME_DEFAULTS: HomeContent = {
  eyebrow: 'NEET & JEE preparation · Kolkata',
  title: 'Learn, test and',
  highlight: 'rank higher',
  subtitle: 'Video courses with locked notes, proctored MCQ test series with real rank and percentile, and chapter-wise practice from your own teachers.',
  notice: '',
  noticeLink: '',
  banners: [],
  about: 'Video courses, proctored MCQ test series and chapter-wise practice for NEET and JEE aspirants.',
  phone: '+91 90077 28628',
  whatsapp: '',
  email: '',
  address: 'Dum Dum, Nagerbazar, Kolkata - 700074',
  facebook: '',
  instagram: '',
  youtube: '',
};

/** These may be left empty on purpose; anything else falls back to the usual wording. */
const OPTIONAL: (keyof HomeContent)[] = ['highlight', 'notice', 'noticeLink', 'whatsapp', 'email', 'facebook', 'instagram', 'youtube'];

export function homeContent(saved?: Partial<HomeContent> | null): HomeContent {
  const out = { ...HOME_DEFAULTS };
  for (const key of Object.keys(HOME_DEFAULTS) as (keyof HomeContent)[]) {
    if (key === 'banners') continue;
    const value = saved?.[key];
    if (typeof value === 'string' && (value.trim() || OPTIONAL.includes(key))) out[key] = value.trim();
  }
  out.banners = Array.isArray(saved?.banners) ? saved.banners.slice(0, MAX_BANNERS) : [];
  return out;
}

/** Only pages of this site and https addresses are ever linked to. */
export const safeLink = (link?: string) => {
  const v = (link ?? '').trim();
  return /^\/(?![/\\])/.test(v) || /^https:\/\//i.test(v) ? v : '';
};

export const telLink = (phone: string) => `tel:${phone.replace(/[^+\d]/g, '')}`;
export const whatsappLink = (phone: string) => `https://wa.me/${phone.replace(/\D/g, '')}`;
export const mapsLink = (address: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
