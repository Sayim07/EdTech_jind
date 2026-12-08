/** Reads CSV (saved from Excel or Sheets) or cells pasted straight from a spreadsheet. */
export function parseTable(input: string): string[][] {
  // Excel puts an invisible mark at the start of UTF-8 files
  const text = input.charCodeAt(0) === 0xfeff ? input.slice(1) : input;
  const firstLine = text.split('\n', 1)[0];
  const delimiter = firstLine.includes('\t') ? '\t' : ',';
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;

  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c !== '"') cell += c;
      else if (text[i + 1] === '"') {
        cell += '"';
        i++;
      } else quoted = false;
    } else if (c === '"' && cell === '') quoted = true;
    else if (c === delimiter) {
      row.push(cell);
      cell = '';
    } else if (c === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else if (c !== '\r') cell += c;
  }
  row.push(cell);
  rows.push(row);
  return rows.filter((r) => r.some((v) => v.trim()));
}

export const COLUMNS = ['question', 'optionA', 'optionB', 'optionC', 'optionD', 'correct', 'type', 'difficulty', 'hint', 'solution', 'solutionVideo', 'exam', 'year'];

const TYPES = ['MCQ', 'MSQ', 'Numerical', 'Text'];
const LEVELS = ['Easy', 'Medium', 'Hard'];

/** Plain text becomes safe HTML; formulas stay as \( … \). Cells that already hold HTML are kept. */
export function toHtml(value: string) {
  const v = value.trim();
  if (!v || v.startsWith('<')) return v;
  const safe = v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\n/g, '<br>');
  return `<p>${safe}</p>`;
}

export interface ParsedRow {
  line: number;
  preview: string;
  error?: string;
  data?: Record<string, unknown>;
}

export function parseQuestions(input: string): ParsedRow[] {
  const [head, ...body] = parseTable(input);
  if (!head) return [];
  const names = head.map((h) => h.trim().toLowerCase().replace(/[\s_]/g, ''));
  if (!names.includes('question') || !names.includes('correct')) {
    return [{ line: 1, preview: head.join(', '), error: 'The first row must name the columns, including "question" and "correct".' }];
  }

  return body.map((cells, index) => {
    const get = (name: string) => (cells[names.indexOf(name.toLowerCase())] ?? '').trim();
    const base = { line: index + 2, preview: get('question').slice(0, 100) };
    const fail = (error: string): ParsedRow => ({ ...base, error });

    const typed = get('type') || 'MCQ';
    const type = TYPES.find((t) => t.toLowerCase() === typed.toLowerCase());
    if (!type) return fail(`Unknown type "${typed}". Use ${TYPES.join(', ')}.`);
    const level = get('difficulty') || 'Medium';
    const difficulty = LEVELS.find((l) => l.toLowerCase() === level.toLowerCase());
    if (!difficulty) return fail(`Difficulty must be ${LEVELS.join(', ')}.`);
    if (!get('question')) return fail('The question is empty.');

    const choice = type === 'MCQ' || type === 'MSQ';
    const options = choice
      ? ['optionA', 'optionB', 'optionC', 'optionD']
          .map(get)
          .filter(Boolean)
          .map((value, i) => ({ id: `option${i + 1}`, value: toHtml(value) }))
      : [];
    if (choice && options.length < 2) return fail('Give at least two options.');

    const raw = get('correct');
    let correctAnswer: string | string[] = raw;
    if (!raw) return fail('The correct answer is empty.');
    if (choice) {
      const picks = raw
        .toUpperCase()
        .split(/[\s,;|]+/)
        .filter(Boolean)
        .map((p) => ('ABCD'.includes(p) && p.length === 1 ? 'ABCD'.indexOf(p) + 1 : Number(p)));
      if (picks.some((n) => !Number.isInteger(n) || n < 1 || n > options.length)) return fail(`Correct answer "${raw}" does not match the options (use A, B, C or D).`);
      if (type === 'MCQ' && picks.length !== 1) return fail('MCQ has exactly one correct answer. Use type MSQ for more.');
      const ids = picks.map((n) => `option${n}`);
      correctAnswer = type === 'MCQ' ? ids[0] : ids;
    } else if (type === 'Numerical' && !Number.isFinite(Number(raw))) return fail('The answer of a numerical question must be a number.');

    const video = get('solutionVideo');
    if (video && !video.startsWith('https://')) return fail('The solution video link must start with https://');

    return {
      ...base,
      data: {
        question: toHtml(get('question')),
        options,
        tableOptions: [],
        correctAnswer,
        type,
        difficulty,
        hint: toHtml(get('hint')),
        solution: toHtml(get('solution')),
        solutionVideo: video,
        exam: get('exam'),
        year: get('year'),
        ...(type === 'Numerical' ? { decimalPrecision: (raw.split('.')[1] || '').length } : {}),
        isTestQuestion: false,
        isForReview: false,
      },
    };
  });
}
