import { Question } from '../../../types/types';
import { RadioGroup, RadioGroupItem } from 'cim-atoms';
import { replaceLatexWithEquations } from '@/helpers/regexHelpers';

interface Props {
  id: string;
  options: Question['options'];
  value: string;
  onChange: (value: string) => void;
  disabled: boolean;
}

export default function MCQOption({
  id,
  options,
  onChange,
  value,
  disabled,
}: Props) {
  return (
    <RadioGroup onValueChange={onChange} value={value} className="gap-3">
      {options.map((option) => {
        const optionId = `${id}-${option.id}`;
        return (
          // The whole card is the label, so the full width is a tap target
          <label
            key={option.id}
            htmlFor={optionId}
            className="flex items-start gap-3 rounded-lg border border-border bg-card p-4 min-h-14 cursor-pointer transition-colors hover:bg-muted/60 has-[[data-state=checked]]:border-primary has-[[data-state=checked]]:bg-primary/10 has-[[data-state=checked]]:ring-1 has-[[data-state=checked]]:ring-primary has-[:disabled]:cursor-default"
          >
            <RadioGroupItem
              className="mt-0.5 shrink-0"
              value={optionId}
              id={optionId}
              disabled={disabled}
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
    </RadioGroup>
  );
}
