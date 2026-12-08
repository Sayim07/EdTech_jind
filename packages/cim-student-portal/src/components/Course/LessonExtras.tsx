import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Award, Bookmark, MessagesSquare, NotebookPen } from 'lucide-react';
import { toast } from 'sonner';
import { Button, Textarea, cn } from 'cim-atoms';
import { ChatThread } from 'cim-atoms/connected/chat';
import { db, doc, getDoc, rpc, setDoc } from 'cim-cloud';
import { useAuthStore } from '@/store/auth';

interface Note {
  text?: string;
  bookmarked?: boolean;
}

interface Props {
  courseId: string;
  courseTitle: string;
  lessonId: string;
  lessonTitle: string;
  finished: boolean;
}

const fail = (e: unknown) => toast.error(e instanceof Error ? e.message : 'That did not work');

function NoteBox({ saved, onSave, busy }: { saved: string; onSave: (text: string) => void; busy: boolean }) {
  const [text, setText] = useState(saved);
  return (
    <div>
      <Textarea aria-label="Your private note" placeholder="Only you can see this." rows={5} maxLength={5000} value={text} onChange={(e) => setText(e.target.value)} />
      <Button className="mt-2 h-10" loading={busy} disabled={text === saved} onClick={() => onSave(text)}>Save note</Button>
    </div>
  );
}

/** Under each lesson: bookmark, private notes, doubts for teachers and classmates, certificate. */
export default function LessonExtras({ courseId, courseTitle, lessonId, lessonTitle, finished }: Props) {
  const user = useAuthStore((s) => s.user)!;
  const qc = useQueryClient();
  const [tab, setTab] = useState<'' | 'notes' | 'doubts'>('');
  const key = ['note', user.id, lessonId];
  const note = useQuery({ queryKey: key, queryFn: async () => ((await getDoc(doc(db, 'notes', `${user.id}_${lessonId}`))).data() ?? {}) as Note });

  const save = useMutation({
    mutationFn: (changes: Note) =>
      setDoc(doc(db, 'notes', `${user.id}_${lessonId}`), { userId: user.id, courseId, courseTitle, lessonId, lessonTitle, ...note.data, ...changes, updatedAt: Date.now() }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: key });
      void qc.invalidateQueries({ queryKey: ['bookmarks'] });
    },
    onError: fail,
  });
  const claim = useMutation({
    mutationFn: () => rpc<{ code: string }>('claimCertificate', { courseId }),
    onSuccess: (r) => window.location.assign(`/verify/${r.code}`),
    onError: fail,
  });

  if (user.role !== 'student') return null;
  const marked = !!note.data?.bookmarked;

  return (
    <div className="mt-4">
      {finished && (
        <div className="mb-3 flex flex-wrap items-center gap-3 rounded-lg border border-success/40 bg-success/10 p-4">
          <Award className="h-6 w-6 text-success" />
          <p className="flex-1 text-sm font-semibold">You finished every lesson in this course.</p>
          <Button className="h-10" loading={claim.isPending} onClick={() => claim.mutate()}>Get certificate</Button>
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" className="h-10" aria-pressed={marked} disabled={note.isLoading} onClick={() => save.mutate({ bookmarked: !marked })}>
          <Bookmark className={cn(marked && 'fill-primary text-primary')} /> {marked ? 'Saved' : 'Save lesson'}
        </Button>
        <Button variant={tab === 'notes' ? 'secondary' : 'outline'} className="h-10" aria-expanded={tab === 'notes'} onClick={() => setTab(tab === 'notes' ? '' : 'notes')}>
          <NotebookPen /> My notes
        </Button>
        <Button variant={tab === 'doubts' ? 'secondary' : 'outline'} className="h-10" aria-expanded={tab === 'doubts'} onClick={() => setTab(tab === 'doubts' ? '' : 'doubts')}>
          <MessagesSquare /> Doubts
        </Button>
      </div>
      {tab === 'notes' && note.data && <div className="mt-3"><NoteBox key={lessonId} saved={note.data.text ?? ''} busy={save.isPending} onSave={(text) => save.mutate({ text })} /></div>}
      {tab === 'doubts' && (
        <div className="mt-3 h-96 overflow-hidden rounded-xl border border-border bg-card">
          <ChatThread room={`lesson:${courseId}:${lessonId}`} meId={user.id} className="h-full" />
        </div>
      )}
    </div>
  );
}
