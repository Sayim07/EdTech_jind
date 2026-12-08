// Sample data for the database on THIS computer, so every screen has something to show.
//
//   npm run db:schema     once
//   npm run db:import     the real question bank (optional)
//   npm run db:seed       demo questions, courses, test series, coupons and one account per role
//
// It never touches Cloudflare. Stop the local server before running it.

import { pbkdf2Sync, randomBytes, createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { getPlatformProxy } from 'wrangler';
import { putStatement } from '../src/store.js';
import { fileStore } from '../src/files.js';
import { recount } from '../src/questions.js';

const proxy = await getPlatformProxy({ configPath: fileURLToPath(new URL('../wrangler.toml', import.meta.url)) });
const { env } = proxy;

const put = (path, data) => putStatement(env, path, data).run();
const collection = (path) => ({
  doc: (id) => ({
    set: (data) => put(`${path}/${id}`, data),
    collection: (name) => collection(`${path}/${id}/${name}`),
  }),
});
const db = { collection };
const saveFile = (path, bytes, type) => fileStore(env).put(path, new Uint8Array(bytes), type);

// subject -> [chapter name, [topic names]]
const CURRICULUM = {
  management: [["Principles of Management", ["Functions of Management"]]],
  finance: [["Banking Basics", ["Central Banking"]]],
  marketing: [["Marketing Mix", ["The Four Ps"]]],
  gastronomy: [["Origin of Food", ["Fire and Cooking"]]],
};

const slug = (s) =>
  s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

// [subject, chapter, topic, difficulty, question, [options], correctIndex, hint]
const Q = [
  ["management", "Principles of Management", "Functions of Management", "easy", "Which of these is a function of management?", ["Planning", "Mining", "Printing", "Farming"], 0, "Planning, organising, leading and controlling."],
  ["management", "Principles of Management", "Functions of Management", "easy", "Who is known for the 14 principles of management?", ["Henri Fayol", "Adam Smith", "Karl Marx", "J M Keynes"], 0, "Fayol wrote General and Industrial Management."],
  ["management", "Principles of Management", "Functions of Management", "easy", "Comparing results with plans is part of:", ["Controlling", "Staffing", "Recruiting", "Branding"], 0, "Controlling measures and corrects performance."],
  ["finance", "Banking Basics", "Central Banking", "easy", "The central bank of India is the:", ["Reserve Bank of India", "State Bank of India", "NABARD", "SEBI"], 0, "The RBI was set up in 1935."],
  ["finance", "Banking Basics", "Central Banking", "easy", "An account mainly used by businesses for frequent payments is a:", ["Current account", "Fixed deposit", "Recurring deposit", "Public Provident Fund"], 0, "Current accounts allow many transactions."],
  ["finance", "Banking Basics", "Central Banking", "easy", "NEFT and RTGS are used for:", ["Electronic fund transfer", "Share valuation", "Insurance claims", "Tax audit"], 0, "Both move money between banks."],
  ["marketing", "Marketing Mix", "The Four Ps", "easy", "Which is one of the four Ps of marketing?", ["Price", "Profit tax", "Payroll", "Patent"], 0, "Product, price, place and promotion."],
  ["marketing", "Marketing Mix", "The Four Ps", "easy", "Advertising belongs to which P?", ["Promotion", "Place", "Price", "Product"], 0, "Promotion covers communication."],
  ["marketing", "Marketing Mix", "The Four Ps", "easy", "Distribution channels belong to which P?", ["Place", "Price", "Product", "Promotion"], 0, "Place is how the product reaches buyers."],
  ["gastronomy", "Origin of Food", "Fire and Cooking", "easy", "Cooking food mainly made it:", ["Easier to digest", "Heavier", "Less safe", "Impossible to store"], 0, "Heat breaks down starch and protein."],
  ["gastronomy", "Origin of Food", "Fire and Cooking", "easy", "Which civilisation wrote in cuneiform?", ["Sumerian", "Roman", "Maya", "Viking"], 0, "Sumerians of Mesopotamia."],
  ["gastronomy", "Origin of Food", "Fire and Cooking", "easy", "Garum was a sauce popular with the:", ["Romans", "Inca", "Aztecs", "Vikings"], 0, "A fermented fish sauce."],
];


// ---------------------------------------------------------------- demo courses
// A tiny, valid multi-page PDF so the locked viewer has something real to open.
function makePdf(pages) {
  const objs = [];
  const add = (body) => objs.push(body);
  add(''); // 1: catalog (filled in below)
  add(''); // 2: pages (filled in below)
  add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'); // 3
  const pageIds = [];
  for (const lines of pages) {
    let stream = 'BT /F1 20 Tf 72 760 Td 30 TL\n';
    for (const l of lines) stream += `(${l.replace(/[()\\]/g, '\\$&')}) Tj T*\n`;
    stream += 'ET';
    add(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
    const contentId = objs.length;
    add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents ${contentId} 0 R >>`);
    pageIds.push(objs.length);
  }
  objs[0] = '<< /Type /Catalog /Pages 2 0 R >>';
  objs[1] = `<< /Type /Pages /Kids [${pageIds.map((i) => `${i} 0 R`).join(' ')}] /Count ${pageIds.length} >>`;

  let out = '%PDF-1.4\n';
  const offsets = [];
  objs.forEach((o, i) => {
    offsets.push(out.length);
    out += `${i + 1} 0 obj\n${o}\nendobj\n`;
  });
  const xref = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
  out += offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('');
  out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return Buffer.from(out, 'latin1');
}

async function seedCourses() {
  const now = Date.now();

  const banking = 'demo-banking';
  const pdfPath = `courses/${banking}/les-notes/banking-notes.pdf`;
  await saveFile(pdfPath, makePdf([['Banking basics', '', 'Sample PDF created by the seed script.'], ['Page 2', '', 'Replace this file from Admin > Courses.']]), 'application/pdf');

  const courses = [
    {
      id: banking,
      title: 'Banking Management: Foundations',
      subtitle: 'How banks work, from accounts to central banking',
      description: 'Demo course created by the seed script. Replace it from Admin > Courses.',
      category: 'Finance', level: 'Beginner', language: 'English', instructor: 'CIM Faculty',
      price: 0, mrp: 0, status: 'published',
      sections: [{ id: 'sec-start', title: 'Getting started', order: 1 }],
      lessons: [
        { id: 'les-welcome', sectionId: 'sec-start', title: 'Welcome', type: 'video', order: 1, durationMin: 1, isFreePreview: true, content: { youtubeId: 'jNQXAC9IVRw' } },
        { id: 'les-notes', sectionId: 'sec-start', title: 'Course notes', type: 'pdf', order: 2, isFreePreview: false, content: { pdfPath, pdfName: 'banking-notes.pdf' } },
        { id: 'les-assignment', sectionId: 'sec-start', title: 'Assignment 1', type: 'assignment', order: 3, isFreePreview: false, content: { instructions: 'Compare a savings and a current account in one page.', dueDate: '2027-03-31', maxMarks: 10 } },
        { id: 'les-quiz', sectionId: 'sec-start', title: 'Quick quiz', type: 'test', order: 4, isFreePreview: false, content: { seriesId: 'demo-series-free', testId: 'free-1' } },
      ],
    },
    {
      id: 'demo-food',
      title: 'The Origin of Food & Human Evolution',
      subtitle: 'From the first fire to the first harvest',
      description: 'Demo course created by the seed script. Replace it from Admin > Courses.',
      category: 'Food History', level: 'All Levels', language: 'English', instructor: 'CIM Faculty',
      price: 1999, mrp: 2999, status: 'published',
      sections: [{ id: 'sec-one', title: 'Origin of Fire', order: 1 }],
      lessons: [
        { id: 'les-intro', sectionId: 'sec-one', title: 'Introduction', type: 'video', order: 1, durationMin: 1, isFreePreview: true, content: { youtubeId: 'jNQXAC9IVRw' } },
        { id: 'les-fire', sectionId: 'sec-one', title: 'Fire and the human body', type: 'note', order: 2, isFreePreview: false, content: { noteText: 'Cooking changed what our bodies could digest.' } },
      ],
    },
  ];

  for (const c of courses) {
    const { sections, lessons, ...meta } = c;
    const typeCounts = { video: 0, pdf: 0, assignment: 0, note: 0, test: 0 };
    lessons.forEach((l) => (typeCounts[l.type] += 1));
    await db.collection('courses').doc(c.id).set({
      ...meta,
      lessonCount: lessons.length,
      typeCounts,
      createdAt: now,
      updatedAt: now,
    });
    for (const sec of sections) {
      await db.collection('courses').doc(c.id).collection('sections').doc(sec.id).set({ title: sec.title, order: sec.order });
    }
    for (const l of lessons) {
      const { content, ...lesson } = l;
      await db.collection('courses').doc(c.id).collection('lessons').doc(l.id).set(lesson);
      await db.collection('courses').doc(c.id).collection('content').doc(l.id).set(content);
    }
  }
  return courses.length;
}

// -------------------------------------------------------- test series, bundle, coupons
const ids = (from, to) =>
  Array.from({ length: to - from + 1 }, (_, i) => `seed-q${String(from + i).padStart(3, '0')}`);

async function seedSales() {
  const now = Date.now();
  const day = 86_400_000;

  const series = [
    {
      id: 'demo-series-free',
      title: 'Free Management Practice Test',
      subtitle: 'Try a timed, proctored test',
      description: 'A short demo test with questions from the seed script.',
      category: 'Management', price: 0, mrp: 0, status: 'published', proctored: true, maxViolations: 5,
      tests: [{ id: 'free-1', title: 'Management and banking basics', order: 1, durationMin: 10, marksCorrect: 4, marksWrong: 1, attemptsAllowed: 3, isFreePreview: false, questions: ids(1, 9) }],
    },
    {
      id: 'demo-series-paid',
      title: 'Diploma Test Series',
      subtitle: 'Two proctored tests',
      description: 'A paid demo series to show how locked tests and checkout look.',
      category: 'Management', price: 999, mrp: 1499, status: 'published', proctored: true, maxViolations: 5,
      tests: [
        { id: 'paid-1', title: 'Test 1', order: 1, durationMin: 10, marksCorrect: 4, marksWrong: 1, attemptsAllowed: 1, isFreePreview: true, questions: ids(1, 6) },
        { id: 'paid-2', title: 'Test 2', order: 2, durationMin: 10, marksCorrect: 4, marksWrong: 1, attemptsAllowed: 1, isFreePreview: false, questions: ids(7, 12) },
      ],
    },
  ];

  for (const sr of series) {
    const { tests, ...meta } = sr;
    const ref = db.collection('testSeries').doc(sr.id);
    await ref.set({ ...meta, testCount: tests.length, createdAt: now, updatedAt: now });
    for (const t of tests) {
      const { questions, ...info } = t;
      await ref.collection('tests').doc(t.id).set({
        ...info,
        questionCount: questions.length,
        totalMarks: questions.length * t.marksCorrect,
        availableFrom: t.availableFrom ?? null,
        availableUntil: t.availableUntil ?? null,
      });
      await ref.collection('paper').doc(t.id).set({ questionIds: questions });
    }
  }

  await db.collection('bundles').doc('demo-bundle').set({
    title: 'Food History with Tests', subtitle: 'Course and test series together', description: 'Demo bundle.',
    category: 'Food History', price: 2499, mrp: 3998, status: 'published',
    items: [
      { kind: 'course', refId: 'demo-food', title: 'The Origin of Food & Human Evolution' },
      { kind: 'series', refId: 'demo-series-paid', title: 'Diploma Test Series' },
    ],
    createdAt: now, updatedAt: now,
  });

  await db.collection('coupons').doc('WELCOME10').set({ type: 'percent', value: 10, active: true, used: 0, note: 'Demo: 10% off', createdAt: now });
  await db.collection('coupons').doc('FLAT200').set({ type: 'fixed', value: 200, active: true, used: 0, maxUses: 50, note: 'Demo: Rs 200 off', createdAt: now });
  return { series: series.length };
}

// One account for each kind of person. Local test passwords only.
const ACCOUNTS = [
  { id: 'seed-admin', email: 'admin@cimindia.test', password: 'Admin@12345', name: 'Admin User', role: 'admin' },
  { id: 'seed-faculty', email: 'faculty@cimindia.test', password: 'Faculty@12345', name: 'Faculty User', role: 'faculty' },
  { id: 'seed-developer', email: 'developer@cimindia.test', password: 'Developer@12345', name: 'Developer User', role: 'developer' },
  { id: 'seed-student', email: 'student@cimindia.test', password: 'Student@12345', name: 'Riya Sharma', role: 'student' },
];

async function seedAccounts() {
  for (const a of ACCOUNTS) {
    // The same two steps as a real sign-up: the browser's key, then the stored salted hash
    const key = pbkdf2Sync(a.password, `cimindia:${a.email}`, 210_000, 32, 'sha256').toString('hex');
    const salt = randomBytes(16).toString('hex');
    const hash = createHash('sha256').update(`${salt}:${key}`).digest('hex');
    await env.DB.prepare('DELETE FROM users WHERE id = ? OR email = ?').bind(a.id, a.email).run();
    await env.DB.prepare('INSERT INTO users (id, email, name, role, password_hash, password_salt, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .bind(a.id, a.email, a.name, a.role, hash, salt, Date.now())
      .run();
    await put(`users/${a.id}`, { name: a.name, email: a.email, role: a.role, targetExams: ['Diploma'], createdAt: Date.now() });
  }
}

try {
  for (const [subject, chapters] of Object.entries(CURRICULUM)) {
    for (const [name, topics] of chapters) {
      await put(`chapters/${slug(name)}`, { subject, name });
      for (const t of topics) await put(`topics/${slug(name)}--${slug(t)}`, { subject, chapter: slug(name), name: t });
    }
  }

  for (const [i, [subject, chapter, topic, difficulty, question, options, correct, hint]] of Q.entries()) {
    await put(`questions/seed-q${String(i + 1).padStart(3, '0')}`, {
      subject,
      chapter: slug(chapter),
      topic: `${slug(chapter)}--${slug(topic)}`,
      question: `<p>${question}</p>`,
      hint,
      difficulty,
      type: 'MCQ',
      options: options.map((value, idx) => ({ id: `option${idx + 1}`, value })),
      correctAnswer: `option${correct + 1}`,
      isTestQuestion: false,
      isForReview: false,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });
  }
  // Only the demo chapters: the local bridge used here gives up on a recount of the whole bank
  await recount(env, Object.values(CURRICULUM).flat().map(([name]) => slug(name))).run();

  await seedAccounts();
  const courses = await seedCourses();
  const sales = await seedSales();

  console.log(`Seeded ${Q.length} demo questions, ${courses} courses, ${sales.series} test series, 1 bundle and 2 coupons.`);
  console.log('Coupons: WELCOME10 (10% off), FLAT200 (Rs 200 off)');
  console.log(`Test accounts (${ACCOUNTS.map((a) => a.role).join(', ')}) are listed in scripts/seed-local.mjs.`);
} finally {
  await proxy.dispose();
}
