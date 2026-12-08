import { getFunctions } from '@/backend/functions';
import { Question } from '@/types/types';
import { useQuery } from '@tanstack/react-query';
import { getQuestionEnvironment } from '@/lib/questionEnvironment';

interface Props {
  difficulty: string;
  chapter: string;
  questions: number;
}
interface FnProps {
  queryKey: [string, Props, string];
}
const getExamQuestions = async ({ queryKey }: FnProps) => {
  const { functions, httpsCallable } = await getFunctions();

  const params = queryKey[1];
  const environment = queryKey[2];
  const startExamFn = httpsCallable(functions, 'startExam');
  const startExam = await startExamFn({
    ...params,
    environment,
  });

  return startExam.data as Question[];
};

export default function useGetExamQuestions({
  difficulty,
  chapter,
  questions,
}: Props) {
  const environment = getQuestionEnvironment();
  const enabled = Boolean(difficulty && chapter && questions > 0);

  return useQuery({
    queryKey: [
      'exam_questions',
      { difficulty, chapter, questions },
      environment,
    ],
    queryFn: getExamQuestions,
    enabled,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
}
