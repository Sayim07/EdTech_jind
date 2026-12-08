import { SUBJECTS } from 'cim-atoms';
import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { Button, Input, Textarea } from 'cim-atoms';
import { collection, db, doc, getDocs, query, rpc, where, writeBatch } from 'cim-cloud';
import { Card, Field, NativeSelect, PageHeader } from '@/components/ui/kit';
import { COLUMNS, parseQuestions } from '@/lib/csv';
import { DifficultyPicker, LEVELS, type Level } from '@/components/questions/Difficulty';

const stamp = () => Date.now();

const CHUNK = 20;

const named = async (name: string, field: string, value: string) =>
  (await getDocs(query(collection(db, name), where(field, '==', value)))).docs
    .map((d) => ({ id: d.id, name: String(d.data().name) }))
    .sort((a, b) => a.name.localeCompare(b.name));

function sample() {
  const rows = [COLUMNS.join(','), '"Which of the four Ps covers discounts?",Product,Price,Place,Promotion,B,MCQ,Easy,"Think about what the buyer pays.","A discount changes the price.",,Certificate,2026'];
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([rows.join('\n')], { type: 'text/csv' }));
  a.download = 'questions-sample.csv';
  a.click();
  URL.revokeObjectURL(a.href);
}

/** Many questions at once, into one chapter and topic. */
export default function BulkUpload() {
  const [subject, setSubject] = useState('');
  const [chapter, setChapter] = useState('');
  const [topic, setTopic] = useState('');
  const [text, setText] = useState('');
  const [progress, setProgress] = useState<number | null>(null);
  // Levels chosen here, by row number; they win over the difficulty column
  const [levels, setLevels] = useState<Record<number, Level>>({});

  const chapters = useQuery({ queryKey: ['bulk-chapters', subject], enabled: !!subject, queryFn: () => named('chapters', 'subject', subject) });
  const topics = useQuery({ queryKey: ['bulk-topics', chapter], enabled: !!chapter, queryFn: () => named('topics', 'chapter', chapter) });
  const rows = useMemo(() => (text.trim() ? parseQuestions(text) : []), [text]);
  const good = rows.filter((r) => r.data);
  const bad = rows.filter((r) => r.error);
  const levelOf = (r: (typeof good)[number]) => levels[r.line] ?? (r.data!.difficulty as Level);
  const load = (value: string) => {
    setText(value);
    setLevels({});
  };

  const upload = async () => {
    setProgress(0);
    let done = 0;
    try {
      for (let i = 0; i < good.length; i += CHUNK) {
        const batch = writeBatch(db);
        for (const row of good.slice(i, i + CHUNK)) {
          batch.set(doc(collection(db, 'questions')), { ...row.data, difficulty: levelOf(row), subject, chapter, topic, createdAt: stamp(), updatedAt: stamp() });
        }
        await batch.commit();
        done = Math.min(good.length, i + CHUNK);
        setProgress(done);
      }
      await rpc('calculateQuestionCount');
      toast.success(`${done} questions added`);
      load('');
    } catch (e) {
      // Say how far it got, so the same rows are not uploaded twice
      toast.error(`${e instanceof Error ? e.message : 'Upload failed'} ${done} of ${good.length} were saved.`, { duration: 10000 });
    } finally {
      setProgress(null);
    }
  };

  return (
    <div>
      <PageHeader
        title="Bulk question upload"
        subtitle="From a CSV file (in Excel: Save as → CSV UTF-8), or paste the cells straight from Excel."
        actions={
          <Button variant="outline" className="h-11" onClick={sample}>
            <Download /> Sample file
          </Button>
        }
      />
      <Card className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Subject" htmlFor="bu-s">
            <NativeSelect id="bu-s" value={subject} onChange={(e) => { setSubject(e.target.value); setChapter(''); setTopic(''); }}>
              <option value="">Choose…</option>
              {SUBJECTS.map((s) => <option key={s} value={s}>{s[0].toUpperCase() + s.slice(1)}</option>)}
            </NativeSelect>
          </Field>
          <Field label="Chapter" htmlFor="bu-c">
            <NativeSelect id="bu-c" value={chapter} onChange={(e) => { setChapter(e.target.value); setTopic(''); }}>
              <option value="">Choose…</option>
              {chapters.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </NativeSelect>
          </Field>
          <Field label="Topic" htmlFor="bu-t">
            <NativeSelect id="bu-t" value={topic} onChange={(e) => setTopic(e.target.value)}>
              <option value="">Choose…</option>
              {topics.data?.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </NativeSelect>
          </Field>
        </div>
        <Field label="CSV file" htmlFor="bu-f">
          <Input id="bu-f" type="file" accept=".csv,.tsv,.txt,text/csv" className="h-11" onChange={async (e) => load((await e.target.files?.[0]?.text()) ?? '')} />
        </Field>
        <Field label="Or paste here (first row = column names)" htmlFor="bu-p" hint={COLUMNS.join(', ')}>
          <Textarea id="bu-p" rows={6} className="font-mono text-xs" value={text} onChange={(e) => load(e.target.value)} />
        </Field>

        {rows.length > 0 && (
          <div className="space-y-2 text-sm">
            <p className="font-semibold">{good.length} ready · {bad.length} with problems</p>
            {bad.length > 0 && (
              <ul className="max-h-48 space-y-1 overflow-y-auto rounded-lg border border-destructive/40 p-3">
                {bad.map((r) => <li key={r.line}><strong>Row {r.line}:</strong> {r.error} <span className="text-muted-foreground">{r.preview}</span></li>)}
              </ul>
            )}
            {good.length > 0 && (
              <>
                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-semibold">Set every question to</span>
                  <DifficultyPicker size="small" label="Difficulty of every question" onChange={(level) => setLevels(Object.fromEntries(good.map((r) => [r.line, level])))} />
                  <span className="text-muted-foreground">{LEVELS.map((l) => `${l} ${good.filter((r) => levelOf(r) === l).length}`).join(' · ')}</span>
                </div>
                <ul className="max-h-96 divide-y divide-border overflow-y-auto rounded-lg border border-border px-3">
                  {good.map((r) => (
                    <li key={r.line} className="flex flex-col gap-2 py-2 sm:flex-row sm:items-center sm:justify-between">
                      <span className="min-w-0 truncate">{r.preview}</span>
                      <DifficultyPicker size="small" label={`Difficulty of row ${r.line}`} value={levelOf(r)} onChange={(level) => setLevels((all) => ({ ...all, [r.line]: level }))} />
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        )}

        <Button className="h-11" disabled={!topic || !good.length || progress !== null} onClick={upload}>
          <Upload /> {progress === null ? `Add ${good.length || ''} questions` : `Saved ${progress} of ${good.length}…`}
        </Button>
        {bad.length > 0 && good.length > 0 && <p className="text-xs text-muted-foreground">Rows with problems are skipped.</p>}
      </Card>
    </div>
  );
}
