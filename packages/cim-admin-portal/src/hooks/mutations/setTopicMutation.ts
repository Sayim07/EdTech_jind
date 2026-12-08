import { Topic } from '../../types/types';
import { useMutation } from '@tanstack/react-query';
import { createdFields, updatedFields } from '@/helpers/dbHelpers';
import { getDb } from '@/backend/db';

export function setTopicMutation(
  { subject, chapter }: { subject: string; chapter: string },
  callback?: () => void,
) {
  const mutation = useMutation({
    mutationKey: ['set_topic', subject, chapter],
    mutationFn: async (data: Partial<Topic>) => {
      const { database, addDoc, collection, doc, updateDoc } =
        await getDb();

      const col = collection(database, 'topics');

      if (data.id) {
        const topicDoc = doc(col, data.id);
        await updateDoc(topicDoc, {
          ...data,
          subject,
          chapter,
          ...updatedFields,
        });
      } else {
        await addDoc(col, { ...data, subject, chapter, ...createdFields });
      }

      if (callback) callback();
    },
  });

  return mutation;
}
