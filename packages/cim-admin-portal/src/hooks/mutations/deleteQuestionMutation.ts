import { useMutation } from '@tanstack/react-query';
import { Question } from '../../types/types';
import { getDb } from '@/backend/db';

export function deleteQuestionMutation(callback?: () => void) {
  const mutation = useMutation({
    mutationKey: ['delete_question'],
    mutationFn: async (question: Question) => {
      const { database, collection, doc, deleteDoc } = await getDb();

      const col = collection(database, 'questions');
      const questionDoc = doc(col, question.id);

      await deleteDoc(questionDoc);

      if (callback) callback();
    },
  });

  return mutation;
}
