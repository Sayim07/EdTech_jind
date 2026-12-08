import { useRef, useState } from 'react';
import ReactQuill from 'react-quill-new';
import { Label, Button } from 'cim-atoms';
import { X } from 'lucide-react';
import { replaceLatexWithEquations } from '@/helpers/regexHelpers';
import { cn } from '@/lib/utils';
import { LatexKeyboard } from './latex/LatexKeyboard';
import type { QuillLike, QuillRange } from './latex/insertLatexIntoQuill';

import 'react-quill-new/dist/quill.bubble.css';

type EditorMode = 'edit' | 'preview' | 'split';

interface RichTextEditorProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  onRemove?: () => void;
}

const RECENT_SELECTION_MS = 5000;

export function RichTextEditor({
  value,
  onChange,
  label,
  error,
}: RichTextEditorProps) {
  return (
    <RichTextField
      label={label}
      value={value}
      onChange={onChange}
      error={error}
    />
  );
}

export function RichTextOption({
  value,
  onChange,
  label,
  error,
  onRemove,
}: RichTextEditorProps) {
  return (
    <RichTextField
      label={label}
      value={value}
      onChange={onChange}
      error={error}
      onRemove={onRemove}
    />
  );
}

function RichTextField({
  value,
  onChange,
  label,
  error,
  onRemove,
}: RichTextEditorProps) {
  const [mode, setMode] = useState<EditorMode>('edit');
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const quillRef = useRef<ReactQuill | null>(null);
  const lastRangeRef = useRef<QuillRange | null>(null);
  const recentSelectionRef = useRef<{ range: QuillRange; at: number } | null>(
    null,
  );

  const getQuill = (): QuillLike | null => {
    const editor = quillRef.current?.getEditor?.();
    return (editor as QuillLike | undefined) ?? null;
  };

  const showEditor = mode === 'edit' || mode === 'split';
  const showPreview = mode === 'preview' || mode === 'split';

  const setModeSafe = (next: EditorMode) => {
    if (keyboardOpen && next === 'preview') {
      setMode('split');
      return;
    }
    setMode(next);
  };

  return (
    <div className="my-2">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <Label>{label}</Label>

        <div className="flex flex-wrap items-center justify-end gap-2">
          <ModeToggle mode={mode} onChange={setModeSafe} />

          <Button
            type="button"
            size="sm"
            variant={keyboardOpen ? 'default' : 'outline'}
            className="h-8"
            onClick={() => {
              setKeyboardOpen((open) => {
                const next = !open;
                if (next && mode === 'preview') setMode('split');
                return next;
              });
            }}
          >
            LaTeX
          </Button>

          {onRemove && (
            <div
              onClick={onRemove}
              className="flex cursor-pointer items-center gap-2 rounded-sm bg-red-500 p-1 px-2 text-white"
            >
              <X size="16px" />
              <Label className="mb-0 text-xs">Delete Option</Label>
            </div>
          )}
        </div>
      </div>

      <div
        className={cn(
          'border rounded-xs',
          mode === 'split' && 'grid gap-0 md:grid-cols-2',
        )}
      >
        <div
          className={cn(
            mode === 'split' && 'border-b md:border-b-0 md:border-r',
            !showEditor && 'hidden',
          )}
        >
          <ReactQuill
            ref={quillRef}
            theme="bubble"
            value={value}
            onChange={onChange}
            onChangeSelection={(range) => {
              if (!range) return;
              lastRangeRef.current = range;
              if (range.length > 0) {
                recentSelectionRef.current = { range: { ...range }, at: Date.now() };
              }
            }}
          />
        </div>

        {showPreview && (
          <div className={cn(mode === 'split' && 'bg-muted/50')}>
            {mode === 'split' && (
              <div className="border-b px-3 py-1 text-[10px] uppercase tracking-wide text-muted-foreground">
                Preview
              </div>
            )}
            <Latex expression={value} />
          </div>
        )}
      </div>

      {error && <div className="mt-1 text-sm text-red-500">{error}</div>}

      <LatexKeyboard
        open={keyboardOpen}
        onClose={() => setKeyboardOpen(false)}
        value={value}
        getQuill={getQuill}
        getFallbackRange={() => lastRangeRef.current}
        getRecentSelectionRange={() => {
          const recent = recentSelectionRef.current;
          if (!recent) return null;
          if (Date.now() - recent.at > RECENT_SELECTION_MS) return null;
          return recent.range;
        }}
        onContentChange={onChange}
      />
    </div>
  );
}

function ModeToggle({
  mode,
  onChange,
}: {
  mode: EditorMode;
  onChange: (mode: EditorMode) => void;
}) {
  const modes: { id: EditorMode; label: string }[] = [
    { id: 'edit', label: 'Edit' },
    { id: 'preview', label: 'Preview' },
    { id: 'split', label: 'Split' },
  ];

  return (
    <div className="flex rounded-sm border bg-card p-0.5">
      {modes.map((item) => (
        <button
          key={item.id}
          type="button"
          onClick={() => onChange(item.id)}
          className={cn(
            'rounded-sm px-2 py-1 text-xs',
            mode === item.id
              ? 'bg-slate-800 text-white'
              : 'text-muted-foreground hover:bg-muted',
          )}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}

const Latex = ({ expression }: { expression: string }) => {
  const html = replaceLatexWithEquations(expression);

  return (
    <div
      className="max-w-[89vw] p-4 text-md"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
};
