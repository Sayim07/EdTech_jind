import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff, ShieldCheck } from 'lucide-react';
import { Button, Label, Input } from 'cim-atoms';
import { loginSchema } from '@/types/formSchema';
import { useLoginMutation } from '@/hooks/mutations/useLoginMutation';
import { getAuthClient } from '@/backend/auth';
import { useAuthStore } from '@/store/auth';
import { PANEL_NAMES, canEnter, homeOf, panelOf } from '@/lib/panel';
import Logo from '../assets/logo.png';

const INTRO = {
  admin: 'Manage courses, tests, students, payments and staff.',
  faculty: 'For teachers: courses, tests, assignments and the question bank.',
  developer: 'For developers: system status and every admin tool.',
};

/** Staff sign-in, served at /admin/login, /faculty/login and /developer/login */
export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const panel = panelOf(location.pathname);
  const from = (location.state as { from?: string } | null)?.from || homeOf(panel, null);

  const { user, loading } = useAuthStore();
  const { mutateAsync, isPending, error } = useLoginMutation(panel);
  const [info, setInfo] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [resetError, setResetError] = useState('');
  const errorMessage = resetError || error?.message;

  const form = useForm({
    defaultValues: { email: '', password: '' },
    resolver: zodResolver(loginSchema),
  });

  if (!loading && user && canEnter(user.role, panel)) return <Navigate to={from} replace />;

  const onSubmit = async (values: { email: string; password: string }) => {
    setInfo('');
    setResetError('');
    try {
      await mutateAsync(values);
      navigate(from, { replace: true });
    } catch {
      /* the mutation exposes the message through `error` */
    }
  };

  const onForgot = async () => {
    setInfo('');
    setResetError('');
    const email = form.getValues('email').trim();
    if (!email) return setResetError('Enter your email first.');
    try {
      const { auth, sendPasswordResetEmail } = await getAuthClient();
      await sendPasswordResetEmail(auth, email);
      setInfo('If an account exists for this email, a reset link is on its way.');
    } catch (err) {
      setResetError(err instanceof Error ? err.message : 'Could not send the link.');
    }
  };

  return (
    <div className="flex min-h-dvh flex-col bg-[#0b1433] sm:items-center sm:justify-center sm:px-4 sm:py-10">
      {/* Phones: brand header with the form on a sheet. Wider screens: a centred card. */}
      <div className="flex w-full flex-1 flex-col sm:max-w-md sm:flex-none sm:overflow-hidden sm:rounded-3xl sm:shadow-2xl">
        <div className="flex flex-col items-center px-6 pb-14 pt-8 text-center text-white">
          <span className="mb-4 flex h-24 w-24 items-center justify-center rounded-full bg-white shadow-xl">
            <img src={Logo} alt="Central Institute of Management" className="w-[84%]" />
          </span>
          <h1 className="text-2xl font-extrabold tracking-tight">{PANEL_NAMES[panel]} sign in</h1>
          <p className="mt-1 max-w-xs text-sm text-white/80">{INTRO[panel]}</p>
        </div>

        <div className="-mt-8 flex-1 rounded-t-[2rem] bg-card px-5 pb-8 pt-6 sm:px-8">
        <form className="mt-6 space-y-4" onSubmit={form.handleSubmit(onSubmit)} noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              autoComplete="username"
              inputMode="email"
              className="h-12"
              {...form.register('email')}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="password">Password</Label>
            <div className="relative">
              <Input
                id="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                className="h-12 pr-12"
                {...form.register('password')}
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute inset-y-0 right-0 w-12 flex items-center justify-center text-muted-foreground hover:text-foreground"
              >
                {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </div>
          </div>

          {errorMessage && (
            <p role="alert" className="text-sm text-destructive">
              {errorMessage}
            </p>
          )}

          {info && (
            <p role="status" className="text-sm text-success">
              {info}
            </p>
          )}

          <Button
            type="submit"
            className="w-full h-12 font-semibold text-base"
            loading={isPending}
            disabled={isPending}
          >
            Log in
          </Button>
        </form>

        <button type="button" onClick={onForgot} className="mt-3 w-full text-sm font-medium text-primary hover:underline">
          Forgot password?
        </button>

        <p className="mt-5 pt-4 border-t border-border text-xs text-muted-foreground flex items-center justify-center gap-1.5">
          <ShieldCheck className="w-4 h-4 text-success" /> Access is limited to {panel === 'admin' ? 'admin' : `${panel} and admin`} accounts
        </p>
        </div>
      </div>
    </div>
  );
}
