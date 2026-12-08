import { getDb } from '@/backend/db';
import { plainText } from '@/lib/sales';

export const SUBJECTS = ['physics', 'chemistry', 'mathematics', 'biology'] as const;

export type Problem = 'no_subject' | 'no_chapter' | 'chapter_missing' | 'no_topic' | 'topic_missing' | 'topic_elsewhere';

export const PROBLEM_LABEL: Record<Problem, string> = {
  no_subject: 'No subject',
  no_chapter: 'No chapter',
  chapter_missing: 'Chapter not found',
  no_topic: 'No topic',
  topic_missing: 'Topic not found',
  topic_elsewhere: 'Topic belongs to another chapter',
};

export interface UnmappedQuestion {
  id: string;
  text: string;
  type: string;
  difficulty: string;
  subject?: string;
  chapter?: string;
  topic?: string;
  problems: Problem[];
}

export interface ChapterRow {
  id: string;
  name: string;
  subject: string;
}
export interface TopicRow {
  id: string;
  name: string;
  chapter: string;
  subject: string;
}

export interface UnmappedData {
  questions: UnmappedQuestion[];
  chapters: ChapterRow[];
  topics: TopicRow[];
  total: number;
}

/**
 * Questions that cannot be reached by browsing subject > chapter > topic.
 * They are all still in the database; this page is how they get a home.
 */
export async function loadUnmapped(): Promise<UnmappedData> {
  const { database, collection, getDocs } = await getDb();
  const [chSnap, toSnap, quSnap] = await Promise.all([
    getDocs(collection(database, 'chapters')),
    getDocs(collection(database, 'topics')),
    getDocs(collection(database, 'questions')),
  ]);

  const chapters: ChapterRow[] = chSnap.docs
    .map((d) => ({ id: d.id, name: String(d.data().name ?? ''), subject: String(d.data().subject ?? '') }))
    // a chapter with no name and no subject is leftover bookkeeping, not a real chapter
    .filter((c) => c.name && c.subject)
    .sort((a, b) => a.name.localeCompare(b.name));
  const topics: TopicRow[] = toSnap.docs
    .map((d) => ({
      id: d.id,
      name: String(d.data().name ?? ''),
      chapter: String(d.data().chapter ?? ''),
      subject: String(d.data().subject ?? ''),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));

  const chapterById = new Map(chapters.map((c) => [c.id, c]));
  const topicById = new Map(topics.map((t) => [t.id, t]));

  const questions: UnmappedQuestion[] = [];
  quSnap.docs.forEach((d) => {
    const q = d.data() as Record<string, string | undefined>;
    const problems: Problem[] = [];

    if (!q.subject) problems.push('no_subject');
    if (!q.chapter) problems.push('no_chapter');
    else if (!chapterById.has(q.chapter)) problems.push('chapter_missing');
    if (!q.topic) problems.push('no_topic');
    else {
      const t = topicById.get(q.topic);
      if (!t) problems.push('topic_missing');
      else if (q.chapter && t.chapter !== q.chapter) problems.push('topic_elsewhere');
    }

    if (problems.length > 0) {
      questions.push({
        id: d.id,
        text: plainText(q.question ?? ''),
        type: q.type ?? '',
        difficulty: String(q.difficulty ?? '').toLowerCase(),
        subject: q.subject,
        chapter: q.chapter,
        topic: q.topic,
        problems,
      });
    }
  });

  return { questions, chapters, topics, total: quSnap.size };
}

/** Gives the questions a subject, chapter and topic. Nothing is deleted. */
export async function assignQuestions(
  ids: string[],
  target: { subject: string; chapter: string; topic: string },
): Promise<void> {
  const { database, doc, writeBatch } = await getDb();
  for (let i = 0; i < ids.length; i += 400) {
    const batch = writeBatch(database);
    ids.slice(i, i + 400).forEach((id) =>
      batch.update(doc(database, 'questions', id), { ...target, updatedAt: Date.now() }),
    );
    await batch.commit();
  }
}
