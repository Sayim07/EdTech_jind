// The office desk: adding students by hand (with or without a bill), manual payments,
// refunds, invoices and the record of staff actions.
import { HttpError, randomHex, sha256 } from '../http.js';
import { deepMerge, getDoc, newId, putStatement, queryDocs, setDoc, updateDoc } from '../store.js';
import { isAdmin } from '../roles.js';
import { active, auditStatement, nextInvoiceNo, noticeStatement, siteSettings } from '../access.js';
import { sendMail, siteLink } from '../mail.js';

const DAY = 24 * 60 * 60 * 1000;
const INVITE_MS = 7 * DAY;
const COLLECTION = { course: 'courses', series: 'testSeries', bundle: 'bundles' };
export const METHODS = ['cash', 'upi', 'bank', 'cheque', 'card', 'other'];

const needAdmin = (app) => {
  if (!app.user) throw new HttpError(401, 'Please log in.');
  if (!isAdmin(app.user)) throw new HttpError(403, 'Only an admin can do this.');
  return app.user;
};

export async function invite(app, userId, email) {
  const token = randomHex(32);
  await app.env.DB.prepare("INSERT INTO reset_tokens (kind, token_hash, user_id, expires_at) VALUES ('reset', ?, ?, ?)")
    .bind(await sha256(token), userId, Date.now() + INVITE_MS)
    .run();
  return siteLink(app.env, app.request, `/student/reset-password?token=${token}&email=${encodeURIComponent(email)}`);
}

/** Gives access to courses and test series (bundles are opened up into their contents). */
export async function grantStatements(env, person, items, { source, orderId = null }) {
  const now = Date.now();
  const flat = [];
  for (const item of items) {
    if (item.kind === 'bundle') {
      const bundle = await getDoc(env, `bundles/${item.refId}`);
      (bundle?.items || []).forEach((inner) => flat.push({ ...inner, bundleId: item.refId }));
    } else flat.push(item);
  }
  const statements = [];
  // Several modules of one course in a single order are written once
  const modules = new Map();
  for (const item of flat.filter((i) => i.kind === 'module')) {
    const [courseId, sectionId] = item.refId.split(':');
    modules.set(courseId, [...(modules.get(courseId) || []), sectionId]);
  }
  for (const [courseId, bought] of modules) {
    const course = await getDoc(env, `courses/${courseId}`);
    if (!course) continue;
    const path = `enrollments/${person.id}_${courseId}`;
    const before = await getDoc(env, path);
    // Someone who already has the whole course keeps it
    if (active(before) && !before.modules) continue;
    const kept = active(before) ? before : null;
    statements.push(
      putStatement(env, path, {
        userId: person.id,
        userName: person.name || null,
        userEmail: person.email,
        courseId,
        courseTitle: course.title,
        source,
        orderId,
        modules: [...new Set([...(kept?.modules || []), ...bought])],
        // Which order paid for each module, so a refund takes back only that one
        moduleOrders: { ...(kept?.moduleOrders || {}), ...Object.fromEntries(bought.map((id) => [id, orderId])) },
        expiresAt: course.validityDays ? now + course.validityDays * DAY : null,
        createdAt: kept?.createdAt || now,
      }),
    );
  }
  for (const { kind, refId, bundleId } of flat.filter((i) => i.kind !== 'module').slice(0, 15)) {
    const course = kind === 'course';
    const product = await getDoc(env, `${COLLECTION[kind]}/${refId}`);
    if (!product) continue;
    const path = `${course ? 'enrollments' : 'seriesAccess'}/${person.id}_${refId}`;
    const record = {
      userId: person.id,
      userName: person.name || null,
      userEmail: person.email,
      ...(course ? { courseId: refId, courseTitle: product.title } : { seriesId: refId, seriesTitle: product.title }),
      // A series that came inside a bought bundle says so
      source: bundleId && !course && source === 'payment' ? 'bundle' : source,
      orderId,
      ...(bundleId ? { bundleId } : {}),
      expiresAt: product.validityDays ? now + product.validityDays * DAY : null,
      createdAt: now,
      // The whole course: any earlier module limit goes
      ...(course ? { modules: null } : {}),
    };
    statements.push(putStatement(env, path, deepMerge(await getDoc(env, path), record)));
  }
  return statements;
}

/**
 * Adds a student at the desk.
 *   billing "none"   offline classes: access only, no order and no invoice
 *   billing "manual" you type the amount and how it was paid; an invoice is made
 * An existing account is reused, so the same call also bills or enrols a current student.
 */
export async function addStudent(app, data) {
  const staff = needAdmin(app);
  const { env } = app;
  const email = String(data.email || '').trim().toLowerCase();
  const name = String(data.name || '').trim().slice(0, 80);
  const phone = String(data.phone || '').trim().slice(0, 20) || null;
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new HttpError(400, 'Enter the student’s email address.');
  const billing = data.billing === 'manual' ? 'manual' : data.billing === 'none' ? 'none' : null;
  if (!billing) throw new HttpError(400, 'Choose: no billing, or manual payment.');

  const items = [];
  for (const item of (data.items || []).slice(0, 6)) {
    if (!COLLECTION[item.kind]) throw new HttpError(400, 'Unknown product.');
    const product = await getDoc(env, `${COLLECTION[item.kind]}/${item.refId}`);
    if (!product) throw new HttpError(404, 'One of the selected items no longer exists.');
    items.push({ kind: item.kind, refId: item.refId, title: product.title, price: Number(product.price) || 0 });
  }

  const amount = Math.round(Number(data.amount) || 0);
  if (billing === 'manual') {
    if (amount <= 0) throw new HttpError(400, 'Enter the amount for the invoice.');
    if (!items.length && !String(data.note || '').trim()) throw new HttpError(400, 'Pick an item, or write what the payment is for.');
  }

  let person = await env.DB.prepare('SELECT id, name, email, role FROM users WHERE email = ?').bind(email).first();
  let link = null;
  const created = !person;
  if (!person) {
    if (!name) throw new HttpError(400, 'Enter the student’s name.');
    person = { id: randomHex(14), email, name, role: 'student' };
    await env.DB.batch([
      env.DB.prepare("INSERT INTO users (id, email, name, phone, role, created_at) VALUES (?, ?, ?, ?, 'student', ?)").bind(person.id, email, name, phone, Date.now()),
      putStatement(env, `users/${person.id}`, { name, email, phone, role: 'student', targetExams: [], offline: billing === 'none', createdAt: Date.now() }),
    ]);
    link = await invite(app, person.id, email);
  } else if (person.role !== 'student') throw new HttpError(409, 'That email belongs to a parent or staff account.');

  let orderId = null;
  let invoiceNo = null;
  if (billing === 'manual') {
    orderId = newId();
    const paid = data.paid !== false;
    invoiceNo = String(data.invoiceNo || '').trim().slice(0, 40) || (await nextInvoiceNo(env));
    await setDoc(env, `orders/${orderId}`, {
      userId: person.id,
      userName: person.name || name,
      userEmail: email,
      items: items.length ? items : [{ kind: 'other', refId: '', title: String(data.note).trim().slice(0, 120), price: amount }],
      subtotal: amount,
      discount: 0,
      amount,
      gateway: 'manual',
      method: METHODS.includes(data.method) ? data.method : 'other',
      note: String(data.note || '').slice(0, 300),
      invoiceNo,
      status: paid ? 'paid' : 'created',
      paidAt: paid ? Date.now() : null,
      createdBy: staff.id,
      createdAt: Date.now(),
    });
  }

  const statements = await grantStatements(env, person, items, { source: billing === 'none' ? 'offline' : 'manual', orderId });
  statements.push(noticeStatement(env, person.id, 'Added by CIM India', items.map((i) => i.title).join(', ') || 'Welcome', '/student/library'));
  statements.push(auditStatement(env, staff, billing === 'none' ? 'student added, no billing' : `manual invoice ${invoiceNo}`, email));
  await env.DB.batch(statements);

  sendMail(app, {
    to: email,
    name: person.name,
    subject: created ? 'Your CIM India account' : 'Added to your CIM India library',
    message: created
      ? 'An account has been made for you. Open this link within 7 days to choose your password.'
      : `${items.map((i) => i.title).join(', ') || 'Your payment'} has been recorded.`,
    link: link || siteLink(env, app.request, '/student/library'),
  });

  // The link is returned so it can also be shared by hand, for example on WhatsApp
  return { userId: person.id, created, orderId, invoiceNo, passwordLink: link };
}

/** A fresh "choose your password" link for a student who lost theirs. */
export async function passwordLink(app, { userId }) {
  const staff = needAdmin(app);
  const person = await app.env.DB.prepare("SELECT id, email FROM users WHERE id = ? AND role IN ('student', 'parent')").bind(userId).first();
  if (!person) throw new HttpError(404, 'Student not found.');
  await auditStatement(app.env, staff, 'password link made', person.email).run();
  return { link: await invite(app, person.id, person.email) };
}

export async function markPaid(app, { orderId, method }) {
  const staff = needAdmin(app);
  const order = await getDoc(app.env, `orders/${orderId}`);
  if (!order || order.gateway !== 'manual') throw new HttpError(404, 'Manual invoice not found.');
  await updateDoc(app.env, `orders/${orderId}`, { status: 'paid', paidAt: Date.now(), ...(METHODS.includes(method) ? { method } : {}) });
  await auditStatement(app.env, staff, 'invoice marked paid', order.invoiceNo || orderId).run();
  return { ok: true };
}

/** Returns the money (through Razorpay when it was paid there) and removes the access. */
export async function refundOrder(app, { orderId, reason, keepAccess }) {
  const staff = needAdmin(app);
  const { env } = app;
  const order = await getDoc(env, `orders/${orderId}`);
  if (!order || order.status !== 'paid') throw new HttpError(400, 'Only a paid order can be refunded.', 'failed-precondition');

  // Money that was taken off a full-course price cannot also be given back
  const { results: usedBy } = await env.DB.prepare(
    "SELECT 1 FROM docs, json_each(docs.data, '$.creditOrders') AS used WHERE collection = 'orders' AND json_extract(docs.data, '$.status') = 'paid' AND used.value = ? LIMIT 1",
  )
    .bind(orderId)
    .all();
  if (usedBy.length) throw new HttpError(400, 'This payment was taken off the full course price. Refund the full course order first.', 'failed-precondition');

  if (order.gateway === 'razorpay') {
    if (!env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET) throw new HttpError(400, 'Razorpay keys are not set up.', 'failed-precondition');
    const res = await fetch(`https://api.razorpay.com/v1/payments/${order.paymentId}/refund`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Basic ${btoa(`${env.RAZORPAY_KEY_ID}:${env.RAZORPAY_KEY_SECRET}`)}` },
      body: JSON.stringify({ amount: order.amount * 100 }),
    });
    if (!res.ok) {
      console.error('Razorpay refund failed', await res.text());
      throw new HttpError(502, 'Razorpay refused the refund. Check the Razorpay dashboard.');
    }
  }

  const statements = [
    putStatement(env, `orders/${orderId}`, { ...order, status: 'refunded', refundedAt: Date.now(), refundReason: String(reason || '').slice(0, 200) }),
    auditStatement(env, staff, 'refund', order.invoiceNo || orderId),
    noticeStatement(env, order.userId, 'Refund recorded', `Rs ${order.amount}`, '/student/library'),
  ];
  if (!keepAccess) {
    // Modules are taken back one by one; other modules stay
    const { results: partly } = await env.DB.prepare(
      "SELECT id, data FROM docs WHERE collection = 'enrollments' AND json_extract(data, '$.userId') = ? AND json_extract(data, '$.moduleOrders') IS NOT NULL",
    )
      .bind(order.userId)
      .all();
    for (const row of partly) {
      const grant = JSON.parse(row.data);
      const left = Object.fromEntries(Object.entries(grant.moduleOrders).filter(([, paidBy]) => paidBy !== orderId));
      const wholeRefunded = !grant.modules && grant.orderId === orderId;
      if (Object.keys(left).length === Object.keys(grant.moduleOrders).length && !wholeRefunded) continue;
      const path = `enrollments/${row.id}`;
      if (Object.keys(left).length) {
        // A refunded full course falls back to the modules that were paid for before it
        const modules = grant.modules || wholeRefunded ? Object.keys(left) : null;
        statements.push(putStatement(env, path, { ...grant, moduleOrders: left, modules, orderId: Object.values(left)[0] }));
      } else if (grant.modules || wholeRefunded) {
        statements.push(env.DB.prepare("DELETE FROM docs WHERE collection = 'enrollments' AND id = ?").bind(row.id));
      } else {
        statements.push(putStatement(env, path, { ...grant, moduleOrders: left }));
      }
    }
    statements.push(
      env.DB.prepare("DELETE FROM docs WHERE collection IN ('enrollments', 'seriesAccess') AND json_extract(data, '$.userId') = ? AND json_extract(data, '$.orderId') = ? AND json_extract(data, '$.moduleOrders') IS NULL").bind(
        order.userId,
        orderId,
      ),
    );
  }
  await env.DB.batch(statements);
  return { ok: true };
}

/** Everything needed to print an invoice. The student who paid, or an admin. */
export async function invoice(app, { orderId }) {
  if (!app.user) throw new HttpError(401, 'Please log in.');
  const { env } = app;
  const order = await getDoc(env, `orders/${String(orderId || '-')}`);
  if (!order || (order.userId !== app.user.id && order.paidBy !== app.user.id && !isAdmin(app.user))) throw new HttpError(404, 'Invoice not found.');
  if (order.status === 'created' && order.gateway !== 'manual') throw new HttpError(400, 'This order was not paid.', 'failed-precondition');
  if (!order.invoiceNo && order.amount > 0) {
    order.invoiceNo = await nextInvoiceNo(env);
    await updateDoc(env, `orders/${orderId}`, { invoiceNo: order.invoiceNo });
  }
  const site = await siteSettings(env);
  const rate = site.gstin ? Number(site.gstRate) || 0 : 0;
  // Prices include tax
  const taxable = Math.round((order.amount / (1 + rate / 100)) * 100) / 100;
  const tax = Math.round((order.amount - taxable) * 100) / 100;
  return {
    order: { ...order, id: orderId },
    seller: { name: site.legalName, address: site.address, gstin: site.gstin },
    gst: { rate, taxable, tax },
  };
}

export async function auditLog(app) {
  needAdmin(app);
  const { results } = await app.env.DB.prepare('SELECT at, name, action, target FROM audit ORDER BY at DESC LIMIT 200').all();
  return { rows: results };
}

/** Number of friends who joined with each student's referral code. */
export async function referrals(app) {
  needAdmin(app);
  const rows = await queryDocs(app.env, 'referrals', { orderBy: [['createdAt', 'desc']], limit: 200 });
  return { rows: rows.map((r) => ({ ...r.data, id: r.id })) };
}
