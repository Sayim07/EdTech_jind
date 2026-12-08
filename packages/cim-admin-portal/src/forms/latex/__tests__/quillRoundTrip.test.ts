import { describe, expect, it, beforeEach } from 'vitest';
import Quill from 'quill';
import { replaceLatexWithEquations } from '@/helpers/regexHelpers';

describe('Quill HTML round-trip with delimiters', () => {
  let container: HTMLDivElement;
  let quill: Quill;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    quill = new Quill(container, { theme: 'snow' });
  });

  it('keeps delimiters after setContents from semantic HTML', () => {
    quill.setText('');
    quill.insertText(0, '\\(\\pi\\)', 'api');
    const html = quill.getSemanticHTML();
    expect(html).toContain('\\(\\pi\\)');

    // Simulate ReactQuill controlled value reset
    quill.setContents(quill.clipboard.convert({ html }), 'silent');
    expect(quill.getText()).toContain('\\(\\pi\\)');
    expect(replaceLatexWithEquations(quill.getSemanticHTML())).toContain('katex');
  });

  it('keeps delimiters when dangerously pasting HTML string like ReactQuill', () => {
    const html = '<p>\\(\\le\\)</p>';
    quill.setContents(quill.clipboard.convert({ html }), 'silent');
    const text = quill.getText();
    const out = quill.getSemanticHTML();
    expect(text).toContain('\\(\\le\\)');
    expect(out).toContain('\\(');
    expect(replaceLatexWithEquations(out)).not.toContain('katex-error');
  });

  it('clipboard convert of empty delimiters', () => {
    const html = '<p>\\(\\)</p>';
    quill.setContents(quill.clipboard.convert({ html }), 'silent');
    expect(quill.getText()).toContain('\\(\\)');
  });
});
