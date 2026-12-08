import { PageHeader, EmptyState } from '@/components/ui/kit';
import TopicFields from '../../forms/TopicFields';
import { Topic } from '../../types/types';
import { useTopics } from '../../hooks/useTopics';
import { Link, useParams } from 'react-router';
import { useEffect, useState } from 'react';
import { setTopic } from '../../store';
import { setTopicMutation } from '../../hooks/mutations/setTopicMutation';
import { deleteTopicMutation } from '../../hooks/mutations/deleteTopicMutation';
import { Modal, Button, DialogFooter, ConfirmDialog, CimLoader } from 'cim-atoms';
import { FormProvider, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { DialogClose } from '@radix-ui/react-dialog';
import { topicSchema } from '@/types/formSchema';

function Topics() {
  const { subject, chapter } = useParams();
  const { topics, loading } = useTopics({
    subject: subject as string,
    chapter: chapter as string,
  });

  const [search, setSearch] = useState('');
  const [open, setOpen] = useState(false);

  const toggleModal = () => setOpen((prev) => !prev);

  const form = useForm({ resolver: zodResolver(topicSchema) });

  useEffect(() => {
    form.reset();
  }, [open]);

  const resetForm = () => {
    form.reset({ name: '' });
    setOpen(false);
  };

  const handleEdit = (chapter: Topic) => {
    form.reset(chapter);
    setOpen(true);
  };

  const filteredTopics = topics.filter((topic) =>
    topic.name.toLowerCase().includes(search.toLowerCase()),
  );

  const setMutation = setTopicMutation(
    { subject: subject as string, chapter: chapter as string },
    resetForm,
  );
  const deleteMutation = deleteTopicMutation(resetForm);

  return (
    <div>
      <PageHeader title="Topics" actions={<Button className="h-11 px-5 font-semibold" onClick={toggleModal}>Add topic</Button>} />
      <div className="mb-4">
        <input
          placeholder="Search"
          aria-label="Search" className="h-11 w-full max-w-sm rounded-md border border-input bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {loading && <CimLoader fullPage />}
      {!loading && topics.length == 0  && (<EmptyState title="No topics yet" />)}
      {filteredTopics.map(topic => (
        <div
          key={topic.id}
          className="mb-3 rounded-xl border border-border bg-card p-4 sm:p-5"
        >
          <div className="flex items-center justify-between">
            <Link
              key={topic.id}
              to={`${topic.id}`}
              onClick={() => setTopic(topic)}
            >
              <div className="font-bold text-lg">{topic.name}</div>
            </Link>

            <div className="flex justify-evenly gap-2">
              <Button variant="outline" className="w-24" onClick={() => handleEdit(topic)}>
                Edit
              </Button>

              <ConfirmDialog
                title="Are you absolutely sure?"
                description="This action cannot be undone. This will permanently delete this topic and all the questions attached to it."
                action={() => deleteMutation.mutateAsync(topic.id)}
              >
                <Button className="w-24 bg-destructive text-white hover:bg-destructive/90">
                  Delete
                </Button>
              </ConfirmDialog>
            </div>
          </div>
        </div>
      ))}

      <Modal open={open} setOpen={setOpen} title="Topics">
        <FormProvider {...form}>
          <form onSubmit={form.handleSubmit(setMutation.mutateAsync as any)}>
            <TopicFields control={form.control} />

            <DialogFooter>
              <DialogClose asChild>
                <Button variant="outline">Cancel</Button>
              </DialogClose>
              <Button type="submit" loading={setMutation.isPending}>
                Save changes
              </Button>
            </DialogFooter>
          </form>
        </FormProvider>
      </Modal>
    </div>
  );
}

export default Topics;
