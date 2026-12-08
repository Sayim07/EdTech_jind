import TopicFields from '../../forms/TopicFields';
import { Chapter } from '../../types/types';
import { Link, useParams } from 'react-router';
import { useChapters } from '../../hooks/useChapters';
import { useEffect, useState } from 'react';
import { setChapter } from '../../store';
import { setChapterMutation } from '../../hooks/mutations/setChapterMutation';
import { deleteChapterMutation } from '../../hooks/mutations/deleteChapterMutation';
import { Button, ConfirmDialog, CimLoader, Modal } from 'cim-atoms';
import { FormProvider, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { topicSchema } from '@/types/formSchema';

function Chapters() {
  const { subject } = useParams();
  const { chapters, loading } = useChapters({ subject: subject as string });

  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');

  const form = useForm({ resolver: zodResolver(topicSchema) });

  useEffect(() => {
    form.reset({ name: '' });
  }, [form, open]);

  const resetForm = () => {
    form.reset({ name: '' });
    setOpen(false);
  };

  const setMutation = setChapterMutation(
    { subject: subject as string },
    resetForm,
  );
  const deleteMutation = deleteChapterMutation(resetForm);

  const handleEdit = (chapter: Chapter) => {
    form.reset(chapter);
    setOpen(true);
  };

  const filteredChapters = chapters.filter((chapter) =>
    chapter.name.toLowerCase().includes(search),
  );

  return (
    <div className="max-w-5xl mx-auto">
      <div className="flex justify-between mb-4">
        <input
          placeholder="Search"
          className="p-2 px-4 min-w-72 border rounded-sm"
          onChange={(e) => setSearch(e.target.value)}
        />

        <Button onClick={() => setOpen(true)}>Create Chapter</Button>
      </div>

      {loading && <CimLoader fullPage />}
      {!loading && chapters.length == 0  && (<div>No chapters found</div>)}
      {filteredChapters.map(chapter => (
        <div
          key={chapter.id}
          className="shadow-sm bg-muted p-4 mb-3 border rounded-sm"
        >
          <div className="flex items-center justify-between">
            <Link
              key={chapter.id}
              className="flex gap-2"
              to={`${chapter.id}`}
              onClick={() => setChapter(chapter)}
            >
              <div className="font-bold text-lg">{chapter.name}</div>
            </Link>

            <div className="flex justify-evenly gap-2">
              <Button className="w-28 py-3py-3 " onClick={() => handleEdit(chapter)}>
                Edit
              </Button>

              <ConfirmDialog
                title="Are you absolutely sure?"
                description="This action cannot be undone. This will permanently this chapter and all the topics and questions attached to it"
                action={() => deleteMutation.mutateAsync(chapter.id)}
              >
                <Button className="w-28 bg-red-400 py-2 hover:bg-red-300">
                  Delete
                </Button>
              </ConfirmDialog>
            </div>
          </div>
        </div>
      ))}

      <Modal open={open} setOpen={setOpen} title="Chapters">
        <FormProvider {...form}>
          <form onSubmit={form.handleSubmit(setMutation.mutateAsync as any)}>
            <TopicFields control={form.control} />

            <Button
              type="submit"
              className="mt-8"
              loading={setMutation.isPending}
            >
              Submit
            </Button>
          </form>
        </FormProvider>
      </Modal>
    </div>
  );
}

export default Chapters;
