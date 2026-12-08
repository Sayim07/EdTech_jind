import { useQuery } from '@tanstack/react-query';
import { getDb } from '@/backend/db';
import { handleError } from '@/lib/error';
import { Chapter } from '@/types/types';
import {
  getChapterCounts,
  getQuestionEnvironment,
  type QuestionEnvironment,
} from '@/lib/questionEnvironment';

function chapterHasEnoughQuestions(
  chapter: Chapter,
  environment: QuestionEnvironment,
) {
  const counts = getChapterCounts(chapter, environment);
  return (
    counts.easyQuestions >= 3 ||
    counts.mediumQuestions >= 3 ||
    counts.hardQuestions >= 3
  );
}

const getChapters = async ({
  queryKey,
}: {
  queryKey: [string, { subject: string; cursor: string | null }, string];
}) => {
  try {
    const environment = queryKey[2] as QuestionEnvironment;
    const { database, collection, getDocs, query, where } =
      await getDb();

    const queryParams = queryKey[1];

    // Fetch by subject only, then filter by env counts client-side.
    // Avoids composite-index failures on nested productionCounts/developmentCounts.
    const q = query(
      collection(database, 'chapters'),
      where('subject', '==', queryParams.subject),
    );

    const docs = await getDocs(q);

    return docs.docs
      .map((d) => ({ id: d.id, ...d.data() }) as Chapter)
      .filter((chapter) => chapterHasEnoughQuestions(chapter, environment));
  } catch (err) {
    console.error(err);
    handleError('Some error occured');
    return [];
  }
};

export function useChaptersQuery(subject: string, enabled = true) {
  const environment = getQuestionEnvironment();

  return useQuery({
    queryKey: ['chapters', { subject, cursor: null }, environment],
    initialData: [],
    queryFn: getChapters,
    enabled: enabled && Boolean(subject),
  });
}
