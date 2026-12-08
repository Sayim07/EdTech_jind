import { Label } from 'cim-atoms';
import { Chapter } from '@/types/types';
import { Controller, useFormContext } from 'react-hook-form';
import { getChapterCounts } from '@/lib/questionEnvironment';

import Select from 'react-select';

type Option = { label: string; value: string };
type DifficultyCountKey = 'easyQuestions' | 'mediumQuestions' | 'hardQuestions';

const StartExamFormFields = ({ chapters }: { chapters: Chapter[] }) => {
  const form = useFormContext();

  const chapter = form.watch('chapter');
  const difficulty = form.watch('difficulty');

  const timeOptions = [
    { label: '5 minutes', value: 5 },
    { label: '10 minutes', value: 10 },
    { label: '15 minutes', value: 15 },
    { label: '20 minutes', value: 20 },
  ];

  const getDifficultyOptions = (selectedChapter: Option) => {
    const options: Option[] = [];

    if (!selectedChapter) return options;
    const chapData = chapters.find((item) => item.id === selectedChapter.value);
    if (!chapData) return options;

    const counts = getChapterCounts(chapData);

    if (counts.easyQuestions >= 3)
      options.push({ label: 'Easy', value: 'Easy' });
    if (counts.mediumQuestions >= 3)
      options.push({ label: 'Medium', value: 'Medium' });
    if (counts.hardQuestions >= 3)
      options.push({ label: 'Hard', value: 'Hard' });

    return options;
  };

  const getQuestionOptions = (
    selectedChapter: Option,
    selectedDifficulty: Option,
  ) => {
    const options: Option[] = [];

    if (!selectedChapter || !selectedDifficulty) return options;
    const chapData = chapters.find((item) => item.id === selectedChapter.value);
    if (!chapData) return options;

    const difficultyKey =
      `${selectedDifficulty.value.toLowerCase()}Questions` as DifficultyCountKey;
    const questionCount = getChapterCounts(chapData)[difficultyKey] ?? 0;
    const questionOptionCount = Math.floor(questionCount / 3);
    for (let i = 0; i < questionOptionCount; i++) {
      const c = (i + 1) * 3;
      options.push({ label: `${c} questions`, value: c.toString() });
    }

    return options;
  };

  const chapterOptions = chapters?.map((item) => ({
    value: item.id,
    label: item.name,
  }));

  return (
    <>
      <Controller
        name="chapter"
        control={form.control}
        render={({ field }) => {
          return (
            <div className="mb-4">
              <Label>Select Chapter</Label>
              <Select options={chapterOptions} {...field} />
            </div>
          );
        }}
      />

      <Controller
        name="difficulty"
        control={form.control}
        render={({ field }) => {
          return (
            <div className="mb-4">
              <Label>Select Difficulty</Label>
              <Select options={getDifficultyOptions(chapter)} {...field} />
            </div>
          );
        }}
      />

      <Controller
        name="questions"
        control={form.control}
        render={({ field }) => {
          return (
            <div className="mb-4">
              <Label>Select Questions</Label>
              <Select
                options={getQuestionOptions(chapter, difficulty)}
                {...field}
              />
            </div>
          );
        }}
      />

      <Controller
        name="time"
        control={form.control}
        render={({ field }) => {
          return (
            <div className="mb-4">
              <Label>Select Duration</Label>
              <Select options={timeOptions} {...field} />
            </div>
          );
        }}
      />
    </>
  );
};

export default StartExamFormFields;
