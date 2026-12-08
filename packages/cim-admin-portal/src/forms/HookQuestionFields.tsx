import {
  Checkbox,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from 'cim-atoms';
import { Controller, useFormContext } from "react-hook-form";
import { NumericalOption, Options, TableOptions, TextOption } from "./HookOptions";
import { MCQCorrectOption, MSQCorrectOption } from "./HookCorrectAnswers";
import { RichTextEditor } from "./RichTextEditor";
import { QUESTION_EXAM_OPTIONS } from "@/types/exams";
import { DifficultyPicker } from "@/components/questions/Difficulty";

const QUESTION_TYPE_OPTIONS = ['MCQ', 'MSQ', 'Table', 'Text', 'Numerical'];
const EXAM_OPTIONS = [...QUESTION_EXAM_OPTIONS];
export default function HookQuestionFields() {
  const { control, watch } = useFormContext();

  const type = watch('type');
  const options = watch('options');

  return (
    <div>
      <fieldset className="border rounded-sm p-4">
        <legend className="p-2 font-bold">Question</legend>

        <div className="">
          <Controller name="question" control={control} render={({ field }) => (
            <RichTextEditor
              label="Question"
              onChange={field.onChange}
              value={field.value}
            />
          )} />
        </div>


        <div className="mt-4">
          <Controller name="hint" control={control} render={({ field }) => (
            <RichTextEditor
              label="Hint"
              onChange={field.onChange}
              value={field.value}
            />
          )} />
        </div>

        <div className="mt-4">
          <Controller name="solution" control={control} render={({ field }) => (
            <RichTextEditor
              label="Full solution (shown after a test)"
              onChange={field.onChange}
              value={field.value}
            />
          )} />
        </div>

        <div className="mt-4">
          <label htmlFor="solutionVideo" className="mb-1 block text-sm font-medium">Video solution link (YouTube, optional)</label>
          <Controller name="solutionVideo" control={control} render={({ field }) => (
            <input id="solutionVideo" type="url" placeholder="https://youtu.be/…" {...field} value={field.value ?? ''} className="w-full rounded-sm border p-2 px-4" />
          )} />
        </div>

        <div className="my-2 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between mt-8">
          <Controller
            name="difficulty"
            control={control}
            render={({ field }) => <DifficultyPicker label="Difficulty" value={field.value} onChange={field.onChange} />}
          />
          <SelectField control={control} id="type" options={QUESTION_TYPE_OPTIONS} />

        </div>

        <div className="mt-8">
          <CheckboxField control={control} id="isTestQuestion" label="Is this a sample question for development?" />
          <CheckboxField control={control} id="isForReview" label="Does this question need further review?" />
        </div>
      </fieldset>


      <fieldset className="border rounded-sm p-4">
        <legend className="p-2 font-bold">Exam Details</legend>

        <div className="my-2 flex gap-4 justify-between items-center">
          <SelectField control={control} id="exam" options={EXAM_OPTIONS} />
          <TextField control={control} id="year" />
        </div>
      </fieldset>

      <fieldset className="border rounded-sm p-4">
        <legend className="p-2 font-bold">Options</legend>

        {!type && <p className="text-sm text-muted-foreground">Choose a type above: MCQ or MSQ for options, Numerical for a number answer.</p>}

        {type === 'MCQ' && <Options control={control} />}
        {type === 'MSQ' && <Options control={control} />}
        {type === 'Table' && <TableOptions control={control} />}
        {type === 'Text' && <TextOption control={control} />}
        {type === 'Numerical' && <NumericalOption control={control} />}
      </fieldset>

      {(type === 'MCQ' || type === 'MSQ') && (
        <fieldset className="border rounded-sm p-4">
          <legend className="p-2 font-bold">Correct Answer</legend>

          {type === 'MCQ' && <MCQCorrectOption control={control} options={options} />}
          {type === 'MSQ' && <MSQCorrectOption control={control} options={options} />}
        </fieldset>
      )}

    </div>
  )
}

const CheckboxField = ({ id, control, label }: { id: string, control: any, label: string }) => {
  return (
    <Controller
      name={id}
      control={control}
      render={({ field }) => (
        <div className="flex gap-2 items-center">
          <Checkbox onCheckedChange={field.onChange} checked={field.value} />
          <div>{label}</div>
        </div>

      )}
    />
  )
}

const SelectField = ({ options, id, control }: { options: string[], id: string, control: any }) => {
  return (
    <Controller
      name={id}
      control={control}
      render={({ field }) => (
        <Select onValueChange={field.onChange} {...field}>
          <SelectTrigger className="w-full">
            <SelectValue placeholder={id} />
          </SelectTrigger>
          <SelectContent>
            {options.map(opt => <SelectItem key={opt} value={opt}>{opt}</SelectItem>)}
          </SelectContent>
        </Select>
      )}
    />
  )
}

const TextField = ({ id, control }: { id: string, control: any }) => {
  return (
    <Controller
      name={id}
      control={control}
      render={({ field }) => (
        <input {...field} type="number" className="p-2 px-4 border rounded-sm" />
      )}
    />
  )
}
