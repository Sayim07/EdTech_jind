import { Button } from 'cim-atoms';
import { reCalculateQuestionsCount } from '@/hooks/admin/reCalculateQuestionsCount';
import { Link } from 'react-router';
import { hasSection, panelOf, panelPath } from '@/lib/panel';
import BackupButton from '@/components/questions/BackupButton';
import QuestionSearch from '@/components/questions/QuestionSearch';

const SUBJECTS = ['physics', 'chemistry', 'biology', 'mathematics'];

function Subjects() {
  const { mutateAsync: recalculateQuestions, isPending: calculatingQuestions } = reCalculateQuestionsCount();

  return (
    <div className='max-w-6xl mx-auto'>
      <QuestionSearch />

      <div className="grid grid-cols-2 gap-4">
        {SUBJECTS.map((subject) => (
          <SubjectCard key={subject} subject={subject} />
        ))}
      </div>

      <div className="flex gap-2 mt-8 flex-wrap">
        <Link to={panelPath('/question-bank/unmapped')}>
          <Button size="lg" variant="outline">Unmapped questions</Button>
        </Link>

        <Link to={panelPath('/review')}>
          <Button size="lg">Questions for Review</Button>
        </Link>

        {hasSection(panelOf(window.location.pathname), panelPath('/messages')) && (
          <Link to={panelPath('/messages')}>
            <Button size="lg">Show feedbacks</Button>
          </Link>
        )}

        {hasSection(panelOf(window.location.pathname), panelPath('/users')) && (
          <Link to={panelPath('/users')}>
            <Button size="lg">Users</Button>
          </Link>
        )}

        <Button size="lg" onClick={() => { recalculateQuestions(); }} loading={calculatingQuestions} disabled={calculatingQuestions}>Re-Calculate Questions</Button>

        <Link to={panelPath('/upload')} className="inline-flex h-11 items-center rounded-md border border-border bg-card px-4 text-sm font-medium hover:bg-muted">Bulk upload</Link>
          <BackupButton />
      </div>
    </div>
  );
}

export default Subjects;

const SubjectCard = ({ subject }: { subject: string }) => {
  return (
    <div className="p-6 shadow-md flex justify-between items-center border bg-card rounded-sm items-center hover:shadow-lg transition-all">
      <div className="capitalize font-bold text-2xl">{subject}</div>

      <Link to={`${panelPath()}/${subject}`}>
        <Button className="w-32" size="lg">
          Visit
        </Button>
      </Link>
    </div>
  );
};
