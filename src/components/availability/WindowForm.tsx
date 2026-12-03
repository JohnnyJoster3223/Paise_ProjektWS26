import { useId, useState, type FormEvent } from 'react';
import type { AddWindowResult } from '@/application/hooks/useAvailabilityWindows';
import type { WindowInput, WindowInputErrors } from '@/domain/availability/validateWindowInput';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

const EMPTY_INPUT: WindowInput = { startTime: '', endTime: '' };

interface WindowFormProps {
  /** Validates and saves the window; the form shows the outcome. */
  onSubmit: (input: WindowInput) => Promise<AddWindowResult>;
  disabled?: boolean;
}

/**
 * Form for adding an availability window. Times are typed as 24-hour `HH:mm`
 * text: a native time picker would show AM/PM in some locales. Validation
 * messages come from the Domain Core.
 */
export function WindowForm({ onSubmit, disabled = false }: WindowFormProps) {
  const [input, setInput] = useState<WindowInput>(EMPTY_INPUT);
  const [errors, setErrors] = useState<WindowInputErrors>({});
  const [isSaving, setIsSaving] = useState(false);
  const id = useId();

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSaving(true);
    const result = await onSubmit(input);
    setIsSaving(false);
    if (result.status === 'invalid') {
      setErrors(result.errors);
    } else if (result.status === 'saved') {
      setInput(EMPTY_INPUT);
      setErrors({});
    } else {
      // Storage failed: keep what the user typed so they can retry.
      setErrors({});
    }
  }

  return (
    <form
      noValidate
      onSubmit={handleSubmit}
      aria-label="New availability window"
      className="flex flex-wrap items-start gap-4"
    >
      <TimeField
        id={`${id}-start`}
        label="Start (HH:mm)"
        placeholder="09:00"
        value={input.startTime}
        error={errors.startTime}
        onChange={(startTime) => setInput((current) => ({ ...current, startTime }))}
      />
      <TimeField
        id={`${id}-end`}
        label="End (HH:mm)"
        placeholder="12:00"
        value={input.endTime}
        error={errors.endTime}
        onChange={(endTime) => setInput((current) => ({ ...current, endTime }))}
      />
      <Button type="submit" className="mt-6" disabled={disabled || isSaving}>
        {isSaving ? 'Saving…' : 'Add window'}
      </Button>
    </form>
  );
}

function TimeField({
  id,
  label,
  placeholder,
  value,
  error,
  onChange,
}: {
  id: string;
  label: string;
  placeholder: string;
  value: string;
  error?: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        inputMode="numeric"
        autoComplete="off"
        maxLength={5}
        placeholder={placeholder}
        className="w-28"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={error !== undefined}
        aria-describedby={error ? `${id}-error` : undefined}
      />
      {error && (
        <p id={`${id}-error`} className="max-w-56 text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
