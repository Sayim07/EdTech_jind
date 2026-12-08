import { useMutation } from '@tanstack/react-query';
import { MailCheck } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from 'cim-atoms';
import { sendVerification } from 'cim-cloud';
import { useAuthStore } from '@/store/auth';

/** Shown to a new account until the link in the email has been opened. */
export default function ConfirmEmail({ email }: { email: string }) {
  const signOut = useAuthStore((s) => s.signOut);
  const again = useMutation({
    mutationFn: sendVerification,
    onSuccess: () => toast.success('Sent. Check your inbox and the spam folder.'),
    onError: (e) => toast.error(e instanceof Error ? e.message : 'That did not work'),
  });

  return (
    <div className="mx-auto flex max-w-md flex-col items-stretch gap-3 px-4 py-16 text-center">
      <MailCheck className="mx-auto h-12 w-12 text-primary" />
      <h1 className="text-2xl font-extrabold tracking-tight">Confirm your email</h1>
      <p className="text-muted-foreground">
        We sent a link to <strong className="break-all text-foreground">{email}</strong>. Open it to start using your account. Look in the spam folder too.
      </p>
      <Button className="mt-2 h-12" onClick={() => window.location.reload()}>I have confirmed it</Button>
      <Button variant="outline" className="h-12" loading={again.isPending} onClick={() => again.mutate()}>Send the link again</Button>
      <Button variant="ghost" className="h-12" onClick={() => void signOut()}>Sign out</Button>
    </div>
  );
}
