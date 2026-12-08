import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';

const unsplash = (id: string) =>
  `https://images.unsplash.com/photo-${id}?fm=jpg&q=75&w=1600&auto=format&fit=crop`;

const SLIDES = [
  { src: unsplash('1663335654781-5ff2b8e2ec6a'), title: 'Catching Fire', course: 'The Origin of Food & Human Evolution', text: 'How mastering fire reshaped our bodies, our brains and the way we eat.', alt: 'A fire burning inside a brick oven' },
  { src: unsplash('1717518213121-0fea9afe8311'), title: 'Power at the Roman Table', course: 'Ancient Civilizations & Their Food Traditions', text: 'Banquets, grain and empire: how food built and held Rome together.', alt: 'Ruins of a Roman city covered in vegetation' },
  { src: unsplash('1753866551936-998e5fcf6d5f'), title: 'The First Harvests', course: 'The Origin of Food & Human Evolution', text: 'Wild grasses became crops, and settled civilizations followed.', alt: 'A golden wheat field ready for harvest' },
  { src: unsplash('1771747886583-477a35c6a0c7'), title: 'Markets and Trade', course: 'Ancient Civilizations & Their Food Traditions', text: 'Spices, grain and dried goods that travelled the ancient world.', alt: 'A market stall with dried goods' },
  { src: unsplash('1717518215340-0d1184c493fa'), title: 'A Taste of Antiquity', course: 'Ancient Civilizations & Their Food Traditions', text: 'Cuisine and customs of the Mediterranean, from Greece to Rome.', alt: 'Ruins of an ancient Mediterranean city' },
];

const arrow =
  'flex h-9 w-9 items-center justify-center rounded-full bg-white text-[#002457] transition hover:bg-[#e3eeff] active:scale-95';

/** The course photographs beside the login and sign-up forms. */
export function CourseSlides() {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  // Moves on every 5s; starts the count again after a manual change, and waits while pointed at
  useEffect(() => {
    if (paused) return;
    const id = setInterval(() => setIndex((i) => (i + 1) % SLIDES.length), 5000);
    return () => clearInterval(id);
  }, [paused, index]);

  const go = (step: number) => setIndex((i) => (i + step + SLIDES.length) % SLIDES.length);
  const slide = SLIDES[index];

  return (
    <div
      className="relative h-full w-full overflow-hidden bg-[#002457]"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      {SLIDES.map((s, i) => (
        <img
          key={s.src}
          src={s.src}
          alt={i === index ? s.alt : ''}
          aria-hidden={i === index ? undefined : true}
          loading={i === 0 ? 'eager' : 'lazy'}
          className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-1000 ease-out ${i === index ? 'opacity-100' : 'opacity-0'}`}
        />
      ))}

      {/* Keeps the caption readable over any photo */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-3/4 bg-gradient-to-t from-black/80 via-black/40 to-transparent" />

      <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-4 p-4 text-white lg:p-10">
        <div className="min-w-0 max-w-xl">
          <p className="text-xl font-semibold lg:text-4xl lg:leading-[44px]">{slide.title}</p>
          <p className="mt-0.5 truncate text-xs font-semibold text-[#c4dbff] lg:text-base">{slide.course}</p>
          <p className="mt-2 hidden text-base text-white/90 lg:block">{slide.text}</p>
          <div className="mt-3 hidden items-center gap-1.5 sm:flex lg:mt-5">
            {SLIDES.map((s, i) => (
              <button
                key={s.src}
                type="button"
                aria-label={`Show slide ${i + 1}`}
                onClick={() => setIndex(i)}
                className={`h-1.5 rounded-full transition-all duration-300 ${i === index ? 'w-8 bg-white' : 'w-4 bg-white/50 hover:bg-white/80'}`}
              />
            ))}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <button type="button" aria-label="Previous slide" onClick={() => go(-1)} className={arrow}>
            <ArrowLeft className="h-4 w-4" />
          </button>
          <button type="button" aria-label="Next slide" onClick={() => go(1)} className={arrow}>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
