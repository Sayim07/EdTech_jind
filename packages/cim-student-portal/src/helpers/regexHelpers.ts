import katex from 'katex';
import { decode } from 'html-entities';
import { mapUnicodeToLatex } from '@/helpers/unicodeToLatex';
import 'katex/dist/katex.min.css';

const LATEX_BLOCK_REGEX = /\\\[([\s\S]*?)\\\]|\\\(([\s\S]*?)\\\)/g;

/**
 * Normalize Quill/HTML artifacts and common unicode without stripping
 * valid LaTeX characters (!, ', &, :, etc.).
 */
export function sanitizeLatex(input: string): string {
  return mapUnicodeToLatex(input)
    // Map unicode first — NFKC would turn ² into 2, etc.
    .normalize('NFKC')
    // Quill line breaks / paragraphs inside math
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<\/p>/gi, ' ')
    .replace(/<\/div>/gi, ' ')
    // Strip any remaining HTML tags
    .replace(/<[^>]+>/g, '')
    // Non-breaking / zero-width spaces
    .replace(/\u00A0/g, ' ')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    // Smart quotes → ASCII
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2018\u2019]/g, "'")
    // Unicode minus / dashes → ASCII minus
    .replace(/[\u2212\u2013\u2014]/g, '-')
    .trim();
}

function renderLatex(latex: string): string {
  const cleanLatex = sanitizeLatex(latex);
  if (!cleanLatex) return '';

  try {
    return katex.renderToString(cleanLatex, {
      throwOnError: false,
      errorColor: '#cc0000',
      displayMode: false,
      strict: 'ignore',
      output: 'html',
    });
  } catch {
    // Defensive: throwOnError:false should avoid this, but never crash the UI
    return `<code class="text-red-600">${cleanLatex
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')}</code>`;
  }
}

/**
 * Replace `\[...\]` and `\(...\)` math delimiters with KaTeX HTML.
 */
export function replaceLatexWithEquations(html: string): string {
  if (!html) return '';

  const decodedHTML = decode(html);

  return decodedHTML.replace(LATEX_BLOCK_REGEX, (_, displayMath, inlineMath) => {
    return renderLatex(displayMath ?? inlineMath ?? '');
  });
}
