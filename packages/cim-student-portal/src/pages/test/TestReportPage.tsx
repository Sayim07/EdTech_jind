import { Link, useParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { Button, CimLoader } from 'cim-atoms';
import TestReportView from '@/components/Test/TestReportView';
import { fetchReport } from '@/lib/shop';

export default function TestReportPage() {
  const { attemptId } = useParams();
  const { data, isLoading, isError } = useQuery({
    queryKey: ['report', attemptId],
    queryFn: () => fetchReport(attemptId!),
    enabled: !!attemptId,
    retry: false,
  });

  if (isLoading) return <CimLoader fullPage />;

  if (isError || !data) {
    return (
      <div className="py-20 text-center">
        <h1 className="text-xl font-bold">Report not available</h1>
        <p className="mt-1 text-muted-foreground">It may still be in progress, or it belongs to another account.</p>
        <Button asChild className="mt-5 h-11 px-6">
          <Link to="/student/library">My library</Link>
        </Button>
      </div>
    );
  }

  return <TestReportView report={data} />;
}
