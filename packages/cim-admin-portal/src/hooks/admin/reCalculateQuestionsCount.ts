import { getFunctions } from '@/backend/functions';
import { useMutation } from '@tanstack/react-query';

async function mutationFn() {
  const { functions, httpsCallable } = await getFunctions();
  const recalculateFn = httpsCallable(functions, 'calculateQuestionCount');

  recalculateFn();
}

export function reCalculateQuestionsCount() {
  return useMutation({
    mutationKey: ['update_questions_count'],
    mutationFn,
  });
}
