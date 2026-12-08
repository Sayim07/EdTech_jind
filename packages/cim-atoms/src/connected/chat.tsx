import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, MessageSquare, Send, Users } from 'lucide-react';
import { toast } from 'sonner';
import { rpc } from 'cim-cloud';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { cn } from '../lib/utils';

interface Message {
  id: string;
  at: number;
  userId: string;
  name: string;
  role: string;
  text: string;
}

interface Room {
  id: string;
  title: string;
  kind: 'course' | 'batch' | 'direct';
  lastAt: number;
  last: string;
  unread: number;
}

interface Rooms {
  rooms: Room[];
  teachers: { id: string; name: string; role: string }[];
}

const when = (at: number) => new Date(at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

/** One conversation. Asks for new messages every few seconds while the page is in view. */
export function ChatThread({ room, meId, className }: { room: string; meId: string; className?: string }) {
  const qc = useQueryClient();
  const [text, setText] = useState('');
  const end = useRef<HTMLDivElement>(null);
  const key = ['chat', room];

  const { data, error, isLoading } = useQuery({
    queryKey: key,
    queryFn: () => rpc<{ messages: Message[] }>('chatMessages', { room }),
    refetchInterval: 6000,
    refetchIntervalInBackground: false,
  });
  const messages = data?.messages ?? [];

  useEffect(() => {
    end.current?.scrollIntoView({ block: 'nearest' });
  }, [messages.length]);

  const send = useMutation({
    mutationFn: (value: string) => rpc('chatSend', { room, text: value }),
    onSuccess: () => {
      setText('');
      void qc.invalidateQueries({ queryKey: key });
      void qc.invalidateQueries({ queryKey: ['chat-rooms'] });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : 'Could not send'),
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (text.trim() && !send.isPending) send.mutate(text.trim());
  };

  return (
    <div className={cn('flex min-h-0 flex-col', className)}>
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3">
        {isLoading && <p className="text-sm text-muted-foreground">Loading…</p>}
        {error && <p role="alert" className="text-sm text-destructive">{error.message}</p>}
        {!isLoading && !error && !messages.length && <p className="py-6 text-center text-sm text-muted-foreground">No messages yet. Say hello.</p>}
        {messages.map((m) => {
          const mine = m.userId === meId;
          return (
            <div key={m.id} className={cn('flex flex-col', mine ? 'items-end' : 'items-start')}>
              <p className="mb-0.5 text-xs text-muted-foreground">
                {mine ? 'You' : m.name}
                {!mine && ['faculty', 'admin', 'developer'].includes(m.role) && ' · Teacher'} · {when(m.at)}
              </p>
              <p className={cn('max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2 text-sm', mine ? 'bg-primary text-primary-foreground' : 'bg-muted')}>{m.text}</p>
            </div>
          );
        })}
        <div ref={end} />
      </div>
      <form onSubmit={submit} className="flex gap-2 border-t border-border p-3">
        <Input aria-label="Message" placeholder="Write a message" maxLength={1000} className="h-11" value={text} onChange={(e) => setText(e.target.value)} />
        <Button type="submit" className="h-11" aria-label="Send" loading={send.isPending} disabled={!text.trim()}>
          <Send />
        </Button>
      </form>
    </div>
  );
}

/** All chats: course and batch groups, and one-to-one with teachers. */
export function ChatScreen({ meId, isStaff }: { meId: string; isStaff?: boolean }) {
  const [params, setParams] = useSearchParams();
  const active = params.get('room') || '';
  const { data, error } = useQuery({ queryKey: ['chat-rooms'], queryFn: () => rpc<Rooms>('chatRooms'), refetchInterval: 20000 });
  const rooms = data?.rooms ?? [];
  const teachers = data?.teachers ?? [];
  const open = (room: string) => setParams(room ? { room } : {});

  const teacherId = active.startsWith('dm:') ? active.split(':')[2] : '';
  const title = rooms.find((r) => r.id === active)?.title ?? teachers.find((t) => t.id === teacherId)?.name ?? 'Chat';

  return (
    <div className="grid h-[calc(100dvh-13rem)] min-h-96 overflow-hidden rounded-xl border border-border bg-card md:grid-cols-[18rem_1fr]">
      <aside className={cn('min-h-0 overflow-y-auto border-border md:border-r', active && 'hidden md:block')}>
        {!isStaff && teachers.length > 0 && (
          <div className="border-b border-border p-3">
            <label className="text-xs font-semibold text-muted-foreground" htmlFor="new-chat">
              Ask a teacher
            </label>
            <select
              id="new-chat"
              className="mt-1 h-11 w-full rounded-md border border-input bg-background px-3 text-sm"
              value=""
              onChange={(e) => e.target.value && open(`dm:${meId}:${e.target.value}`)}
            >
              <option value="">Choose a teacher…</option>
              {teachers.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>
        )}
        {error && <p role="alert" className="p-3 text-sm text-destructive">{error.message}</p>}
        {data && !rooms.length && <p className="p-4 text-sm text-muted-foreground">No chats yet. Join a course to get its group chat.</p>}
        <ul>
          {rooms.map((r) => (
            <li key={r.id}>
              <button type="button" onClick={() => open(r.id)} className={cn('flex w-full items-center gap-3 border-b border-border p-3 text-left hover:bg-muted', active === r.id && 'bg-secondary')}>
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-muted">
                  {r.kind === 'direct' ? <MessageSquare className="h-5 w-5" /> : <Users className="h-5 w-5" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{r.title}</span>
                  <span className="block truncate text-xs text-muted-foreground">{r.last || (r.kind === 'direct' ? 'Private chat' : 'Group chat')}</span>
                </span>
                {r.unread > 0 && <span className="rounded-full bg-destructive px-2 py-0.5 text-xs font-bold text-white">{r.unread}</span>}
              </button>
            </li>
          ))}
        </ul>
      </aside>

      <section className={cn('flex min-h-0 flex-col', !active && 'hidden md:flex')}>
        {active ? (
          <>
            <header className="flex items-center gap-2 border-b border-border p-3">
              <button type="button" aria-label="Back to chats" className="md:hidden" onClick={() => open('')}>
                <ArrowLeft className="h-5 w-5" />
              </button>
              <h2 className="truncate font-bold">{title}</h2>
            </header>
            <ChatThread key={active} room={active} meId={meId} className="flex-1" />
          </>
        ) : (
          <p className="m-auto text-sm text-muted-foreground">Pick a chat.</p>
        )}
      </section>
    </div>
  );
}
