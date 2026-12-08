import { describe, expect, it } from 'vitest';
import { parseQuestions, parseTable } from './csv';

describe('bulk question upload', () => {
  it('reads quoted CSV and pasted spreadsheet cells', () => {
    expect(parseTable('a,b\n"x, y","say ""hi"""\n\n')).toEqual([['a', 'b'], ['x, y', 'say "hi"']]);
    expect(parseTable('a\tb\n1,5\t2')).toEqual([['a', 'b'], ['1,5', '2']]);
  });

  it('turns rows into questions and explains bad ones', () => {
    const rows = parseQuestions(
      ['question,optionA,optionB,correct,type,difficulty', '2<3?,yes,no,A,,easy', 'Pick both,a,b,"A,B",MSQ,Hard', 'Value of pi,,,3.14,numerical,', 'Bad,a,b,D,MCQ,Easy'].join('\n'),
    );
    expect(rows[0].data).toMatchObject({ question: '<p>2&lt;3?</p>', correctAnswer: 'option1', difficulty: 'Easy', type: 'MCQ' });
    expect(rows[1].data).toMatchObject({ correctAnswer: ['option1', 'option2'] });
    expect(rows[2].data).toMatchObject({ correctAnswer: '3.14', decimalPrecision: 2, options: [] });
    expect(rows[3].error).toContain('does not match');
  });

  it('needs the column names', () => {
    expect(parseQuestions('foo,bar\n1,2')[0].error).toContain('first row');
  });
});
