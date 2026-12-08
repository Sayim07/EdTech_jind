import { Link, Outlet } from 'react-router';
import { ArrowLeft, Check } from 'lucide-react';
import Logo from '../assets/logo.png';

const perks = ['Your lessons, from where you left off', 'Timed tests with a full report', 'Certificates anyone can verify'];

/**
 * Shared frame for /student/login and /student/sign-up.
 * Designed for phones first: a navy brand header with the form on a sheet that rises over it.
 * From large screens up the two sit side by side.
 */
export default function AuthLayout() {
  return (
    <div className="flex min-h-dvh flex-col bg-[#0b1433] text-white lg:grid lg:grid-cols-[1fr_1.1fr]">
      <aside className="relative isolate flex flex-col overflow-hidden px-6 pb-14 pt-[calc(1rem+var(--sat))] text-center lg:justify-between lg:p-14 lg:text-left">
        <div aria-hidden="true" className="pointer-events-none absolute -left-32 -top-32 -z-10 h-96 w-96 rounded-full bg-[radial-gradient(closest-side,rgb(200_16_46/0.5),transparent)]" />
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-40 -right-32 -z-10 h-96 w-96 rounded-full bg-[radial-gradient(closest-side,rgb(59_90_220/0.55),transparent)]" />

        <Link to="/" className="inline-flex h-11 items-center gap-2 self-start text-sm font-semibold text-white/80 hover:text-white">
          <ArrowLeft className="h-4 w-4" /> Home
        </Link>

        <div>
          <span className="mx-auto flex h-24 w-24 items-center justify-center rounded-full bg-white shadow-xl lg:mx-0 lg:h-36 lg:w-36">
            <img src={Logo} alt="Central Institute of Management" className="w-[84%]" />
          </span>
          <p className="mt-4 text-2xl font-extrabold tracking-tight lg:mt-8 lg:text-5xl lg:leading-[1.1]">
            Professionals in <span className="font-serif font-medium italic text-gold">management</span>
          </p>
          <ul className="mt-8 hidden space-y-3 lg:block">
            {perks.map((perk) => (
              <li key={perk} className="flex items-start gap-3 text-white/90">
                <Check className="mt-0.5 h-5 w-5 shrink-0 text-gold" />
                {perk}
              </li>
            ))}
          </ul>
        </div>

        <p className="hidden text-sm text-white/60 lg:block">© {new Date().getFullYear()} Central Institute of Management</p>
      </aside>

      <main className="relative -mt-8 flex flex-1 flex-col rounded-t-[2rem] bg-background px-5 pb-[calc(2rem+var(--sab))] pt-8 text-foreground shadow-[0_-12px_40px_rgb(0_0_0/0.25)] sm:px-8 lg:mt-0 lg:min-h-dvh lg:justify-center lg:rounded-none lg:shadow-none">
        <div className="mx-auto w-full max-w-md">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
