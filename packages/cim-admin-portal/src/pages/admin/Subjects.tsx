import { PageHeader } from '@/components/ui/kit';
import { SUBJECTS } from 'cim-atoms';
import { Button } from 'cim-atoms';
import { reCalculateQuestionsCount } from '@/hooks/admin/reCalculateQuestionsCount';
import { Link } from 'react-router';
import { hasSection, panelOf, panelPath } from '@/lib/panel';
import BackupButton from '@/components/questions/BackupButton';
import QuestionSearch from '@/components/questions/QuestionSearch';


function Subjects() {
  const { mutateAsync: recalculateQuestions, isPending: calculatingQuestions } = reCalculateQuestionsCount();

  return (
    <div>
      <PageHeader title="Question bank" subtitle="Choose a subject to manage its chapters, topics and questions." />
      <QuestionSearch />

      <div className="grid gap-4 sm:grid-cols-2">
        {SUBJECTS.map((subject) => (
          <SubjectCard key={subject} subject={subject} />
        ))}
      </div>

      <div className="flex gap-2 mt-8 flex-wrap">
        <Link to={panelPath('/question-bank/unmapped')}>
          <Button size="lg" variant="outline">Unmapped questions</Button>
        </Link>

        <Link to={panelPath('/review')}>
          <Button size="lg" variant="outline">Questions for review</Button>
        </Link>

        {hasSection(panelOf(window.location.pathname), panelPath('/feedbacks')) && (
          <Link to={panelPath('/feedbacks')}>
            <Button size="lg" variant="outline">Reported questions</Button>
          </Link>
        )}

        {hasSection(panelOf(window.location.pathname), panelPath('/users')) && (
          <Link to={panelPath('/users')}>
            <Button size="lg" variant="outline">Staff</Button>
          </Link>
        )}

        <Button size="lg" variant="outline" onClick={() => { recalculateQuestions(); }} loading={calculatingQuestions} disabled={calculatingQuestions}>Recalculate question counts</Button>

        <Link to={panelPath('/upload')} className="inline-flex h-10 items-center rounded-md border border-border bg-card px-4 text-sm font-medium hover:bg-muted">Bulk upload</Link>
          <BackupButton />
      </div>
    </div>
  );
}

export default Subjects;

const SubjectCard = ({ subject }: { subject: string }) => {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card p-4 sm:p-5 transition-shadow hover:shadow-md">
      <div className="capitalize font-bold text-lg">{subject}</div>

      <Link to={`${panelPath()}/${subject}`}>
        <Button variant="outline" size="lg" aria-label={`Open ${subject}`}>
          Open
        </Button>
      </Link>
    </div>
  );
};
