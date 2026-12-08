import { RichTextEditor, RichTextOption } from './RichTextEditor';
import { Button, Input, Label } from 'cim-atoms';
import { Delete } from 'lucide-react';
import { Controller, useFieldArray } from 'react-hook-form';
import { nanoid } from 'nanoid';

export function TextOption({ control }: { control: any }) {
  return (
    <Controller
      control={control}
      name="correctAnswer"
      render={({ field }) => {
        return (
          <div className="my-4">
            <Label htmlFor={field.name} className="mb-1">
              Answer
            </Label>
            <Input {...field} id={field.name} />
          </div>
        );
      }}
    />
  );
}

export function NumericalOption({ control }: { control: any }) {
  return (
    <>
      <Controller
        control={control}
        name="correctAnswer"
        render={({ field }) => (
          <div className="my-4">
            <Label htmlFor={field.name} className="mb-1">
              Answer
            </Label>
            <Input
              {...field}
              id={field.name}
              inputMode="decimal"
              onChange={(e) => {
                const value = e.target.value;
                if (value === '' || /^-?\d*\.?\d*$/.test(value)) {
                  field.onChange(value);
                }
              }}
            />
          </div>
        )}
      />
      <Controller
        control={control}
        name="decimalPrecision"
        render={({ field }) => (
          <div className="my-4">
            <Label htmlFor={field.name} className="mb-1">
              Decimal Precision
            </Label>
            <Input
              {...field}
              id={field.name}
              type="number"
              min={0}
              onChange={(e) => {
                const value = e.target.value;
                field.onChange(value === '' ? undefined : parseInt(value, 10));
              }}
              value={field.value ?? ''}
            />
            <p className="text-sm text-muted-foreground mt-1">
              Number of decimal places to compare when checking answers.
            </p>
          </div>
        )}
      />
    </>
  );
}

export function Options({ control }: { control: any }) {
  const { fields, append, remove } = useFieldArray({
    control,
    name: 'options',
  });

  return (
    <div>
      <Button
        type="button"
        disabled={fields.length > 3}
        onClick={() => {
          const timeStamp = new Date().toString();
          append({ value: '', key: timeStamp });
        }}
      >
        Add Option
      </Button>

      {fields.map((field, index: number) => {
        return (
          <div className="my-4 flex items-end" key={field.id}>
            <div className="w-full">
              <Controller
                name={`options.${index}.value`}
                control={control}
                render={({ field, fieldState }) => (
                  <RichTextOption
                    label={`Option ${index + 1}`}
                    onChange={field.onChange}
                    value={field.value}
                    error={fieldState.error?.message}
                    onRemove={() => remove(index)}
                  />
                )}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function TableOptions({ control }: { control: any }) {
  const leftOptions = useFieldArray({
    control,
    name: 'leftOptions',
  });
  const rightOptions = useFieldArray({
    control,
    name: 'rightOptions',
  });

  return (
    <div>
      <div className="flex gap-2 justify-end">
        <Button
          type="button"
          onClick={() => {
            rightOptions.append({ option: '', id: nanoid() });
          }}
        >
          Add Extra Options
        </Button>

        <Button
          type="button"
          onClick={() => {
            leftOptions.append({ option: '', id: nanoid() });
            rightOptions.insert(leftOptions.fields.length, {
              option: '',
              id: nanoid(),
            });
          }}
        >
          Add Another Row
        </Button>
      </div>

      <div>
        {leftOptions.fields.map((field, index) => {
          return (
            <div key={field.id} className="flex items-end">
              <div className="w-full relative">
                <Controller
                  name={`leftOptions.${index}.option`}
                  control={control}
                  render={({ field }) => (
                    <RichTextEditor
                      label=""
                      onChange={field.onChange}
                      value={field.value}
                    />
                  )}
                />
              </div>

              <div className="w-full relative">
                <Controller
                  name={`rightOptions.${index}.option`}
                  control={control}
                  render={({ field }) => (
                    <RichTextEditor
                      label=""
                      onChange={field.onChange}
                      value={field.value}
                    />
                  )}
                />
              </div>

              <Button
                variant="default"
                className="justify-self-end"
                onClick={() => {
                  leftOptions.remove(index);
                  rightOptions.remove(index);
                }}
              >
                Remove Option
                <Delete />
              </Button>
            </div>
          );
        })}

        <div>
          <h5 className="font-bold mt-5">Extra Options</h5>
          {rightOptions.fields
            .slice(leftOptions.fields.length)
            .map((field, index) => {
              return (
                <div className="w-full relative" key={field.id}>
                  <Controller
                    name={`rightOptions.${leftOptions.fields.length + index}.option`}
                    control={control}
                    render={({ field }) => (
                      <RichTextEditor
                        label=""
                        onChange={field.onChange}
                        value={field.value}
                      />
                    )}
                  />

                  <Button
                    variant="default"
                    className="justify-self-end"
                    onClick={() => rightOptions.remove(index)}
                  >
                    Remove Option
                    <Delete />
                  </Button>
                </div>
              );
            })}
        </div>
      </div>
    </div>
  );
}
