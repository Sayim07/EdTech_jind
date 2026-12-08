import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Button, Checkbox, Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, Input } from 'cim-atoms';
import { rpc } from 'cim-cloud';
import { Field, NativeSelect } from '@/components/ui/kit';
import { AREA_NAMES } from '@/lib/panel';
import { CopyLink, listProducts } from './AddStudentDialog';
import AreaPicker from './AreaPicker';

const ALL = Object.keys(AREA_NAMES);

interface Result {
  created: boolean;
  passwordLink: string | null;
  loginLink: string;
}

/** A new teacher, admin or developer account. */
export default function StaffDialog({ onClose }: { onClose: () => void }) {
  const qc = useQueryClient();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState('faculty');
  const [areas, setAreas] = useState(ALL);
  const [picked, setPicked] = useState<string[]>([]);
  const [result, setResult] = useState<Result | null>(null);
  const products = useQuery({ queryKey: ['products'], queryFn: listProducts });
  const teachable = (products.data ?? []).filter((p) => p.kind !== 'bundle');
  const chosen = (kind: string) => teachable.filter((p) => p.kind === kind && picked.includes(p.refId)).map((p) => p.refId);

  const save = useMutation({
    mutationFn: () => rpc<Result>('addStaff', { name, email, phone, role, areas, courseIds: chosen('course'), seriesIds: chosen('series') }),
    onSuccess: (r) => {
      setResult(r);
      void qc.invalidateQueries({ queryKey: ['staff'] });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : 'Could not add them'),
  });

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Add staff</DialogTitle>
          <DialogDescription>They choose their own password from the link you get at the end.</DialogDescription>
        </DialogHeader>
        {result ? (
          <div className="space-y-3">
            <p className="font-semibold">{result.created ? 'Account made.' : 'Role updated.'}</p>
            <p className="break-all text-sm text-muted-foreground">They sign in at {result.loginLink}</p>
            {result.passwordLink && <CopyLink link={result.passwordLink} />}
            <Button onClick={onClose}>Done</Button>
          </div>
        ) : (
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              save.mutate();
            }}
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Name" htmlFor="st-name"><Input id="st-name" className="h-11" required value={name} onChange={(e) => setName(e.target.value)} /></Field>
              <Field label="Email" htmlFor="st-email"><Input id="st-email" type="email" className="h-11" required value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
              <Field label="Phone (optional)" htmlFor="st-phone"><Input id="st-phone" inputMode="tel" className="h-11" value={phone} onChange={(e) => setPhone(e.target.value)} /></Field>
              <Field label="Role" htmlFor="st-role">
                <NativeSelect id="st-role" value={role} onChange={(e) => setRole(e.target.value)}>
                  <option value="faculty">Faculty</option>
                  <option value="admin">Admin</option>
                  <option value="developer">Developer</option>
                </NativeSelect>
              </Field>
            </div>
            {role === 'faculty' && (
              <>
                <fieldset>
                  <legend className="mb-2 text-sm font-medium">What may they do?</legend>
                  <AreaPicker value={areas} onChange={setAreas} />
                </fieldset>
                {teachable.length > 0 && (
                  <fieldset>
                    <legend className="mb-1 text-sm font-medium">Teaches (optional)</legend>
                    <div className="max-h-36 space-y-2 overflow-y-auto rounded-lg border border-border p-3">
                      {teachable.map((p) => (
                        <label key={p.refId} className="flex items-center gap-3 text-sm">
                          <Checkbox checked={picked.includes(p.refId)} onCheckedChange={(on) => setPicked((all) => (on === true ? [...all, p.refId] : all.filter((x) => x !== p.refId)))} />
                          {p.title} <span className="text-xs text-muted-foreground">({p.kind === 'series' ? 'test series' : 'course'})</span>
                        </label>
                      ))}
                    </div>
                  </fieldset>
                )}
              </>
            )}
            <Button type="submit" className="h-11 w-full" loading={save.isPending} disabled={role === 'faculty' && !areas.length}>
              Add staff
            </Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
