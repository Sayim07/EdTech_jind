import { Copy } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from 'cim-atoms';

export const LEVELS = ['Easy', 'Medium', 'Hard'] as const;
export type Level = (typeof LEVELS)[number];

const CHOSEN: Record<Level, string> = {
  Easy: 'border-emerald-600 bg-emerald-600 text-white',
  Medium: 'border-amber-500 bg-amber-500 text-black',
  Hard: 'border-red-600 bg-red-600 text-white',
};

/** Easy, Medium or Hard in one tap. */
export function DifficultyPicker({ value, onChange, label, size = 'large' }: { value?: string; onChange: (level: Level) => void; label: string; size?: 'large' | 'small' }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex shrink-0 gap-1.5">
      {LEVELS.map((level) => {
        const on = value?.toLowerCase() === level.toLowerCase();
        return (
          <button
            key={level}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(level)}
            className={cn('rounded-md border font-semibold', size === 'large' ? 'h-11 min-w-24 px-4 text-sm' : 'h-8 px-2.5 text-xs', on ? CHOSEN[level] : 'border-border bg-card text-muted-foreground hover:bg-muted')}
          >
            {level}
          </button>
        );
      })}
    </div>
  );
}

/** Every question has its own ID; tapping it copies it. */
export function QuestionId({ id }: { id: string }) {
  return (
    <button
      type="button"
      title="Copy the question ID"
      onClick={() => void navigator.clipboard.writeText(id).then(() => toast.success('Question ID copied'))}
      className="inline-flex items-center gap-1 rounded font-mono text-xs text-muted-foreground hover:text-primary"
    >
      ID {id} <Copy className="h-3 w-3" />
    </button>
  );
}
