import { describe, expect, it } from 'vitest';
import { missingFrom } from './questionCheck';

describe('saving a question', () => {
  it('refuses a blank one', () => {
    expect(missingFrom({})).toBe('Write the question first.');
    expect(missingFrom({ question: '<p>&nbsp;</p>', difficulty: 'Easy', type: 'Text' })).toBe('Write the question first.');
  });

  it('accepts a number answer and a choice with options', () => {
    expect(missingFrom({ question: '<p>2+3.35?</p>', difficulty: 'Easy', type: 'Numerical', correctAnswer: '5.35', decimalPrecision: 2 })).toBeNull();
    expect(missingFrom({ question: 'Pick', difficulty: 'Easy', type: 'MCQ', options: [{ value: 'a' }, { value: 'b' }] as never, correctAnswer: 'option1' })).toBeNull();
    expect(missingFrom({ question: 'Pick', difficulty: 'Easy', type: 'MCQ', options: [{ value: 'a' }] as never })).toBe('Add at least two options and fill each one.');
  });
});
