import { NavLink, useLocation } from 'react-router';
import { BookOpen, GraduationCap, Home, Library, LogIn, User } from 'lucide-react';
import { useAuthStore } from '@/store/auth';
import { useGoToSection } from '@/hooks/useGoToSection';
import { useT } from '@/lib/i18n';

const itemBase =
  'flex-1 flex flex-col items-center justify-center gap-0.5 min-h-14 text-[11px] font-medium transition-colors';
const idle = 'text-muted-foreground';
const active = 'text-primary font-semibold';

export function MobileBottomNav() {
  const { pathname } = useLocation();
  const { user } = useAuthStore();
  const goTo = useGoToSection();
  const t = useT();

  // Hidden during an active exam so nothing navigates away by accident
  if (['/exam', '/student/learn', '/student/test/', '/student/checkout', '/student/chat'].some((p) => pathname.startsWith(p))) return null;

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `${itemBase} ${isActive ? active : idle}`;

  return (
    <>
      <nav
        aria-label="Primary"
        className="md:hidden fixed bottom-0 inset-x-0 z-50 bg-card border-t border-border pb-safe"
      >
        <div className="flex items-stretch">
          <NavLink to="/" end className={linkClass}>
            <Home className="w-5 h-5" />
            <span>{t('Home')}</span>
          </NavLink>

          <NavLink to="/explore" className={linkClass}>
            <Library className="w-5 h-5" />
            <span>{t('Explore')}</span>
          </NavLink>

          <button type="button" onClick={() => goTo('subjects')} className={`${itemBase} ${idle}`}>
            <BookOpen className="w-5 h-5" />
            <span>{t('Practice')}</span>
          </button>

          {user ? (
            <>
              <NavLink to="/student/library" className={linkClass}>
                <GraduationCap className="w-5 h-5" />
                <span>{t('Library')}</span>
              </NavLink>
              <NavLink to="/student/profile" className={linkClass}>
                <User className="w-5 h-5" />
                <span>{t('Profile')}</span>
              </NavLink>
            </>
          ) : (
            <NavLink to="/student/login" className={`${itemBase} text-primary font-semibold`}>
              <LogIn className="w-5 h-5" />
              <span>{t('Login')}</span>
            </NavLink>
          )}
        </div>
      </nav>

    </>
  );
}
