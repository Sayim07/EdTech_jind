import { SUBJECTS } from 'cim-atoms';
import { useEffect, useState } from 'react';
import { Link, Navigate, NavLink, Outlet, useLocation } from 'react-router';
import {
  BookOpen,
  CalendarClock,
  FileText,
  Flag,
  Globe,
  GraduationCap,
  IndianRupee,
  Megaphone,
  Inbox,
  MessagesSquare,
  Settings,
  Camera,
  CircleHelp,
  ClipboardCheck,
  ClipboardList,
  CreditCard,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  Server,
  Tag,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import { Button, CimLoader, cn } from 'cim-atoms';
import GlobalSearch from '@/components/GlobalSearch';
import { NotificationBell } from 'cim-atoms/connected/school';
import { getChapter, getTopic } from '../store';
import { useAuthStore } from '@/store/auth';
import { PANEL_NAMES, canEnter, hasSection, homeOf, panelOf, subPath } from '@/lib/panel';
import Logo from '../assets/logo.png';

type NavItem = {
  to: string;
  label: string;
  icon: typeof LayoutDashboard;
  end?: boolean;
  /** Extra path prefixes that should also light this item up */
  also?: string[];
};

const QUESTION_BANK_SUBJECTS: readonly string[] = SUBJECTS;

// Addresses here are relative to the area: /courses is /admin/courses or /faculty/courses
const NAV: NavItem[] = [
  { to: '', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/courses', label: 'Courses', icon: BookOpen },
  { to: '/test-series', label: 'Test series', icon: ClipboardList },
  { to: '/bundles', label: 'Bundles', icon: Package },
  { to: '/enquiries', label: 'Enquiries', icon: MessageSquare },
  { to: '/students', label: 'Students', icon: Users },
  { to: '/batches', label: 'Batches', icon: GraduationCap },
  { to: '/chat', label: 'Chat', icon: MessagesSquare },
  { to: '/announcements', label: 'Announcements', icon: Megaphone },
  { to: '/live-classes', label: 'Live classes', icon: CalendarClock },
  { to: '/submissions', label: 'Assignments', icon: ClipboardCheck },
  {
    to: '/question-bank',
    label: 'Question bank',
    icon: CircleHelp,
    also: [...QUESTION_BANK_SUBJECTS.map((s) => `/${s}`), '/review', '/questions', '/upload'],
  },
  { to: '/papers', label: 'Previous-year papers', icon: FileText },
  { to: '/feedbacks', label: 'Reported questions', icon: Flag },
  { to: '/applications', label: 'Applications', icon: Inbox },
  { to: '/proctoring', label: 'Proctoring', icon: Camera },
  { to: '/payments', label: 'Orders', icon: CreditCard, also: ['/invoices'] },
  { to: '/fees', label: 'Fees', icon: IndianRupee },
  { to: '/coupons', label: 'Coupons', icon: Tag },
  { to: '/users', label: 'Staff', icon: UserCog },
  { to: '/website', label: 'Website', icon: Globe },
  { to: '/settings', label: 'Settings', icon: Settings },
  { to: '/system', label: 'System', icon: Server },
];

function titleFor(pathname: string) {
  const clean = subPath(pathname);
  if (clean === '/') return 'Dashboard';
  if (clean.startsWith('/system')) return 'System';
  if (clean.startsWith('/courses/new')) return 'New course';
  if (clean.startsWith('/courses/')) return 'Edit course';
  if (clean.startsWith('/courses')) return 'Courses';
  if (clean.startsWith('/students')) return 'Students';
  if (clean.startsWith('/batches')) return 'Batches';
  if (clean.startsWith('/chat')) return 'Chat';
  if (clean.startsWith('/announcements')) return 'Announcements';
  if (clean.startsWith('/live-classes')) return 'Live classes';
  if (clean.startsWith('/papers')) return 'Previous-year papers';
  if (clean.startsWith('/fees')) return 'Fees';
  if (clean.startsWith('/invoices')) return 'Invoice';
  if (clean.startsWith('/upload')) return 'Bulk upload';
  if (clean.startsWith('/settings')) return 'Settings';
  if (clean.startsWith('/website')) return 'Website';
  if (clean.startsWith('/submissions')) return 'Assignments';
  if (clean.startsWith('/feedbacks')) return 'Reported questions';
  if (clean.startsWith('/applications')) return 'Applications';
  if (clean.startsWith('/enquiries') || clean.startsWith('/messages')) return 'Enquiries';
  if (clean.startsWith('/payments')) return 'Orders and revenue';
  if (clean.startsWith('/test-series/new')) return 'New test series';
  if (clean.startsWith('/test-series/')) return 'Edit test series';
  if (clean.startsWith('/test-series')) return 'Test series';
  if (clean.startsWith('/bundles')) return 'Bundles';
  if (clean.startsWith('/coupons')) return 'Coupons';
  if (clean.startsWith('/proctoring')) return 'Proctoring';
  if (clean.startsWith('/users')) return 'Staff';
  if (clean.startsWith('/review')) return 'Questions for review';
  if (clean.startsWith('/questions/')) return 'Question editor';
  if (clean.startsWith('/question-bank/unmapped')) return 'Unmapped questions';
  if (clean.startsWith('/question-bank')) return 'Question bank';

  const parts = clean.split('/').filter(Boolean);
  if (parts.length === 1) return 'Chapters';
  if (parts.length === 2) return 'Topics';
  return 'Questions';
}

/** Breadcrumbs for the question-bank pages, which nest subject > chapter > topic */
function crumbsFor(pathname: string) {
  const parts = subPath(pathname).split('/').filter(Boolean);
  const base = `/${panelOf(pathname)}`;
  const first = parts[0];
  if (!first || !QUESTION_BANK_SUBJECTS.includes(first)) return [];

  const topic = getTopic();
  const chapter = getChapter();
  const crumbs = [{ title: 'Question bank', href: `${base}/question-bank` }];
  let href = base;

  parts.forEach((part, index) => {
    href += `/${part}`;
    let title = part.replace(/[-_]/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
    if (index === 1 && chapter && (part.toLowerCase() === chapter.id.toLowerCase() || part === chapter.name)) {
      title = chapter.name;
    }
    if (index === 2 && topic && (part.toLowerCase() === topic.id.toLowerCase() || part === topic.name)) {
      title = topic.name;
    }
    crumbs.push({ title, href });
  });
  return crumbs;
}

function isItemActive(item: NavItem, pathname: string) {
  const here = subPath(pathname);
  if (item.end) return here === '/';
  return [item.to, ...(item.also ?? [])].some((p) => here === p || here.startsWith(`${p}/`));
}

function AdminLayout() {
  const { pathname } = useLocation();
  const { user, loading, signOut } = useAuthStore();

  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem('admin:sidebar-collapsed') === '1';
    } catch {
      return false;
    }
  });
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem('admin:sidebar-collapsed', collapsed ? '1' : '0');
    } catch {
      /* storage can be blocked; the preference just will not persist */
    }
  }, [collapsed]);

  useEffect(() => setMobileOpen(false), [pathname]);
  useEffect(() => {
    document.title = `${titleFor(pathname)} · CIM India ${PANEL_NAMES[panelOf(pathname)]}`;
  }, [pathname]);

  if (loading) return <CimLoader fullPage />;
  const panel = panelOf(pathname);
  if (!user || !canEnter(user.role, panel)) {
    // One login page for everyone; it sends them back here, or to their own panel
    window.location.replace(`/login?next=${encodeURIComponent(pathname)}`);
    return <CimLoader fullPage />;
  }
  const areas = user.role === 'faculty' ? user.areas : null;
  const home = homeOf(panel, areas);
  // A teacher with this page switched off is sent to one they do have
  if (!hasSection(panel, pathname, areas) && pathname !== home) return <Navigate to={home} replace />;

  const nav = NAV.map((item) => ({ ...item, href: `/${panel}${item.to}` })).filter((item) => hasSection(panel, item.href, areas));

  const crumbs = crumbsFor(pathname);
  const initial = (user.name || user.email || 'A').charAt(0).toUpperCase();

  const sidebar = (compact: boolean) => (
    <div className="flex h-full flex-col">
      <div className={cn('flex h-16 shrink-0 items-center border-b border-border px-4', compact && 'justify-center px-2')}>
        <Link to={home} className="flex items-center gap-2 rounded-md bg-white p-1" aria-label="Dashboard">
          <img src={Logo} alt="Central Institute of Management" className={cn('h-9 w-auto', compact && 'h-8 w-8 object-cover object-left')} />
        </Link>
      </div>

      <nav aria-label={PANEL_NAMES[panel]} className="flex-1 space-y-1 overflow-y-auto p-3">
        {nav.map((item) => {
          const active = isItemActive(item, pathname);
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.href}
              end={item.end}
              title={compact ? item.label : undefined}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'flex h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors',
                compact && 'justify-center px-0',
                active
                  ? 'bg-secondary text-primary'
                  : 'text-muted-foreground hover:bg-muted hover:text-foreground',
              )}
            >
              <Icon className="h-5 w-5 shrink-0" />
              {!compact && <span>{item.label}</span>}
            </NavLink>
          );
        })}
      </nav>

      <div className="border-t border-border p-3">
        <button
          type="button"
          onClick={() => setCollapsed((v) => !v)}
          className={cn(
            'hidden h-11 w-full items-center gap-3 rounded-lg px-3 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground lg:flex',
            compact && 'justify-center px-0',
          )}
          aria-label={compact ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {compact ? <PanelLeftOpen className="h-5 w-5" /> : <PanelLeftClose className="h-5 w-5" />}
          {!compact && 'Collapse'}
        </button>

        <div className={cn('mt-2 flex items-center gap-3 rounded-lg p-2', compact && 'justify-center p-0')}>
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">
            {initial}
          </span>
          {!compact && (
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{user.name || PANEL_NAMES[panel]}</p>
              <p className="truncate text-xs text-muted-foreground">{user.email}</p>
            </div>
          )}
          {!compact && (
            <button
              type="button"
              onClick={() => signOut()}
              aria-label="Log out"
              className="rounded-md p-2 text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <LogOut className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-dvh bg-muted/30 text-foreground">
      {/* Desktop sidebar */}
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-40 hidden print:!hidden border-r border-border bg-card transition-[width] duration-200 lg:block',
          collapsed ? 'w-[4.5rem]' : 'w-64',
        )}
      >
        {sidebar(collapsed)}
      </aside>

      {/* Mobile and tablet drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            aria-label="Close menu"
            className="absolute inset-0 bg-black/50"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="absolute inset-y-0 left-0 w-72 max-w-[85vw] bg-card shadow-xl">
            <button
              type="button"
              aria-label="Close menu"
              className="absolute right-2 top-3 rounded-md p-2 text-muted-foreground hover:bg-muted"
              onClick={() => setMobileOpen(false)}
            >
              <X className="h-5 w-5" />
            </button>
            {sidebar(false)}
          </aside>
        </div>
      )}

      <div className={cn('transition-[padding] duration-200', collapsed ? 'lg:pl-[4.5rem]' : 'lg:pl-64')}>
        <header className="print:hidden sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-border bg-card/95 px-4 backdrop-blur sm:px-6">
          <Button
            variant="ghost"
            className="size-10 p-0 lg:hidden"
            onClick={() => setMobileOpen(true)}
            aria-label="Open menu"
          >
            <Menu className="h-5 w-5" />
          </Button>

          <div className="min-w-0">
            <h1 className="truncate text-lg font-bold">{titleFor(pathname)}</h1>
            {panel !== 'admin' && <span className="sr-only">{PANEL_NAMES[panel]} area</span>}
            {crumbs.length > 0 && (
              <nav aria-label="Breadcrumb" className="hidden items-center gap-1.5 text-xs text-muted-foreground sm:flex">
                {crumbs.map((crumb, i) => (
                  <span key={crumb.href} className="flex items-center gap-1.5">
                    {i > 0 && <span>/</span>}
                    <Link
                      to={crumb.href}
                      className={i === crumbs.length - 1 ? 'font-medium text-foreground' : 'hover:text-primary'}
                    >
                      {crumb.title}
                    </Link>
                  </span>
                ))}
              </nav>
            )}
          </div>
          <div className="ml-auto flex min-w-0 flex-1 items-center justify-end gap-1">
            <GlobalSearch pages={nav.map(({ label, href }) => ({ label, href }))} />
            <NotificationBell />
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

export default AdminLayout;
