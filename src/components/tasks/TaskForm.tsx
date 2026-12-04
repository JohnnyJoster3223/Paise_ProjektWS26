import { useId, useState, type FormEvent, type ReactNode } from 'react';
import type { SaveTaskOutcome } from '@/application/hooks/usePlan';
import {
  MAX_DURATION_MINUTES,
  MIN_DURATION_MINUTES,
  type TaskInput,
  type TaskInputErrors,
} from '@/domain/tasks/validateTaskInput';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';

interface TaskFormProps {
  /** Accessible name of the form, e.g. "New task" or "Edit task". */
  label: string;
  /** The values the form starts from, and returns to after a successful save. */
  initialInput: TaskInput;
  submitLabel: ReactNode;
  /** Validates and saves the input; the form shows the outcome. */
  onSubmit: (input: TaskInput) => Promise<SaveTaskOutcome>;
  /** Called after storage confirmed the save. */
  onSaved?: () => void;
  /** Shows a Cancel button that discards the typed values. */
  onCancel?: () => void;
  disabled?: boolean;
}

/** Form for creating or editing a task. Validation messages come from the Domain Core. */
export function TaskForm({
  label,
  initialInput,
  submitLabel,
  onSubmit,
  onSaved,
  onCancel,
  disabled = false,
}: TaskFormProps) {
  const [input, setInput] = useState<TaskInput>(initialInput);
  const [errors, setErrors] = useState<TaskInputErrors>({});
  const [isSaving, setIsSaving] = useState(false);
  const id = useId();

  function update(field: keyof TaskInput, value: string) {
    setInput((current) => ({ ...current, [field]: value }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSaving(true);
    const result = await onSubmit(input);
    setIsSaving(false);
    if (result.status === 'invalid') {
      setErrors(result.errors);
    } else if (result.status === 'saved') {
      setInput(initialInput);
      setErrors({});
      onSaved?.();
    } else {
      // Storage failed: keep what the user typed so they can retry.
      setErrors({});
    }
  }

  return (
    // noValidate: the Domain Core's messages replace the browser's own.
    <form noValidate onSubmit={handleSubmit} aria-label={label} className="space-y-4">
      <Field id={`${id}-title`} label="Title" error={errors.title}>
        <Input
          id={`${id}-title`}
          value={input.title}
          onChange={(event) => update('title', event.target.value)}
          aria-invalid={errors.title !== undefined}
          aria-describedby={errors.title ? `${id}-title-error` : undefined}
        />
      </Field>
      <Field id={`${id}-description`} label="Description (optional)" error={errors.description}>
        <Textarea
          id={`${id}-description`}
          value={input.description}
          onChange={(event) => update('description', event.target.value)}
          aria-invalid={errors.description !== undefined}
          aria-describedby={errors.description ? `${id}-description-error` : undefined}
        />
      </Field>
      <Field
        id={`${id}-duration`}
        label="Estimated duration (minutes)"
        error={errors.durationMinutes}
      >
        <Input
          id={`${id}-duration`}
          type="number"
          inputMode="numeric"
          min={MIN_DURATION_MINUTES}
          max={MAX_DURATION_MINUTES}
          step={1}
          className="w-32"
          value={input.durationMinutes}
          onChange={(event) => update('durationMinutes', event.target.value)}
          aria-invalid={errors.durationMinutes !== undefined}
          aria-describedby={errors.durationMinutes ? `${id}-duration-error` : undefined}
        />
      </Field>
      <div className="flex flex-wrap gap-4">
        <Field id={`${id}-deadline`} label="Deadline (optional)" error={errors.deadline}>
          <Input
            id={`${id}-deadline`}
            type="date"
            className="w-44"
            value={input.deadline ?? ''}
            onChange={(event) => update('deadline', event.target.value)}
            aria-invalid={errors.deadline !== undefined}
            aria-describedby={errors.deadline ? `${id}-deadline-error` : undefined}
          />
        </Field>
        <Field id={`${id}-importance`} label="Importance" error={errors.importance}>
          <select
            id={`${id}-importance`}
            className="h-9 w-36 rounded-md border border-input bg-transparent px-3 text-sm"
            value={input.importance ?? ''}
            onChange={(event) =>
              setInput((current) => ({
                ...current,
                importance: event.target.value as TaskInput['importance'],
              }))
            }
            aria-invalid={errors.importance !== undefined}
            aria-describedby={errors.importance ? `${id}-importance-error` : undefined}
          >
            <option value="">None</option>
            <option value="LOW">Low</option>
            <option value="MEDIUM">Medium</option>
            <option value="HIGH">High</option>
          </select>
        </Field>
      </div>
      <div className="flex gap-2">
        <Button type="submit" disabled={disabled || isSaving}>
          {isSaving ? 'Saving…' : submitLabel}
        </Button>
        {onCancel && (
          <Button type="button" variant="outline" disabled={isSaving} onClick={onCancel}>
            Cancel
          </Button>
        )}
      </div>
    </form>
  );
}

function Field({
  id,
  label,
  error,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {error && (
        <p id={`${id}-error`} className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
