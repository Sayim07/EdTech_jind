import { Link } from 'react-router';
import { BookOpen, Languages } from 'lucide-react';
import { Badge } from 'cim-atoms';
import type { Course } from 'cim-atoms';

const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;

export function CourseCard({ course, progress }: { course: Course; progress?: number }) {
  const off = course.mrp > course.price && course.mrp > 0
    ? Math.round(((course.mrp - course.price) / course.mrp) * 100)
    : 0;

  return (
    <article className="group flex flex-col overflow-hidden rounded-lg border border-border bg-card transition-shadow hover:shadow-md">
      <Link to={`/courses/${course.id}`} className="block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <div className="relative aspect-[16/9] bg-primary text-primary-foreground">
          {course.coverUrl ? (
            <img src={course.coverUrl} alt="" loading="lazy" className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full flex-col justify-end p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-gold">{course.category}</p>
              <p className="mt-1 text-sm opacity-90">{course.level}</p>
            </div>
          )}
        </div>
      </Link>

      <div className="flex flex-1 flex-col p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-semibold text-gold-foreground dark:text-gold">{course.level}</span>
          <Badge variant="outline">{course.category}</Badge>
        </div>

        <h3 className="mt-2 font-bold leading-snug">
          <Link to={`/courses/${course.id}`} className="hover:text-primary">
            {course.title}
          </Link>
        </h3>
        {course.subtitle && <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{course.subtitle}</p>}

        <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
          <li className="flex items-center gap-1.5">
            <BookOpen className="h-4 w-4" /> {course.lessonCount ?? 0} lessons
          </li>
          <li className="flex items-center gap-1.5">
            <Languages className="h-4 w-4" /> {course.language}
          </li>
        </ul>

        <div className="mt-auto pt-4">
          {progress !== undefined ? (
            <div>
              <div className="mb-1 flex justify-between text-xs text-muted-foreground">
                <span>Progress</span>
                <span>{progress}%</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100} aria-label={`${course.title} progress`}>
                <div className="h-full rounded-full bg-primary" style={{ width: `${progress}%` }} />
              </div>
            </div>
          ) : (
            <div className="flex items-end justify-between gap-3">
              <div>
                {course.price > 0 ? (
                  <p className="text-xl font-extrabold">
                    {inr(course.price)}{' '}
                    {course.mrp > course.price && (
                      <span className="text-sm font-normal text-muted-foreground line-through">{inr(course.mrp)}</span>
                    )}
                  </p>
                ) : (
                  <p className="text-xl font-extrabold text-success">Free</p>
                )}
                {off > 0 && <p className="text-sm font-semibold text-success">{off}% off</p>}
              </div>
              <Link
                to={`/courses/${course.id}`}
                className="inline-flex h-10 items-center rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
              >
                View course
              </Link>
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
