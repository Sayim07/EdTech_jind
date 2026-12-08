import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { Button, Label, CimLoader } from 'cim-atoms';
import QuestionReview from '@/components/Exam/QuestionReview';
import { useExamResults } from '@/hooks/useExamResults';
import { useQuestionsByIds } from '@/hooks/useQuestionsByIds';
import { useStudentChapters } from '@/hooks/useStudentChapters';
import { useStudentTopics } from '@/hooks/useStudentTopics';
import { WrongAnswerItem } from '@/types/result';

const SUBJECTS = ['physics', 'chemistry', 'biology', 'mathematics'];

const selectClassName =
  'w-full p-2 px-3 border rounded-sm bg-card capitalize disabled:opacity-50 disabled:cursor-not-allowed';

export default function WrongAnswers() {
  const { results, loading: resultsLoading, error: resultsError } =
    useExamResults();

  const [subject, setSubject] = useState('');
  const [chapter, setChapter] = useState('');
  const [topic, setTopic] = useState('');

  const { chapters, loading: chaptersLoading } = useStudentChapters({
    subject: subject || undefined,
  });
  const { topics, loading: topicsLoading } = useStudentTopics({
    subject: subject || undefined,
    chapter: chapter || undefined,
  });

  const wrongQuestionIds = useMemo(() => {
    const ids = new Set<string>();
    results.forEach((exam) => {
      if (!exam.result) return;
      Object.entries(exam.result).forEach(([questionId, answer]) => {
        if (answer?.isCorrect === false) ids.add(questionId);
      });
    });
    return Array.from(ids);
  }, [results]);

  const {
    questions,
    loading: questionsLoading,
    error: questionsError,
  } = useQuestionsByIds(wrongQuestionIds);

  const questionsById = useMemo(() => {
    const map = new Map(questions.map((q) => [q.id, q]));
    return map;
  }, [questions]);

  const wrongItems = useMemo(() => {
    const latestByQuestion = new Map<string, WrongAnswerItem>();

    const sortedResults = [...results].sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );

    sortedResults.forEach((exam) => {
      if (!exam.result) return;
      Object.entries(exam.result).forEach(([questionId, resultAnswer]) => {
        if (resultAnswer?.isCorrect !== false) return;
        if (latestByQuestion.has(questionId)) return;

        const question = questionsById.get(questionId);
        if (!question) return;

        latestByQuestion.set(questionId, {
          questionId,
          question,
          resultAnswer,
          examResultId: exam.id,
          chapterName: exam.chapter,
          difficulty: exam.difficulty,
          createdAt: exam.createdAt,
        });
      });
    });

    return Array.from(latestByQuestion.values());
  }, [results, questionsById]);

  const filteredItems = useMemo(() => {
    return wrongItems.filter((item) => {
      if (subject && item.question.subject !== subject) return false;
      if (chapter && item.question.chapter !== chapter) return false;
      if (topic && item.question.topic !== topic) return false;
      return true;
    });
  }, [wrongItems, subject, chapter, topic]);

  const handleSubjectChange = (value: string) => {
    setSubject(value);
    setChapter('');
    setTopic('');
  };

  const handleChapterChange = (value: string) => {
    setChapter(value);
    setTopic('');
  };

  const clearFilters = () => {
    setSubject('');
    setChapter('');
    setTopic('');
  };

  const loading = resultsLoading || questionsLoading;

  if (loading) return <CimLoader fullPage />;

  return (
    <div className="mt-4 max-w-4xl mx-auto pb-10">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-6">
        <div>
          <h1 className="text-xl font-bold">Wrong answers</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Questions you missed across past exams
            {` · ${filteredItems.length} shown`}
          </p>
        </div>
        <Link to="/student/history">
          <Button variant="outline">Back to history</Button>
        </Link>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        <div>
          <Label htmlFor="wrong-subject" className="mb-1.5 block">
            Subject
          </Label>
          <select
            id="wrong-subject"
            className={selectClassName}
            value={subject}
            onChange={(e) => handleSubjectChange(e.target.value)}
          >
            <option value="">All subjects</option>
            {SUBJECTS.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </div>

        <div>
          <Label htmlFor="wrong-chapter" className="mb-1.5 block">
            Chapter
          </Label>
          <select
            id="wrong-chapter"
            className={selectClassName}
            value={chapter}
            disabled={!subject || chaptersLoading}
            onChange={(e) => handleChapterChange(e.target.value)}
          >
            <option value="">All chapters</option>
            {chapters.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <Label htmlFor="wrong-topic" className="mb-1.5 block">
            Topic
          </Label>
          <select
            id="wrong-topic"
            className={selectClassName}
            value={topic}
            disabled={!chapter || topicsLoading}
            onChange={(e) => setTopic(e.target.value)}
          >
            <option value="">All topics</option>
            {topics.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-end">
          <Button
            type="button"
            variant="outline"
            className="w-full"
            onClick={clearFilters}
          >
            Clear filters
          </Button>
        </div>
      </div>

      {(resultsError || questionsError) && (
        <div className="mb-4 p-3 rounded-sm bg-red-50 text-red-700 text-sm">
          {resultsError || questionsError}
        </div>
      )}

      {filteredItems.length === 0 && !resultsError && !questionsError && (
        <div className="p-8 text-center text-muted-foreground border rounded-sm">
          {wrongItems.length === 0
            ? 'No wrong answers yet — nice work!'
            : 'No wrong answers match these filters.'}
        </div>
      )}

      {filteredItems.map((item) => (
        <div key={item.questionId}>
          <div className="text-xs text-muted-foreground mb-1 px-1">
            Last missed {new Date(item.createdAt).toLocaleString()}
            {item.chapterName ? ` · ${item.chapterName}` : ''}
            {' · '}
            <Link
              to={`/student/history/${item.examResultId}`}
              className="underline hover:text-foreground"
            >
              View exam
            </Link>
          </div>
          <QuestionReview
            question={item.question}
            resultAnswer={item.resultAnswer}
          />
        </div>
      ))}
    </div>
  );
}
