import type {
  Bundle,
  Order,
  SeriesAccess,
  SeriesTest,
  TestAttempt,
  TestSeries,
} from 'cim-atoms';
import { getDb } from '@/backend/db';
import { getFunctions } from '@/backend/functions';
import { getStorage } from '@/backend/storage';

const stamp = <T extends { id: string }>(d: { id: string; data: () => unknown }) =>
  ({ ...(d.data() as object), id: d.id }) as T;

// ------------------------------------------------------------ test series

export async function listPublishedSeries(): Promise<TestSeries[]> {
  const { database, collection, query, where, getDocs } = await getDb();
  const snap = await getDocs(query(collection(database, 'testSeries'), where('status', '==', 'published')));
  return snap.docs.map((d) => stamp<TestSeries>(d)).sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0));
}

export async function getSeries(id: string): Promise<TestSeries | null> {
  const { database, doc, getDoc } = await getDb();
  const snap = await getDoc(doc(database, 'testSeries', id));
  return snap.exists() ? stamp<TestSeries>(snap) : null;
}

export async function listSeriesTests(seriesId: string): Promise<SeriesTest[]> {
  const { database, collection, getDocs } = await getDb();
  const snap = await getDocs(collection(database, 'testSeries', seriesId, 'tests'));
  return snap.docs
    .map((d) => ({ ...stamp<SeriesTest>(d), seriesId }))
    .sort((a, b) => a.order - b.order);
}

export async function getSeriesTest(seriesId: string, testId: string): Promise<SeriesTest | null> {
  const { database, doc, getDoc } = await getDb();
  const snap = await getDoc(doc(database, 'testSeries', seriesId, 'tests', testId));
  return snap.exists() ? { ...stamp<SeriesTest>(snap), seriesId } : null;
}

export async function getSeriesAccess(userId: string, seriesId: string): Promise<SeriesAccess | null> {
  const { database, doc, getDoc } = await getDb();
  const snap = await getDoc(doc(database, 'seriesAccess', `${userId}_${seriesId}`));
  if (!snap.exists()) return null;
  const found = stamp<SeriesAccess>(snap);
  return found.expiresAt && found.expiresAt < Date.now() ? null : found;
}

export async function listMySeriesAccess(userId: string): Promise<SeriesAccess[]> {
  const { database, collection, query, where, getDocs } = await getDb();
  const snap = await getDocs(query(collection(database, 'seriesAccess'), where('userId', '==', userId)));
  return snap.docs.map((d) => stamp<SeriesAccess>(d)).sort((a, b) => b.createdAt - a.createdAt);
}

// --------------------------------------------------------------- bundles

export async function listPublishedBundles(): Promise<Bundle[]> {
  const { database, collection, query, where, getDocs } = await getDb();
  const snap = await getDocs(query(collection(database, 'bundles'), where('status', '==', 'published')));
  return snap.docs.map((d) => stamp<Bundle>(d)).sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0));
}

export async function getBundle(id: string): Promise<Bundle | null> {
  const { database, doc, getDoc } = await getDb();
  const snap = await getDoc(doc(database, 'bundles', id));
  return snap.exists() ? stamp<Bundle>(snap) : null;
}

// ---------------------------------------------------------------- orders

export async function listMyOrders(userId: string): Promise<Order[]> {
  const { database, collection, query, where, getDocs } = await getDb();
  const snap = await getDocs(query(collection(database, 'orders'), where('userId', '==', userId)));
  return snap.docs.map((d) => stamp<Order>(d)).sort((a, b) => b.createdAt - a.createdAt);
}

async function call<T>(name: string, data: unknown): Promise<T> {
  const { functions, httpsCallable } = await getFunctions();
  const result = await httpsCallable(functions, name)(data);
  return result.data as T;
}

export interface OrderStart {
  orderId: string;
  status: 'paid' | 'created';
  gateway: 'free' | 'test' | 'razorpay';
  amount: number;
  keyId?: string;
  razorpayOrderId?: string;
}

export const previewPrice = (kind: string, refId: string, couponCode?: string) =>
  call<{ subtotal: number; credit: number; discount: number; amount: number; couponCode?: string; title: string }>('previewPrice', { kind, refId, couponCode });

export const createOrder = (kind: string, refId: string, couponCode?: string) =>
  call<OrderStart>('createOrder', { kind, refId, couponCode });

export const confirmTestPayment = (orderId: string) => call<{ status: string }>('confirmTestPayment', { orderId });

export const verifyRazorpayPayment = (payload: {
  orderId: string;
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}) => call<{ status: string }>('verifyRazorpayPayment', payload);

// ------------------------------------------------------------ attempts

export async function listMyAttempts(userId: string): Promise<TestAttempt[]> {
  const { database, collection, query, where, getDocs } = await getDb();
  const snap = await getDocs(query(collection(database, 'testAttempts'), where('userId', '==', userId)));
  return snap.docs.map((d) => stamp<TestAttempt>(d)).sort((a, b) => b.startedAt - a.startedAt);
}

export interface ServedQuestion {
  id: string;
  type: 'MCQ' | 'MSQ' | 'Numerical' | 'Text';
  question: string;
  options?: { id: string; value: string }[];
  decimalPrecision?: number;
  subject?: string | null;
}

export interface TestSession {
  attemptId: string;
  sessionToken: string;
  serverNow: number;
  startedAt: number;
  deadlineAt: number;
  proctored: boolean;
  maxViolations: number;
  violations: number;
  title: string;
  seriesTitle: string;
  marksCorrect: number;
  marksWrong: number;
  answers: Record<string, unknown>;
  /** Seconds spent on each question so far */
  timings?: Record<string, number>;
  questions: ServedQuestion[];
}

export interface TestReportData {
  attempt: TestAttempt;
  rank: number;
  totalStudents: number;
  percentile: number | null;
  average: number;
  topper: number;
  chapters: { chapter: string; name: string; total: number; correct: number; wrong: number; skipped: number; marks: number }[];
}

export const startTest = (args: {
  seriesId: string;
  testId: string;
  courseId?: string;
  selfiePath?: string;
  idPath?: string;
  devBypass?: boolean;
}) => call<TestSession>('startTest', args);

export const saveAnswers = (attemptId: string, sessionToken: string, answers: Record<string, unknown>, timings?: Record<string, number>) =>
  call<{ closed?: boolean; ok?: boolean; serverNow: number; deadlineAt?: number }>('saveAnswers', { attemptId, sessionToken, answers, timings });

export const logViolation = (attemptId: string, sessionToken: string, type: string) =>
  call<{ count: number; autoSubmitted: boolean; max?: number; report?: TestReportData }>('logViolation', { attemptId, sessionToken, type });

export const registerSnapshot = (attemptId: string, sessionToken: string, path: string) =>
  call<{ ok: boolean }>('registerSnapshot', { attemptId, sessionToken, path });

export const submitTest = (attemptId: string, sessionToken: string, answers: Record<string, unknown>, timings?: Record<string, number>) =>
  call<TestReportData>('submitTest', { attemptId, sessionToken, answers, timings });

export const fetchReport = (attemptId: string) => call<TestReportData>('testReport', { attemptId });

/** Uploads a proctoring photo and returns its storage path. */
export async function uploadProctorPhoto(path: string, blob: Blob): Promise<string> {
  const { storage, ref, uploadBytes } = await getStorage();
  await uploadBytes(ref(storage, path), blob, { contentType: 'image/jpeg' });
  return path;
}
