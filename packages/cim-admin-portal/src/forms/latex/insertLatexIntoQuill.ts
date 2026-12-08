import { decode } from 'html-entities';
import type { LatexSymbol } from './latexSymbols';
import { buildLatexInsert } from './latexSymbols';

/** Minimal Quill surface used for caret/read APIs. */
export interface QuillLike {
  getSelection: (focus?: boolean) => { index: number; length: number } | null;
  getLength: () => number;
  getText: (index?: number, length?: number) => string;
  setSelection: (
    index: number,
    length?: number,
    source?: 'user' | 'api' | 'silent',
  ) => void;
  focus: () => void;
}

export interface QuillRange {
  index: number;
  length: number;
}

/**
 * True when `index` sits inside a `\( ... \)` or `\[ ... \]` pair in plain text.
 */
export function isInsideMathDelimiters(text: string, index: number): boolean {
  const before = text.slice(0, index);

  const lastInlineOpen = before.lastIndexOf('\\(');
  const lastInlineClose = before.lastIndexOf('\\)');
  if (lastInlineOpen > lastInlineClose) return true;

  const lastDisplayOpen = before.lastIndexOf('\\[');
  const lastDisplayClose = before.lastIndexOf('\\]');
  if (lastDisplayOpen > lastDisplayClose) return true;

  return false;
}

/**
 * Prefer a live/snapped selection with length (wrap), then a recent selection
 * range, then a collapsed caret.
 */
export function resolveInsertRange(
  live: QuillRange | null | undefined,
  snapped: QuillRange | null | undefined,
  fallback: QuillRange | null | undefined,
  docLength: number,
): QuillRange {
  const candidates = [live, snapped, fallback].filter(
    (r): r is QuillRange => !!r && typeof r.index === 'number',
  );

  const withSelection = candidates.find((r) => r.length > 0);
  if (withSelection) return withSelection;

  if (candidates[0]) return candidates[0];

  return { index: Math.max(0, docLength - 1), length: 0 };
}

export function escapeHtmlText(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/** Convert Quill-ish HTML back to plain text (lossy for embeds). */
export function quillHtmlToPlainText(html: string): string {
  if (!html) return '';
  const withBreaks = html
    .replace(/<\/p>/gi, '\n')
    .replace(/<\/div>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '');
  return decode(withBreaks).replace(/\u00A0/g, ' ').replace(/\n$/, '');
}

/** Build Quill-compatible HTML from plain text (one <p> per line). */
export function plainTextToQuillHtml(text: string): string {
  if (!text) return '';
  return text
    .split('\n')
    .map((line) => `<p>${escapeHtmlText(line) || '<br>'}</p>`)
    .join('');
}

/** Pure helper — apply insert against a plain string + selection. */
export function applyLatexInsertToString(
  content: string,
  selection: { index: number; length: number },
  symbol: LatexSymbol,
): { content: string; caretIndex: number } {
  const selectedText =
    selection.length > 0
      ? content.slice(selection.index, selection.index + selection.length)
      : '';

  const alreadyInMath = isInsideMathDelimiters(content, selection.index);
  const symbolForInsert: LatexSymbol =
    alreadyInMath && symbol.wrap !== 'none' && symbol.category !== 'delimiters'
      ? { ...symbol, wrap: 'none' }
      : symbol;

  const { text, caretIndex } = buildLatexInsert(symbolForInsert, selectedText);
  const before = content.slice(0, selection.index);
  const after = content.slice(selection.index + selection.length);
  return {
    content: before + text + after,
    caretIndex: selection.index + caretIndex,
  };
}

export interface InsertLatexOptions {
  html: string;
  symbol: LatexSymbol;
  quill?: QuillLike | null;
  liveRange?: QuillRange | null;
  snappedRange?: QuillRange | null;
  fallbackRange?: QuillRange | null;
  /** Recent non-collapsed selection — used especially for delimiter wrap. */
  recentSelectionRange?: QuillRange | null;
}

/**
 * Value-first insert: mutate plain text, return Quill HTML for React state.
 * Avoids Quill insertText/deleteText races with controlled ReactQuill.
 */
export function insertLatexIntoContent({
  html,
  symbol,
  quill,
  liveRange,
  snappedRange,
  fallbackRange,
  recentSelectionRange,
}: InsertLatexOptions): { html: string; caretIndex: number; plain: string } {
  const plain = quill
    ? quill.getText(0, quill.getLength()).replace(/\n$/, '')
    : quillHtmlToPlainText(html);

  // Delimiters prefer any remembered highlight so wrap survives focus loss.
  const preferredFallback =
    symbol.category === 'delimiters'
      ? recentSelectionRange ?? fallbackRange
      : fallbackRange;

  const selection = resolveInsertRange(
    liveRange ?? quill?.getSelection(false),
    snappedRange,
    preferredFallback,
    plain.length + 1,
  );

  const index = Math.max(0, Math.min(selection.index, plain.length));
  const length = Math.max(
    0,
    Math.min(selection.length, plain.length - index),
  );

  const result = applyLatexInsertToString(plain, { index, length }, symbol);

  return {
    html: plainTextToQuillHtml(result.content),
    caretIndex: result.caretIndex,
    plain: result.content,
  };
}

/**
 * Best-effort caret restore after a controlled value update.
 */
export function restoreQuillCaret(quill: QuillLike | null, caretIndex: number) {
  if (!quill) return;
  try {
    quill.focus();
    quill.setSelection(caretIndex, 0, 'silent');
  } catch {
    // ignore host selection limitations
  }
}
