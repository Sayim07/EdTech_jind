import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ChevronDown, ChevronUp, ImagePlus, Pencil, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Badge,
  Button,
  COURSE_CATEGORIES,
  CimLoader,
  Input,
  Switch,
  Textarea,
} from 'cim-atoms';
import type { SeriesTest } from 'cim-atoms';
import { deleteTest, getSeries, listTests, saveSeries, swapTestOrder } from '@/lib/sales';
import { uploadCover } from '@/lib/lms';
import { Card, EmptyState, Field, NativeSelect, PageHeader } from '@/components/ui/kit';
import TestDialog from './TestDialog';
import SellingCard from '../school/SellingCard';
import { panelPath } from '@/lib/panel';

const schema = z.object({
  title: z.string().trim().min(3, 'Give the series a title'),
  subtitle: z.string().trim().optional(),
  description: z.string().trim().min(10, 'Describe the series in a sentence or two'),
  category: z.string().min(1),
  price: z.number({ error: 'Enter a price (0 for free)' }).min(0),
  mrp: z.number({ error: 'Enter a list price (0 to hide it)' }).min(0),
  status: z.enum(['draft', 'published']),
  proctored: z.boolean(),
  maxViolations: z.number({ error: 'Enter a number' }).int().min(1).max(20),
});
type Values = z.infer<typeof schema>;

const DEFAULTS: Values = {
  title: '',
  subtitle: '',
  description: '',
  category: 'Management',
  price: 0,
  mrp: 0,
  status: 'draft',
  proctored: true,
  maxViolations: 5,
};

const fmt = (ms?: number | null) =>
  ms ? new Date(ms).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : null;

export default function SeriesEditor() {
  const { seriesId = 'new' } = useParams();
  const isNew = seriesId === 'new';
  const navigate = useNavigate();
  const qc = useQueryClient();

  const { data: series, isLoading } = useQuery({
    queryKey: ['admin', 'series', seriesId],
    queryFn: () => getSeries(seriesId),
    enabled: !isNew,
  });
  const testsQuery = useQuery({
    queryKey: ['admin', 'tests', seriesId],
    queryFn: () => listTests(seriesId),
    enabled: !isNew,
  });
  const tests = testsQuery.data ?? [];

  const [coverUrl, setCoverUrl] = useState<string | undefined>();
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const [dialog, setDialog] = useState<{ test?: SeriesTest } | null>(null);
  const [toDelete, setToDelete] = useState<SeriesTest | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: DEFAULTS });
  const proctored = watch('proctored');

  useEffect(() => {
    if (!series) return;
    reset({
      title: series.title,
      subtitle: series.subtitle ?? '',
      description: series.description,
      category: series.category,
      price: series.price,
      mrp: series.mrp,
      status: series.status,
      proctored: series.proctored,
      maxViolations: series.maxViolations ?? 5,
    });
    setCoverUrl(series.coverUrl);
  }, [series, reset]);

  const refresh = () => qc.invalidateQueries({ queryKey: ['admin'] });

  const onSubmit = async (values: Values) => {
    try {
      const id = await saveSeries({ ...values, subtitle: values.subtitle || undefined, coverUrl, id: isNew ? undefined : seriesId });
      toast.success(isNew ? 'Test series created. Now add tests.' : 'Test series saved');
      refresh();
      if (isNew) navigate(`${panelPath()}/test-series/${id}`, { replace: true });
    } catch {
      toast.error('Could not save the test series');
    }
  };

  const onPickCover = async (file?: File) => {
    if (!file) return;
    setUploading(true);
    try {
      setCoverUrl(await uploadCover(file));
      toast.success('Cover uploaded. Save to keep it.');
    } catch {
      toast.error('Could not upload the image');
    } finally {
      setUploading(false);
    }
  };

  const move = useMutation({
    mutationFn: ({ a, b }: { a: SeriesTest; b: SeriesTest }) => swapTestOrder(seriesId, a, b),
    onSuccess: refresh,
  });
  const remove = useMutation({
    mutationFn: (id: string) => deleteTest(seriesId, id),
    onSuccess: () => {
      toast.success('Test deleted');
      refresh();
    },
    onError: () => toast.error('Could not delete the test'),
  });

  if (!isNew && isLoading) return <CimLoader />;
  if (!isNew && !isLoading && !series) {
    return (
      <div className="py-16 text-center">
        <p className="font-semibold">Test series not found</p>
        <Button asChild className="mt-4">
          <Link to={panelPath('/test-series')}>Back to test series</Link>
        </Button>
      </div>
    );
  }

  return (
    <div>
      <Link to={panelPath('/test-series')} className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-primary">
        <ArrowLeft className="h-4 w-4" /> All test series
      </Link>

      <PageHeader
        title={isNew ? 'Create test series' : series?.title || 'Edit test series'}
        subtitle={isNew ? 'Start with the basics, then add tests.' : 'Details and tests'}
        actions={
          <Button
            className="h-11 px-6 font-semibold"
            loading={isSubmitting}
            disabled={!isNew && !isDirty && coverUrl === series?.coverUrl}
            onClick={handleSubmit(onSubmit)}
          >
            {isNew ? 'Create series' : 'Save changes'}
          </Button>
        }
      />

      <form onSubmit={handleSubmit(onSubmit)} className="grid gap-6 lg:grid-cols-3" noValidate>
        <Card className="space-y-4 lg:col-span-2">
          <h3 className="text-lg font-bold">Details</h3>
          <Field label="Title" htmlFor="title" error={errors.title?.message}>
            <Input id="title" className="h-11" {...register('title')} />
          </Field>
          <Field label="Subtitle" htmlFor="subtitle" hint="Optional one-liner">
            <Input id="subtitle" className="h-11" {...register('subtitle')} />
          </Field>
          <Field label="Description" htmlFor="description" error={errors.description?.message}>
            <Textarea id="description" rows={5} {...register('description')} />
          </Field>
          <Field label="Category" htmlFor="category">
            <NativeSelect id="category" {...register('category')}>
              {COURSE_CATEGORIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </NativeSelect>
          </Field>
        </Card>

        <div className="space-y-6">
          <Card className="space-y-4">
            <h3 className="text-lg font-bold">Selling</h3>
            <Field label="Status" htmlFor="status" hint="Only live series are visible to students.">
              <NativeSelect id="status" {...register('status')}>
                <option value="draft">Draft (hidden)</option>
                <option value="published">Live (visible)</option>
              </NativeSelect>
            </Field>
            <Field label="Price (₹)" htmlFor="price" hint="0 makes it a free test series." error={errors.price?.message}>
              <Input id="price" type="number" min={0} className="h-11" {...register('price', { valueAsNumber: true })} />
            </Field>
            <Field label="List price (₹)" htmlFor="mrp" hint="Shown struck through. 0 hides it." error={errors.mrp?.message}>
              <Input id="mrp" type="number" min={0} className="h-11" {...register('mrp', { valueAsNumber: true })} />
            </Field>
          </Card>

          <Card className="space-y-4">
            <h3 className="text-lg font-bold">Proctoring</h3>
            <label className="flex items-center justify-between gap-4">
              <span>
                <span className="block text-sm font-medium">Proctored tests</span>
                <span className="block text-xs text-muted-foreground">
                  Selfie and ID photo, full screen, violation log, random photos.
                </span>
              </span>
              <Switch checked={proctored} onCheckedChange={(v) => setValue('proctored', v, { shouldDirty: true })} />
            </label>
            {proctored && (
              <Field
                label="Violations before auto-submit"
                htmlFor="maxViolations"
                hint="Tab switches and leaving full screen count."
                error={errors.maxViolations?.message}
              >
                <Input id="maxViolations" type="number" min={1} max={20} className="h-11" {...register('maxViolations', { valueAsNumber: true })} />
              </Field>
            )}
          </Card>

          <Card>
            <h3 className="mb-3 text-lg font-bold">Cover image</h3>
            <div className="flex aspect-video items-center justify-center overflow-hidden rounded-lg border border-dashed border-border bg-muted/40">
              {coverUrl ? <img src={coverUrl} alt="Cover" className="h-full w-full object-cover" /> : <span className="text-sm text-muted-foreground">No cover yet</span>}
            </div>
            <input ref={fileRef} type="file" accept="image/*" className="sr-only" onChange={(e) => onPickCover(e.target.files?.[0])} />
            <Button type="button" variant="outline" className="mt-3 h-10 w-full" loading={uploading} onClick={() => fileRef.current?.click()}>
              <ImagePlus /> {coverUrl ? 'Change image' : 'Upload image'}
            </Button>
          </Card>
        </div>
      </form>

      {!isNew && series && <SellingCard key={series.id} collectionName="testSeries" product={series} />}

      {!isNew && (
        <Card className="mt-8">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-lg font-bold">Tests</h3>
              <p className="text-sm text-muted-foreground">Each test picks its questions from the question bank.</p>
            </div>
            <Button className="h-10 font-semibold" onClick={() => setDialog({})}>
              <Plus /> Add test
            </Button>
          </div>

          {!testsQuery.isLoading && tests.length === 0 && (
            <EmptyState title="No tests yet" text="Add a test, set its marking and time, then choose its questions." />
          )}

          <ul className="divide-y divide-border rounded-lg border border-border">
            {tests.map((t, i) => (
              <li key={t.id} className="flex flex-wrap items-center gap-3 p-3 sm:p-4">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-secondary font-bold text-primary">{i + 1}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{t.title}</p>
                  <p className="text-xs text-muted-foreground">
                    {t.questionCount} questions · {t.durationMin} min · +{t.marksCorrect}/−{t.marksWrong} · {t.attemptsAllowed} attempt{t.attemptsAllowed === 1 ? '' : 's'}
                    {fmt(t.availableFrom) ? ` · opens ${fmt(t.availableFrom)}` : ''}
                    {fmt(t.availableUntil) ? ` · closes ${fmt(t.availableUntil)}` : ''}
                  </p>
                </div>
                {t.isFreePreview && <Badge variant="success">Free test</Badge>}
                <div className="flex">
                  <Button variant="ghost" className="size-9 p-0" aria-label="Move up" disabled={i === 0} onClick={() => move.mutate({ a: t, b: tests[i - 1] })}>
                    <ChevronUp />
                  </Button>
                  <Button variant="ghost" className="size-9 p-0" aria-label="Move down" disabled={i === tests.length - 1} onClick={() => move.mutate({ a: t, b: tests[i + 1] })}>
                    <ChevronDown />
                  </Button>
                  <Button variant="ghost" className="size-9 p-0" aria-label="Edit test" onClick={() => setDialog({ test: t })}>
                    <Pencil />
                  </Button>
                  <Button variant="ghost" className="size-9 p-0 text-destructive" aria-label="Delete test" onClick={() => setToDelete(t)}>
                    <Trash2 />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <TestDialog
        seriesId={seriesId}
        open={!!dialog}
        test={dialog?.test}
        nextOrder={Math.max(0, ...tests.map((t) => t.order)) + 1}
        onOpenChange={(o) => !o && setDialog(null)}
        onSaved={() => {
          setDialog(null);
          refresh();
        }}
      />

      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete “{toDelete?.title}”?</AlertDialogTitle>
            <AlertDialogDescription>Its question list is removed. The questions stay in your bank. Past attempts are kept.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (toDelete) remove.mutate(toDelete.id);
                setToDelete(null);
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
