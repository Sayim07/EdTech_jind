import { useSearchParams } from 'react-router';
import { ProgrammeDirectory } from '@/components/Home/Landing';

export default function Programmes() {
  const [params] = useSearchParams();
  const query = params.get('q') ?? '';
  return (
    <div className="-mx-4 sm:-mx-6 lg:-mx-8">
      <div className="px-4 pt-8 sm:px-6 lg:px-8">
        <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">All programmes</h1>
        <p className="mt-2 text-muted-foreground">Choose one to apply online.</p>
      </div>
      <ProgrammeDirectory key={query} initialQuery={query} title={false} />
    </div>
  );
}
