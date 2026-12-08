import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Badge, Button, Skeleton } from 'cim-atoms';
import { rpc } from 'cim-cloud';
import { useAuthStore } from '@/store/auth';
import { AREA_NAMES } from '@/lib/panel';
import { EmptyState, NativeSelect, PageHeader } from '@/components/ui/kit';
import { UserPlus, Users as UsersIcon } from 'lucide-react';
import StaffDialog from './school/StaffDialog';
import AreaPicker from './school/AreaPicker';
import { CopyLink } from './school/AddStudentDialog';
import AccountControls from '@/components/AccountControls';

interface Staff {
  id: string;
  email: string;
  name?: string;
  role: string;
  joined: boolean;
  areas: string[] | null;
}

const ROLE_NAMES: Record<string, string> = { student: 'Student', faculty: 'Faculty', admin: 'Admin', developer: 'Developer' };
const failed = (e: unknown) => toast.error(e instanceof Error ? e.message : 'That did not work');

function Row({ person, isMe }: { person: Staff; isMe: boolean }) {
  const qc = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [areas, setAreas] = useState<string[]>(person.areas ?? Object.keys(AREA_NAMES));
  const [link, setLink] = useState('');
  const refresh = () => qc.invalidateQueries({ queryKey: ['staff'] });

  const role = useMutation({
    mutationFn: (value: string) => rpc('grantAdmin', { userId: person.id, role: value }),
    onSuccess: () => {
      toast.success('Role updated. It applies the next time they open the site.');
      void refresh();
    },
    onError: failed,
  });
  const save = useMutation({
    mutationFn: () => rpc('staffAreas', { userId: person.id, areas }),
    onSuccess: () => {
      toast.success('Permissions saved');
      setEditing(false);
      void refresh();
    },
    onError: failed,
  });
  const makeLink = useMutation({ mutationFn: () => rpc<{ link: string }>('staffLink', { userId: person.id }), onSuccess: (r) => setLink(r.link), onError: failed });

  return (
    <li className="space-y-3 p-4">
      <div className="flex flex-wrap items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-secondary font-bold text-primary">
          {(person.name || person.email).charAt(0).toUpperCase()}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">
            {person.name || person.email} {!person.joined && <Badge variant="secondary">Password not set yet</Badge>}
          </p>
          <p className="truncate text-sm text-muted-foreground">{person.email}</p>
        </div>
        {isMe ? (
          <Badge>{ROLE_NAMES[person.role]} (you)</Badge>
        ) : (
          <NativeSelect aria-label={`Role of ${person.name || person.email}`} className="w-36 shrink-0" value={person.role} disabled={role.isPending} onChange={(e) => role.mutate(e.target.value)}>
            {Object.entries(ROLE_NAMES).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </NativeSelect>
        )}
      </div>

      {!isMe && (
        <div className="flex flex-wrap items-center gap-2 sm:pl-[3.25rem]">
          {person.role === 'faculty' && (
            <>
              <span className="text-xs text-muted-foreground">{person.areas ? person.areas.map((a) => AREA_NAMES[a]).join(', ') : 'All teaching areas'}</span>
              <Button variant="outline" size="sm" className="h-9" aria-expanded={editing} onClick={() => setEditing((v) => !v)}>
                Permissions
              </Button>
            </>
          )}
          <Button variant="ghost" size="sm" className="h-9" loading={makeLink.isPending} onClick={() => makeLink.mutate()}>
            Password link
          </Button>
          <AccountControls userId={person.id} name={person.name || person.email} />
        </div>
      )}
      {editing && person.role === 'faculty' && (
        <div className="space-y-3 rounded-lg border border-border p-3">
          <AreaPicker value={areas} onChange={setAreas} />
          <Button size="sm" className="h-9" loading={save.isPending} disabled={!areas.length} onClick={() => save.mutate()}>
            Save permissions
          </Button>
        </div>
      )}
      {link && <CopyLink link={link} />}
    </li>
  );
}

/** Staff: make faculty, admin and developer accounts, and choose what each teacher may do. */
function Users() {
  const { user: me } = useAuthStore();
  const [adding, setAdding] = useState(false);
  const { data, isLoading, error } = useQuery({ queryKey: ['staff'], queryFn: () => rpc<{ staff: Staff[] }>('staffList') });

  return (
    <div>
      <PageHeader
        title="Staff"
        subtitle="Faculty teach, in the areas you switch on. Admins also handle students, money and staff."
        actions={
          <Button className="h-11" onClick={() => setAdding(true)}>
            <UserPlus /> Add staff
          </Button>
        }
      />
      {adding && <StaffDialog onClose={() => setAdding(false)} />}
      {isLoading && <Skeleton className="h-48 w-full" />}
      {error && <p role="alert" className="text-sm text-destructive">{error.message}</p>}
      {data?.staff.length === 0 && <EmptyState icon={<UsersIcon className="h-10 w-10" />} title="No staff yet" />}
      {data && data.staff.length > 0 && (
        <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
          {data.staff.map((p) => (
            <Row key={p.id} person={p} isMe={p.id === me?.id} />
          ))}
        </ul>
      )}
    </div>
  );
}

export default Users;
