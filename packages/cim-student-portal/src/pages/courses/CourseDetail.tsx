import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { BookOpen, ClipboardList, FileText, Languages, PlayCircle, User, Headphones, Image as ImageIcon, Presentation } from 'lucide-react';
import { toast } from 'sonner';
import { Badge, Button, CimLoader, Skeleton, telLink } from 'cim-atoms';
import { useHomeContent } from '@/hooks/useHomeContent';
import { useAuthStore } from '@/store/auth';
import { useCourse, useEnrollFree, useEnrollment, useOutline } from '@/hooks/courses';
import CurriculumList from '@/components/Course/CurriculumList';
import Reviews from '@/components/Shop/Reviews';
import { useState } from 'react';

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;

export default function CourseDetail() {
  const { phone } = useHomeContent();
  const { courseId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const user = useAuthStore((s) => s.user);

  const { data: course, isLoading } = useCourse(courseId);
  const outline = useOutline(courseId);
  const enrollment = useEnrollment(courseId);
  const enroll = useEnrollFree(course ?? undefined);
  const [now] = useState(() => Date.now());

  if (isLoading) return <CimLoader fullPage />;

  if (!course) {
    return (
      <div className="py-20 text-center">
        <h1 className="text-xl font-bold">Course not found</h1>
        <p className="mt-1 text-muted-foreground">It may have been removed or is not open yet.</p>
        <Button asChild className="mt-5 h-11 px-6">
          <Link to="/courses">Browse courses</Link>
        </Button>
      </div>
    );
  }

  const enrolled = !!enrollment.data;
  const early = course.earlyPrice != null && (course.earlyUntil ?? 0) > now;
  const price = early ? course.earlyPrice! : course.price;
  const free = course.price === 0 && !course.validityDays;
  const off = course.mrp > price && course.mrp > 0 ? Math.round(((course.mrp - price) / course.mrp) * 100) : 0;
  const counts = course.typeCounts;

  const join = async () => {
    if (!user) {
      navigate('/student/login', { state: { from: location.pathname } });
      return;
    }
    try {
      await enroll.mutateAsync();
      toast.success('You have joined the course');
      navigate(`/student/learn/${course.id}`);
    } catch {
      toast.error('Could not join the course. Please try again.');
    }
  };

  const action = enrolled ? (
    <Button asChild className="h-12 w-full text-base font-semibold">
      <Link to={`/student/learn/${course.id}`}>Continue learning</Link>
    </Button>
  ) : free ? (
    <Button className="h-12 w-full text-base font-semibold" loading={enroll.isPending} onClick={join}>
      {user ? 'Join for free' : 'Log in to join for free'}
    </Button>
  ) : (
    <>
      <Button asChild className="h-12 w-full text-base font-semibold">
        <Link to={`/student/checkout/course/${course.id}`}>{price > 0 ? 'Buy now' : 'Join for free'}</Link>
      </Button>
      <p className="mt-2 text-xs text-muted-foreground">
        You can also join at our centre. Call <a className="font-medium underline" href={telLink(phone)}>{phone}</a>.
      </p>
    </>
  );

  return (
    <div className="py-6 sm:py-8">
      <nav aria-label="Breadcrumb" className="mb-4 text-sm text-muted-foreground">
        <Link to="/courses" className="hover:text-primary">
          Courses
        </Link>{' '}
        / <span className="text-foreground">{course.title}</span>
      </nav>

      <div className="grid gap-8 lg:grid-cols-[1fr_22rem] lg:items-start">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline">{course.category}</Badge>
            <Badge variant="secondary">{course.level}</Badge>
          </div>
          <h1 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">{course.title}</h1>
          {course.subtitle && <p className="mt-2 text-lg text-muted-foreground">{course.subtitle}</p>}

          <ul className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground">
            <li className="flex items-center gap-1.5">
              <User className="h-4 w-4" /> {course.instructor}
            </li>
            <li className="flex items-center gap-1.5">
              <Languages className="h-4 w-4" /> {course.language}
            </li>
            <li className="flex items-center gap-1.5">
              <BookOpen className="h-4 w-4" /> {plural(course.lessonCount ?? 0, 'lesson')}
            </li>
          </ul>

          <section className="mt-8" aria-labelledby="about-course">
            <h2 id="about-course" className="text-xl font-bold">About this course</h2>
            <p className="mt-2 whitespace-pre-wrap leading-relaxed text-muted-foreground">{course.description}</p>
          </section>

          <Reviews kind="course" refId={course.id} owned={enrolled} />

          <section className="mt-8" aria-labelledby="curriculum">
            <h2 id="curriculum" className="mb-3 text-xl font-bold">Curriculum</h2>
            {outline.isLoading && <Skeleton className="h-40 w-full" />}
            {outline.data && outline.data.sections.length === 0 && (
              <p className="text-sm text-muted-foreground">Lessons are being added.</p>
            )}
            {outline.data && (
              <CurriculumList
                courseId={course.id}
                sections={outline.data.sections}
                lessons={outline.data.lessons}
                canOpen={(l) => enrolled || l.isFreePreview}
                previewMode={!enrolled}
              />
            )}
          </section>
        </div>

        <aside className="rounded-lg border border-border bg-card p-5 lg:sticky lg:top-24">
          {course.coverUrl && <img src={course.coverUrl} alt="" className="mb-4 aspect-video w-full rounded-md object-cover" />}

          {!enrolled && (
            <div className="mb-4">
              {free ? (
                <p className="text-3xl font-extrabold text-success">Free</p>
              ) : (
                <p className="text-3xl font-extrabold">
                  {inr(price)}{' '}
                  {course.mrp > price && (
                    <span className="text-base font-normal text-muted-foreground line-through">{inr(course.mrp)}</span>
                  )}
                </p>
              )}
              {off > 0 && <p className="text-sm font-semibold text-success">{off}% off</p>}
              {early && <p className="text-sm text-muted-foreground">Early-bird price until {new Date(course.earlyUntil!).toLocaleDateString('en-IN')}</p>}
              {course.validityDays ? <p className="text-sm text-muted-foreground">Access for {course.validityDays} days</p> : null}
            </div>
          )}
          {enrolled && <p className="mb-4 font-semibold text-success">You are enrolled</p>}

          {action}

          <ul className="mt-5 space-y-2.5 border-t border-border pt-4 text-sm empty:hidden">
            {(
              [
                ['video', PlayCircle, 'video lecture'],
                ['audio', Headphones, 'audio lecture'],
                ['slides', Presentation, 'slide deck'],
                ['image', ImageIcon, 'infographic'],
                ['pdf', FileText, 'PDF note'],
                ['assignment', ClipboardList, 'assignment'],
              ] as const
            )
              .filter(([type]) => counts?.[type])
              .map(([type, Icon, label]) => (
                <li key={type} className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4 text-primary" /> {plural(counts![type] ?? 0, label)}
                </li>
              ))}
          </ul>
        </aside>
      </div>
    </div>
  );
}
