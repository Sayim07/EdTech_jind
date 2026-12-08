import { Input } from 'cim-atoms';
import { Controller } from 'react-hook-form';

function TopicFields({ control }: { control: any }) {
  return (
    <Controller name="name" control={control} render={({ field, fieldState }) => {
      return (
        <Input {...field} id={field.name} className="mt-1" label="Name" error={fieldState.error?.message} />
      )
    }} />
  )
}

export default TopicFields;
