// What happens when questions change: chapter counts stay right and the search index is refreshed.

const LEVELS = ['easy', 'medium', 'hard'];

/** json_object of the three totals; `prefix` picks all questions ("all") or the live ones ("live"). */
const countsSql = (prefix) =>
  `json_object(${LEVELS.map((level) => `'${level}Questions', COALESCE(t.${prefix}_${level}, 0)`).join(', ')})`;

/**
 * Recounts the given chapters, or all of them. One statement that reads each question once,
 * which matters because the free plan counts every row the database reads.
 */
export function recount(env, chapterIds) {
  // Numbered placeholders, so the same ids can be used in both places
  const marks = chapterIds?.map((_, i) => `?${i + 1}`).join(',');
  const totals = LEVELS.flatMap((level) => [
    `SUM(level = '${level}') AS all_${level}`,
    `SUM(level = '${level}' AND test = 0) AS live_${level}`,
  ]).join(', ');
  return env.DB.prepare(
    `WITH t AS (
       SELECT chapter, ${totals} FROM (
         SELECT json_extract(data, '$.chapter') AS chapter,
                lower(json_extract(data, '$.difficulty')) AS level,
                COALESCE(json_extract(data, '$.isTestQuestion'), 0) AS test
           FROM docs
          WHERE collection = 'questions'${marks ? ` AND json_extract(data, '$.chapter') IN (${marks})` : ''}
       ) GROUP BY chapter
     ),
     c AS (SELECT id FROM docs WHERE collection = 'chapters'${marks ? ` AND id IN (${marks})` : ''})
     UPDATE docs SET data = json_set(docs.data, '$.developmentCounts', ${countsSql('all')}, '$.productionCounts', ${countsSql('live')})
       FROM c LEFT JOIN t ON t.chapter = c.id
      WHERE docs.collection = 'chapters' AND docs.id = c.id`,
  ).bind(...(chapterIds || []));
}

/** changes: [{ id, before, after }] for documents in the questions collection. */
export async function afterQuestionWrites(env, changes) {
  const chapters = new Set();
  changes.forEach(({ before, after }) => [before?.chapter, after?.chapter].forEach((c) => typeof c === 'string' && c && chapters.add(c)));
  const ids = changes.map((c) => c.id);

  const statements = [env.DB.prepare(`DELETE FROM search_index WHERE id IN (${ids.map(() => '?').join(',')})`).bind(...ids)];
  if (chapters.size) statements.push(recount(env, [...chapters].slice(0, 90)));
  await env.DB.batch(statements);

  const removed = changes.filter((c) => !c.after).map((c) => c.id);
  if (removed.length && env.VECTORS) await env.VECTORS.deleteByIds(removed);
}
