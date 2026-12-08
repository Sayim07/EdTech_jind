import { useQuery } from '@tanstack/react-query';
import { Question } from '../../types/types';
import { getDb } from '@/backend/db';


const questionDefaultValue = {
  isTestQuestion: false,
  isForReview: false,
  question: '',
  hint: '',
  options: [],
  tableOptions: [],
  year: '',
  exam: '',
  type: undefined,
  difficulty: undefined,
} as Partial<Question>;
async function getQuestion(questionId: string) {
  if(!questionId || questionId === 'new') return questionDefaultValue;
  const { database, collection, doc, getDoc } = await getDb();

  const col = collection(database, 'questions');
  const qDoc = doc(col, questionId);

  const res = await getDoc(qDoc);

  return { id: res.id, ...res.data() } as Question;
}

export default function useGetQuestion(questionId: string) {
  return useQuery({
    queryKey: ['questions', questionId],
    initialData: undefined,
    queryFn: () => getQuestion(questionId),
  });
}
