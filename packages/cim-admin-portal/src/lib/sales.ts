import type {
  Bundle,
  Coupon,
  Order,
  SeriesTest,
  TestAttempt,
  TestSeries,
} from 'cim-atoms';
import { getDb } from '@/backend/db';
import { getStorage } from '@/backend/storage';

function clean<T extends Record<string, unknown>>(obj: T): T {
  return Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined)) as T;
}

const stamp = <T extends { id: string }>(d: { id: string; data: () => unknown }) =>
  ({ ...(d.data() as object), id: d.id }) as T;

// ------------------------------------------------------------ test series

export async function listSeries(): Promise<TestSeries[]> {
  const { database, collection, getDocs } = await getDb();
  const snap = await getDocs(collection(database, 'testSeries'));
  return snap.docs.map((d) => stamp<TestSeries>(d)).sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0));
}

export async function getSeries(id: string): Promise<TestSeries | null> {
  const { database, doc, getDoc } = await getDb();
  const snap = await getDoc(doc(database, 'testSeries', id));
  return snap.exists() ? stamp<TestSeries>(snap) : null;
}

export type SeriesInput = Omit<TestSeries, 'id' | 'createdAt' | 'updatedAt' | 'testCount'> & { id?: string };

export async function saveSeries(input: SeriesInput): Promise<string> {
  const { database, collection, doc, setDoc } = await getDb();
  const now = Date.now();
  const { id, ...fields } = input;

  if (id) {
    await setDoc(doc(database, 'testSeries', id), clean({ ...fields, updatedAt: now }), { merge: true });
    return id;
  }
  const ref = doc(collection(database, 'testSeries'));
  await setDoc(ref, { ...clean(fields), testCount: 0, createdAt: now, updatedAt: now });
  return ref.id;
}

export async function deleteSeries(id: string): Promise<void> {
  const { database, collection, doc, getDocs, deleteDoc } = await getDb();
  for (const sub of ['tests', 'paper']) {
    const snap = await getDocs(collection(database, 'testSeries', id, sub));
    await Promise.all(snap.docs.map((d) => deleteDoc(d.ref)));
  }
  await deleteDoc(doc(database, 'testSeries', id));
}

// ------------------------------------------------------------------ tests

export async function listTests(seriesId: string): Promise<SeriesTest[]> {
  const { database, collection, getDocs } = await getDb();
  const snap = await getDocs(collection(database, 'testSeries', seriesId, 'tests'));
  return snap.docs.map((d) => stamp<SeriesTest>(d)).sort((a, b) => a.order - b.order);
}

export async function getPaper(seriesId: string, testId: string): Promise<string[]> {
  const { database, doc, getDoc } = await getDb();
  const snap = await getDoc(doc(database, 'testSeries', seriesId, 'paper', testId));
  return snap.exists() ? ((snap.data().questionIds as string[]) ?? []) : [];
}

async function recalcSeries(seriesId: string): Promise<void> {
  const { database, collection, doc, getDocs, setDoc } = await getDb();
  const snap = await getDocs(collection(database, 'testSeries', seriesId, 'tests'));
  await setDoc(doc(database, 'testSeries', seriesId), { testCount: snap.size, updatedAt: Date.now() }, { merge: true });
}

export async function newTestId(seriesId: string): Promise<string> {
  const { database, collection, doc } = await getDb();
  return doc(collection(database, 'testSeries', seriesId, 'tests')).id;
}

export type TestInput = Omit<SeriesTest, 'questionCount' | 'totalMarks'>;

export async function saveTest(seriesId: string, test: TestInput, questionIds: string[]): Promise<void> {
  const { database, doc, setDoc } = await getDb();
  const { id, ...meta } = test;
  await setDoc(
    doc(database, 'testSeries', seriesId, 'tests', id),
    clean({
      ...meta,
      questionCount: questionIds.length,
      totalMarks: questionIds.length * test.marksCorrect,
      availableFrom: test.availableFrom ?? null,
      availableUntil: test.availableUntil ?? null,
    }),
  );
  await setDoc(doc(database, 'testSeries', seriesId, 'paper', id), { questionIds });
  await recalcSeries(seriesId);
}

export async function deleteTest(seriesId: string, testId: string): Promise<void> {
  const { database, doc, deleteDoc } = await getDb();
  await deleteDoc(doc(database, 'testSeries', seriesId, 'tests', testId));
  await deleteDoc(doc(database, 'testSeries', seriesId, 'paper', testId));
  await recalcSeries(seriesId);
}

export async function swapTestOrder(
  seriesId: string,
  a: { id: string; order: number },
  b: { id: string; order: number },
): Promise<void> {
  const { database, doc, setDoc } = await getDb();
  await Promise.all([
    setDoc(doc(database, 'testSeries', seriesId, 'tests', a.id), { order: b.order }, { merge: true }),
    setDoc(doc(database, 'testSeries', seriesId, 'tests', b.id), { order: a.order }, { merge: true }),
  ]);
}

// -------------------------------------------------------- question bank

export interface ChapterOption {
  id: string;
  name: string;
  subject: string;
}

export interface BankQuestion {
  id: string;
  type: string;
  difficulty: string;
  chapter: string;
  text: string;
}

/** Question types a timed test can use. Matching (Table) questions are excluded. */
export const TEST_TYPES = ['MCQ', 'MSQ', 'Numerical', 'Text'];

export async function listChapters(): Promise<ChapterOption[]> {
  const { database, collection, getDocs } = await getDb();
  const snap = await getDocs(collection(database, 'chapters'));
  return snap.docs
    .map((d) => ({ id: d.id, name: String(d.data().name ?? d.id), subject: String(d.data().subject ?? '') }))
    .sort((a, b) => `${a.subject}${a.name}`.localeCompare(`${b.subject}${b.name}`));
}

/** HTML question text to a short plain line. */
export function plainText(html: string): string {
  const doc = new DOMParser().parseFromString(html || '', 'text/html');
  return (doc.body.textContent || '').replace(/\s+/g, ' ').trim();
}

function toBankQuestion(d: { id: string; data: () => unknown }): BankQuestion {
  const data = d.data() as Record<string, string>;
  return {
    id: d.id,
    type: data.type,
    difficulty: String(data.difficulty ?? '').toLowerCase(),
    chapter: data.chapter,
    text: plainText(data.question),
  };
}

export async function listQuestionsByChapter(chapterId: string): Promise<BankQuestion[]> {
  const { database, collection, query, where, getDocs } = await getDb();
  const snap = await getDocs(query(collection(database, 'questions'), where('chapter', '==', chapterId)));
  return snap.docs.map(toBankQuestion);
}

export async function getQuestionsByIds(ids: string[]): Promise<BankQuestion[]> {
  const { database, collection, query, where, getDocs, documentId } = await getDb();
  const out: BankQuestion[] = [];
  for (let i = 0; i < ids.length; i += 30) {
    const snap = await getDocs(
      query(collection(database, 'questions'), where(documentId(), 'in', ids.slice(i, i + 30))),
    );
    snap.docs.forEach((d) => out.push(toBankQuestion(d)));
  }
  return out;
}

// ---------------------------------------------------------------- bundles

export async function listBundles(): Promise<Bundle[]> {
  const { database, collection, getDocs } = await getDb();
  const snap = await getDocs(collection(database, 'bundles'));
  return snap.docs.map((d) => stamp<Bundle>(d)).sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0));
}

export type BundleInput = Omit<Bundle, 'id' | 'createdAt' | 'updatedAt'> & { id?: string };

export async function saveBundle(input: BundleInput): Promise<string> {
  const { database, collection, doc, setDoc } = await getDb();
  const now = Date.now();
  const { id, ...fields } = input;
  if (id) {
    await setDoc(doc(database, 'bundles', id), clean({ ...fields, updatedAt: now }), { merge: true });
    return id;
  }
  const ref = doc(collection(database, 'bundles'));
  await setDoc(ref, { ...clean(fields), createdAt: now, updatedAt: now });
  return ref.id;
}

export async function deleteBundle(id: string): Promise<void> {
  const { database, doc, deleteDoc } = await getDb();
  await deleteDoc(doc(database, 'bundles', id));
}

// ---------------------------------------------------------------- coupons

export async function listCoupons(): Promise<Coupon[]> {
  const { database, collection, getDocs } = await getDb();
  const snap = await getDocs(collection(database, 'coupons'));
  return snap.docs.map((d) => stamp<Coupon>(d)).sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0));
}

export async function saveCoupon(c: Omit<Coupon, 'used' | 'createdAt'> & { used?: number; createdAt?: number }): Promise<void> {
  const { database, doc, setDoc } = await getDb();
  const { id, ...rest } = c;
  await setDoc(
    doc(database, 'coupons', id.trim().toUpperCase()),
    clean({ ...rest, used: rest.used ?? 0, createdAt: rest.createdAt ?? Date.now() }),
    { merge: true },
  );
}

export async function deleteCoupon(id: string): Promise<void> {
  const { database, doc, deleteDoc } = await getDb();
  await deleteDoc(doc(database, 'coupons', id));
}

// ----------------------------------------------------------------- orders

export async function listOrders(): Promise<Order[]> {
  const { database, collection, getDocs } = await getDb();
  const snap = await getDocs(collection(database, 'orders'));
  return snap.docs.map((d) => stamp<Order>(d)).sort((a, b) => b.createdAt - a.createdAt);
}

// ------------------------------------------------------------ proctoring

export async function listAttempts(): Promise<TestAttempt[]> {
  const { database, collection, getDocs } = await getDb();
  const snap = await getDocs(collection(database, 'testAttempts'));
  return snap.docs
    .map((d) => stamp<TestAttempt>(d))
    .filter((a) => a.status !== 'in_progress' || a.proctored)
    .sort((a, b) => (b.startedAt ?? 0) - (a.startedAt ?? 0));
}

export async function setDecision(attemptId: string, decision: 'valid' | 'suspicious' | 'pending'): Promise<void> {
  const { database, doc, setDoc } = await getDb();
  await setDoc(doc(database, 'testAttempts', attemptId), { decision }, { merge: true });
}

export async function photoUrl(path: string): Promise<string> {
  const { storage, ref, getDownloadURL } = await getStorage();
  return getDownloadURL(ref(storage, path));
}
