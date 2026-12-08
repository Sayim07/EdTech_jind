import { useState } from 'react';
import { Link, Navigate, useLocation, useSearchParams } from 'react-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowRight, Eye, EyeOff } from 'lucide-react';
import { Button, CimLoader, Input, Label } from 'cim-atoms';
import { PolicyConsent } from '@/components/PolicyConsent';
import { useAuthStore } from '@/store/auth';
import { authErrorMessage } from '@/lib/authErrors';
import { afterLogin, isStaffPath } from '@/lib/afterLogin';
import { GoogleButton } from '@/components/GoogleButton';
import { signInWithGoogle } from 'cim-cloud';

const schema = z.object({
  email: z.string().min(1, 'Enter your email').email('Enter a valid email'),
  password: z.string().min(1, 'Enter your password'),
});
type Values = z.infer<typeof schema>;

/** The one login page: students, faculty, admins and developers. */
export default function StudentLogin() {
  const location = useLocation();
  const [search] = useSearchParams();
  const wanted = (location.state as { from?: string } | null)?.from || search.get('next');

  const { user, loading, signInWithEmail, resetPassword } = useAuthStore();
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  const {
    register,
    handleSubmit,
    getValues,
    setError: setFieldError,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(schema) });

  if (!loading && user) {
    const to = afterLogin(user.role, wanted);
    if (!isStaffPath(to)) return <Navigate to={to} replace />;
    // The staff pages are a separate app, so this is a full page load
    window.location.replace(to);
    return <CimLoader />;
  }

  const onSubmit = async (values: Values) => {
    setError('');
    setInfo('');
    try {
      // The page moves on by itself once the account is loaded, according to its role
      await signInWithEmail(values.email.trim(), values.password);
    } catch (err) {
      setError(authErrorMessage(err));
    }
  };

  const onForgot = async () => {
    setError('');
    setInfo('');
    const email = getValues('email').trim();
    if (!email) {
      setFieldError('email', { message: 'Enter your email first' });
      return;
    }
    try {
      await resetPassword(email);
      setInfo('If an account exists for this email, a reset link is on its way.');
    } catch (err) {
      setError(authErrorMessage(err));
    }
  };

  return (
    <div>
      <div className="text-center">
        <h1 className="text-2xl font-semibold leading-tight sm:text-4xl">Welcome back</h1>
        <p className="text-sm text-muted-foreground mt-1 sm:text-base">Students, faculty and staff all log in here.</p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4" noValidate>
        <div className="space-y-1.5">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            inputMode="email"
            className="h-12"
            aria-invalid={!!errors.email}
            {...register('email')}
          />
          {errors.email && <p className="text-sm text-destructive">{errors.email.message}</p>}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="password">Password</Label>
          <div className="relative">
            <Input
              id="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              className="h-12 pr-12"
              aria-invalid={!!errors.password}
              {...register('password')}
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
          {errors.password && (
            <p className="text-sm text-destructive">{errors.password.message}</p>
          )}
          <div className="text-right">
            <button type="button" onClick={onForgot} className="text-sm font-semibold text-primary hover:underline">
              Forgot password?
            </button>
          </div>
        </div>

        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        {info && (
          <p role="status" className="text-sm text-success">
            {info}
          </p>
        )}

        <Button type="submit" loading={isSubmitting} className="w-full h-12 font-semibold text-base">
          Log in <ArrowRight aria-hidden="true" className="ml-1 h-4 w-4" />
        </Button>
      </form>

      <GoogleButton
        label="or"
        onToken={(credential) => {
          setError('');
          signInWithGoogle(credential).catch((err) => setError(authErrorMessage(err)));
        }}
      >
        <PolicyConsent action="continuing with Google" />
      </GoogleButton>

      <p className="mt-6 text-sm text-center text-muted-foreground">
        New student?{' '}
        <Link
          to="/student/sign-up"
          state={location.state}
          className="font-semibold text-primary hover:underline"
        >
          Create an account
        </Link>
      </p>
    </div>
  );
}
