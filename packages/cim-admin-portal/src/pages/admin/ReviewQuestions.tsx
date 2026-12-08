import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { Question } from '@/types/types';
import { useReviewQuestions } from '@/hooks/useReviewQuestions';
import { useChapters } from '@/hooks/useChapters';
import { useTopics } from '@/hooks/useTopics';
import { replaceLatexWithEquations } from '@/helpers/regexHelpers';
import { Button, Label, CimLoader } from 'cim-atoms';
import { panelPath } from '@/lib/panel';

const SUBJECTS = ['physics', 'chemistry', 'biology', 'mathematics'];

const selectClassName =
  'w-full p-2 px-3 border rounded-sm bg-card capitalize disabled:opacity-50 disabled:cursor-not-allowed';

function ReviewQuestions() {
  const navigate = useNavigate();
  const [subject, setSubject] = useState('');
  const [chapter, setChapter] = useState('');
  const [topic, setTopic] = useState('');
  const [search, setSearch] = useState('');

  const { chapters, loading: chaptersLoading } = useChapters({
    subject: subject || undefined,
  });
  const { topics, loading: topicsLoading } = useTopics({
    subject: subject || undefined,
    chapter: chapter || undefined,
  });
  const { questions, loading } = useReviewQuestions({
    subject: subject || undefined,
    chapter: chapter || undefined,
    topic: topic || undefined,
  });

  const filteredQuestions = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return questions;
    return questions.filter(
      (q) =>
        q.question?.toLowerCase().includes(term) ||
        q.type?.toLowerCase().includes(term) ||
        q.subject?.toLowerCase().includes(term) ||
        q.difficulty?.toLowerCase().includes(term),
    );
  }, [questions, search]);

  const handleSubjectChange = (value: string) => {
    setSubject(value);
    setChapter('');
    setTopic('');
  };

  const handleChapterChange = (value: string) => {
    setChapter(value);
    setTopic('');
  };

  const handleEdit = (question: Question) => {
    const params = new URLSearchParams({
      subject: question.subject,
      chapter: question.chapter,
      topic: question.topic,
    });
    navigate(`${panelPath()}/questions/${question.id}?${params.toString()}`);
  };

  const clearFilters = () => {
    setSubject('');
    setChapter('');
    setTopic('');
    setSearch('');
  };

  return (
    <div className="max-w-7xl mx-auto">
      <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold">Questions for Review</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Questions marked as needing further review
            {!loading && ` · ${filteredQuestions.length} shown`}
          </p>
        </div>
        <Link to={panelPath('')}>
          <Button variant="outline">Back to subjects</Button>
        </Link>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
        <div>
          <Label htmlFor="review-subject" className="mb-1.5 block">
            Subject
          </Label>
          <select
            id="review-subject"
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
          <Label htmlFor="review-chapter" className="mb-1.5 block">
            Chapter
          </Label>
          <select
            id="review-chapter"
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
          <Label htmlFor="review-topic" className="mb-1.5 block">
            Topic
          </Label>
          <select
            id="review-topic"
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

        <div>
          <Label htmlFor="review-search" className="mb-1.5 block">
            Search
          </Label>
          <input
            id="review-search"
            placeholder="Search question text or type"
            className="w-full p-2 px-3 border rounded-sm"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {(subject || chapter || topic || search) && (
        <div className="mb-4">
          <Button variant="ghost" size="sm" onClick={clearFilters}>
            Clear filters
          </Button>
        </div>
      )}

      {loading && <CimLoader fullPage />}

      {!loading && filteredQuestions.length === 0 && (
        <div className="border bg-muted/50 p-8 text-center text-muted-foreground rounded-sm">
          No questions up for review
          {(subject || chapter || topic) && ' with the selected filters'}.
        </div>
      )}

      {filteredQuestions.map((question, index) => (
        <div
          key={question.id}
          className="shadow-sm mb-3 border bg-muted p-4"
        >
          <div className="flex justify-between gap-2 flex-wrap md:flex-nowrap">
            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap gap-2 text-xs text-muted-foreground mb-2 capitalize">
                <span className="bg-card border px-2 py-0.5 rounded-sm">
                  {question.subject}
                </span>
                <span className="bg-card border px-2 py-0.5 rounded-sm">
                  {question.difficulty}
                </span>
                <span className="bg-card border px-2 py-0.5 rounded-sm">
                  {question.type}
                </span>
              </div>
              <div
                className="overflow-hidden"
                dangerouslySetInnerHTML={{
                  __html: replaceLatexWithEquations(question.question),
                }}
              />
            </div>

            <div className="flex flex-row md:flex-col justify-between gap-4 w-full md:w-max items-center md:items-end">
              <div className="text-right font-bold text-muted-foreground/50 text-4xl">
                {index + 1}
              </div>
              <Button onClick={() => handleEdit(question)}>Edit</Button>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export default ReviewQuestions;
