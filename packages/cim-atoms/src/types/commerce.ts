/**
 * Test series, bundles, orders and proctored attempts.
 *
 * Firestore layout
 *   testSeries/{seriesId}                       public catalogue fields
 *   testSeries/{seriesId}/tests/{testId}        public test info (title, duration, marking, window). No questions.
 *   testSeries/{seriesId}/paper/{testId}        question ids. Admin only; students get questions through startTest.
 *   bundles/{bundleId}                          a price for a set of courses and test series
 *   seriesAccess/{userId}_{seriesId}            who may take a series' tests
 *   orders/{orderId}                            purchases; written only by Cloud Functions
 *   coupons/{CODE}                              discount codes; admin only
 *   testAttempts/{attemptId}                    one student's go at a test; written only by Cloud Functions
 *   proctoring photos                           Storage: proctoring/{userId}/{attemptId}/...
 */

export type ProductKind = 'course' | 'series' | 'bundle';
export type PriceType = 'free' | 'paid';

export interface TestSeries {
  id: string;
  title: string;
  subtitle?: string;
  description: string;
  category: string;
  /** Selling price in rupees. 0 means free. */
  price: number;
  mrp: number;
  status: 'draft' | 'published';
  coverUrl?: string;
  /** Proctored by default. Can be turned off per series by an admin. */
  proctored: boolean;
  /** Violations (tab switch, leaving full screen...) before the test is submitted automatically */
  maxViolations: number;
  testCount: number;
  earlyPrice?: number | null;
  earlyUntil?: number | null;
  validityDays?: number | null;
  ownerId?: string;
  facultyIds?: string[];
  createdAt: number;
  updatedAt: number;
}

export interface SeriesTest {
  id: string;
  seriesId?: string;
  title: string;
  order: number;
  durationMin: number;
  questionCount: number;
  totalMarks: number;
  marksCorrect: number;
  /** Marks taken off for a wrong answer, as a positive number */
  marksWrong: number;
  attemptsAllowed: number;
  /** ms since epoch. Null or missing means no limit. */
  availableFrom?: number | null;
  availableUntil?: number | null;
  /** Anyone can take this test without owning the series */
  isFreePreview: boolean;
  /** Proctored tests always take a selfie. Ask for an ID card photo too only when this is on. */
  requireId?: boolean;
  instructions?: string;
}

export interface BundleItem {
  kind: 'course' | 'series';
  refId: string;
  title: string;
}

export interface Bundle {
  id: string;
  title: string;
  subtitle?: string;
  description: string;
  category: string;
  price: number;
  mrp: number;
  status: 'draft' | 'published';
  coverUrl?: string;
  items: BundleItem[];
  createdAt: number;
  updatedAt: number;
}

export interface SeriesAccess {
  id: string;
  userId: string;
  seriesId: string;
  seriesTitle?: string;
  source: 'free' | 'manual' | 'payment' | 'bundle' | 'offline' | 'batch';
  expiresAt?: number | null;
  orderId?: string | null;
  bundleId?: string;
  createdAt: number;
}

export type OrderStatus = 'created' | 'paid' | 'failed' | 'refunded';

export interface OrderItem {
  kind: ProductKind;
  refId: string;
  title: string;
  price: number;
}

export interface Order {
  id: string;
  userId: string;
  userName?: string;
  userEmail?: string;
  items: OrderItem[];
  subtotal: number;
  discount: number;
  amount: number;
  couponCode?: string;
  status: OrderStatus;
  /** 'manual' was written by an admin; 'test' is only possible on a local computer */
  gateway: 'razorpay' | 'test' | 'free' | 'manual';
  method?: string;
  note?: string;
  invoiceNo?: string;
  gatewayOrderId?: string;
  paymentId?: string;
  createdAt: number;
  paidAt?: number;
}

export interface Coupon {
  id: string;
  type: 'percent' | 'fixed';
  value: number;
  active: boolean;
  maxUses?: number;
  used: number;
  expiresAt?: number | null;
  note?: string;
  createdAt: number;
}

// ------------------------------------------------------------ attempts

export type AttemptStatus = 'in_progress' | 'submitted' | 'auto_submitted';
export type ProctorDecision = 'pending' | 'valid' | 'suspicious';

export interface Violation {
  type: string;
  at: number;
}

export interface AttemptResultRow {
  questionId: string;
  isCorrect: boolean | null;
  skipped: boolean;
  marks: number;
  answer: unknown;
  correctAnswer: unknown;
  hint?: string;
  topic?: string;
  chapter?: string;
  subject?: string;
  solution?: string;
  solutionVideo?: string;
  timeSec?: number | null;
  /** Question text and options, saved with the attempt so the report can show them */
  question?: string;
  type?: string;
  options?: { id: string; value: string }[];
}

export interface TestAttempt {
  id: string;
  userId: string;
  userName?: string;
  userEmail?: string;
  seriesId: string;
  seriesTitle?: string;
  testId: string;
  testTitle?: string;
  status: AttemptStatus;
  proctored: boolean;
  startedAt: number;
  deadlineAt: number;
  submittedAt?: number;
  timeTakenSec?: number;
  questionIds: string[];
  answers?: Record<string, unknown>;
  score?: number;
  maxScore?: number;
  correct?: number;
  wrong?: number;
  skipped?: number;
  results?: AttemptResultRow[];
  violations: Violation[];
  photos: string[];
  selfiePath?: string;
  idPath?: string;
  decision: ProctorDecision;
}

export const PRODUCT_LABEL: Record<ProductKind, string> = {
  course: 'Course',
  series: 'Test series',
  bundle: 'Bundle',
};

/** Percentage saved against the list price, or 0. */
export function percentOff(price: number, mrp: number): number {
  return mrp > price && mrp > 0 ? Math.round(((mrp - price) / mrp) * 100) : 0;
}
