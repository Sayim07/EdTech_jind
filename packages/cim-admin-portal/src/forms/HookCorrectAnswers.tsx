import { Controller } from "react-hook-form";
import Select, { MultiValue, SingleValue } from 'react-select';

type Option = {
  label: string;
  value: string;
}
export function MCQCorrectOption({ control, options = [] }: { control: any, options: any[] }) {
  if (options.length === 0) return null;
  const selectOptions = options.map((_: unknown, index: number) => ({ value: `option${index + 1}`, label: `option${index + 1}` }));
  return (
    <Controller name="correctAnswer" control={control} render={({ field }) => {

      const defaultIndex = field.value && parseInt(field.value[field.value.length - 1]);
      const defaultValue = defaultIndex ? selectOptions[defaultIndex - 1] : undefined;

      return (
        <Select options={selectOptions} onChange={(opt: SingleValue<Option>) => field.onChange(opt?.value)} value={defaultValue} />
      )
    }} />
  );
}

export function MSQCorrectOption({ control, options = [] }: { control: any, options: any[] }) {
  if (options.length === 0) return null;

  const selectOptions = options.map((_: unknown, index: number) => ({ value: `option${index + 1}`, label: `option${index + 1}` }));
  return (
    <Controller name="correctAnswer" control={control} render={({ field }) => {
      const defaultValues = field.value && Array.isArray(field.value) ? field.value.map((val: string) => {
        const idx = parseInt(val[val.length - 1]);
        return selectOptions[idx - 1];
      }) : [];

      const handleChange = (values: MultiValue<Option>) => {
        field.onChange(values.map(val => val.value))
      }

      return (
        <Select isMulti options={selectOptions} onChange={handleChange} defaultValue={defaultValues} />
      )
    }} />
  );
}
