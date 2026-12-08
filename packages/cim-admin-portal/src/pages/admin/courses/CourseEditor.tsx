import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ImagePlus } from 'lucide-react';
import { toast } from 'sonner';
import { Button, CimLoader, Input, Textarea, COURSE_CATEGORIES, COURSE_LEVELS } from 'cim-atoms';
import { getCourse, saveCourse, uploadCover } from '@/lib/lms';
import { Card, Field, NativeSelect, PageHeader } from '@/components/ui/kit';
import CurriculumBuilder from './CurriculumBuilder';
import SellingCard from '../school/SellingCard';
import { panelPath } from '@/lib/panel';
import CertificatesWaiting from './CertificatesWaiting';

const schema = z.object({
  title: z.string().trim().min(3, 'Give the course a title'),
  subtitle: z.string().trim().optional(),
  description: z.string().trim().min(10, 'Describe the course in a sentence or two'),
  category: z.string().min(1),
  level: z.string().min(1),
  language: z.string().trim().min(1, 'Enter a language'),
  instructor: z.string().trim().min(2, 'Who teaches this course?'),
  price: z.number({ error: 'Enter a price (0 for free)' }).min(0),
  mrp: z.number({ error: 'Enter a list price (0 to hide it)' }).min(0),
  status: z.enum(['draft', 'published']),
  certificateMode: z.enum(['auto', 'manual']),
  upgradeCredit: z.enum(['yes', 'no']),
});
type Values = z.infer<typeof schema>;

const DEFAULTS: Values = {
  title: '',
  subtitle: '',
  description: '',
  category: 'Management',
  level: 'Class 11',
  language: 'English',
  instructor: '',
  price: 0,
  mrp: 0,
  status: 'draft',
  certificateMode: 'manual',
  upgradeCredit: 'no',
};

export default function CourseEditor() {
  const { courseId = 'new' } = useParams();
  const isNew = courseId === 'new';
  const navigate = useNavigate();
  const qc = useQueryClient();

  const { data: course, isLoading } = useQuery({
    queryKey: ['admin', 'course', courseId],
    queryFn: () => getCourse(courseId),
    enabled: !isNew,
  });

  const [coverUrl, setCoverUrl] = useState<string | undefined>();
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: DEFAULTS });

  useEffect(() => {
    if (!course) return;
    reset({
      title: course.title,
      subtitle: course.subtitle ?? '',
      description: course.description,
      category: course.category,
      level: course.level,
      language: course.language,
      instructor: course.instructor,
      price: course.price,
      mrp: course.mrp,
      status: course.status,
      certificateMode: course.certificateMode ?? 'auto',
      upgradeCredit: course.upgradeCredit ? 'yes' : 'no',
    });
    setCoverUrl(course.coverUrl);
  }, [course, reset]);

  const onPickCover = async (file?: File) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.error('Choose an image file');
      return;
    }
    setUploading(true);
    try {
      setCoverUrl(await uploadCover(file));
      toast.success('Cover uploaded. Save the course to keep it.');
    } catch {
      toast.error('Could not upload the cover image');
    } finally {
      setUploading(false);
    }
  };

  const onSubmit = async (values: Values) => {
    try {
      const id = await saveCourse({
        ...values,
        upgradeCredit: values.upgradeCredit === 'yes',
        subtitle: values.subtitle || undefined,
        coverUrl,
        id: isNew ? undefined : courseId,
      });
      toast.success(isNew ? 'Course created. Now add lessons.' : 'Course saved');
      qc.invalidateQueries({ queryKey: ['admin'] });
      if (isNew) navigate(`${panelPath()}/courses/${id}`, { replace: true });
    } catch {
      toast.error('Could not save the course');
    }
  };

  if (!isNew && isLoading) return <CimLoader />;
  if (!isNew && !isLoading && !course) {
    return (
      <div className="py-16 text-center">
        <p className="font-semibold">Course not found</p>
        <Button asChild className="mt-4">
          <Link to={panelPath('/courses')}>Back to courses</Link>
        </Button>
      </div>
    );
  }

  return (
    <div>
      <Link to={panelPath('/courses')} className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-primary">
        <ArrowLeft className="h-4 w-4" /> All courses
      </Link>

      <PageHeader
        title={isNew ? 'Create course' : course?.title || 'Edit course'}
        subtitle={isNew ? 'Start with the basics. You add lessons after saving.' : 'Course details and curriculum'}
        actions={
          <Button
            className="h-11 px-6 font-semibold"
            loading={isSubmitting}
            disabled={!isNew && !isDirty && coverUrl === course?.coverUrl}
            onClick={handleSubmit(onSubmit)}
          >
            {isNew ? 'Create course' : 'Save changes'}
          </Button>
        }
      />

      <form onSubmit={handleSubmit(onSubmit)} className="grid gap-6 lg:grid-cols-3" noValidate>
        <Card className="space-y-4 lg:col-span-2">
          <h3 className="text-lg font-bold">Details</h3>

          <Field label="Title" htmlFor="title" error={errors.title?.message}>
            <Input id="title" className="h-11" {...register('title')} />
          </Field>
          <Field label="Subtitle" htmlFor="subtitle" hint="One line shown under the title (optional)">
            <Input id="subtitle" className="h-11" {...register('subtitle')} />
          </Field>
          <Field label="Description" htmlFor="description" error={errors.description?.message}>
            <Textarea id="description" rows={5} {...register('description')} />
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Category" htmlFor="category">
              <NativeSelect id="category" {...register('category')}>
                {COURSE_CATEGORIES.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </NativeSelect>
            </Field>
            <Field label="Level" htmlFor="level">
              <NativeSelect id="level" {...register('level')}>
                {COURSE_LEVELS.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </NativeSelect>
            </Field>
            <Field label="Language" htmlFor="language" error={errors.language?.message}>
              <Input id="language" className="h-11" {...register('language')} />
            </Field>
            <Field label="Instructor" htmlFor="instructor" error={errors.instructor?.message}>
              <Input id="instructor" className="h-11" {...register('instructor')} />
            </Field>
          </div>
        </Card>

        <div className="space-y-6">
          <Card className="space-y-4">
            <h3 className="text-lg font-bold">Publishing</h3>
            <Field label="Status" htmlFor="status" hint="Only live courses are visible to students.">
              <NativeSelect id="status" {...register('status')}>
                <option value="draft">Draft (hidden)</option>
                <option value="published">Live (visible)</option>
              </NativeSelect>
            </Field>
            <Field label="Certificates" htmlFor="certificateMode" hint="One for each module and one for the whole course.">
              <NativeSelect id="certificateMode" {...register('certificateMode')}>
                <option value="manual">I issue them myself</option>
                <option value="auto">Issued automatically when the work is done</option>
              </NativeSelect>
            </Field>
            <Field label="Upgrading from modules" htmlFor="upgradeCredit" hint="For a student who bought modules and then takes the full course.">
              <NativeSelect id="upgradeCredit" {...register('upgradeCredit')}>
                <option value="no">They pay the full course price</option>
                <option value="yes">Take off what they already paid</option>
              </NativeSelect>
            </Field>
            <Field label="Price (₹)" htmlFor="price" hint="0 makes the course free to join." error={errors.price?.message}>
              <Input id="price" type="number" min={0} step={1} className="h-11" {...register('price', { valueAsNumber: true })} />
            </Field>
            <Field label="List price (₹)" htmlFor="mrp" hint="Shown struck through. 0 hides it." error={errors.mrp?.message}>
              <Input id="mrp" type="number" min={0} step={1} className="h-11" {...register('mrp', { valueAsNumber: true })} />
            </Field>
            <p className="rounded-md bg-muted/60 p-3 text-xs text-muted-foreground">
              Paid enrolment needs the payment gateway, which is not connected yet. Until then students can join free
              courses, and you can enrol students in paid courses by hand from the Students page.
            </p>
          </Card>

          <Card>
            <h3 className="mb-3 text-lg font-bold">Cover image</h3>
            <div className="flex aspect-video items-center justify-center overflow-hidden rounded-lg border border-dashed border-border bg-muted/40">
              {coverUrl ? (
                <img src={coverUrl} alt="Course cover" className="h-full w-full object-cover" />
              ) : (
                <span className="text-sm text-muted-foreground">No cover yet</span>
              )}
            </div>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="sr-only"
              onChange={(e) => onPickCover(e.target.files?.[0])}
            />
            <Button
              type="button"
              variant="outline"
              className="mt-3 h-10 w-full"
              loading={uploading}
              onClick={() => fileRef.current?.click()}
            >
              <ImagePlus /> {coverUrl ? 'Change image' : 'Upload image'}
            </Button>
          </Card>
        </div>
      </form>

      {!isNew && course && <SellingCard key={course.id} collectionName="courses" product={course} />}

      {!isNew && (
        <div className="mt-8">
          <CurriculumBuilder courseId={courseId} price={course?.price} />
          <CertificatesWaiting courseId={courseId} />
        </div>
      )}
    </div>
  );
}
