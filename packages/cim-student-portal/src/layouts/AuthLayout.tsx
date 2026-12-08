import { Link, Outlet } from 'react-router';
import { Check } from 'lucide-react';
import Logo from '../assets/logo.png';

const perks = [
  'Every test result saved to your history',
  'Revise the questions you got wrong',
  'Chapter-wise practice for NEET and JEE',
];

/** Shared frame for /student/login and /student/sign-up */
export default function AuthLayout() {
  return (
    <div className="min-h-dvh grid md:grid-cols-2 bg-background text-foreground">
      {/* Brand panel: tablet and desktop only */}
      <aside className="hidden md:flex flex-col justify-between bg-primary text-primary-foreground p-10 lg:p-14">
        <Link to="/" className="inline-block self-start rounded-md bg-white p-2">
          <img src={Logo} alt="Central Institute of Management" className="h-10 w-auto" />
        </Link>

        <div>
          <h2 className="text-3xl lg:text-4xl font-extrabold leading-tight">
            Practise smarter for NEET and JEE
          </h2>
          <ul className="mt-6 space-y-3">
            {perks.map((perk) => (
              <li key={perk} className="flex items-start gap-3 text-base opacity-95">
                <Check className="w-5 h-5 mt-0.5 shrink-0 text-gold" />
                {perk}
              </li>
            ))}
          </ul>
        </div>

        <p className="text-sm opacity-70">
          © {new Date().getFullYear()} Central Institute of Management
        </p>
      </aside>

      {/* Form column */}
      <main className="flex flex-col px-4 sm:px-8 py-6 pt-[calc(1.5rem+var(--sat))]">
        <Link to="/" className="md:hidden self-start mb-8">
          <img src={Logo} alt="Central Institute of Management" className="h-10 w-auto" />
        </Link>
        <div className="flex-1 flex items-center justify-center">
          <div className="w-full max-w-md">
            <Outlet />
          </div>
        </div>
      </main>
    </div>
  );
}
