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
    topic.name.toLowerCase().includes(search),
  );

  const setMutation = setTopicMutation(
    { subject: subject as string, chapter: chapter as string },
    resetForm,
  );
  const deleteMutation = deleteTopicMutation(resetForm);

  return (
    <div className="max-w-5xl mx-auto">
      <div className="flex justify-between mb-4">
        <input
          placeholder="Search"
          className="p-2 px-4 min-w-72 border rounded-sm"
          onChange={(e) => setSearch(e.target.value)}
        />

        <Button onClick={toggleModal}>Create Topic</Button>
      </div>

      {loading && <CimLoader fullPage />}
      {!loading && topics.length == 0  && (<div>No topics found</div>)}
      {filteredTopics.map(topic => (
        <div
          key={topic.id}
          className="mb-2 bg-muted border p-4 rounded-sm shadow-sm"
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
              <Button className="w-28" onClick={() => handleEdit(topic)}>
                Edit
              </Button>

              <ConfirmDialog
                title="Are you absolutely sure?"
                description="This action cannot be undone. This will permanently delete this topics and all the questions attached to it."
                action={() => deleteMutation.mutateAsync(topic.id)}
              >
                <Button className="w-28 bg-red-400 hover:bg-red-300">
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
