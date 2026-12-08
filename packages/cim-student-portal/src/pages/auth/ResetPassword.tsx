import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button, Input, Label } from 'cim-atoms';
import { getAuthClient } from '@/backend/auth';
import { authErrorMessage } from '@/lib/authErrors';

const schema = z
  .object({
    password: z.string().min(8, 'Use at least 8 characters'),
    confirm: z.string().min(1, 'Re-enter your password'),
  })
  .refine((v) => v.password === v.confirm, {
    path: ['confirm'],
    message: 'Passwords do not match',
  });
type Values = z.infer<typeof schema>;

/** Opened from the link in the "reset your password" email */
export default function ResetPassword() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const email = params.get('email') || '';
  const [error, setError] = useState('');

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(schema) });

  const onSubmit = async (values: Values) => {
    setError('');
    try {
      const { confirmPasswordReset } = await getAuthClient();
      await confirmPasswordReset(email, token, values.password);
      navigate('/student', { replace: true });
    } catch (err) {
      setError(authErrorMessage(err));
    }
  };

  const backToLogin = (
    <p className="mt-6 text-sm text-center text-muted-foreground">
      <Link to="/login" className="font-semibold text-primary hover:underline">
        Back to log in
      </Link>
    </p>
  );

  if (!token || !email) {
    return (
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">Link not complete</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Open the full link from your email, or ask for a new one with “Forgot password?” on the login page.
        </p>
        {backToLogin}
      </div>
    );
  }

  return (
    <div>
      <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">Choose a new password</h1>
      <p className="text-sm text-muted-foreground mt-1 break-words">For {email}</p>

      <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4" noValidate>
        <div className="space-y-1.5">
          <Label htmlFor="password">New password</Label>
          <Input id="password" type="password" autoComplete="new-password" className="h-12" aria-invalid={!!errors.password} {...register('password')} />
          {errors.password && <p className="text-sm text-destructive">{errors.password.message}</p>}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="confirm">Confirm password</Label>
          <Input id="confirm" type="password" autoComplete="new-password" className="h-12" aria-invalid={!!errors.confirm} {...register('confirm')} />
          {errors.confirm && <p className="text-sm text-destructive">{errors.confirm.message}</p>}
        </div>

        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}

        <Button type="submit" loading={isSubmitting} className="w-full h-12 font-semibold text-base">
          Save password
        </Button>
      </form>
      {backToLogin}
    </div>
  );
}
