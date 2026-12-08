import type { Chapter, QuestionCounts } from '@/types/types';

/** Which question pool to use. */
export type QuestionEnvironment = 'development' | 'production';

const PRODUCTION_HOSTS = new Set(['cimindia.co.in', 'www.cimindia.co.in']);

const EMPTY_COUNTS: QuestionCounts = {
  easyQuestions: 0,
  mediumQuestions: 0,
  hardQuestions: 0,
};

/**
 * cimindia.co.in → production (excludes isTestQuestion)
 * Everything else (dev.cimindia.co.in, localhost, …) → development (all questions)
 *
 * Optional override: VITE_QUESTION_ENV=development|production
 */
export function getQuestionEnvironment(): QuestionEnvironment {
  const override = import.meta.env.VITE_QUESTION_ENV;
  if (override === 'development' || override === 'production') {
    return override;
  }

  if (typeof window !== 'undefined') {
    const host = window.location.hostname.toLowerCase();
    if (PRODUCTION_HOSTS.has(host)) {
      return 'production';
    }
    return 'development';
  }

  // SSR / non-browser fallback
  return import.meta.env.PROD ? 'production' : 'development';
}

export function isProductionEnvironment(): boolean {
  return getQuestionEnvironment() === 'production';
}

type ChapterWithLegacyCounts = Chapter & {
  easyQuestions?: number;
  mediumQuestions?: number;
  hardQuestions?: number;
};

function hasAnyCount(counts?: Partial<QuestionCounts> | null) {
  if (!counts) return false;
  return (
    counts.easyQuestions != null ||
    counts.mediumQuestions != null ||
    counts.hardQuestions != null
  );
}

/** Question counts for the active (or given) environment. */
export function getChapterCounts(
  chapter: ChapterWithLegacyCounts,
  environment: QuestionEnvironment = getQuestionEnvironment(),
): QuestionCounts {
  const nested =
    environment === 'development'
      ? chapter.developmentCounts
      : chapter.productionCounts;

  if (hasAnyCount(nested)) {
    return {
      easyQuestions: nested?.easyQuestions ?? 0,
      mediumQuestions: nested?.mediumQuestions ?? 0,
      hardQuestions: nested?.hardQuestions ?? 0,
    };
  }

  // Legacy top-level fields (pre productionCounts/developmentCounts migration)
  return {
    easyQuestions: chapter.easyQuestions ?? 0,
    mediumQuestions: chapter.mediumQuestions ?? 0,
    hardQuestions: chapter.hardQuestions ?? 0,
  };
}

export function emptyQuestionCounts(): QuestionCounts {
  return { ...EMPTY_COUNTS };
}
