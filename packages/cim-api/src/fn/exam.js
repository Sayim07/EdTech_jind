// Chapter-wise practice exams.
import { HttpError, randomHex } from '../http.js';
import { getMany, putStatement } from '../store.js';
import { checkPracticeAnswer } from '../grading.js';

export function shuffle(list) {
  const out = [...(list || [])];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** A question as a student sees it: no answer, options in random order. */
function examQuestion(q) {
  const out = { id: q.id, type: q.type, question: q.question };
  if (q.type === 'Table') {
    out.leftOptions = shuffle(q.leftOptions);
    out.rightOptions = shuffle(q.rightOptions);
  }
  if (q.type === 'MCQ' || q.type === 'MSQ') out.options = shuffle(q.options);
  if (q.type === 'Numerical') out.decimalPrecision = q.decimalPrecision;
  return out;
}

export async function startExam({ env }, data) {
  const { chapter, difficulty, questions, environment } = data;
  const count = Number(questions);
  if (!chapter || !difficulty || !Number.isFinite(count) || count <= 0) {
    throw new HttpError(400, 'chapter, difficulty and a positive number of questions are required.');
  }
  const liveOnly = environment !== 'development';
  const { results } = await env.DB.prepare(
    `SELECT id, data FROM docs WHERE collection = 'questions' AND json_extract(data, '$.chapter') = ?
       AND lower(json_extract(data, '$.difficulty')) = ?
       ${liveOnly ? "AND COALESCE(json_extract(data, '$.isTestQuestion'), 0) = 0" : ''}
     ORDER BY RANDOM() LIMIT ?`,
  )
    .bind(String(chapter), String(difficulty).toLowerCase(), Math.min(Math.floor(count), 100))
    .all();
  return results.map((r) => examQuestion({ ...JSON.parse(r.data), id: r.id }));
}

export async function completeExam({ env, user }, data) {
  const { answers = {}, chapter = null, difficulty = null, time = null } = data;
  const ids = Object.keys(answers).slice(0, 100);
  const found = await getMany(env, 'questions', ids);

  let score = 0;
  const result = {};
  for (const [id, question] of found) {
    const answer = answers[id];
    const isCorrect = checkPracticeAnswer(question, answer);
    if (isCorrect) score += 1;
    result[id] = {
      isCorrect,
      correctAnswer: question.type === 'Table' ? question.tableCorrectAnswer : question.correctAnswer,
      answer,
      hint: question.hint || '',
    };
  }

  if (user) {
    await putStatement(env, `results/${randomHex(10)}`, {
      answers, score, result, chapter, difficulty, time, userId: user.id, createdAt: new Date().toISOString(),
    }).run();
  }
  return { score, answers: result };
}
