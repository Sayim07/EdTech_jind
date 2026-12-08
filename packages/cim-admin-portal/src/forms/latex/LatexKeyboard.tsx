import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import katex from 'katex';
import { GripVertical, X } from 'lucide-react';
import { Button } from 'cim-atoms';
import { cn } from '@/lib/utils';
import {
  LATEX_CATEGORIES,
  LATEX_CATEGORY_LABELS,
  type LatexCategory,
  type LatexSymbol,
  getSymbolsByCategory,
} from './latexSymbols';
import {
  insertLatexIntoContent,
  restoreQuillCaret,
  type QuillLike,
  type QuillRange,
} from './insertLatexIntoQuill';

interface LatexKeyboardProps {
  open: boolean;
  onClose: () => void;
  value: string;
  getQuill: () => QuillLike | null;
  getFallbackRange: () => QuillRange | null;
  getRecentSelectionRange: () => QuillRange | null;
  onContentChange: (html: string) => void;
}

function renderGlyph(latex: string): string {
  try {
    return katex.renderToString(latex, {
      throwOnError: false,
      displayMode: false,
      strict: 'ignore',
      output: 'html',
    });
  } catch {
    return latex;
  }
}

export function LatexKeyboard({
  open,
  onClose,
  value,
  getQuill,
  getFallbackRange,
  getRecentSelectionRange,
  onContentChange,
}: LatexKeyboardProps) {
  const [category, setCategory] = useState<LatexCategory>('delimiters');
  const [position, setPosition] = useState({ x: 24, y: 120 });
  const dragOffset = useRef({ x: 0, y: 0 });
  const dragging = useRef(false);
  const panelRef = useRef<HTMLDivElement>(null);
  /** Selection captured on key mousedown, before any focus change. */
  const snappedRangeRef = useRef<QuillRange | null>(null);

  useEffect(() => {
    if (!open) return;
    const margin = 24;
    const width = panelRef.current?.offsetWidth ?? 360;
    setPosition({
      x: Math.max(margin, window.innerWidth - width - margin),
      y: Math.max(margin, 96),
    });
  }, [open]);

  if (!open) return null;

  const symbols = getSymbolsByCategory(category);

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    dragging.current = true;
    dragOffset.current = {
      x: e.clientX - position.x,
      y: e.clientY - position.y,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragging.current) return;
    setPosition({
      x: e.clientX - dragOffset.current.x,
      y: e.clientY - dragOffset.current.y,
    });
  };

  const onPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    dragging.current = false;
    e.currentTarget.releasePointerCapture(e.pointerId);
  };

  const snapshotSelection = () => {
    const quill = getQuill();
    const live = quill?.getSelection(false) ?? null;
    snappedRangeRef.current = live ?? getFallbackRange();
  };

  const handleInsert = (symbol: LatexSymbol) => {
    const quill = getQuill();
    const { html, caretIndex } = insertLatexIntoContent({
      html: value,
      symbol,
      quill,
      liveRange: quill?.getSelection(false) ?? null,
      snappedRange: snappedRangeRef.current,
      fallbackRange: getFallbackRange(),
      recentSelectionRange: getRecentSelectionRange(),
    });
    onContentChange(html);
    // Restore caret on next frame after ReactQuill applies controlled value
    requestAnimationFrame(() => restoreQuillCaret(getQuill(), caretIndex));
  };

  return (
    <div
      ref={panelRef}
      role="dialog"
      aria-label="LaTeX symbol keyboard"
      className="fixed z-50 w-[min(100vw-2rem,22rem)] rounded-md border bg-card shadow-lg"
      style={{ left: position.x, top: position.y }}
    >
      <div
        className="flex cursor-grab items-center justify-between gap-2 border-b bg-muted/50 px-2 py-1.5 active:cursor-grabbing"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
      >
        <div className="flex items-center gap-1 text-xs font-medium text-foreground">
          <GripVertical className="size-4 text-muted-foreground" />
          LaTeX keyboard
        </div>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-7 px-2"
          onClick={onClose}
          aria-label="Close LaTeX keyboard"
        >
          <X className="size-4" />
        </Button>
      </div>

      <div className="flex flex-wrap gap-1 border-b p-2">
        {LATEX_CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategory(cat)}
            className={cn(
              'rounded-sm px-2 py-1 text-xs',
              category === cat
                ? 'bg-slate-800 text-white'
                : 'bg-muted text-foreground hover:bg-accent',
            )}
          >
            {LATEX_CATEGORY_LABELS[cat]}
          </button>
        ))}
      </div>

      <div className="grid max-h-64 grid-cols-4 gap-1 overflow-y-auto p-2">
        {symbols.map((symbol) => (
          <SymbolKey
            key={symbol.id}
            symbol={symbol}
            onSnapshot={snapshotSelection}
            onInsert={handleInsert}
          />
        ))}
      </div>

      <p className="border-t px-2 py-1.5 text-[10px] text-muted-foreground">
        Highlight text, then press {'\\( \\)'} or {'\\[ \\]'} to wrap it. With
        no highlight, empty delimiters are inserted at the caret.
      </p>
    </div>
  );
}

function SymbolKey({
  symbol,
  onSnapshot,
  onInsert,
}: {
  symbol: LatexSymbol;
  onSnapshot: () => void;
  onInsert: (symbol: LatexSymbol) => void;
}) {
  const title =
    symbol.category === 'delimiters'
      ? symbol.wrap === 'inline'
        ? 'Wrap selection (or insert) \\( ... \\)'
        : 'Wrap selection (or insert) \\[ ... \\]'
      : symbol.latex || symbol.label;

  return (
    <button
      type="button"
      title={title}
      onMouseDown={(e) => {
        e.preventDefault();
        onSnapshot();
      }}
      onClick={() => onInsert(symbol)}
      className="flex min-h-10 items-center justify-center rounded-sm border bg-card px-1 py-1 text-xs hover:bg-muted"
    >
      {symbol.category === 'delimiters' ? (
        <span className="font-mono text-[10px] text-foreground">
          {symbol.wrap === 'inline' ? '\\( \\)' : '\\[ \\]'}
        </span>
      ) : (
        <span
          className="[&_.katex]:text-sm"
          dangerouslySetInnerHTML={{ __html: renderGlyph(symbol.label) }}
        />
      )}
    </button>
  );
}
