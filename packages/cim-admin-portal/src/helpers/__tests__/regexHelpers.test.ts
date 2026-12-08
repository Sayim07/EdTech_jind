import { describe, expect, it } from 'vitest';
import { sanitizeLatex, replaceLatexWithEquations } from '../regexHelpers';

describe('sanitizeLatex', () => {
  it('preserves factorial, primes, and ampersands', () => {
    expect(sanitizeLatex('n!')).toBe('n!');
    expect(sanitizeLatex("f'")).toBe("f'");
    expect(sanitizeLatex('a & b')).toBe('a & b');
  });

  it('strips HTML tags injected by Quill', () => {
    expect(sanitizeLatex('x<strong>^2</strong>')).toBe('x^2');
    expect(sanitizeLatex('a<br>b')).toBe('a b');
  });

  it('maps common unicode math symbols', () => {
    expect(sanitizeLatex('π')).toBe('\\pi');
    expect(sanitizeLatex('≤')).toBe('\\le');
    expect(sanitizeLatex('∞')).toBe('\\infty');
    expect(sanitizeLatex('×')).toBe('\\times');
    expect(sanitizeLatex('²')).toBe('^2');
  });

  it('normalizes smart quotes and unicode minus', () => {
    expect(sanitizeLatex('“x”')).toBe('"x"');
    expect(sanitizeLatex('1−2')).toBe('1-2');
  });
});

describe('replaceLatexWithEquations', () => {
  it('renders \\[...\\] via KaTeX without throwing', () => {
    const html = replaceLatexWithEquations('Area is \\[\\pi r^2\\]');
    expect(html).toContain('katex');
    expect(html).not.toContain('katex-error');
  });

  it('renders \\(...\\) delimiters', () => {
    const html = replaceLatexWithEquations('Value \\(n!\\)');
    expect(html).toContain('katex');
    expect(html).not.toContain('katex-error');
  });

  it('shows error styling instead of throwing on bad latex', () => {
    const html = replaceLatexWithEquations('\\[\\invalidcommand\\]');
    expect(html).toContain('#cc0000');
  });
});
