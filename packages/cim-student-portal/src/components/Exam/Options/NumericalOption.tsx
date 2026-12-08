import { ChangeEvent } from 'react';
import { Label } from 'cim-atoms';

export default function NumericalOption({
  value,
  onChange,
  disabled,
}: {
  value: string;
  onChange: (value: string) => void;
  disabled: boolean;
}) {
  const change = (event: ChangeEvent<HTMLInputElement>) => {
    const newValue = event.target.value;
    if (newValue === '' || /^-?\d*\.?\d*$/.test(newValue)) {
      onChange(newValue);
    }
  };

  return (
    <div>
      <Label htmlFor="answer">Answer</Label>
      <input
        id="answer"
        value={value}
        onChange={change}
        disabled={disabled}
        inputMode="decimal"
        className="w-full border p-2 rounded-sm text-lg mt-1"
      />
    </div>
  );
}
