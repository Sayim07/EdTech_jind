import { useState, type FormEvent, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router';
import { CheckCircle2 } from 'lucide-react';
import { Button, Input, Label, PROGRAMMES, PROGRAMME_AREAS, Textarea, findProgramme } from 'cim-atoms';
import { getDb } from '@/backend/db';
import { handleError } from '@/lib/error';
import { useAuthStore } from '@/store/auth';

function Field({ id, label, optional, children }: { id: string; label: string; optional?: boolean; children: ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>
        {label}
        {optional && <span className="font-normal text-muted-foreground"> (optional)</span>}
      </Label>
      {children}
    </div>
  );
}

const control = 'h-12 w-full rounded-md border border-input bg-background px-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring';

/** Online admission, in place of the old print-and-email form. */
export default function Apply() {
  const [params] = useSearchParams();
  const user = useAuthStore((s) => s.user);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState<string | null>(null);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const values: Record<string, string> = {};
    form.forEach((v, k) => {
      const text = String(v).trim();
      if (text) values[k] = text;
    });
    const programme = findProgramme(values.programmeId);
    if (!programme) return;
    setSending(true);
    try {
      const { database, collection, addDoc } = await getDb();
      await addDoc(collection(database, 'applications'), { ...values, programme: programme.name, status: 'new' });
      setSent(programme.name);
      window.scrollTo({ top: 0 });
    } catch (err) {
      handleError(err);
    } finally {
      setSending(false);
    }
  };

  if (sent) {
    return (
      <div role="status" className="mx-auto max-w-lg py-16 text-center">
        <CheckCircle2 className="mx-auto h-14 w-14 text-success" />
        <h1 className="mt-4 text-3xl font-extrabold tracking-tight">Application received</h1>
        <p className="mt-3 text-muted-foreground">
          Thank you. Our admissions team will contact you about <strong className="text-foreground">{sent}</strong>.
        </p>
        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <Button asChild className="h-12 px-6 font-semibold">
            <Link to={user ? '/student/library' : '/student/sign-up'}>{user ? 'Go to my library' : 'Create your student account'}</Link>
          </Button>
          <Button asChild variant="outline" className="h-12 px-6 font-semibold">
            <Link to="/">Back to home</Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl py-8 sm:py-12">
      <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Apply for admission</h1>
      <p className="mt-2 text-muted-foreground">It takes about two minutes. We will contact you about fees and documents.</p>

      <form onSubmit={submit} className="mt-8 space-y-5">
        <Field id="programmeId" label="Programme">
          <select id="programmeId" name="programmeId" required defaultValue={findProgramme(params.get('programme') ?? '')?.id ?? ''} className={control}>
            <option value="" disabled>
              Choose a programme
            </option>
            {PROGRAMME_AREAS.map((area) => (
              <optgroup key={area} label={area}>
                {PROGRAMMES.filter((p) => p.area === area).map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </Field>
        <Field id="name" label="Full name">
          <Input id="name" name="name" required maxLength={100} autoComplete="name" defaultValue={user?.name ?? ''} className="h-12" />
        </Field>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field id="phone" label="Phone number">
            <Input id="phone" name="phone" type="tel" inputMode="tel" required maxLength={20} minLength={8} autoComplete="tel" className="h-12" />
          </Field>
          <Field id="email" label="Email">
            <Input id="email" name="email" type="email" required maxLength={150} autoComplete="email" defaultValue={user?.email ?? ''} className="h-12" />
          </Field>
          <Field id="qualification" label="Highest qualification" optional>
            <Input id="qualification" name="qualification" maxLength={150} className="h-12" />
          </Field>
          <Field id="city" label="City" optional>
            <Input id="city" name="city" maxLength={80} autoComplete="address-level2" className="h-12" />
          </Field>
          <Field id="dob" label="Date of birth" optional>
            <Input id="dob" name="dob" type="date" autoComplete="bday" className="h-12" />
          </Field>
        </div>
        <Field id="message" label="Anything we should know" optional>
          <Textarea id="message" name="message" maxLength={1000} className="min-h-24 text-base" />
        </Field>
        <p className="text-sm text-muted-foreground">
          By applying you agree that we may contact you about this programme. See our{' '}
          <Link to="/privacy" className="font-semibold text-primary underline underline-offset-4">
            privacy policy
          </Link>
          .
        </p>
        <Button type="submit" loading={sending} disabled={sending} className="h-12 w-full bg-brand text-base font-semibold text-brand-foreground hover:bg-brand/90">
          Send application
        </Button>
      </form>
    </div>
  );
}
