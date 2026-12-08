import { useEffect, useState } from 'react';
import { Checkbox } from 'cim-atoms';
import { Question } from '../../../types/types';
import { replaceLatexWithEquations } from '@/helpers/regexHelpers';

interface Props {
  id: string;
  options: Question['options'];
  value: string[];
  onChange: (value: string[]) => void;
  disabled: boolean;
}

export default function MSQOption({
  id,
  options,
  value,
  onChange,
  disabled,
}: Props) {
  const [selected, setSelected] = useState<string[]>(value);

  const toggle = (optionValue: string) => {
    const updated = selected.includes(optionValue)
      ? selected.filter((item) => item !== optionValue)
      : [...selected, optionValue];

    setSelected(updated);
    onChange(updated);
  };

  useEffect(() => {
    if (disabled) setSelected(value);
  }, [disabled, value]);

  return (
    <div className="grid gap-3">
      <p className="text-sm text-muted-foreground">Select all that apply.</p>
      {options.map((option) => {
        const optionId = `${id}-${option.id}`;
        return (
          <label
            key={optionId}
            htmlFor={optionId}
            className="flex items-start gap-3 rounded-lg border border-border bg-card p-4 min-h-14 cursor-pointer transition-colors hover:bg-muted/60 has-[[data-state=checked]]:border-primary has-[[data-state=checked]]:bg-primary/10 has-[[data-state=checked]]:ring-1 has-[[data-state=checked]]:ring-primary has-[:disabled]:cursor-default"
          >
            <Checkbox
              id={optionId}
              className="mt-0.5 shrink-0"
              value={optionId}
              disabled={disabled}
              checked={value.includes(optionId)}
              onCheckedChange={() => toggle(optionId)}
            />
            <span
              className="text-base leading-relaxed"
              dangerouslySetInnerHTML={{
                __html: replaceLatexWithEquations(option.value),
              }}
            />
          </label>
        );
      })}
    </div>
  );
}
