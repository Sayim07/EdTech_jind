import { UNICODE_TO_LATEX } from '@/helpers/unicodeToLatex';

export type LatexCategory =
  | 'delimiters'
  | 'greek'
  | 'operators'
  | 'relations'
  | 'arrows'
  | 'calculus'
  | 'templates';

export type LatexWrap = 'inline' | 'display' | 'none';

export interface LatexSymbol {
  id: string;
  /** KaTeX source used for the button glyph preview */
  label: string;
  /** Text inserted into the editor (before optional wrap) */
  latex: string;
  category: LatexCategory;
  /** How to wrap on insert. Default: none (insert raw command). */
  wrap?: LatexWrap;
  /**
   * Caret offset within the unwrapped `latex` string (or within
   * selection when wrapping). Applied after wrap prefix is added.
   */
  caretOffset?: number;
}

export const LATEX_CATEGORY_LABELS: Record<LatexCategory, string> = {
  delimiters: 'Delimiters',
  greek: 'Greek',
  operators: 'Operators',
  relations: 'Relations',
  arrows: 'Arrows',
  calculus: 'Calculus',
  templates: 'Templates',
};

export const LATEX_CATEGORIES: LatexCategory[] = [
  'delimiters',
  'greek',
  'operators',
  'relations',
  'arrows',
  'calculus',
  'templates',
];

const GREEK_COMMANDS = [
  '\\alpha',
  '\\beta',
  '\\gamma',
  '\\delta',
  '\\Delta',
  '\\varepsilon',
  '\\theta',
  '\\Theta',
  '\\lambda',
  '\\mu',
  '\\nu',
  '\\xi',
  '\\pi',
  '\\rho',
  '\\sigma',
  '\\Sigma',
  '\\tau',
  '\\phi',
  '\\Phi',
  '\\chi',
  '\\psi',
  '\\omega',
  '\\Omega',
  '\\eta',
  '\\zeta',
  '\\kappa',
] as const;

const OPERATOR_COMMANDS = [
  '\\pm',
  '\\mp',
  '\\times',
  '\\div',
  '\\cdot',
  '\\ldots',
  '\\infty',
  '\\circ',
  '\\emptyset',
  '\\cup',
  '\\cap',
  '\\forall',
  '\\exists',
] as const;

const RELATION_COMMANDS = [
  '\\le',
  '\\ge',
  '\\ne',
  '\\approx',
  '\\in',
  '\\notin',
  '\\subset',
  '\\subseteq',
] as const;

const ARROW_COMMANDS = [
  '\\to',
  '\\leftarrow',
  '\\Rightarrow',
  '\\Leftarrow',
] as const;

const CALCULUS_COMMANDS = [
  '\\partial',
  '\\nabla',
  '\\int',
  '\\sum',
  '\\prod',
  '\\lim',
] as const;

function symbolFromCommand(
  command: string,
  category: LatexCategory,
): LatexSymbol {
  const id = command.replace(/\\/g, '');
  return {
    id: `${category}-${id}`,
    label: command,
    latex: command,
    category,
    // Wrap so Preview/KaTeX can render immediately; insert helper
    // strips the wrap when the caret is already inside math delimiters.
    wrap: 'inline',
  };
}

/** Unicode paste map values — kept for catalog/test alignment. */
export const UNICODE_LATEX_COMMANDS = [
  ...new Set(Object.values(UNICODE_TO_LATEX)),
];

export const LATEX_SYMBOLS: LatexSymbol[] = [
  {
    id: 'delim-inline',
    label: '\\(x\\)',
    latex: '',
    category: 'delimiters',
    wrap: 'inline',
    caretOffset: 0,
  },
  {
    id: 'delim-display',
    label: '\\[x\\]',
    latex: '',
    category: 'delimiters',
    wrap: 'display',
    caretOffset: 0,
  },

  ...GREEK_COMMANDS.map((c) => symbolFromCommand(c, 'greek')),
  ...OPERATOR_COMMANDS.map((c) => symbolFromCommand(c, 'operators')),
  ...RELATION_COMMANDS.map((c) => symbolFromCommand(c, 'relations')),
  ...ARROW_COMMANDS.map((c) => symbolFromCommand(c, 'arrows')),
  ...CALCULUS_COMMANDS.map((c) => symbolFromCommand(c, 'calculus')),

  {
    id: 'tpl-frac',
    label: '\\frac{a}{b}',
    latex: '\\frac{}{}',
    category: 'templates',
    wrap: 'inline',
    // caret inside first {}
    caretOffset: '\\frac{'.length,
  },
  {
    id: 'tpl-sqrt',
    label: '\\sqrt{x}',
    latex: '\\sqrt{}',
    category: 'templates',
    wrap: 'inline',
    caretOffset: '\\sqrt{'.length,
  },
  {
    id: 'tpl-sqrt-n',
    label: '\\sqrt[n]{x}',
    latex: '\\sqrt[]{}',
    category: 'templates',
    wrap: 'inline',
    caretOffset: '\\sqrt['.length,
  },
  {
    id: 'tpl-sup',
    label: 'x^{n}',
    latex: '^{}',
    category: 'templates',
    wrap: 'inline',
    caretOffset: '^{'.length,
  },
  {
    id: 'tpl-sub',
    label: 'x_{n}',
    latex: '_{}',
    category: 'templates',
    wrap: 'inline',
    caretOffset: '_{'.length,
  },
  {
    id: 'tpl-matrix',
    label: '\\begin{matrix} a & b \\\\ c & d \\end{matrix}',
    latex: '\\begin{matrix} a & b \\\\ c & d \\end{matrix}',
    category: 'templates',
    wrap: 'display',
    caretOffset: '\\begin{matrix} '.length,
  },
];

export function getSymbolsByCategory(category: LatexCategory): LatexSymbol[] {
  return LATEX_SYMBOLS.filter((s) => s.category === category);
}

/** Snippets that should render cleanly when wrapped in \\( ... \\) for tests. */
export function getRenderableCatalogSnippets(): string[] {
  const snippets: string[] = [];
  for (const symbol of LATEX_SYMBOLS) {
    if (symbol.category === 'delimiters') continue;
    if (!symbol.latex) continue;
    snippets.push(symbol.latex);
  }
  for (const cmd of UNICODE_LATEX_COMMANDS) {
    if (!(cmd.startsWith('\\') || cmd.startsWith('^') || cmd.startsWith('_'))) {
      continue;
    }
    // Bare \sqrt from the unicode map needs an argument to be valid KaTeX.
    snippets.push(cmd === '\\sqrt' ? '\\sqrt{x}' : cmd);
  }
  return [...new Set(snippets)];
}

/**
 * Build the final insert string and caret index for a symbol + optional selection.
 * `caretOffset` on the symbol is relative to the unwrapped inner content.
 */
export function buildLatexInsert(
  symbol: LatexSymbol,
  selectedText = '',
): { text: string; caretIndex: number } {
  const wrap = symbol.wrap ?? 'none';
  const inner = selectedText || symbol.latex;

  let prefix = '';
  let suffix = '';
  if (wrap === 'inline') {
    prefix = '\\(';
    suffix = '\\)';
  } else if (wrap === 'display') {
    prefix = '\\[';
    suffix = '\\]';
  }

  const text = `${prefix}${inner}${suffix}`;

  let caretIndex: number;
  if (typeof symbol.caretOffset === 'number' && !selectedText) {
    caretIndex = prefix.length + symbol.caretOffset;
  } else if (wrap !== 'none' && !selectedText && !inner) {
    caretIndex = prefix.length;
  } else {
    caretIndex = text.length;
  }

  caretIndex = Math.max(0, Math.min(caretIndex, text.length));
  return { text, caretIndex };
}
