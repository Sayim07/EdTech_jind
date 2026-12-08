import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { Button, Skeleton } from 'cim-atoms';
import { pdfBytes as fileBytes } from '@/lib/courses';
import { getStorage } from '@/backend/storage';

/* eslint-disable @typescript-eslint/no-explicit-any */

/** A one-hour link to a private course file. */
function useFileUrl(path: string) {
  return useQuery({
    queryKey: ['file-url', path],
    staleTime: 45 * 60_000,
    queryFn: async () => {
      const { storage, ref, getDownloadURL } = await getStorage();
      return getDownloadURL(ref(storage, path));
    },
  });
}

function Problem() {
  return (
    <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
      This file could not be opened. Reload the page, or tell your teacher.
    </p>
  );
}

export function AudioLesson({ path, startAt, onProgress, onEnded }: { path: string; startAt: number; onProgress: (seconds: number) => void; onEnded: () => void }) {
  const url = useFileUrl(path);
  const saved = useRef(startAt);
  if (url.isError) return <Problem />;
  if (!url.data) return <Skeleton className="h-24 w-full" />;
  return (
    <div className="rounded-xl bg-primary p-5 sm:p-8">
      <audio
        className="w-full"
        controls
        controlsList="nodownload"
        onContextMenu={(e) => e.preventDefault()}
        preload="metadata"
        src={url.data}
        onLoadedMetadata={(e) => {
          if (startAt > 0 && startAt < e.currentTarget.duration - 5) e.currentTarget.currentTime = startAt;
        }}
        onTimeUpdate={(e) => {
          const at = e.currentTarget.currentTime;
          if (Math.abs(at - saved.current) >= 15) {
            saved.current = at;
            onProgress(at);
          }
        }}
        onEnded={onEnded}
      />
    </div>
  );
}

export function ImageLesson({ path, title, watermark }: { path: string; title: string; watermark: string }) {
  const url = useFileUrl(path);
  const [zoom, setZoom] = useState(false);
  if (url.isError) return <Problem />;
  if (!url.data) return <Skeleton className="aspect-[4/3] w-full" />;
  return (
    <figure className="overflow-hidden rounded-xl border border-border bg-card" onContextMenu={(e) => e.preventDefault()}>
      <div className="max-h-[75dvh] overflow-auto">
        <button type="button" onClick={() => setZoom(!zoom)} aria-label={zoom ? 'Fit to screen' : 'Zoom in'} className="relative block w-full" style={{ width: zoom ? '220%' : '100%' }}>
          <img src={url.data} alt={title} draggable={false} className="block w-full select-none" />
          <span aria-hidden="true" className="pointer-events-none absolute bottom-2 right-3 rounded bg-black/40 px-2 text-xs text-white/80">
            {watermark}
          </span>
        </button>
      </div>
      <figcaption className="border-t border-border px-4 py-2 text-xs text-muted-foreground">Tap the picture to zoom.</figcaption>
    </figure>
  );
}

/** PowerPoint slides, one at a time, with no download button. */
export function SlidesLesson({ path, watermark }: { path: string; watermark: string }) {
  const box = useRef<HTMLDivElement>(null);
  const viewer = useRef<any>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [slide, setSlide] = useState({ index: 0, count: 0 });

  useEffect(() => {
    let cancelled = false;
    const el = box.current;
    if (!el) return;
    (async () => {
      const [{ init }, bytes] = await Promise.all([import('pptx-preview'), fileBytes(path)]);
      if (cancelled) return;
      const width = el.clientWidth;
      const next = init(el, { width, height: Math.round((width * 9) / 16), mode: 'slide' } as any) as any;
      await next.preview(bytes);
      if (cancelled) return next.destroy?.();
      viewer.current = next;
      // A getter in some versions of the library, a method in others
      setSlide({ index: 0, count: Number(typeof next.slideCount === 'function' ? next.slideCount() : next.slideCount) || 0 });
      setState('ready');
    })().catch((e) => {
      console.error(e);
      if (!cancelled) setState('error');
    });
    return () => {
      cancelled = true;
      viewer.current?.destroy?.();
      viewer.current = null;
      el.innerHTML = '';
    };
  }, [path]);

  const go = (step: 1 | -1) => {
    const index = Math.min(Math.max(slide.index + step, 0), slide.count - 1);
    if (index === slide.index) return;
    if (step === 1) viewer.current?.renderNextSlide();
    else viewer.current?.renderPreSlide();
    setSlide((s) => ({ ...s, index }));
  };

  return (
    <div>
      {state === 'error' && <Problem />}
      {state === 'loading' && <Skeleton className="aspect-video w-full" />}
      <div className={state === 'ready' ? 'relative' : 'h-0 overflow-hidden'}>
        <div ref={box} className="slides w-full select-none overflow-hidden rounded-xl bg-black" />
        <span aria-hidden="true" className="pointer-events-none absolute right-3 top-2 rounded bg-black/40 px-2 text-xs text-white/80">
          {watermark}
        </span>
      </div>
      {state === 'ready' && (
        <div className="mt-3 flex items-center justify-center gap-3">
          <Button variant="outline" className="h-11 w-11" aria-label="Previous slide" disabled={slide.index === 0} onClick={() => go(-1)}>
            <ChevronLeft />
          </Button>
          <span className="min-w-20 text-center text-sm font-medium tabular-nums">
            {slide.index + 1} / {slide.count}
          </span>
          <Button variant="outline" className="h-11 w-11" aria-label="Next slide" disabled={slide.index >= slide.count - 1} onClick={() => go(1)}>
            <ChevronRight />
          </Button>
        </div>
      )}
    </div>
  );
}
