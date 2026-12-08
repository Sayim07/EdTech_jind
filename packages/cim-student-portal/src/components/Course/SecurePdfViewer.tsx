import { useEffect, useMemo, useRef, useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import { Button, Skeleton } from 'cim-atoms';
import { pdfBytes } from '@/lib/courses';

/* eslint-disable @typescript-eslint/no-explicit-any */

/** Repeating diagonal text (the student's email) drawn over every page. */
function watermarkImage(text: string) {
  const safe = text.replace(/[<>&"']/g, '');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="360" height="220"><text x="50%" y="50%" text-anchor="middle" transform="rotate(-28 180 110)" font-family="sans-serif" font-size="18" font-weight="600" fill="rgba(80,80,100,0.22)">${safe}</text></svg>`;
  return `url("data:image/svg+xml;utf8,${encodeURIComponent(svg)}")`;
}

function PageCanvas({
  pdf,
  pageNumber,
  width,
  watermark,
}: {
  pdf: any;
  pageNumber: number;
  width: number;
  watermark: string;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [ratio, setRatio] = useState(1.414);
  const [visible, setVisible] = useState(pageNumber <= 2);
  const wm = useMemo(() => watermarkImage(watermark), [watermark]);

  useEffect(() => {
    if (visible || !wrapRef.current) return;
    const io = new IntersectionObserver(
      (entries) => entries.some((e) => e.isIntersecting) && setVisible(true),
      { rootMargin: '600px' },
    );
    io.observe(wrapRef.current);
    return () => io.disconnect();
  }, [visible]);

  useEffect(() => {
    if (!visible || !canvasRef.current) return;
    let cancelled = false;
    let task: any;

    (async () => {
      const page = await pdf.getPage(pageNumber);
      const base = page.getViewport({ scale: 1 });
      const scale = width / base.width;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const viewport = page.getViewport({ scale: scale * dpr });
      const canvas = canvasRef.current;
      if (!canvas || cancelled) return;

      canvas.width = viewport.width;
      canvas.height = viewport.height;
      setRatio(base.height / base.width);

      task = page.render({ canvas, canvasContext: canvas.getContext('2d')!, viewport });
      await task.promise.catch(() => {});
    })();

    return () => {
      cancelled = true;
      task?.cancel?.();
    };
  }, [visible, pdf, pageNumber, width]);

  return (
    <div
      ref={wrapRef}
      className="relative mx-auto mb-4 overflow-hidden rounded-md border border-border bg-white shadow-sm"
      style={{ width, height: width * ratio }}
    >
      {visible ? (
        <canvas ref={canvasRef} className="block h-full w-full" />
      ) : (
        <Skeleton className="h-full w-full rounded-none" />
      )}
      <div className="pointer-events-none absolute inset-0" style={{ backgroundImage: wm }} aria-hidden="true" />
    </div>
  );
}

interface Props {
  path: string;
  watermark: string;
}

/**
 * Reads a lesson PDF inside the page: no download button, right-click, copy, drag and print are blocked,
 * every page carries the student's email, and the pages blur when the tab loses focus.
 * This deters casual copying. Nothing in a browser can fully stop screenshots or a phone camera.
 */
export default function SecurePdfViewer({ path, watermark }: Props) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [pdf, setPdf] = useState<any>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [boxWidth, setBoxWidth] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [blurred, setBlurred] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let doc: any;
    setStatus('loading');
    setPdf(null);

    (async () => {
      try {
        const [pdfjs, worker, bytes] = await Promise.all([
          // legacy build: the modern one needs browsers newer than many phones have
          import('pdfjs-dist/legacy/build/pdf.mjs'),
          import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'),
          pdfBytes(path),
        ]);
        pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
        doc = await pdfjs.getDocument({ data: new Uint8Array(bytes) }).promise;
        if (cancelled) return;
        setPdf(doc);
        setStatus('ready');
      } catch (e) {
        console.error(e);
        if (!cancelled) setStatus('error');
      }
    })();

    return () => {
      cancelled = true;
      doc?.destroy?.();
    };
  }, [path]);

  // Fit pages to the available width
  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setBoxWidth(el.clientWidth));
    ro.observe(el);
    setBoxWidth(el.clientWidth);
    return () => ro.disconnect();
  }, []);

  // Deterrents: blur when the tab loses focus, block save / print / copy shortcuts
  useEffect(() => {
    const hide = () => setBlurred(true);
    const show = () => setBlurred(false);
    const onVisibility = () => (document.hidden ? hide() : show());
    const onKey = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      if (mod && ['s', 'p', 'c', 'u', 'a'].includes(e.key.toLowerCase())) e.preventDefault();
      if (e.key === 'PrintScreen') {
        e.preventDefault();
        hide();
        window.setTimeout(show, 1500);
      }
    };

    window.addEventListener('blur', hide);
    window.addEventListener('focus', show);
    document.addEventListener('visibilitychange', onVisibility);
    document.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('blur', hide);
      window.removeEventListener('focus', show);
      document.removeEventListener('visibilitychange', onVisibility);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  const width = Math.max(240, Math.round(boxWidth * zoom));
  const pages = pdf ? Array.from({ length: pdf.numPages as number }, (_, i) => i + 1) : [];

  return (
    <div className="secure-pdf" onContextMenu={(e) => e.preventDefault()} onDragStart={(e) => e.preventDefault()} onCopy={(e) => e.preventDefault()}>
      <div className="mb-3 flex items-center justify-between gap-2 text-sm text-muted-foreground">
        <span>{pdf ? `${pdf.numPages} pages` : 'PDF'}. View only: downloading is turned off.</span>
        <div className="flex items-center gap-1">
          <Button variant="outline" className="size-9 p-0" aria-label="Zoom out" disabled={zoom <= 0.75} onClick={() => setZoom((z) => Math.max(0.75, +(z - 0.25).toFixed(2)))}>
            <Minus />
          </Button>
          <span className="w-12 text-center tabular-nums">{Math.round(zoom * 100)}%</span>
          <Button variant="outline" className="size-9 p-0" aria-label="Zoom in" disabled={zoom >= 2} onClick={() => setZoom((z) => Math.min(2, +(z + 0.25).toFixed(2)))}>
            <Plus />
          </Button>
        </div>
      </div>

      <div ref={boxRef} className="relative select-none overflow-x-auto" style={{ WebkitUserSelect: 'none' }}>
        {status === 'loading' && <Skeleton className="mx-auto h-[28rem] w-full max-w-2xl" />}
        {status === 'error' && (
          <p role="alert" className="py-10 text-center text-sm text-destructive">
            Could not open this PDF. Check that you are enrolled in the course and try again.
          </p>
        )}

        <div className={blurred ? 'blur-xl transition-[filter]' : 'transition-[filter]'}>
          {status === 'ready' &&
            pages.map((n) => <PageCanvas key={`${path}-${n}`} pdf={pdf} pageNumber={n} width={width} watermark={watermark} />)}
        </div>

        {blurred && status === 'ready' && (
          <div className="absolute inset-0 flex items-start justify-center pt-24">
            <p className="rounded-md bg-card px-4 py-2 text-sm font-medium shadow">Click here to continue reading</p>
          </div>
        )}
      </div>
    </div>
  );
}
