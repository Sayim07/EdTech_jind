import Mission from '../../assets/mission.webp';
import { Check } from 'lucide-react';

const points = [
  'To emerge as a premier coaching institute for budding Engineers and Doctors with a dream to build a better tomorrow.',
  'To provide an inspiring and conducive learning environment enabled by modern pedagogy and technology.',
  'To foster curiosity, analytical thinking, and self-confidence to excel in competitive exams.',
  'To inculcate moral and ethical values to achieve the highest level of success both as individuals and as members of society.',
];

export default function AboutSection() {
  return (
    <section className="py-8 sm:py-12" id="about" aria-labelledby="about-heading">
      <div className="rounded-lg border border-border bg-card p-5 sm:p-8 grid md:grid-cols-12 gap-6 md:gap-10 items-center">
        <div className="md:col-span-5 flex justify-center">
          <img
            src={Mission}
            alt="Illustration of ideas, learning and growth"
            className="w-full max-w-xs md:max-w-sm object-contain dark:invert dark:opacity-90"
            loading="lazy"
          />
        </div>

        <div className="md:col-span-7">
          <p className="text-sm font-semibold text-gold-foreground dark:text-gold uppercase tracking-wide mb-2">
            Vision and mission
          </p>
          <h2 id="about-heading" className="text-2xl sm:text-3xl font-bold tracking-tight mb-5">
            About Central Institute of Management
          </h2>
          <ul className="space-y-3">
            {points.map((point) => (
              <li key={point} className="flex items-start gap-3">
                <Check className="w-5 h-5 mt-0.5 shrink-0 text-success" />
                <span className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                  {point}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
