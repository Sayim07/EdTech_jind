import { useMutation } from '@tanstack/react-query';
import { Download } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from 'cim-atoms';
import { getDb } from '@/backend/db';

/** Saves the whole question bank to a file on this computer. `npm run db:import` can load it again. */
export default function BackupButton() {
  const backup = useMutation({
    mutationFn: async () => {
      const { database, collection, getDocs } = await getDb();
      const file: Record<string, { id: string; data: unknown }[]> = {};
      for (const name of ['chapters', 'topics', 'questions']) {
        const snap = await getDocs(collection(database, name));
        file[name] = snap.docs.map((d) => ({ id: d.id, data: d.data() }));
      }
      const url = URL.createObjectURL(new Blob([JSON.stringify(file)], { type: 'application/json' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = `cimindia-questions-${new Date().toISOString().slice(0, 10)}.json`;
      link.click();
      URL.revokeObjectURL(url);
      return file.questions.length;
    },
    onSuccess: (count) => toast.success(`Saved ${count.toLocaleString('en-IN')} questions to your downloads.`),
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Backup failed'),
  });

  return (
    <Button size="lg" variant="outline" onClick={() => backup.mutate()} loading={backup.isPending} disabled={backup.isPending}>
      <Download /> Download question backup
    </Button>
  );
}
