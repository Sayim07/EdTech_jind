import { Chapter } from '../../types/types';
import { useMutation } from '@tanstack/react-query';
import { createdFields, updatedFields } from '@/helpers/dbHelpers';
import { handleError } from '@/lib/error';
import { getDb } from '@/backend/db';

export function setChapterMutation(
  { subject }: { subject: string },
  callback?: () => void,
) {
  const mutation = useMutation({
    mutationKey: ['set_chapter', subject],
    mutationFn: async (data: Partial<Chapter>) => {
      const { database, addDoc, collection, doc, updateDoc } =
        await getDb();

      const col = collection(database, 'chapters');

      const extraFields = {
        productionCounts: {
          easyQuestions: 0,
          mediumQuestions: 0,
          hardQuestions: 0,
        },
        developmentCounts: {
          easyQuestions: 0,
          mediumQuestions: 0,
          hardQuestions: 0,
        },
      };
      try {
        if (data.id) {
          const topicDoc = doc(col, data.id);
          await updateDoc(topicDoc, { ...data, subject, ...updatedFields });
        } else {
          await addDoc(col, {
            ...data,
            subject,
            ...createdFields,
            ...extraFields,
          });
        }

        if (callback) callback();
      } catch (err) {
        handleError(err);
      }
    },
  });

  return mutation;
}
