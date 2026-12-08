import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Badge, Button } from 'cim-atoms';
import { rpc } from 'cim-cloud';
import { useAuthStore } from '@/store/auth';

const failed = (e: unknown) => toast.error(e instanceof Error ? e.message : 'That did not work');

/** Switch an account off or on, or delete it. Admins only; the server checks again. */
export default function AccountControls({ userId, name }: { userId: string; name: string }) {
  const me = useAuthStore((s) => s.user);
  const qc = useQueryClient();
  const allowed = Boolean(me && ['admin', 'developer'].includes(me.role) && me.id !== userId);
  const off = useQuery({ queryKey: ['disabled-accounts'], queryFn: () => rpc<{ ids: string[] }>('disabledAccounts'), enabled: allowed });
  const isOff = off.data?.ids.includes(userId) ?? false;

  const toggle = useMutation({
    mutationFn: () => rpc('setAccountState', { userId, disabled: !isOff }),
    onSuccess: () => {
      toast.success(isOff ? 'Account switched on' : 'Account switched off');
      void qc.invalidateQueries({ queryKey: ['disabled-accounts'] });
    },
    onError: failed,
  });
  const remove = useMutation({
    mutationFn: () => rpc('removeAccount', { userId }),
    onSuccess: () => {
      toast.success('Account deleted');
      void qc.invalidateQueries({ queryKey: ['staff'] });
      void qc.invalidateQueries({ queryKey: ['admin'] });
    },
    onError: failed,
  });

  if (!allowed) return null;
  return (
    <>
      {isOff && <Badge variant="destructive">Switched off</Badge>}
      <Button
        variant="outline"
        size="sm"
        className="h-9"
        loading={toggle.isPending}
        disabled={off.isLoading}
        onClick={() => {
          if (isOff || window.confirm(`Switch off ${name}? They are signed out and cannot log in until you switch them on.`)) toggle.mutate();
        }}
      >
        {isOff ? 'Switch on' : 'Switch off'}
      </Button>
      <Button
        variant="ghost"
        size="sm"
        className="h-9 text-destructive"
        loading={remove.isPending}
        onClick={() => {
          if (window.confirm(`Delete ${name} for good? Their login, courses, results and messages go. Paid invoices are kept. This cannot be undone.`)) remove.mutate();
        }}
      >
        <Trash2 /> Delete
      </Button>
    </>
  );
}
