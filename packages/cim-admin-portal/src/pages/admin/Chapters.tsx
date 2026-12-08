import { PageHeader, EmptyState } from '@/components/ui/kit';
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
    chapter.name.toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <div>
      <PageHeader title="Chapters" actions={<Button className="h-11 px-5 font-semibold" onClick={() => setOpen(true)}>Add chapter</Button>} />
      <div className="mb-4">
        <input
          placeholder="Search"
          aria-label="Search" className="h-11 w-full max-w-sm rounded-md border border-input bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {loading && <CimLoader fullPage />}
      {!loading && chapters.length == 0  && (<EmptyState title="No chapters yet" />)}
      {filteredChapters.map(chapter => (
        <div
          key={chapter.id}
          className="mb-3 rounded-xl border border-border bg-card p-4 sm:p-5"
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
              <Button variant="outline" className="w-24" onClick={() => handleEdit(chapter)}>
                Edit
              </Button>

              <ConfirmDialog
                title="Are you absolutely sure?"
                description="This action cannot be undone. This will permanently delete this chapter and all the topics and questions attached to it"
                action={() => deleteMutation.mutateAsync(chapter.id)}
              >
                <Button className="w-24 bg-destructive text-white hover:bg-destructive/90">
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
