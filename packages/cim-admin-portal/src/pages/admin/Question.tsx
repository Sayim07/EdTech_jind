import { useNavigate, useParams, useSearchParams } from 'react-router';
import { FormProvider, useForm } from 'react-hook-form';
import HookQuestionFields from '@/forms/HookQuestionFields';
import { Button } from 'cim-atoms';
import { setQuestionMutation } from '@/hooks/mutations/setQuestionMutation';
import useGetQuestion from '@/hooks/mutations/useGetQuestion';
import { Question } from '@/types/types';
import { panelPath } from '@/lib/panel';
import { missingFrom } from '@/lib/questionCheck';
import { toast } from 'sonner';
import { QuestionId } from '@/components/questions/Difficulty';

function QuestionPage() {
  const navigate = useNavigate()
  const searchParams = useSearchParams();

  const { questionId } = useParams<{ questionId: string }>();
  const topic = searchParams[0].get('topic') as string;
  const chapter = searchParams[0].get('chapter') as string;
  const subject = searchParams[0].get('subject') as string;

  const { data } = useGetQuestion(questionId || '');
  const setMutation = setQuestionMutation();


  const form = useForm<Partial<Question>>({ values: data });

  const handleSubmit = async (data: Partial<Question>) => {
    const missing = missingFrom(data);
    if (missing) return void toast.error(missing);
    const responseId = await setMutation.mutateAsync({ ...data, topic, chapter, subject });
    // The save failed and has already said so: stay here with everything that was typed
    if (!responseId) return;
    const queryParams = `subject=${subject}&chapter=${chapter}&topic=${topic}`;
    navigate(`${panelPath()}/questions/${responseId}?${queryParams}`, { replace: true });
  }

  return (
    <div>
      {data?.id && (
        <p className="mb-3">
          <QuestionId id={data.id} />
        </p>
      )}
      <FormProvider {...form}>
        <form onSubmit={form.handleSubmit(handleSubmit)}>
          <HookQuestionFields />


          <div className='mt-8 flex justify-end'>
            <Button type="submit" size="lg" loading={setMutation.isPending}>
              {form.getValues()?.id ? 'Update' : 'Create'}
            </Button>
          </div>

        </form>
      </FormProvider>
    </div>
  )
}

export default QuestionPage;
