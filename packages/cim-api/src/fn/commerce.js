// Buying courses, test series and bundles.
//
//   createOrder            prices the order on the server (the browser's numbers are never trusted),
//                          applies a coupon, and either grants access (free) or starts a payment
//   verifyRazorpayPayment  checks Razorpay's signature, then grants access
//   razorpayWebhook        the same, driven by Razorpay's server call
//   confirmTestPayment     local development only: try checkout without a Razorpay account

import { HttpError, hmac, sameString } from '../http.js';
import { getDoc, newId, putStatement, queryDocs, setDoc, updateDoc } from '../store.js';
import { sendMail, siteLink } from '../mail.js';
import { active, hasSeriesGrant, nextInvoiceNo, opens, noticeStatement, siteSettings } from '../access.js';
import { grantStatements } from './office.js';

const razorpayKeys = (env) => (env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET ? { keyId: env.RAZORPAY_KEY_ID, keySecret: env.RAZORPAY_KEY_SECRET } : null);

function requireUser(app) {
  if (!app.user) throw new HttpError(401, 'Please log in first.');
  return app.user;
}

const isParentOf = async (env, user, studentId) =>
  user.role === 'parent' && Boolean(await env.DB.prepare('SELECT 1 FROM parent_links WHERE parent_id = ? AND student_id = ?').bind(user.id, studentId || '').first());

const COLLECTION = { course: 'courses', series: 'testSeries', bundle: 'bundles' };

async function loadProduct(env, kind, refId, user) {
  // A fee instalment raised by the office, paid online by that student
  if (kind === 'fee') {
    const fee = await getDoc(env, `fees/${String(refId || '-').replace(/\//g, '')}`);
    if (!fee || !(fee.userId === user.id || (await isParentOf(env, user, fee.userId)))) throw new HttpError(404, 'Fee not found.');
    if (fee.status === 'paid') throw new HttpError(409, 'This fee is already paid.', 'already-exists');
    return { id: String(refId), title: fee.title, price: fee.amount, studentId: fee.userId };
  }
  // One module of a course, written "courseId:sectionId"
  if (kind === 'module') {
    const [courseId, sectionId, extra] = String(refId || '').split(':');
    if (!courseId || !sectionId || extra !== undefined || `${courseId}${sectionId}`.includes('/')) throw new HttpError(400, 'Unknown product.');
    const course = await getDoc(env, `courses/${courseId}`);
    const section = course?.status === 'published' ? await getDoc(env, `courses/${courseId}/sections/${sectionId}`) : null;
    if (!section || !(Number(section.price) > 0)) throw new HttpError(404, 'This module is not sold on its own.');
    return { id: String(refId), title: `${course.title}: ${section.title}`, price: section.price, courseId, sectionId };
  }
  const collection = COLLECTION[kind];
  if (!collection || !refId || String(refId).includes('/')) throw new HttpError(400, 'Unknown product.');
  const data = await getDoc(env, `${collection}/${refId}`);
  if (!data || data.status !== 'published') throw new HttpError(404, 'This item is not available.');
  return { ...data, id: String(refId) };
}

/** Does the student already own this exact product? A bundle is owned once everything in it is. */
async function alreadyOwns(env, uid, kind, product) {
  if (kind === 'fee') return false;
  if (kind === 'course') {
    const grant = await getDoc(env, `enrollments/${uid}_${product.id}`);
    return active(grant) && !grant.modules;
  }
  if (kind === 'module') return opens(await getDoc(env, `enrollments/${uid}_${product.courseId}`), product.sectionId);
  if (kind === 'series') return hasSeriesGrant(env, uid, product.id);
  const items = product.items || [];
  for (const item of items) if (!(await alreadyOwns(env, uid, item.kind, { id: item.refId }))) return false;
  return items.length > 0;
}

/** A friend's referral code: a discount on the first paid order. */
async function priceReferral(env, id, subtotal, user) {
  const { referralPercent } = await siteSettings(env);
  const friend = referralPercent > 0 ? await env.DB.prepare('SELECT id FROM users WHERE ref_code = ?').bind(id).first() : null;
  if (!friend || friend.id === user.id) throw new HttpError(404, 'That referral code is not valid.');
  const bought = await queryDocs(env, 'orders', { where: [['userId', '==', user.id], ['status', '==', 'paid']], limit: 1 });
  if (bought.length) throw new HttpError(400, 'A referral code works on your first purchase only.', 'failed-precondition');
  return { discount: Math.round((subtotal * Math.min(referralPercent, 90)) / 100), couponCode: id, referrerId: friend.id };
}

async function priceCoupon(env, code, subtotal, user) {
  if (!code) return { discount: 0 };
  const id = String(code).trim().toUpperCase();
  if (/^REF[0-9A-F]{6}$/.test(id)) return priceReferral(env, id, subtotal, user);
  const c = /^[A-Z0-9_-]{3,20}$/.test(id) ? await getDoc(env, `coupons/${id}`) : null;
  if (!c) throw new HttpError(404, 'That coupon code is not valid.');
  const refuse = (message) => new HttpError(400, message, 'failed-precondition');
  if (!c.active) throw refuse('That coupon is no longer active.');
  if (c.expiresAt && Date.now() > c.expiresAt) throw refuse('That coupon has expired.');
  if (c.maxUses && (c.used || 0) >= c.maxUses) throw refuse('That coupon has been fully used.');
  const raw = c.type === 'percent' ? Math.round((subtotal * c.value) / 100) : Math.round(c.value);
  return { discount: Math.max(0, Math.min(subtotal, raw)), couponCode: id };
}

/** Grants access for every item in an order. Safe to call twice. */
async function fulfill(app, orderId, paymentId) {
  const { env } = app;
  const now = Date.now();
  // Only the call that actually flips the order to "paid" goes on to grant access
  const claimed = await env.DB.prepare(
    `UPDATE docs SET data = json_set(data, '$.status', 'paid', '$.paidAt', ?, '$.paymentId', ?)
      WHERE collection = 'orders' AND id = ? AND json_extract(data, '$.status') != 'paid'`,
  )
    .bind(now, paymentId, orderId)
    .run();
  if (!claimed.meta.changes) return;
  const order = { ...(await getDoc(env, `orders/${orderId}`)), id: orderId };

  if (order.couponCode) {
    await env.DB.prepare(
      `UPDATE docs SET data = json_set(data, '$.used', COALESCE(json_extract(data, '$.used'), 0) + 1) WHERE collection = 'coupons' AND id = ?`,
    )
      .bind(order.couponCode)
      .run();
  }

  const person = { id: order.userId, name: order.userName, email: order.userEmail };
  const products = order.items.filter((i) => i.kind !== 'fee');
  const statements = await grantStatements(env, person, products, { source: order.amount === 0 ? 'free' : 'payment', orderId });
  for (const item of order.items.filter((i) => i.kind === 'fee')) {
    const fee = await getDoc(env, `fees/${item.refId}`);
    if (fee) statements.push(putStatement(env, `fees/${item.refId}`, { ...fee, status: 'paid', paidAt: now, method: 'online', orderId }));
  }
  if (order.referrerId) {
    statements.push(putStatement(env, `referrals/${orderId}`, { referrerId: order.referrerId, userId: order.userId, userName: order.userName, amount: order.amount, createdAt: now }));
    statements.push(noticeStatement(env, order.referrerId, 'A friend used your referral code', order.userName, '/student/account'));
  }
  if (order.amount > 0) {
    const invoiceNo = await nextInvoiceNo(env);
    statements.push(env.DB.prepare("UPDATE docs SET data = json_set(data, '$.invoiceNo', ?) WHERE collection = 'orders' AND id = ?").bind(invoiceNo, orderId));
  }
  if (statements.length) await env.DB.batch(statements);

  sendMail(app, {
    to: order.userEmail,
    name: order.userName,
    subject: order.amount ? 'Payment received' : 'You are in',
    message: `${order.items.map((i) => i.title).join(', ')}${order.amount ? ` - Rs ${order.amount} paid. Order ${orderId}.` : ' is now in your library.'}`,
    link: siteLink(env, app.request, '/student/library'),
  });
}

/** For a course that allows it: what this student already paid for its modules comes off the full price. */
async function upgradeCredit(env, userId, course) {
  if (!course.upgradeCredit) return { credit: 0, creditOrders: [] };
  const grant = await getDoc(env, `enrollments/${userId}_${course.id}`);
  if (!active(grant) || !grant.modules) return { credit: 0, creditOrders: [] };
  let credit = 0;
  const creditOrders = [];
  for (const orderId of new Set(Object.values(grant.moduleOrders || {}).filter(Boolean))) {
    const order = await getDoc(env, `orders/${orderId}`);
    // Only money actually received, so a coupon or a free grant earns nothing back
    if (order?.status === 'paid' && order.amount > 0) {
      credit += order.amount;
      creditOrders.push(orderId);
    }
  }
  return { credit, creditOrders };
}

async function priced(env, { kind, refId, couponCode }, user) {
  const product = await loadProduct(env, kind, refId, user);
  const early = product.earlyPrice != null && product.earlyUntil > Date.now();
  const subtotal = Math.max(0, Number(early ? product.earlyPrice : product.price) || 0);
  const upgrade = kind === 'course' ? await upgradeCredit(env, user.id, product) : { credit: 0, creditOrders: [] };
  const credit = Math.min(upgrade.credit, subtotal);
  // A coupon works on what is left to pay
  const { discount, couponCode: applied, referrerId } = await priceCoupon(env, kind === 'fee' ? null : couponCode, subtotal - credit, user);
  return { product, subtotal, credit, creditOrders: credit ? upgrade.creditOrders : [], discount, amount: subtotal - credit - discount, couponCode: applied || null, referrerId: referrerId || null };
}

/** What the student will pay, with a coupon applied, before they commit. */
export async function previewPrice(app, data) {
  const user = requireUser(app);
  const { product, referrerId, creditOrders, ...price } = await priced(app.env, data, user);
  void referrerId;
  void creditOrders;
  return { ...price, title: product.title };
}

export async function createOrder(app, data) {
  const user = requireUser(app);
  const { env } = app;
  // Parents may only pay a linked child's fees
  if (user.role !== 'student' && !(user.role === 'parent' && data.kind === 'fee')) throw new HttpError(403, 'Buy from a student account.');
  const { product, subtotal, credit, creditOrders, discount, amount, couponCode, referrerId } = await priced(env, data, user);
  if (await alreadyOwns(env, user.id, data.kind, product)) throw new HttpError(409, 'You already have this.', 'already-exists');

  const orderId = newId();
  // A fee paid by a parent still belongs to the student; the parent is recorded as the payer
  const owner =
    product.studentId && product.studentId !== user.id
      ? await env.DB.prepare('SELECT id, name, email FROM users WHERE id = ?').bind(product.studentId).first()
      : user;
  const base = {
    userId: owner.id,
    userName: owner.name || null,
    userEmail: owner.email || null,
    ...(owner.id !== user.id ? { paidBy: user.id, paidByName: user.name || user.email } : {}),
    items: [{ kind: data.kind, refId: product.id, title: product.title, price: subtotal }],
    subtotal,
    // On the invoice the credit is part of the discount
    discount: discount + credit,
    amount,
    ...(credit ? { upgradeCredit: credit, creditOrders } : {}),
    ...(couponCode ? { couponCode } : {}),
    ...(referrerId ? { referrerId } : {}),
    createdAt: Date.now(),
  };
  const save = (extra) => setDoc(env, `orders/${orderId}`, { ...base, status: 'created', ...extra });

  // Free (or fully discounted): grant straight away
  if (amount === 0) {
    await save({ gateway: 'free' });
    await fulfill(app, orderId, null);
    return { orderId, status: 'paid', gateway: 'free', amount };
  }

  const keys = razorpayKeys(env);
  if (keys) {
    const res = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Basic ${btoa(`${keys.keyId}:${keys.keySecret}`)}` },
      body: JSON.stringify({ amount: amount * 100, currency: 'INR', receipt: orderId }),
    });
    if (!res.ok) {
      console.error('Razorpay order failed', await res.text());
      throw new HttpError(503, 'Could not start the payment. Please try again.', 'unavailable');
    }
    const rz = await res.json();
    await save({ gateway: 'razorpay', gatewayOrderId: rz.id });
    return { orderId, status: 'created', gateway: 'razorpay', amount, keyId: keys.keyId, razorpayOrderId: rz.id };
  }

  if (env.DEV === 'true') {
    await save({ gateway: 'test' });
    return { orderId, status: 'created', gateway: 'test', amount };
  }
  throw new HttpError(400, 'Online payment is not set up yet.', 'failed-precondition');
}

async function ownOrder(app, orderId) {
  const user = requireUser(app);
  const order = await getDoc(app.env, `orders/${String(orderId || '-')}`);
  if (!order || (order.userId !== user.id && order.paidBy !== user.id)) throw new HttpError(404, 'Order not found.');
  return order;
}

export async function confirmTestPayment(app, { orderId }) {
  requireUser(app);
  if (app.env.DEV !== 'true') throw new HttpError(403, 'Test payments only work on a local computer.');
  if ((await ownOrder(app, orderId)).gateway !== 'test') throw new HttpError(404, 'Order not found.');
  await fulfill(app, orderId, `test_${Date.now()}`);
  return { status: 'paid' };
}

export async function verifyRazorpayPayment(app, data) {
  const keys = razorpayKeys(app.env);
  if (!keys) throw new HttpError(400, 'Online payment is not set up yet.', 'failed-precondition');
  const { orderId, razorpay_order_id: rzOrder, razorpay_payment_id: rzPayment, razorpay_signature: signature } = data;
  const order = await ownOrder(app, orderId);
  if (order.gatewayOrderId !== rzOrder) throw new HttpError(404, 'Order not found.');
  if (!sameString(await hmac(keys.keySecret, `${rzOrder}|${rzPayment}`), String(signature || ''))) {
    if (order.status !== 'paid') await updateDoc(app.env, `orders/${orderId}`, { status: 'failed' });
    throw new HttpError(403, 'Payment could not be verified.');
  }
  await fulfill(app, orderId, rzPayment);
  return { status: 'paid' };
}

/** Razorpay calls this when a payment is captured, even if the student closed the tab. */
export async function razorpayWebhook(app, request) {
  const secret = app.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret) return new Response('Webhook not configured', { status: 503 });
  const raw = await request.text();
  if (!sameString(await hmac(secret, raw), request.headers.get('x-razorpay-signature') || '')) return new Response('Bad signature', { status: 400 });
  const { event, payload } = JSON.parse(raw);
  const payment = payload?.payment?.entity;
  if ((event === 'payment.captured' || event === 'order.paid') && payment?.order_id) {
    const [found] = await queryDocs(app.env, 'orders', { where: [['gatewayOrderId', '==', payment.order_id]], limit: 1 });
    if (found) await fulfill(app, found.id, payment.id);
  }
  return new Response('ok');
}
