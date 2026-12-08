import type { CSSProperties } from 'react';
import { Link, Outlet, useLocation } from 'react-router';
import { CourseSlides } from '@/components/CourseSlides';
import Logo from '../assets/logo.png';

const TABS = [
  { to: '/student/sign-up', label: 'Sign Up' },
  { to: '/login', label: 'Log In' },
];

// The login pages keep CIM's blue from the first site
const blue = { '--primary': '#0056d2', '--primary-foreground': '#ffffff', '--ring': '#0056d2' } as CSSProperties;

/**
 * Shared frame for login, sign-up and password reset: the form on the left, course photos on the right.
 * On phones the photos are a short band above the form.
 */
export default function AuthLayout() {
  const { pathname, state } = useLocation();
  const tabbed = TABS.some((tab) => tab.to === pathname);

  return (
    <div style={blue} className="flex min-h-dvh flex-col bg-background text-foreground lg:grid lg:h-dvh lg:grid-cols-2 lg:overflow-hidden">
      <aside className="h-[calc(max(140px,min(24dvh,240px))+var(--sat))] shrink-0 bg-[#002457] pt-[var(--sat)] lg:order-2 lg:h-full lg:pt-0">
        <CourseSlides />
      </aside>

      <main className="flex flex-1 px-5 pb-[calc(1.5rem+var(--sab))] pt-4 sm:px-10 lg:order-1 lg:min-h-0 lg:overflow-y-auto lg:px-16 lg:py-6">
        <div className="m-auto w-full max-w-md">
          <Link to="/" aria-label="CIM India home" className="mx-auto mb-4 block w-fit rounded-md">
            <img src={Logo} alt="Central Institute of Management" className="h-14 sm:h-20" />
          </Link>

          {tabbed && (
            <nav aria-label="Account" className="mb-5 grid grid-cols-2 gap-1 rounded-lg bg-muted p-1">
              {TABS.map((tab) => (
                <Link
                  key={tab.to}
                  to={tab.to}
                  state={state}
                  replace
                  aria-current={pathname === tab.to ? 'page' : undefined}
                  className={`flex h-10 items-center justify-center rounded-md text-sm font-semibold transition ${
                    pathname === tab.to ? 'bg-primary text-primary-foreground' : 'text-foreground hover:bg-background'
                  }`}
                >
                  {tab.label}
                </Link>
              ))}
            </nav>
          )}

          <Outlet />
        </div>
      </main>
    </div>
  );
}
