import { PageHeader, EmptyState } from '@/components/ui/kit';
import {
  Button,
  Dialog,
  DialogContent,
  DialogTitle,
  DialogTrigger,
  Form,
  Switch,
} from 'cim-atoms';
import { CircleCheck } from 'lucide-react';
import usePaginatedFeedbacks, { Feedback } from '@/hooks/usePaginatedFeedbacks';
import { useEffect, useRef, useState } from 'react';
import { Question } from '@/types/types';
import { FormProvider, useForm } from 'react-hook-form';
import HookQuestionFields from '@/forms/HookQuestionFields';
import { setQuestionMutation } from '@/hooks/mutations/setQuestionMutation';
import { handleError, handleSuccess } from '@/lib/error';
import { QuestionId } from '@/components/questions/Difficulty';
import { useAuthStore } from '@/store/auth';
import { getDb } from '@/backend/db';

export default function Feedbacks() {
  const loaderRef = useRef(null);
  const [status, setStatus] = useState(false);
  const { items, loading, refresh, fetchNextPage, hasNext } = usePaginatedFeedbacks(status);

  const toggleResolved = async (id: string, flag: boolean) => {
    const { database, collection, doc, updateDoc } = await getDb();
    try {
      const colRef = collection(database, 'feedbacks');
      const docRef = doc(colRef, id);

      await updateDoc(docRef, { resolved: flag })
      await refresh();
    } catch (err) {
      handleError(err)
    }
  }

  // Observe the loader div at the bottom
  useEffect(() => {
    const observer = new IntersectionObserver(
      entries => {
        if (entries[0].isIntersecting && !loading && hasNext) {
          fetchNextPage();
        }
      },
      { threshold: 1 }
    );

    if (loaderRef.current) {
      observer.observe(loaderRef.current);
    }

    return () => {
      if (loaderRef.current) observer.unobserve(loaderRef.current);
    };
  }, [fetchNextPage, loading, hasNext]);

  return (
    <div>
      <PageHeader
        title="Reported questions"
        subtitle="Problems students reported in questions."
        actions={
          <label className="flex items-center gap-2 text-sm font-medium">
            Show resolved
            <Switch checked={status} onCheckedChange={setStatus} aria-label="Show resolved reports" />
          </label>
        }
      />
      <div>
        {items.length === 0 && !loading && <EmptyState title={status ? 'No resolved reports' : 'No open reports'} />}
        {items.map(item => <FeedbackCard feedback={item} key={item.id} toggleResolved={() => toggleResolved(item.id, !item.resolved)} />)}
        <div ref={loaderRef} style={{ height: '1px' }}></div>
      </div>
    </div >
  );
}


const FeedbackCard = ({ feedback, toggleResolved }: { feedback: Feedback, toggleResolved: () => void }) => {
  const user = useAuthStore((s) => s.user);
  // Teachers without the question bank can read and resolve, but not edit
  const mayEdit = user?.role !== 'faculty' || !user.areas || user.areas.includes('questions');
  return (
    <div className="relative mb-3 w-full rounded-xl border border-border bg-card p-4 sm:p-5">
      {feedback.resolved && (
        <div className="absolute top-2 right-2 rounded-full bg-success text-white">
          <CircleCheck />
        </div>
      )}

      <div className="font-bold">{feedback.name || feedback.email}</div>
      <div className="text-xs text-muted-foreground">
        {[feedback.name ? feedback.email : '', feedback.subject, feedback.chapter, new Date(feedback.createdAt).toLocaleString()].filter(Boolean).join(' · ')}
      </div>
      <div className="my-2 whitespace-pre-wrap">{feedback.feedback}</div>
      <QuestionId id={feedback.questionId} />

      <div className="flex justify-end gap-2">
        {mayEdit && <QuestionModal questionId={feedback.questionId} />}
        <Button variant={feedback.resolved ? 'outline' : 'default'} onClick={toggleResolved}>{feedback.resolved ? 'Unresolve' : 'Resolve'}</Button>
      </div>
    </div>
  );
};

const QuestionModal = ({ questionId }: { questionId: string }) => {
  const [open, setOpen] = useState(false);
  const [question, setQuestion] = useState<Question>();
  const [loading, setLoading] = useState(false)
  const form = useForm<Partial<Question>>({ values: question });

  const fetchQuestion = async () => {

    const { database, doc, getDoc } = await getDb();
    try {
      setLoading(true);
      const docRef = doc(database, "questions", questionId);
      const snapshot = await getDoc(docRef);

      const q = { id: snapshot.id, ...snapshot.data() };
      setQuestion(q as Question);
      form.reset(q);

    } catch (err) {
      handleError(err)
    } finally {
      setLoading(false);
    }
  }

  const questionMutation = setQuestionMutation({ chapter: question?.chapter, subject: question?.subject, topic: question?.topic }, () => setOpen(false));

  useEffect(() => {
    fetchQuestion();
  }, [questionId])

  const handleSubmit = (values: Partial<Question>) => {
    questionMutation.mutateAsync(values).then(() => {
      form.reset(values);
      handleSuccess("updated question!")
    })
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>Edit Question</Button>
      </DialogTrigger>
      <DialogContent className="min-w-[800px] overflow-y-scroll max-h-[800px]">
        <DialogTitle>Update Question</DialogTitle>

        {loading ? <div>Loading</div> : (
          <FormProvider {...form}>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(handleSubmit)}>
                <HookQuestionFields />
                <Button type="submit" disabled={questionMutation.isPending || !form.formState.isDirty} loading={questionMutation.isPending}>Update</Button>
              </form>
            </Form>
          </FormProvider>
        )}
      </DialogContent>
    </Dialog>
  )
}
