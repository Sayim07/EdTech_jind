import { Link } from 'react-router';
import { ArrowUp } from 'lucide-react';
import { ContactDetails } from '@/components/ContactDetails';
import Logo from '../assets/logo.png';
import { useAuthStore } from '@/store/auth';
import { useGoToSection } from '@/hooks/useGoToSection';
import { useHomeContent } from '@/hooks/useHomeContent';

const linkClass =
  'inline-flex min-h-9 items-center text-sm text-primary-foreground/80 transition-colors hover:text-primary-foreground hover:underline underline-offset-4';

function Column({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <nav aria-label={title}>
      <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-gold">{title}</h2>
      <ul className="space-y-0.5">{children}</ul>
    </nav>
  );
}

/** Site-wide footer: brand, links, contact and legal pages. */
export function SiteFooter() {
  const user = useAuthStore((s) => s.user);
  const goTo = useGoToSection();
  const content = useHomeContent();

  return (
    // Extra bottom space on phones so the fixed navigation bar never covers the last line
    <footer className="mt-8 bg-primary text-primary-foreground pb-[calc(4.5rem+var(--sab))] md:pb-0">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-12 lg:px-8">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div>
            <Link to="/" className="inline-block rounded-md bg-white p-2" aria-label="Central Institute of Management home">
              <img src={Logo} alt="Central Institute of Management" className="h-11 w-auto" />
            </Link>
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-primary-foreground/80">
              {content.about}
            </p>
            <ContactDetails className="mt-5" iconClass="text-gold" />
          </div>

          <Column title="Learn">
            <li>
              <Link to="/programmes" className={linkClass}>
                All programmes
              </Link>
            </li>
            <li>
              <Link to="/apply" className={linkClass}>
                Apply for admission
              </Link>
            </li>
            <li>
              <Link to="/explore" className={linkClass}>
                Explore everything
              </Link>
            </li>
            <li>
              <Link to="/test-series" className={linkClass}>
                Test series
              </Link>
            </li>
            <li>
              <Link to="/courses" className={linkClass}>
                Courses
              </Link>
            </li>
            <li>
              <Link to="/bundles" className={linkClass}>
                Bundles
              </Link>
            </li>
            <li>
              <button type="button" onClick={() => goTo('subjects')} className={linkClass}>
                Practice by subject
              </button>
            </li>
          </Column>

          <Column title="Your account">
            {user ? (
              <>
                <li>
                  <Link to="/student/library" className={linkClass}>
                    My library
                  </Link>
                </li>
                <li>
                  <Link to="/student/history" className={linkClass}>
                    Practice history
                  </Link>
                </li>
                <li>
                  <Link to="/student/profile" className={linkClass}>
                    Profile
                  </Link>
                </li>
              </>
            ) : (
              <>
                <li>
                  <Link to="/student/login" className={linkClass}>
                    Log in
                  </Link>
                </li>
                <li>
                  <Link to="/student/sign-up" className={linkClass}>
                    Create an account
                  </Link>
                </li>
              </>
            )}
          </Column>

          <Column title="Help">
            <li>
              <Link to="/get-app" className={linkClass}>
                Get the app
              </Link>
            </li>
            <li>
              <button type="button" onClick={() => goTo('contact')} className={linkClass}>
                Contact us
              </button>
            </li>
            <li>
              <button type="button" onClick={() => goTo('faq')} className={linkClass}>
                FAQs
              </button>
            </li>
            <li>
              <Link to="/terms" className={linkClass}>
                Terms of service
              </Link>
            </li>
            <li>
              <Link to="/privacy" className={linkClass}>
                Privacy policy
              </Link>
            </li>
            <li>
              <Link to="/refund-policy" className={linkClass}>
                Refund policy
              </Link>
            </li>
            <li>
              <Link to="/delete-account" className={linkClass}>
                Delete account
              </Link>
            </li>
            <li>
              <Link to="/policies" className={linkClass}>
                All terms and policies
              </Link>
            </li>
          </Column>
        </div>
      </div>

      <div className="border-t border-primary-foreground/15">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4 text-xs text-primary-foreground/70 sm:px-6 lg:px-8">
          <p>© {new Date().getFullYear()} Central Institute of Management. All rights reserved.</p>
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="inline-flex h-9 items-center gap-1.5 rounded-md px-2 hover:bg-primary-foreground/10 hover:text-primary-foreground"
          >
            Back to top <ArrowUp className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </footer>
  );
}
