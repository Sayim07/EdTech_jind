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
const saveFile = (path, bytes, type) => env.FILES.put(path, new Uint8Array(bytes), { metadata: { type } });

// subject -> [chapter name, [topic names]]
const CURRICULUM = {
  physics: [
    ['Kinematics', ['Motion in a Straight Line', 'Projectile Motion']],
    ['Laws of Motion', ['Newton\'s Laws', 'Friction']],
  ],
  chemistry: [
    ['Mole Concept', ['Stoichiometry', 'Concentration Terms']],
    ['Chemical Bonding', ['Ionic and Covalent Bonds', 'VSEPR Theory']],
  ],
  mathematics: [
    ['Quadratic Equations', ['Roots and Discriminant', 'Nature of Roots']],
    ['Limits', ['Standard Limits', 'L\'Hospital Rule']],
  ],
  biology: [
    ['Cell: The Unit of Life', ['Cell Organelles', 'Cell Cycle']],
    ['Human Physiology', ['Digestion', 'Breathing and Exchange of Gases']],
  ],
};

const slug = (s) =>
  s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

// [subject, chapter, topic, difficulty, question, [options], correctIndex, hint]
const Q = [
  ['physics', 'Kinematics', 'Motion in a Straight Line', 'easy', 'A car moves at a constant speed of 20 m/s. How far does it travel in 5 s?', ['50 m', '100 m', '150 m', '200 m'], 1, 'Distance = speed × time.'],
  ['physics', 'Kinematics', 'Motion in a Straight Line', 'easy', 'Which quantity is a vector?', ['Speed', 'Distance', 'Displacement', 'Time'], 2, 'A vector has magnitude and direction.'],
  ['physics', 'Kinematics', 'Motion in a Straight Line', 'easy', 'The slope of a velocity-time graph gives:', ['Displacement', 'Acceleration', 'Speed', 'Jerk'], 1, 'Slope = change in velocity / change in time.'],
  ['physics', 'Kinematics', 'Projectile Motion', 'medium', 'At the highest point of a projectile\'s path, which component of velocity is zero?', ['Horizontal', 'Vertical', 'Both', 'Neither'], 1, 'Gravity acts only vertically.'],
  ['physics', 'Kinematics', 'Projectile Motion', 'medium', 'For a given speed, the horizontal range is maximum at an angle of:', ['30°', '45°', '60°', '90°'], 1, 'R = u² sin 2θ / g.'],
  ['physics', 'Kinematics', 'Projectile Motion', 'medium', 'Two projectiles have launch angles 30° and 60° with equal speed. Their ranges are:', ['Equal', 'In ratio 1:2', 'In ratio 2:1', 'Zero'], 0, 'sin 60° = sin 120°.'],
  ['physics', 'Laws of Motion', 'Newton\'s Laws', 'easy', 'The SI unit of force is:', ['Joule', 'Newton', 'Watt', 'Pascal'], 1, 'Named after Isaac Newton.'],
  ['physics', 'Laws of Motion', 'Newton\'s Laws', 'easy', 'A body at rest stays at rest unless acted on by a net force. This is Newton\'s:', ['First law', 'Second law', 'Third law', 'Law of gravitation'], 0, 'Also called the law of inertia.'],
  ['physics', 'Laws of Motion', 'Newton\'s Laws', 'easy', 'A 2 kg mass accelerates at 3 m/s². The net force is:', ['1.5 N', '5 N', '6 N', '9 N'], 2, 'F = m a.'],
  ['chemistry', 'Mole Concept', 'Stoichiometry', 'easy', 'The number of particles in one mole is approximately:', ['6.022 × 10²³', '3.0 × 10⁸', '9.8 × 10²', '1.6 × 10⁻¹⁹'], 0, 'Avogadro\'s number.'],
  ['chemistry', 'Mole Concept', 'Stoichiometry', 'easy', 'The molar mass of water (H₂O) is about:', ['10 g/mol', '16 g/mol', '18 g/mol', '20 g/mol'], 2, '2(1) + 16.'],
  ['chemistry', 'Mole Concept', 'Stoichiometry', 'easy', 'How many moles are in 44 g of CO₂ (M = 44 g/mol)?', ['0.5', '1', '2', '44'], 1, 'moles = mass / molar mass.'],
  ['chemistry', 'Chemical Bonding', 'Ionic and Covalent Bonds', 'easy', 'NaCl is an example of which bond?', ['Covalent', 'Ionic', 'Metallic', 'Hydrogen'], 1, 'Metal + non-metal transfers an electron.'],
  ['chemistry', 'Chemical Bonding', 'Ionic and Covalent Bonds', 'easy', 'The shape of a water molecule is:', ['Linear', 'Bent', 'Tetrahedral', 'Trigonal planar'], 1, 'Two lone pairs on oxygen.'],
  ['chemistry', 'Chemical Bonding', 'Ionic and Covalent Bonds', 'easy', 'A bond formed by sharing electron pairs is:', ['Ionic', 'Covalent', 'Van der Waals', 'Ion-dipole'], 1, 'Sharing, not transfer.'],
  ['mathematics', 'Quadratic Equations', 'Roots and Discriminant', 'easy', 'The roots of x² − 5x + 6 = 0 are:', ['1 and 6', '2 and 3', '−2 and −3', '3 and 4'], 1, 'Factorise: (x−2)(x−3).'],
  ['mathematics', 'Quadratic Equations', 'Roots and Discriminant', 'easy', 'The discriminant of ax² + bx + c is:', ['b² − 4ac', 'b² + 4ac', '4ac − b', '2b − a'], 0, 'D = b² − 4ac.'],
  ['mathematics', 'Quadratic Equations', 'Roots and Discriminant', 'easy', 'If D < 0, the roots are:', ['Real and equal', 'Real and distinct', 'Not real', 'Rational'], 2, 'Negative under the square root.'],
  ['mathematics', 'Limits', 'Standard Limits', 'easy', 'lim (x→0) sin x / x equals:', ['0', '1', '∞', 'Does not exist'], 1, 'A standard limit.'],
  ['mathematics', 'Limits', 'Standard Limits', 'easy', 'lim (x→2) (x² − 4)/(x − 2) equals:', ['0', '2', '4', '8'], 2, '(x−2)(x+2)/(x−2) = x+2.'],
  ['mathematics', 'Limits', 'Standard Limits', 'easy', 'lim (x→∞) 1/x equals:', ['0', '1', '∞', '−1'], 0, 'The denominator grows without bound.'],
  ['biology', 'Cell: The Unit of Life', 'Cell Organelles', 'easy', 'The powerhouse of the cell is the:', ['Nucleus', 'Mitochondria', 'Ribosome', 'Golgi body'], 1, 'Produces ATP.'],
  ['biology', 'Cell: The Unit of Life', 'Cell Organelles', 'easy', 'Protein synthesis occurs at the:', ['Ribosomes', 'Lysosomes', 'Vacuole', 'Centriole'], 0, 'Translation of mRNA.'],
  ['biology', 'Cell: The Unit of Life', 'Cell Organelles', 'easy', 'Which organelle is absent in animal cells?', ['Mitochondria', 'Cell wall', 'Ribosome', 'Nucleus'], 1, 'Plants have a cellulose wall.'],
  ['biology', 'Human Physiology', 'Digestion', 'easy', 'Digestion of starch begins in the:', ['Stomach', 'Mouth', 'Small intestine', 'Liver'], 1, 'Salivary amylase.'],
  ['biology', 'Human Physiology', 'Digestion', 'easy', 'Most nutrient absorption happens in the:', ['Stomach', 'Large intestine', 'Small intestine', 'Oesophagus'], 2, 'Villi increase surface area.'],
  ['biology', 'Human Physiology', 'Digestion', 'easy', 'Bile is produced by the:', ['Pancreas', 'Gall bladder', 'Liver', 'Stomach'], 2, 'Stored in the gall bladder.'],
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

  const physics = 'demo-physics-kinematics';
  const pdfPath = `courses/${physics}/les-formulas/kinematics-formula-sheet.pdf`;
  await saveFile(
    pdfPath,
    makePdf([
      ['Kinematics formula sheet', '', 'v = u + a t', 's = u t + (1/2) a t^2', 'v^2 = u^2 + 2 a s', '', 'Sample PDF created by the seed script.'],
      ['Projectile motion', '', 'Range  R = u^2 sin(2 theta) / g', 'Max height  H = u^2 sin^2(theta) / (2 g)', 'Time of flight  T = 2 u sin(theta) / g'],
      ['Page 3', '', 'Replace this file from Admin > Courses.'],
    ]),
    'application/pdf',
  );

  const courses = [
    {
      id: physics,
      title: 'NEET Physics: Kinematics Foundation',
      subtitle: 'Motion in one and two dimensions, step by step',
      description:
        'A short foundation course on kinematics for NEET and JEE aspirants.\n\nWatch the lectures, read the formula sheet, then submit the assignment for feedback from your teacher.\n\nThe lessons in this demo are sample content created by the seed script. Replace them from Admin > Courses.',
      category: 'NEET',
      level: 'Class 11',
      language: 'English',
      instructor: 'Surajit Sir',
      price: 0,
      mrp: 0,
      status: 'published',
      sections: [
        { id: 'sec-start', title: 'Getting started', order: 1 },
        { id: 'sec-practice', title: 'Practice and review', order: 2 },
      ],
      lessons: [
        { id: 'les-welcome', sectionId: 'sec-start', title: 'Welcome and how this course works', type: 'video', order: 1, durationMin: 1, isFreePreview: true,
          content: { youtubeId: 'jNQXAC9IVRw' } },
        { id: 'les-formulas', sectionId: 'sec-start', title: 'Kinematics formula sheet', type: 'pdf', order: 2, isFreePreview: false,
          content: { pdfPath, pdfName: 'kinematics-formula-sheet.pdf' } },
        { id: 'les-assignment', sectionId: 'sec-practice', title: 'Assignment 1: Motion problems', type: 'assignment', order: 3, isFreePreview: false,
          content: { instructions: 'Solve the five problems on the formula sheet. Show every step, then scan or photograph your work and upload it as one PDF or image.', dueDate: '2027-01-31', maxMarks: 10 } },
        { id: 'les-reading', sectionId: 'sec-practice', title: 'Reading: sign conventions', type: 'note', order: 4, isFreePreview: false,
          content: { noteText: 'Choose a positive direction and keep to it.\n\nVelocity, acceleration and displacement are vectors: a negative value only means the quantity points against the direction you chose.\n\nWhen a ball is thrown up and you take up as positive, gravity gives a = -9.8 m/s^2.' } },
      ],
    },
    {
      id: 'demo-neet-complete',
      title: 'NEET Complete Package',
      subtitle: 'Full syllabus with weekly assignments',
      description: 'A paid course used to show how locked lessons look before enrolment. Online payment is not connected yet, so enrol students by hand from Admin > Students.',
      category: 'NEET',
      level: 'Class 12',
      language: 'English',
      instructor: 'Surajit Sir',
      price: 4999,
      mrp: 9999,
      status: 'published',
      sections: [{ id: 'sec-one', title: 'Module 1', order: 1 }],
      lessons: [
        { id: 'les-intro', sectionId: 'sec-one', title: 'Course introduction', type: 'video', order: 1, durationMin: 1, isFreePreview: true,
          content: { youtubeId: 'jNQXAC9IVRw' } },
        { id: 'les-lecture', sectionId: 'sec-one', title: 'Lecture 1', type: 'video', order: 2, isFreePreview: false,
          content: { youtubeId: 'jNQXAC9IVRw' } },
        { id: 'les-quiz', sectionId: 'sec-one', title: 'Module 1 quiz (MCQ test)', type: 'test', order: 3, isFreePreview: false,
          content: { seriesId: 'demo-series-practice', testId: 'quick-1' } },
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
      title: 'Free NEET Mock Series',
      subtitle: 'Two timed mock tests, free to join',
      description: 'Try proctored, exam-style MCQ tests with negative marking. You get your score, rank, percentile and a chapter-wise report after every test.\n\nThe questions come from the demo question bank created by the seed script.',
      category: 'NEET', price: 0, mrp: 0, status: 'published', proctored: true, maxViolations: 5,
      tests: [
        { id: 'free-1', title: 'Free Mock 1: Physics basics', order: 1, durationMin: 15, marksCorrect: 4, marksWrong: 1, attemptsAllowed: 2, isFreePreview: false, questions: ids(1, 9),
          instructions: 'Read each question carefully. Use the question list to move around.' },
        { id: 'free-2', title: 'Live Mock 2: Physics and Chemistry', order: 2, durationMin: 20, marksCorrect: 4, marksWrong: 1, attemptsAllowed: 1, isFreePreview: false, questions: ids(1, 15),
          availableFrom: now + 2 * day, availableUntil: now + 3 * day },
      ],
    },
    {
      id: 'demo-series-paid',
      title: 'NEET Full Syllabus Test Series',
      subtitle: 'Three proctored tests covering the syllabus',
      description: 'A paid series to show how locked tests, free preview tests and checkout look. Test 1 is a free preview; the rest unlock after you join.',
      category: 'NEET', price: 1999, mrp: 3999, status: 'published', proctored: true, maxViolations: 5,
      tests: [
        { id: 'paid-1', title: 'Test 1: Chemistry and Maths', order: 1, durationMin: 20, marksCorrect: 4, marksWrong: 1, attemptsAllowed: 1, isFreePreview: true, questions: ids(10, 21) },
        { id: 'paid-2', title: 'Test 2: Biology', order: 2, durationMin: 15, marksCorrect: 4, marksWrong: 1, attemptsAllowed: 1, isFreePreview: false, questions: ids(22, 27) },
        { id: 'paid-3', title: 'Test 3: Grand test', order: 3, durationMin: 30, marksCorrect: 4, marksWrong: 1, attemptsAllowed: 1, isFreePreview: false, questions: ids(1, 27) },
      ],
    },
    {
      id: 'demo-series-practice',
      title: 'Quick Practice Series',
      subtitle: 'Short proctored chapter checks',
      description: 'A free series for quick chapter checks, proctored like the others. It is also used as a quiz inside the paid demo course.',
      category: 'NEET', price: 0, mrp: 0, status: 'published', proctored: true, maxViolations: 5,
      tests: [
        { id: 'quick-1', title: 'Biology quick test', order: 1, durationMin: 10, marksCorrect: 4, marksWrong: 1, attemptsAllowed: 3, isFreePreview: false, questions: ids(22, 27) },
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
    title: 'NEET Complete Bundle',
    subtitle: 'The course and its test series, together',
    description: 'The NEET Complete Package course and the NEET Full Syllabus Test Series at one price, so you save compared with buying them separately.',
    category: 'NEET',
    price: 5499,
    mrp: 8998,
    status: 'published',
    items: [
      { kind: 'course', refId: 'demo-neet-complete', title: 'NEET Complete Package' },
      { kind: 'series', refId: 'demo-series-paid', title: 'NEET Full Syllabus Test Series' },
    ],
    createdAt: now,
    updatedAt: now,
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
    await put(`users/${a.id}`, { name: a.name, email: a.email, role: a.role, targetExams: ['NEET'], createdAt: Date.now() });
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
