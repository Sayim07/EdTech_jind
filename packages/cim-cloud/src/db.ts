// Records, stored as documents in Cloudflare D1 behind the API.
import { post } from './http';

export const db = { kind: 'db' as const };

/* eslint-disable @typescript-eslint/no-explicit-any */
export type DocumentData = Record<string, any>;

export interface CollectionRef {
  type: 'collection';
  path: string;
}
export interface DocRef {
  type: 'doc';
  path: string;
  id: string;
}

type Constraint =
  | { kind: 'where'; field: string; op: string; value: unknown }
  | { kind: 'orderBy'; field: string; dir: 'asc' | 'desc' }
  | { kind: 'limit'; count: number }
  | { kind: 'startAfter'; item: any };

export interface Query {
  type: 'query';
  path: string;
  constraints: Constraint[];
}

export interface DocSnapshot {
  id: string;
  ref: DocRef;
  exists: () => boolean;
  data: () => any;
}

export interface QuerySnapshot {
  docs: DocSnapshot[];
  empty: boolean;
  size: number;
  forEach: (fn: (doc: DocSnapshot) => void) => void;
}

const randomId = () => [...crypto.getRandomValues(new Uint8Array(10))].map((b) => b.toString(16).padStart(2, '0')).join('');

const join = (parent: unknown, segments: string[]) => {
  const base = (parent as { path?: string }).path;
  return [...(base ? [base] : []), ...segments].join('/');
};

export function collection(parent: unknown, ...segments: string[]): CollectionRef {
  return { type: 'collection', path: join(parent, segments) };
}

/** doc(db, "courses", id), or doc(collectionRef) for a new id. */
export function doc(parent: unknown, ...segments: string[]): DocRef {
  const isCollection = (parent as CollectionRef).type === 'collection';
  const path = join(parent, isCollection && !segments.length ? [randomId()] : segments);
  return { type: 'doc', path, id: path.slice(path.lastIndexOf('/') + 1) };
}

export const documentId = () => '__id__';
export const where = (field: string, op: string, value: unknown): Constraint => ({ kind: 'where', field, op, value });
export const orderBy = (field: string, dir: 'asc' | 'desc' = 'asc'): Constraint => ({ kind: 'orderBy', field, dir });
export const limit = (count: number): Constraint => ({ kind: 'limit', count });
export const startAfter = (item: any): Constraint => ({ kind: 'startAfter', item });

export function query(source: CollectionRef | Query, ...constraints: Constraint[]): Query {
  return { type: 'query', path: source.path, constraints: [...(source.type === 'query' ? source.constraints : []), ...constraints] };
}

const snapshot = (ref: DocRef, data: DocumentData | null): DocSnapshot => ({
  id: ref.id,
  ref,
  exists: () => data !== null,
  data: () => data ?? undefined,
});

export async function getDoc(ref: DocRef): Promise<DocSnapshot> {
  const { data } = await post<{ data: DocumentData | null }>('/db/get', { path: ref.path });
  return snapshot(ref, data);
}

export async function getDocs(source: CollectionRef | Query): Promise<QuerySnapshot> {
  const constraints = source.type === 'query' ? source.constraints : [];
  const request: Record<string, unknown> = { path: source.path };
  const filters = constraints.flatMap((c) => (c.kind === 'where' ? [[c.field, c.op, c.value]] : []));
  const order = constraints.flatMap((c) => (c.kind === 'orderBy' ? [[c.field, c.dir]] : []));
  request.where = filters;
  request.orderBy = order;
  for (const c of constraints) {
    if (c.kind === 'limit') request.limit = c.count;
    if (c.kind === 'startAfter' && c.item) {
      const data = typeof c.item.data === 'function' ? c.item.data() : c.item;
      request.startAfter = { id: c.item.id, values: order.map(([field]) => data[field]) };
    }
  }

  const docs: DocSnapshot[] = [];
  let offset: number | null = 0;
  while (offset !== null) {
    const page: { docs: { id: string; data: DocumentData }[]; next: number | null } = await post('/db/query', { ...request, offset });
    page.docs.forEach((d) => docs.push(snapshot(doc(db, source.path, d.id), d.data)));
    offset = page.next;
  }
  return { docs, empty: docs.length === 0, size: docs.length, forEach: (fn) => docs.forEach(fn) };
}

// ------------------------------------------------------------ writing

interface Op {
  type: 'set' | 'update' | 'delete';
  path: string;
  data?: DocumentData;
  merge?: boolean;
}

const watchers = new Set<{ path: string; run: () => void }>();
const BATCH = 20;

async function write(ops: Op[]) {
  for (let i = 0; i < ops.length; i += BATCH) await post('/db/write', { ops: ops.slice(i, i + BATCH) });
  const changed = new Set(ops.map((op) => op.path.slice(0, op.path.lastIndexOf('/'))));
  watchers.forEach((w) => changed.has(w.path) && w.run());
}

export const setDoc = (ref: DocRef, data: DocumentData, options?: { merge?: boolean }) =>
  write([{ type: 'set', path: ref.path, data, merge: options?.merge }]);
export const updateDoc = (ref: DocRef, data: DocumentData) => write([{ type: 'update', path: ref.path, data }]);
export const deleteDoc = (ref: DocRef) => write([{ type: 'delete', path: ref.path }]);

export async function addDoc(source: CollectionRef, data: DocumentData): Promise<DocRef> {
  const ref = doc(source);
  await setDoc(ref, data);
  return ref;
}

export function writeBatch(_db?: unknown) {
  const ops: Op[] = [];
  return {
    set: (ref: DocRef, data: DocumentData, options?: { merge?: boolean }) => ops.push({ type: 'set', path: ref.path, data, merge: options?.merge }),
    update: (ref: DocRef, data: DocumentData) => ops.push({ type: 'update', path: ref.path, data }),
    delete: (ref: DocRef) => ops.push({ type: 'delete', path: ref.path }),
    commit: () => write(ops),
  };
}

/** Loads now, and again whenever this app changes the same collection. */
export function onSnapshot(source: CollectionRef | Query, next: (snap: QuerySnapshot) => void, error?: (err: unknown) => void) {
  let active = true;
  const watcher = {
    path: source.path,
    run: () => {
      getDocs(source).then(
        (snap) => active && next(snap),
        (err) => {
          if (!active) return;
          if (error) error(err);
          else console.error(err);
        },
      );
    },
  };
  watchers.add(watcher);
  watcher.run();
  return () => {
    active = false;
    watchers.delete(watcher);
  };
}
