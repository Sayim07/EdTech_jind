import { useSyncExternalStore } from 'react';
import Logo from '../assets/logo.png';
import { Link, NavLink, useNavigate } from 'react-router';
import { CalendarClock, ChevronDown, FileText, GraduationCap, History, LogIn, LogOut, MessagesSquare, Settings, Smartphone, TrendingUp, User } from 'lucide-react';
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from 'cim-atoms';
import { NotificationBell } from 'cim-atoms/connected/school';
import { useT } from '@/lib/i18n';
import { useAuthStore } from '@/store/auth';
import { useGoToSection } from '@/hooks/useGoToSection';
import { installState, subscribeInstall } from '@/lib/install';

const navBase =
  'px-3 py-2 rounded-md text-sm font-medium whitespace-nowrap transition-colors';
const navIdle = 'text-muted-foreground hover:text-foreground hover:bg-muted';

const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  `${navBase} ${isActive ? 'text-primary bg-secondary' : navIdle}`;

export function Header({ hideActionButton }: { hideActionButton?: boolean }) {
  const navigate = useNavigate();
  const goTo = useGoToSection();
  const t = useT();
  const { user, signOut, loading } = useAuthStore();
  const installed = useSyncExternalStore(subscribeInstall, installState) === 'installed';

  const onHomeClick = () => {
    navigate('/');
    setTimeout(() => window.scrollTo({ top: 0, behavior: 'smooth' }), 200);
  };

  const initial = (user?.name || user?.email || 'S').charAt(0).toUpperCase();

  return (
    <>
      <header className="fixed top-0 inset-x-0 z-50 bg-background/95 backdrop-blur border-b border-border pt-safe">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-14 md:h-16 flex items-center justify-between gap-4">
          {/* Logo */}
          {hideActionButton ? (
            <span className="flex items-center gap-2.5"><img src={Logo} alt="Central Institute of Management" className="h-10 md:h-12 w-auto" /><span aria-hidden="true" className="text-lg font-extrabold tracking-tight text-primary">CIM<span className="text-brand"> India</span></span></span>
          ) : (
            <button
              type="button"
              onClick={onHomeClick}
              aria-label="Central Institute of Management home"
              className="shrink-0 rounded-md focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="flex items-center gap-2.5"><img src={Logo} alt="Central Institute of Management" className="h-10 md:h-12 w-auto" /><span aria-hidden="true" className="text-lg font-extrabold tracking-tight text-primary">CIM<span className="text-brand"> India</span></span></span>
            </button>
          )}

          {/* Tablet and desktop navigation */}
          {!hideActionButton && (
            <nav className="hidden md:flex items-center gap-1" aria-label="Main">
              <NavLink to="/" end className={navLinkClass}>
                {t('Home')}
              </NavLink>
              <NavLink to="/programmes" className={navLinkClass}>
                {t('Programmes')}
              </NavLink>
              <NavLink to="/test-series" className={navLinkClass}>
                {t('Test series')}
              </NavLink>
              <NavLink to="/courses" className={navLinkClass}>
                {t('Courses')}
              </NavLink>
              <button
                type="button"
                onClick={() => goTo('subjects')}
                className={`${navBase} ${navIdle}`}
              >
                {t('Practice')}
              </button>
              {user && (
                <>
                  <NavLink to="/student/library" className={navLinkClass}>
                    {t('My library')}
                  </NavLink>
                </>
              )}
              <button
                type="button"
                onClick={() => goTo('contact')}
                className={`${navBase} ${navIdle}`}
              >
                {t('Contact')}
              </button>
            </nav>
          )}

          {/* Account */}
          <div className="flex items-center gap-1">
            {!hideActionButton && (
              <Button asChild className="hidden h-10 bg-brand px-4 font-semibold text-brand-foreground hover:bg-brand/90 lg:inline-flex">
                <Link to="/apply">{t('Apply')}</Link>
              </Button>
            )}
            {!installed && !hideActionButton && (
              <Button asChild variant="ghost" className="h-10 gap-1.5 px-2.5 font-semibold text-primary">
                <Link to="/get-app" aria-label={t('Get the app')}>
                  <Smartphone />
                  <span className="hidden min-[400px]:inline md:hidden xl:inline">{t('Get the app')}</span>
                </Link>
              </Button>
            )}
            {user && !hideActionButton && <NotificationBell />}
            {!loading && !user && (
              <div className="flex items-center gap-2">
                <Button asChild variant="ghost" className="hidden sm:inline-flex h-10 px-4 font-semibold">
                  <Link to="/student/sign-up">{t('Sign up')}</Link>
                </Button>
                <Button asChild className="h-10 px-4 font-semibold">
                  <Link to="/student/login">
                    <LogIn />
                    {t('Login')}
                  </Link>
                </Button>
              </div>
            )}

            {!loading && user && (
              <DropdownMenu>
                <DropdownMenuTrigger className="flex items-center gap-2 h-10 pl-1.5 pr-2.5 rounded-full border border-border bg-card hover:bg-muted transition-colors text-sm font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  <span className="w-7 h-7 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xs font-bold">
                    {initial}
                  </span>
                  <span className="hidden sm:inline max-w-[140px] truncate">
                    {user.name || user.email?.split('@')[0]}
                  </span>
                  <ChevronDown className="w-4 h-4 text-muted-foreground" />
                </DropdownMenuTrigger>

                <DropdownMenuContent className="z-[999] w-56 p-1.5" side="bottom" align="end">
                  <div className="px-3 py-2 border-b border-border mb-1">
                    <p className="text-xs text-muted-foreground">{t('Signed in as')}</p>
                    <p className="text-sm font-medium truncate">{user.email}</p>
                  </div>
                  <DropdownMenuItem asChild className="cursor-pointer gap-2 px-3 py-2.5">
                    <Link to="/student/profile">
                      <User className="w-4 h-4" /> {t('My profile')}
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild className="cursor-pointer gap-2 px-3 py-2.5">
                    <Link to="/student/library">
                      <GraduationCap className="w-4 h-4" /> {t('My library')}
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild className="cursor-pointer gap-2 px-3 py-2.5">
                    <Link to="/student/history">
                      <History className="w-4 h-4" /> {t('Practice history')}
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild className="cursor-pointer gap-2 px-3 py-2.5">
                    <Link to="/student/history/wrong-answers">
                      <History className="w-4 h-4" /> {t('Wrong answers')}
                    </Link>
                  </DropdownMenuItem>
                  {([
                    ['/student/progress', 'My progress', TrendingUp],
                    ['/student/classes', 'Classes', CalendarClock],
                    ['/student/chat', 'Chat', MessagesSquare],
                    ['/student/papers', 'Previous-year papers', FileText],
                    ['/student/account', 'Account', Settings],
                    ['/get-app', 'Get the app', Smartphone],
                  ] as const).map(([to, label, Icon]) => (
                    <DropdownMenuItem key={to} asChild className="cursor-pointer gap-2 px-3 py-2.5">
                      <Link to={to}>
                        <Icon className="w-4 h-4" /> {t(label)}
                      </Link>
                    </DropdownMenuItem>
                  ))}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={signOut}
                    className="cursor-pointer gap-2 px-3 py-2.5 text-destructive focus:text-destructive"
                  >
                    <LogOut className="w-4 h-4" /> {t('Sign out')}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
        </div>
      </header>

    </>
  );
}
