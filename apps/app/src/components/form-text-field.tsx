import { Field, FieldDescription, FieldError, FieldLabel } from "@repo/ui/components/field";
import { Input } from "@repo/ui/components/input";
import type { ComponentProps } from "react";

interface FormTextFieldProps extends Omit<ComponentProps<"input">, "id"> {
  id: string;
  label: string;
  /** Help text shown under the input. */
  description?: string;
  /** Error message shown under the input; marks the field invalid. */
  error?: string;
}

/**
 * A labelled text input for the forms: visible label, optional help text and the error message
 * below the input, linked with aria-describedby, and aria-invalid when there is an error.
 * Spread React Hook Form's `register(name)` into it.
 */
export function FormTextField({
  id,
  label,
  description,
  error,
  ...inputProps
}: FormTextFieldProps) {
  const descriptionId = description ? `${id}-description` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [descriptionId, errorId].filter(Boolean).join(" ") || undefined;

  return (
    <Field data-invalid={error ? true : undefined}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Input
        id={id}
        className="h-10"
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        {...inputProps}
      />
      {description ? <FieldDescription id={descriptionId}>{description}</FieldDescription> : null}
      {error ? <FieldError id={errorId}>{error}</FieldError> : null}
    </Field>
  );
}
