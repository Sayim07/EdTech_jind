import { Checkbox, cn } from 'cim-atoms';
import { AREA_NAMES } from '@/lib/panel';

const ALL = Object.keys(AREA_NAMES);

/** Ready-made kinds of teacher; the ticks below can still be changed one by one. */
const PRESETS: [string, string[]][] = [
  ['Full teacher', ALL],
  ['Question setter', ['questions', 'papers']],
  ['Mentor', ['chat', 'assignments', 'announcements', 'live']],
  ['Exam checker', ['proctoring', 'assignments', 'batches']],
];

export default function AreaPicker({ value, onChange }: { value: string[]; onChange: (areas: string[]) => void }) {
  const same = (list: string[]) => list.length === value.length && list.every((a) => value.includes(a));
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {PRESETS.map(([name, list]) => (
          <button key={name} type="button" aria-pressed={same(list)} onClick={() => onChange(list)} className={cn('rounded-full border px-3 py-1.5 text-xs font-semibold', same(list) ? 'border-primary bg-secondary text-primary' : 'border-border')}>
            {name}
          </button>
        ))}
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        {ALL.map((area) => (
          <label key={area} className="flex items-center gap-3 text-sm">
            <Checkbox checked={value.includes(area)} onCheckedChange={(on) => onChange(on === true ? [...value, area] : value.filter((a) => a !== area))} />
            {AREA_NAMES[area]}
          </label>
        ))}
      </div>
    </div>
  );
}
