// Marks one answer of a timed test. true (correct), false (wrong) or null (not attempted).

export function isBlank(value) {
  return value === undefined || value === null || value === '' || (Array.isArray(value) && value.length === 0);
}

const roundTo = (num, precision) => Math.round(num * 10 ** precision) / 10 ** precision;

export function gradeAnswer(question, value) {
  if (isBlank(value)) return null;
  switch (question.type) {
    case 'MCQ':
      return String(value) === String(question.correctAnswer);
    case 'MSQ': {
      if (!Array.isArray(value)) return false;
      const given = value.map(String).sort();
      const correct = [question.correctAnswer].flat().map(String).sort();
      return given.length === correct.length && given.every((item, i) => item === correct[i]);
    }
    case 'Numerical': {
      const correct = parseFloat(question.correctAnswer);
      const given = parseFloat(value);
      if (Number.isNaN(correct) || Number.isNaN(given)) return false;
      const precision = question.decimalPrecision ?? 0;
      return roundTo(correct, precision) === roundTo(given, precision);
    }
    case 'Text':
      return String(value).trim().toLowerCase() === String(question.correctAnswer).trim().toLowerCase();
    default:
      // Table (matching) questions are not used in timed test series
      return false;
  }
}

// ------------------------------------------------------------ practice exams

// Answers arrive as "<questionId>-<optionId>". Option ids never contain a hyphen, so take
// everything after the LAST one; question ids may have hyphens.
const optionIdOf = (value) => {
  const text = String(value);
  return text.slice(text.lastIndexOf('-') + 1);
};

export function checkPracticeAnswer(question, value) {
  if (!question || isBlank(value)) return false;
  switch (question.type) {
    case 'Numerical':
      return gradeAnswer(question, value) === true;
    case 'Text':
      return String(question.correctAnswer).toLowerCase() === String(value).toLowerCase();
    case 'MCQ':
      return String(question.correctAnswer).toLowerCase() === optionIdOf(value).toLowerCase();
    case 'MSQ':
      return Array.isArray(value) && [question.correctAnswer].flat().map(String).sort().join() === value.map(optionIdOf).sort().join();
    case 'Table':
      return (
        Boolean(question.tableCorrectAnswer) &&
        typeof value === 'object' &&
        Object.keys(question.tableCorrectAnswer).every((key) => value[key] === question.tableCorrectAnswer[key])
      );
    default:
      return false;
  }
}
