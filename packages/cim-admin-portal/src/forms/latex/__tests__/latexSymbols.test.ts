import { describe, expect, it } from 'vitest';
import { replaceLatexWithEquations } from '@/helpers/regexHelpers';
import {
  LATEX_SYMBOLS,
  buildLatexInsert,
  getRenderableCatalogSnippets,
} from '../latexSymbols';
import {
  applyLatexInsertToString,
  insertLatexIntoContent,
  isInsideMathDelimiters,
  plainTextToQuillHtml,
  quillHtmlToPlainText,
  resolveInsertRange,
} from '../insertLatexIntoQuill';

describe('buildLatexInsert', () => {
  it('wraps empty inline delimiters and places caret inside', () => {
    const delim = LATEX_SYMBOLS.find((s) => s.id === 'delim-inline')!;
    const result = buildLatexInsert(delim);
    expect(result.text).toBe('\\(\\)');
    expect(result.caretIndex).toBe(2);
  });

  it('wraps selected text in display math', () => {
    const delim = LATEX_SYMBOLS.find((s) => s.id === 'delim-display')!;
    const result = buildLatexInsert(delim, '\\pi r^2');
    expect(result.text).toBe('\\[\\pi r^2\\]');
    expect(result.caretIndex).toBe(result.text.length);
  });

  it('places caret in first frac brace after inline wrap', () => {
    const frac = LATEX_SYMBOLS.find((s) => s.id === 'tpl-frac')!;
    const result = buildLatexInsert(frac);
    expect(result.text).toBe('\\(\\frac{}{}\\)');
    expect(result.text.slice(0, result.caretIndex)).toBe('\\(\\frac{');
  });

  it('wraps greek commands in inline math by default', () => {
    const pi = LATEX_SYMBOLS.find((s) => s.id === 'greek-pi')!;
    const result = buildLatexInsert(pi);
    expect(result.text).toBe('\\(\\pi\\)');
  });
});

describe('resolveInsertRange', () => {
  it('prefers a snapped selection with length over a collapsed live caret', () => {
    const result = resolveInsertRange(
      { index: 12, length: 0 },
      { index: 0, length: 5 },
      { index: 0, length: 5 },
      20,
    );
    expect(result).toEqual({ index: 0, length: 5 });
  });

  it('falls back to end of doc when nothing is known', () => {
    expect(resolveInsertRange(null, null, null, 10)).toEqual({
      index: 9,
      length: 0,
    });
  });
});

describe('insertLatexIntoContent (value-first)', () => {
  it('wraps a highlight with inline delimiters using recent selection', () => {
    const delim = LATEX_SYMBOLS.find((s) => s.id === 'delim-inline')!;
    const { html, plain } = insertLatexIntoContent({
      html: '<p>Area is pi r^2 here</p>',
      symbol: delim,
      liveRange: { index: 18, length: 0 }, // collapsed caret (selection lost)
      snappedRange: null,
      recentSelectionRange: { index: 8, length: 6 },
    });
    expect(plain).toBe('Area is \\(pi r^2\\) here');
    expect(html).toContain('\\(pi r^2\\)');
    expect(replaceLatexWithEquations(`\\(pi r^2\\)`)).toContain('katex');
  });

  it('wraps latex commands so preview renders', () => {
    const delim = LATEX_SYMBOLS.find((s) => s.id === 'delim-inline')!;
    const { html, plain } = insertLatexIntoContent({
      html: '<p>\\pi r^2</p>',
      symbol: delim,
      recentSelectionRange: { index: 0, length: 7 },
    });
    expect(plain).toBe('\\(\\pi r^2\\)');
    expect(replaceLatexWithEquations(html)).toContain('katex');
    expect(replaceLatexWithEquations(html)).not.toContain('katex-error');
  });

  it('inserts empty delimiters when there is no highlight', () => {
    const delim = LATEX_SYMBOLS.find((s) => s.id === 'delim-inline')!;
    const { plain, caretIndex } = insertLatexIntoContent({
      html: '<p>x=</p>',
      symbol: delim,
      liveRange: { index: 2, length: 0 },
    });
    expect(plain).toBe('x=\\(\\)');
    expect(plain.slice(0, caretIndex)).toBe('x=\\(');
  });

  it('round-trips plain text through quill html helpers', () => {
    const plain = 'x=\\(\\pi\\)';
    const html = plainTextToQuillHtml(plain);
    expect(html).toBe('<p>x=\\(\\pi\\)</p>');
    expect(quillHtmlToPlainText(html)).toBe(plain);
  });
});

describe('applyLatexInsertToString', () => {
  it('wraps a mid-string selection with inline delimiters', () => {
    const delim = LATEX_SYMBOLS.find((s) => s.id === 'delim-inline')!;
    const result = applyLatexInsertToString(
      'Area is pi r^2 here',
      { index: 8, length: 6 },
      delim,
    );
    expect(result.content).toBe('Area is \\(pi r^2\\) here');
  });

  it('inserts wrapped symbol at caret when outside math', () => {
    const pi = LATEX_SYMBOLS.find((s) => s.id === 'greek-pi')!;
    const result = applyLatexInsertToString('x=', { index: 2, length: 0 }, pi);
    expect(result.content).toBe('x=\\(\\pi\\)');
  });

  it('inserts bare command when caret is already inside math', () => {
    const pi = LATEX_SYMBOLS.find((s) => s.id === 'greek-pi')!;
    const result = applyLatexInsertToString(
      '\\(x=\\)',
      { index: 4, length: 0 },
      pi,
    );
    expect(result.content).toBe('\\(x=\\pi\\)');
  });
});

describe('isInsideMathDelimiters', () => {
  it('detects caret inside inline math', () => {
    expect(isInsideMathDelimiters('\\(a\\)', 3)).toBe(true);
    expect(isInsideMathDelimiters('\\(a\\)', 5)).toBe(false);
  });
});

describe('catalog snippets via replaceLatexWithEquations', () => {
  it('renders keyboard catalog snippets without katex-error', () => {
    const snippets = getRenderableCatalogSnippets();
    expect(snippets.length).toBeGreaterThan(10);

    for (const snippet of snippets) {
      const html = replaceLatexWithEquations(`\\(${snippet}\\)`);
      expect(html, `failed for ${snippet}`).not.toContain('katex-error');
      expect(html, `no katex for ${snippet}`).toContain('katex');
    }
  });

  it('renders matrix template in display mode', () => {
    const matrix = LATEX_SYMBOLS.find((s) => s.id === 'tpl-matrix')!;
    const { text } = buildLatexInsert(matrix);
    const html = replaceLatexWithEquations(text);
    expect(html).toContain('katex');
    expect(html).not.toContain('katex-error');
  });

  it('renders wrapped relation inserts from keyboard', () => {
    const le = LATEX_SYMBOLS.find((s) => s.id === 'relations-le')!;
    const { text } = buildLatexInsert(le);
    const html = replaceLatexWithEquations(text);
    expect(text).toBe('\\(\\le\\)');
    expect(html).toContain('katex');
    expect(html).not.toContain('katex-error');
  });
});
