import { useState } from 'react';
import { toast } from 'sonner';
import { Flag, MessageSquareWarning } from 'lucide-react';
import { Button, Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, Input, Label, Textarea, cn } from 'cim-atoms';
import { getFunctions } from '@/backend/functions';
import { useAuthStore } from '@/store/auth';
import { handleError } from '@/lib/error';

const REASONS = ['Wrong answer', 'Question is unclear', 'Typing mistake', 'Picture missing', 'Something else'];

/** Tells every teacher and admin that something is wrong with one question. */
export default function ReportQuestion({ questionId, floating, className }: { questionId: string; floating?: boolean; className?: string }) {
  const user = useAuthStore((s) => s.user);
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [details, setDetails] = useState('');
  const [email, setEmail] = useState('');
  const [sending, setSending] = useState(false);

  const start = () => {
    setReason('');
    setDetails('');
    setOpen(true);
  };

  const message = [reason === 'Something else' ? '' : reason, details.trim()].filter(Boolean).join(': ');
  const ready = message.length >= 3 && (Boolean(user) || email.includes('@'));

  const send = async () => {
    setSending(true);
    try {
      const { functions, httpsCallable } = await getFunctions();
      await httpsCallable(functions, 'reportQuestion')({ questionId, message, email });
      setOpen(false);
      toast.success('Thank you. Our teachers have been told.');
    } catch (err) {
      handleError(err);
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      {floating ? (
        <Button
          size="icon"
          aria-label="Report this question"
          title="Report this question"
          className={cn('fixed bottom-24 right-4 z-30 size-12 bg-gold text-gold-foreground hover:bg-gold/90 lg:bottom-6', className)}
          onClick={start}
        >
          <MessageSquareWarning className="size-6" />
        </Button>
      ) : (
        <Button variant="ghost" size="sm" className={cn('h-10 text-muted-foreground', className)} onClick={start}>
          <Flag /> Report question
        </Button>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto p-6 sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Report this question</DialogTitle>
            <DialogDescription>
              What is wrong with it? Question ID <span className="allow-copy font-mono">{questionId}</span>
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Reason">
            {REASONS.map((r) => (
              <button
                key={r}
                type="button"
                aria-pressed={reason === r}
                onClick={() => setReason(reason === r ? '' : r)}
                className={cn('h-10 rounded-full border px-4 text-sm font-medium', reason === r ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card')}
              >
                {r}
              </button>
            ))}
          </div>
          <div className="grid gap-2">
            <Label htmlFor="report-details">Details {reason && reason !== 'Something else' ? '(optional)' : ''}</Label>
            <Textarea id="report-details" maxLength={900} value={details} onChange={(e) => setDetails(e.target.value)} placeholder="For example: option B should be the answer" />
          </div>
          {!user && (
            <div className="grid gap-2">
              <Label htmlFor="report-email">Your email</Label>
              <Input id="report-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
          )}
          <div className="flex justify-end gap-2">
            <Button variant="outline" className="h-11" onClick={() => setOpen(false)} disabled={sending}>
              Cancel
            </Button>
            <Button className="h-11 px-6 font-semibold" onClick={send} disabled={!ready || sending}>
              {sending ? 'Sending…' : 'Send report'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
