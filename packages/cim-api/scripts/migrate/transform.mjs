// Turns the rows of the old CIM app (Postgres, Prisma) into this platform's records.
// Pure: no database, network or files, so it can be tested with made-up rows.

const ms = (d) => (d ? new Date(d).getTime() : null);
const rupees = (paise) => Math.round(Number(paise || 0)) / 100;
const slug = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '').slice(0, 60) || 'general';
const fileName = (url) => decodeURIComponent(String(url).split(/[?#]/)[0].split('/').pop() || 'file').replace(/[^\w.-]+/g, '_').slice(-80);
const compact = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== null && v !== undefined && v !== ''));

const ROLES = { STUDENT: 'student', ADMIN: 'admin', INSTRUCTOR: 'faculty' };
const TYPES = {
  pdf: 'application/pdf',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  m4a: 'audio/mp4', mp3: 'audio/mpeg', wav: 'audio/wav', ogg: 'audio/ogg',
  png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif',
};
export const contentType = (name) => TYPES[name.split('.').pop().toLowerCase()] || 'application/octet-stream';

export const youtubeId = (url) =>
  /(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/))([\w-]{11})/.exec(String(url || ''))?.[1] ?? null;

const list = (json) => {
  if (Array.isArray(json)) return json;
  try {
    const v = JSON.parse(json || '[]');
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
};

const group = (rows, key) => rows.reduce((map, r) => map.set(r[key], [...(map.get(r[key]) ?? []), r]), new Map());
const byOrder = (a, b) => a.order - b.order;

/** `tables` holds one array per old table, named as in Prisma (User, Course, ...). */
export function transform(tables, now = Date.now()) {
  const t = (name) => tables[name] ?? [];
  const users = [];
  const docs = new Map();
  const files = new Map();
  const warnings = [];
  const put = (path, data) => docs.set(path, data);

  /** Remembers a file to copy and returns its new path. */
  const file = (source, key) => {
    files.set(key, { source, key, type: contentType(key) });
    return key;
  };

  const people = new Map(t('User').map((u) => [u.id, u]));
  for (const u of people.values()) {
    const role = ROLES[u.role] ?? 'student';
    const email = String(u.email).trim().toLowerCase();
    const photo = u.avatarUrl ? `/api/files/${file(u.avatarUrl, `profiles/${u.id}/${fileName(u.avatarUrl)}`)}` : null;
    users.push({ id: u.id, email, name: u.name, photo_url: photo, role, phone: u.phone || null, created_at: ms(u.createdAt) ?? now });
    put(`users/${u.id}`, compact({
      name: u.name, email, role, phone: u.phone, photoURL: photo, school: u.institution,
      dob: u.dob ? new Date(u.dob).toISOString().slice(0, 10) : null,
      gender: u.gender, education: u.education, qualification: u.qualification, occupation: u.occupation,
      address: u.address, city: u.city, state: u.state, pin: u.pin, country: u.country,
      targetExams: [], createdAt: ms(u.createdAt) ?? now,
    }));
  }
  const who = (id) => ({ userId: id, userName: people.get(id)?.name ?? null, userEmail: people.get(id)?.email ?? null });

  const staff = new Map(t('StaffMember').map((s) => [s.id, s]));
  const modules = group(t('Module'), 'courseId');
  const lessons = group(t('Lesson'), 'moduleId');
  const tests = t('McqTest');
  const questions = group(t('McqQuestion'), 'testId');
  const assignments = t('Assignment');
  const courses = new Map(t('Course').map((c) => [c.id, c]));

  /** old lesson id -> the new lesson ids made from it */
  const derived = new Map();
  /** old assignment id -> where it now lives */
  const assignmentAt = new Map();

  for (const c of courses.values()) {
    const base = `courses/${c.id}`;
    const counts = { video: 0, audio: 0, slides: 0, image: 0, pdf: 0, assignment: 0, note: 0, test: 0 };
    let order = 0;
    const add = (id, sectionId, title, type, content, extra = {}) => {
      counts[type] += 1;
      put(`${base}/lessons/${id}`, { sectionId, title, type, order: ++order, isFreePreview: false, ...extra });
      put(`${base}/content/${id}`, content);
    };

    const sections = (modules.get(c.id) ?? []).sort(byOrder);
    const seriesId = `tests-${c.id}`;
    const courseTests = [];
    const addTest = (test, sectionId) => {
      const own = (questions.get(test.id) ?? []).sort(byOrder);
      if (!own.length) return warnings.push(`Test "${test.title}" has no questions and was left out.`);
      const chapter = slug(c.title);
      put(`chapters/${chapter}`, { subject: 'management', name: c.title });
      for (const q of own) {
        const options = list(q.options).map((value, i) => ({ id: `option${i + 1}`, value: String(value) })).filter((o) => o.value.trim());
        put(`questions/${q.id}`, compact({
          subject: 'management', chapter, difficulty: 'medium', type: 'MCQ', question: q.text, options,
          correctAnswer: `option${q.correctIndex + 1}`, hint: q.explanation, isTestQuestion: false, isForReview: false, createdAt: now, updatedAt: now,
        }));
      }
      courseTests.push(test);
      put(`testSeries/${seriesId}/tests/${test.id}`, {
        title: test.title, order: courseTests.length, durationMin: test.timeLimit, marksCorrect: 1, marksWrong: 0,
        attemptsAllowed: test.allowRetakes ? 10 : 1, isFreePreview: false, questionCount: own.length, totalMarks: own.length,
        availableFrom: ms(test.startsAt), availableUntil: ms(test.endsAt),
      });
      put(`testSeries/${seriesId}/paper/${test.id}`, { questionIds: own.map((q) => q.id) });
      if (sectionId) add(`test-${test.id}`, sectionId, test.title, 'test', { seriesId, testId: test.id });
    };

    for (const m of sections) {
      put(`${base}/sections/${m.id}`, { title: m.title, order: m.order });
      for (const l of (lessons.get(m.id) ?? []).sort(byOrder)) {
        const parts = [];
        const media = (url, type, lessonId) => {
          const key = file(url, `${base}/${lessonId}/${fileName(url)}`);
          return type === 'pdf' ? { pdfPath: key, pdfName: fileName(url) } : { filePath: key, fileName: fileName(url) };
        };
        const video = youtubeId(l.videoUrl) ?? youtubeId(l.fileUrl);
        if (video) parts.push(['video', 'Video', () => ({ youtubeId: video })]);
        else if (l.videoUrl) warnings.push(`Lesson "${l.title}" (${c.title}) has an uploaded video. Put it on YouTube as Unlisted and add the link: ${l.videoUrl}`);
        if (l.fileUrl && !youtubeId(l.fileUrl)) {
          if (/\.pdf($|\?)/i.test(l.fileUrl)) parts.push(['pdf', 'Notes', (id) => media(l.fileUrl, 'pdf', id)]);
          else if (/\.pptx($|\?)/i.test(l.fileUrl)) parts.push(['slides', 'Slides', (id) => media(l.fileUrl, 'slides', id)]);
          else warnings.push(`Lesson "${l.title}": unsupported file ${l.fileUrl}`);
        }
        if (l.audioUrl) parts.push(['audio', 'Audio', (id) => media(l.audioUrl, 'audio', id)]);
        if (l.infographicUrl) parts.push(['image', 'Infographic', (id) => media(l.infographicUrl, 'image', id)]);
        if (l.content?.trim()) parts.push(['note', 'Reading', () => ({ noteText: l.content })]);

        const ids = parts.map(([type], i) => (i === 0 ? l.id : `${l.id}-${type}`));
        derived.set(l.id, ids);
        parts.forEach(([type, label, content], i) => {
          const title = parts.length > 1 ? `${l.title} · ${label}` : l.title;
          const minutes = type === 'video' ? Number(String(l.duration || '').split(':')[0]) : 0;
          add(ids[i], m.id, title, type, content(ids[i]), minutes > 0 ? { durationMin: minutes } : {});
        });
      }

      const own = assignments.filter((a) => a.moduleId === m.id || (a.lessonId && (lessons.get(m.id) ?? []).some((l) => l.id === a.lessonId) && !a.moduleId));
      for (const a of own.sort(byOrder)) {
        const attached = list(a.attachments)[0];
        add(a.id, m.id, a.title, 'assignment', compact({
          instructions: [a.description, a.instructions].filter(Boolean).join('\n\n'),
          maxMarks: a.maxScore,
          attachmentPath: attached?.url ? file(attached.url, `${base}/${a.id}/${fileName(attached.url)}`) : null,
          attachmentName: attached?.name,
        }));
        assignmentAt.set(a.id, { courseId: c.id, courseTitle: c.title, title: a.title, maxMarks: a.maxScore });
      }
      tests.filter((x) => x.moduleId === m.id).sort(byOrder).forEach((x) => addTest(x, m.id));
    }

    // Course-level tests go in their own section so they can be opened from the course
    const standalone = tests.filter((x) => x.courseId === c.id).sort(byOrder);
    if (standalone.length) {
      put(`${base}/sections/final-tests`, { title: 'Tests', order: sections.length + 1 });
      standalone.forEach((x) => addTest(x, 'final-tests'));
    }

    const cover = c.thumbnail ? `/api/files/${file(c.thumbnail, `course-covers/${c.id}-${fileName(c.thumbnail)}`)}` : null;
    const owner = staff.get(c.instructorId)?.userId ?? null;
    put(base, compact({
      title: c.title, subtitle: c.shortDescription, description: c.description, category: c.category, level: c.level, language: 'English',
      instructor: c.instructorName, price: c.price, mrp: c.originalPrice ?? 0, coverUrl: cover, status: c.published ? 'published' : 'draft',
      ownerId: owner, facultyIds: [], lessonCount: order, typeCounts: counts, createdAt: ms(c.createdAt) ?? now, updatedAt: ms(c.updatedAt) ?? now,
    }));

    if (courseTests.length) {
      put(`testSeries/${seriesId}`, {
        title: `${c.title}: tests`, subtitle: 'Tests from this course', description: 'Tests that belong to the course.', category: c.category,
        price: c.price, mrp: 0, status: c.published ? 'published' : 'draft', proctored: true, maxViolations: courseTests[0].maxViolations ?? 5,
        testCount: courseTests.length, ownerId: owner, createdAt: now, updatedAt: now,
      });
    }
  }

  for (const e of t('Enrollment')) {
    const course = courses.get(e.courseId);
    put(`enrollments/${e.userId}_${e.courseId}`, {
      ...who(e.userId), courseId: e.courseId, courseTitle: course?.title ?? null,
      source: e.amountPaid > 0 ? 'payment' : 'free', orderId: null, createdAt: ms(e.createdAt) ?? now,
    });
    if (e.certificateCode) {
      put(`certificates/${e.certificateCode}`, {
        userId: e.userId, userName: people.get(e.userId)?.name ?? null, courseId: e.courseId, courseTitle: course?.title ?? null,
        issuedAt: ms(e.completedAt) ?? ms(e.createdAt) ?? now,
      });
    }
  }

  const courseOfLesson = new Map(t('Lesson').map((l) => [l.id, t('Module').find((m) => m.id === l.moduleId)?.courseId]));
  for (const p of t('LessonProgress')) {
    const courseId = courseOfLesson.get(p.lessonId);
    if (!courseId) continue;
    const path = `progress/${p.userId}_${courseId}`;
    const row = docs.get(path) ?? { userId: p.userId, courseId, completed: {}, positions: {}, updatedAt: 0 };
    for (const id of derived.get(p.lessonId) ?? []) row.completed[id] = true;
    row.updatedAt = Math.max(row.updatedAt, ms(p.completedAt) ?? 0);
    put(path, row);
  }

  for (const s of t('Submission')) {
    const at = assignmentAt.get(s.assignmentId);
    if (!at) continue;
    const path = s.fileUrl ? file(s.fileUrl, `submissions/${s.userId}/${s.assignmentId}/${fileName(s.fileUrl)}`) : '';
    put(`submissions/${s.userId}_${s.assignmentId}`, compact({
      ...who(s.userId), courseId: at.courseId, courseTitle: at.courseTitle, lessonId: s.assignmentId, lessonTitle: at.title,
      filePath: path, fileName: s.fileUrl ? fileName(s.fileUrl) : '', note: s.content,
      status: s.status === 'GRADED' ? 'graded' : 'submitted', marks: s.score, maxMarks: at.maxMarks, feedback: s.feedback, submittedAt: ms(s.submittedAt) ?? now,
    }));
  }

  for (const p of t('Payment')) {
    const paid = p.status === 'PAID';
    const refunded = paid && p.refundedAmount >= p.amount && p.amount > 0;
    const subtotal = rupees(p.originalAmount ?? p.amount);
    put(`orders/${p.id}`, compact({
      ...who(p.userId),
      items: [{ kind: 'course', refId: p.courseId, title: courses.get(p.courseId)?.title ?? 'Course', price: subtotal }],
      subtotal, discount: rupees(p.discountAmount), amount: rupees(p.amount), couponCode: p.couponCode,
      gateway: p.gateway, method: p.method, gatewayOrderId: p.gatewayOrderId, gatewayPaymentId: p.gatewayPaymentId,
      status: refunded ? 'refunded' : paid ? 'paid' : p.status === 'FAILED' ? 'failed' : 'created',
      refundedAmount: p.refundedAmount ? rupees(p.refundedAmount) : null, paidAt: ms(p.paidAt), createdAt: ms(p.createdAt) ?? now,
    }));
  }

  const used = group(t('CouponRedemption').filter((r) => r.status === 'REDEEMED'), 'couponId');
  for (const c of t('Coupon')) {
    if (c.courseIds?.length || c.allowedEmails?.length) warnings.push(`Coupon ${c.code} was limited to some courses or students. It was imported switched off.`);
    put(`coupons/${c.code}`, compact({
      type: c.type === 'PERCENT' ? 'percent' : 'fixed', value: c.value, maxUses: c.maxUses, used: used.get(c.id)?.length ?? 0,
      expiresAt: ms(c.expiresAt), note: c.description, createdAt: ms(c.createdAt) ?? now,
      active: Boolean(c.active) && !c.courseIds?.length && !c.allowedEmails?.length,
    }));
  }

  return { users, docs: [...docs].map(([path, data]) => ({ path, data })), files: [...files.values()], warnings };
}

const quote = (v) => (v === null || v === undefined ? 'NULL' : typeof v === 'number' ? String(v) : `'${String(v).replace(/'/g, "''")}'`);

/** SQL for D1. Safe to run again: existing accounts keep their password and role. */
export function toSql({ users, docs }, now = Date.now()) {
  const out = users.map(
    (u) =>
      `INSERT INTO users (id, email, name, photo_url, role, phone, created_at) VALUES (${[u.id, u.email, u.name, u.photo_url, u.role, u.phone, u.created_at].map(quote).join(', ')}) ON CONFLICT DO NOTHING;`,
  );
  for (const { path, data } of docs) {
    const cut = path.lastIndexOf('/');
    out.push(
      `INSERT INTO docs (collection, id, data, updated_at) VALUES (${quote(path.slice(0, cut))}, ${quote(path.slice(cut + 1))}, ${quote(JSON.stringify(data))}, ${now}) ON CONFLICT (collection, id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at;`,
    );
  }
  return `${out.join('\n')}\n`;
}
