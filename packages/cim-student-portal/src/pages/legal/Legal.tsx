import { Link, useLocation } from 'react-router';
import { ChevronRight } from 'lucide-react';
import { ContactDetails } from '@/components/ContactDetails';
import { POLICIES } from '@/lib/policyList';
import { POLICY_TEXT, POLICY_UPDATED } from './policies';

const linkClass = 'font-medium text-primary underline-offset-4 hover:underline';

/** The list of every policy, at /policies. */
function PolicyIndex() {
  return (
    <article className="mx-auto max-w-3xl py-8 sm:py-12">
      <h1 className="text-3xl font-extrabold tracking-tight">Terms and policies</h1>
      <p className="mt-3 text-muted-foreground">Everything about using Central Institute of Management, in one place. Last updated {POLICY_UPDATED}.</p>
      <ul className="mt-6 grid gap-3 sm:grid-cols-2">
        {POLICIES.map((p) => (
          <li key={p.path}>
            <Link to={p.path} className="flex h-full items-start justify-between gap-3 rounded-lg border border-border bg-card p-4 hover:border-primary">
              <span>
                <span className="block font-bold">{p.title}</span>
                <span className="mt-1 block text-sm text-muted-foreground">{p.summary}</span>
              </span>
              <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-muted-foreground" />
            </Link>
          </li>
        ))}
      </ul>
    </article>
  );
}

/** Plain-language policy pages linked from the footer, sign-up and the app. */
export default function Legal() {
  const path = useLocation().pathname.replace(/\/+$/, '');
  const page = POLICIES.find((p) => p.path === path);
  if (!page) return <PolicyIndex />;
  const doc = POLICY_TEXT[page.path];

  return (
    <article className="mx-auto max-w-3xl py-8 sm:py-12">
      <Link to="/policies" className={`text-sm ${linkClass}`}>
        All terms and policies
      </Link>
      <h1 className="mt-3 text-3xl font-extrabold tracking-tight">{page.title}</h1>
      <p className="mt-2 text-sm text-muted-foreground">Central Institute of Management · Last updated {POLICY_UPDATED}</p>
      <p className="mt-5 leading-relaxed text-muted-foreground">{doc.intro}</p>

      {doc.sections.map((s) => (
        <section key={s.heading} className="mt-8">
          <h2 className="text-xl font-bold">{s.heading}</h2>
          <div className="mt-2 space-y-3 leading-relaxed text-muted-foreground">
            {s.body?.map((p) => <p key={p}>{p}</p>)}
            {s.list && (
              <ul className="list-disc space-y-2 pl-5">
                {s.list.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            )}
          </div>
        </section>
      ))}

      {doc.links && (
        <nav aria-label="Related pages" className="mt-8 flex flex-wrap gap-4 text-sm">
          {doc.links.map((l) => (
            <Link key={l.to} to={l.to} className={linkClass}>
              {l.label}
            </Link>
          ))}
        </nav>
      )}

      <section className="mt-10 rounded-lg border border-border bg-card p-5">
        <h2 className="mb-3 text-lg font-bold">Contact Central Institute of Management</h2>
        <ContactDetails iconClass="text-primary" />
      </section>
    </article>
  );
}
