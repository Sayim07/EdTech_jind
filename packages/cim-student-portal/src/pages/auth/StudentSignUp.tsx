import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Eye, EyeOff } from 'lucide-react';
import { Button, Input, Label } from 'cim-atoms';
import { useAuthStore } from '@/store/auth';
import { PolicyConsent } from '@/components/PolicyConsent';
import { authErrorMessage } from '@/lib/authErrors';
import { GoogleButton } from '@/components/GoogleButton';
import { signInWithGoogle } from 'cim-cloud';

const schema = z
  .object({
    name: z.string().trim().min(2, 'Enter your full name'),
    email: z.string().min(1, 'Enter your email').email('Enter a valid email'),
    password: z.string().min(8, 'Use at least 8 characters'),
    confirm: z.string().min(1, 'Re-enter your password'),
  })
  .refine((v) => v.password === v.confirm, {
    path: ['confirm'],
    message: 'Passwords do not match',
  });
type Values = z.infer<typeof schema>;

export default function StudentSignUp() {
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from || '/';

  const { user, loading, signUpWithEmail } = useAuthStore();
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(schema) });

  if (!loading && user) return <Navigate to={from} replace />;

  const onSubmit = async (values: Values) => {
    setError('');
    try {
      await signUpWithEmail({
        name: values.name.trim(),
        email: values.email.trim(),
        password: values.password,
      });
      navigate('/student/profile', { replace: true });
    } catch (err) {
      setError(authErrorMessage(err));
    }
  };

  return (
    <div>
      <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">Create your account</h1>
      <p className="text-sm text-muted-foreground mt-1">
        It takes a minute. You can add your school and target exam afterwards.
      </p>

      <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4" noValidate>
        <div className="space-y-1.5">
          <Label htmlFor="name">Full name</Label>
          <Input id="name" autoComplete="name" className="h-12" aria-invalid={!!errors.name} {...register('name')} />
          {errors.name && <p className="text-sm text-destructive">{errors.name.message}</p>}
        </div>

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
              autoComplete="new-password"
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
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="confirm">Confirm password</Label>
          <Input
            id="confirm"
            type={showPassword ? 'text' : 'password'}
            autoComplete="new-password"
            className="h-12"
            aria-invalid={!!errors.confirm}
            {...register('confirm')}
          />
          {errors.confirm && <p className="text-sm text-destructive">{errors.confirm.message}</p>}
        </div>

        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}

        <Button type="submit" loading={isSubmitting} className="w-full h-12 font-semibold text-base">
          Create account
        </Button>
        <PolicyConsent action="creating an account" />
      </form>

      <GoogleButton
        label="or"
        onToken={(credential) => {
          setError('');
          signInWithGoogle(credential).catch((err) => setError(authErrorMessage(err)));
        }}
      />

      <p className="mt-6 text-sm text-center text-muted-foreground">
        Already have an account?{' '}
        <Link
          to="/student/login"
          state={location.state}
          className="font-semibold text-primary hover:underline"
        >
          Log in
        </Link>
      </p>
    </div>
  );
}
