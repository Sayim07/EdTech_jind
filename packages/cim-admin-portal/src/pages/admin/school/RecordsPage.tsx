import { useState, type FormEvent, type ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, Input, Skeleton, Textarea } from 'cim-atoms';
import { addDoc, collection, db, deleteDoc, doc, getDocs, ref, setDoc, storage, uploadBytes } from 'cim-cloud';
import { EmptyState, Field, NativeSelect, PageHeader } from '@/components/ui/kit';

/* eslint-disable @typescript-eslint/no-explicit-any */
const stamp = () => Date.now();

export type Row = Record<string, any> & { id: string };

export interface FieldSpec {
  name: string;
  label: string;
  type?: 'text' | 'textarea' | 'number' | 'date' | 'datetime' | 'select' | 'file' | 'url';
  options?: { value: string; label: string }[];
  required?: boolean;
  hint?: string;
}

interface Props {
  collectionName: string;
  title: string;
  subtitle: string;
  addLabel: string;
  fields: FieldSpec[];
  /** Values a new record starts with */
  defaults?: Record<string, unknown>;
  sort: (a: Row, b: Row) => number;
  heading: (row: Row) => ReactNode;
  detail: (row: Row) => ReactNode;
  rowActions?: (row: Row, refresh: () => void) => ReactNode;
  headerActions?: (refresh: () => void) => ReactNode;
  /** Folder for uploads */
  folder?: string;
}

const pad = (n: number) => String(n).padStart(2, '0');
const toLocal = (ms?: number) => {
  if (!ms) return '';
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

/** A list of records with add, edit and delete: used for announcements, classes, papers and fees. */
export default function RecordsPage(props: Props) {
  const { collectionName, title, subtitle, addLabel, fields, defaults, sort, heading, detail, folder } = props;
  const qc = useQueryClient();
  const key = ['records', collectionName];
  const refresh = () => void qc.invalidateQueries({ queryKey: key });
  const [editing, setEditing] = useState<Row | 'new' | null>(null);
  const [values, setValues] = useState<Record<string, any>>({});
  const [file, setFile] = useState<File | null>(null);

  const { data, isLoading, error } = useQuery({
    queryKey: key,
    queryFn: async () => (await getDocs(collection(db, collectionName))).docs.map((d) => ({ ...d.data(), id: d.id }) as Row).sort(sort),
  });

  const open = (row: Row | 'new') => {
    setEditing(row);
    setFile(null);
    setValues(row === 'new' ? { ...defaults } : { ...row });
  };

  const save = useMutation({
    mutationFn: async () => {
      const out: Record<string, any> = { ...values };
      delete out.id;
      for (const f of fields) {
        if (f.type === 'number') out[f.name] = Number(out[f.name]) || 0;
        if (f.type === 'url' && out[f.name] && !String(out[f.name]).startsWith('https://')) throw new Error(`${f.label} must start with https://`);
        if (f.type === 'file') {
          if (file) {
            const path = `${folder}/${stamp()}-${file.name.replace(/[^\w.-]+/g, '_').slice(-80)}`;
            await uploadBytes(ref(storage, path), file, { contentType: file.type });
            out[f.name] = path;
          }
          if (f.required && !out[f.name]) throw new Error(`Choose the ${f.label.toLowerCase()}`);
        } else if (f.required && (out[f.name] === undefined || out[f.name] === '')) throw new Error(`Fill in: ${f.label}`);
      }
      if (editing === 'new') await addDoc(collection(db, collectionName), { ...out, createdAt: stamp() });
      else if (editing) await setDoc(doc(db, collectionName, editing.id), out);
    },
    onSuccess: () => {
      toast.success('Saved');
      setEditing(null);
      refresh();
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : 'Could not save'),
  });

  const remove = useMutation({
    mutationFn: (id: string) => deleteDoc(doc(db, collectionName, id)),
    onSuccess: refresh,
    onError: (e) => toast.error(e instanceof Error ? e.message : 'Could not delete'),
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    save.mutate();
  };

  const input = (f: FieldSpec) => {
    const id = `f-${f.name}`;
    const value = values[f.name] ?? '';
    const set = (v: unknown) => setValues((all) => ({ ...all, [f.name]: v }));
    if (f.type === 'textarea') return <Textarea id={id} rows={4} value={value} onChange={(e) => set(e.target.value)} />;
    if (f.type === 'select')
      return (
        <NativeSelect id={id} value={value} onChange={(e) => set(e.target.value)}>
          <option value="">Choose…</option>
          {f.options?.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </NativeSelect>
      );
    if (f.type === 'file')
      return <Input id={id} type="file" className="h-11" accept="application/pdf,image/*" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />;
    if (f.type === 'datetime')
      return <Input id={id} type="datetime-local" className="h-11" value={toLocal(Number(value) || 0)} onChange={(e) => set(e.target.value ? new Date(e.target.value).getTime() : '')} />;
    return <Input id={id} type={f.type === 'number' ? 'number' : f.type === 'date' ? 'date' : 'text'} className="h-11" value={value} onChange={(e) => set(e.target.value)} />;
  };

  return (
    <div>
      <PageHeader
        title={title}
        subtitle={subtitle}
        actions={
          <>
            {props.headerActions?.(refresh)}
            <Button className="h-11" onClick={() => open('new')}>
              <Plus /> {addLabel}
            </Button>
          </>
        }
      />
      {isLoading && <Skeleton className="h-40 w-full" />}
      {error && <p role="alert" className="text-sm text-destructive">{error.message}</p>}
      {data?.length === 0 && <EmptyState title="Nothing here yet" />}
      {!!data?.length && (
        <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
          {data.map((row) => (
            <li key={row.id} className="flex flex-wrap items-center gap-3 p-4">
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{heading(row)}</p>
                <p className="text-sm text-muted-foreground">{detail(row)}</p>
              </div>
              {props.rowActions?.(row, refresh)}
              <Button variant="outline" size="sm" className="h-9" aria-label="Edit" onClick={() => open(row)}>
                <Pencil />
              </Button>
              <Button variant="outline" size="sm" className="h-9" aria-label="Delete" onClick={() => window.confirm('Delete this record?') && remove.mutate(row.id)}>
                <Trash2 />
              </Button>
            </li>
          ))}
        </ul>
      )}

      <Dialog open={editing !== null} onOpenChange={(v) => !v && setEditing(null)}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing === 'new' ? addLabel : 'Edit'}</DialogTitle>
            <DialogDescription>{subtitle}</DialogDescription>
          </DialogHeader>
          <form onSubmit={submit} className="space-y-4">
            {fields.map((f) => (
              <Field key={f.name} label={f.label} htmlFor={`f-${f.name}`} hint={f.type === 'file' && values[f.name] ? 'A file is already attached.' : f.hint}>
                {input(f)}
              </Field>
            ))}
            <DialogFooter>
              <Button type="button" variant="ghost" onClick={() => setEditing(null)}>
                Cancel
              </Button>
              <Button type="submit" loading={save.isPending}>
                Save
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
