import { Question } from '../../types/types';
import { useMutation } from '@tanstack/react-query';
import { createdFields, updatedFields } from '@/helpers/dbHelpers';
import { getDb } from '@/backend/db';
import { toast } from 'sonner';

interface Params {
  subject?: string;
  chapter?: string;
  topic?: string;
}
export function setQuestionMutation(params?: Params, callback?: () => void) {
  const mutation = useMutation({
    mutationKey: ['set_question', params?.subject],
    mutationFn: async (data: Partial<Question>) => {
      try {
        const { database, addDoc, collection, doc, updateDoc } =
          await getDb();

        const col = collection(database, 'questions');

        const question = {
          ...data,
          isTestQuestion: Boolean(data.isTestQuestion),
          isForReview: Boolean(data.isForReview),
          hint: data.hint ? data.hint : '',
        };

        if (data.options) {
          const newOptions = data.options.map(({ value }, index) => ({
            value,
            id: `option${index + 1}`,
          }));
          question['options'] = newOptions;
        }

        const leftOpts = data.leftOptions;
        const rightOpts = data.rightOptions;
        if (leftOpts && rightOpts) {
          const tableAnswers: Record<string, string> = {};

          leftOpts.forEach((_, index) => {
            const lOption = leftOpts[index];
            const rOption = rightOpts[index];

            if (lOption && rOption) {
              tableAnswers[lOption.id] = rOption.id;
            }
          });

          question['tableCorrectAnswer'] = tableAnswers;
        }

        let responseId: string;
        if (data.id) {
          const questionDoc = doc(col, data.id);
          await updateDoc(questionDoc, {
            ...question,
            ...params,
            ...updatedFields,
          });

          responseId = data.id;
          toast.success('Question updated');
        } else {
          const response = await addDoc(col, {
            ...question,
            ...params,
            ...createdFields,
          });

          responseId = response.id;
          toast.success('Question created');
        }


        if (callback) callback();
        return responseId;
      } catch (err) {
        console.log(err)
        toast.error(err instanceof Error ? err.message : 'Could not save the question')
      }
    },
  });

  return mutation;
}
