import { useState } from 'react';
import { Question } from '../../types/types';
import { useNavigate, useParams } from 'react-router';
import { useQuestions } from '../../hooks/useQuestions';
import { deleteQuestionMutation } from '../../hooks/mutations/deleteQuestionMutation';
import { setQuestionMutation } from '../../hooks/mutations/setQuestionMutation';
import { replaceLatexWithEquations } from '@/helpers/regexHelpers';
import { Button, ConfirmDialog, CimLoader } from 'cim-atoms';
import QuestionTopicChange from '@/components/admin/QuestionTopicChange';
import { useTopics } from '@/hooks/useTopics';
import { getDb } from '@/backend/db';
import { handleError } from '@/lib/error';
import { panelPath } from '@/lib/panel';


function Questions() {
  const { subject, chapter, topic } = useParams<{
    subject: string;
    chapter: string;
    topic: string;
  }>();
  const navigate = useNavigate();

  const [search, setSearch] = useState('');
  const { topics } = useTopics({ subject: subject, chapter: chapter });

  const { questions, loading } = useQuestions({ subject, chapter, topic });

  const updateQuestionTopic = async (questionId: string, topic: string) => {
    try {
      const database = await getDb();
      const qCol = database.collection(database.database, 'questions');
      const qDoc = database.doc(qCol, questionId);
      await database.updateDoc(qDoc, { topic });
    } catch (err) {
      handleError('Some error occured');
    }
  };

  const queryParams = `subject=${subject}&chapter=${chapter}&topic=${topic}`;
  const handleCreate = () => navigate(`${panelPath()}/questions/new?${queryParams}`);
  const handleEdit = (question: Question) => navigate(`${panelPath()}/questions/${question.id}?${queryParams}`);
  const setMutation = setQuestionMutation(
    { subject, topic, chapter },
  );
  const deleteMutation = deleteQuestionMutation();

  const filteredQuestions = questions.filter((q) => {
    return (
      q.question.toLowerCase().includes(search.toLowerCase()) ||
      q.type.toLowerCase().includes(search.toLowerCase())
    );
  });

  return (
    <div className="max-w-7xl mx-auto">
      <div className="flex justify-between mb-4">
        <input
          placeholder="Search"
          className="p-2 px-4 min-w-72 border rounded-sm"
          onChange={(e) => setSearch(e.target.value)}
        />

        <Button onClick={handleCreate}>Create Question</Button>
      </div>

      {loading && <CimLoader fullPage />}
      {!loading && questions.length == 0 && (<div>No questions found</div>)}
      {filteredQuestions.map((question, index) => (
        <div
          key={question.id}
          className="shadow-sm mb-3 border bg-muted p-4"
        >
          <div className="flex justify-between gap-2 flex-wrap md:flex-nowrap">
            <div
              className="overflow-hidden flex-1"
              dangerouslySetInnerHTML={{
                __html: replaceLatexWithEquations(question.question),
              }}
            />

            <div className="flex flex-row md:flex-col justify-between gap-8 w-full md:w-max items-center md:items-end">
              <div className="text-right font-bold text-muted-foreground/50 text-4xl">{`${index + 1}`}</div>

              <div className="flex justify-end md:justify-evenly gap-2">
                <QuestionTopicChange
                  topics={topics}
                  onClick={(topic: string) =>
                    updateQuestionTopic(question.id, topic)
                  }
                />
                <Button onClick={() => handleEdit(question)}>Edit</Button>
                <ConfirmDialog
                  title="Are you absolutely sure?"
                  description="This action cannot be undone. This will permanently this quesion"
                  action={() => deleteMutation.mutateAsync(question)}
                >
                  <Button
                    className="w-28 bg-red-400 hover:bg-red-300"
                    loading={setMutation.isPending}
                    disabled={setMutation.isPending}
                  >
                    Delete
                  </Button>
                </ConfirmDialog>
              </div>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export default Questions;
