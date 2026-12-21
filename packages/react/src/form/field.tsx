import { cx } from 'class-variance-authority';
import { Fragment, useId, type ReactNode } from 'react';
import { ErrorMessage, FormGroup, Hint, Label, has } from './form';

export interface FieldFeedback {
  /** Persistent help text, announced via aria-describedby. */
  description?: ReactNode;
  /** Actionable validation error, announced after the description when present. */
  error?: ReactNode;
}

export type FieldExtras = {
  /** Field label. Provide it to switch the control into self-composing mode. */
  label?: ReactNode;
} & FieldFeedback;

/** Stable ids for the control and its description/error, wired for aria-describedby. */
export function useFieldIds(
  id: string | undefined,
  hasDescription: boolean,
  hasError: boolean,
) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  const descriptionId = hasDescription ? `${fieldId}-description` : undefined;
  const errorId = hasError ? `${fieldId}-error` : undefined;
  return {
    fieldId,
    descriptionId,
    errorId,
    describedBy: cx(descriptionId, errorId) || undefined,
  };
}

export function FieldShell({
  label,
  description,
  error,
  fieldId,
  labelId,
  descriptionId,
  errorId,
  optional,
  children,
}: {
  label?: ReactNode;
  description?: ReactNode;
  error?: ReactNode;
  fieldId: string;
  labelId?: string;
  descriptionId?: string;
  errorId?: string;
  /** Appends "(optional)" to the label. Fields derive it from required === false. */
  optional?: boolean;
  children: ReactNode;
}) {
  // Adding a parent when an error appears would remount the control and
  // discard its value, including any files the user picked.
  const Wrapper = has(label) || has(description) ? FormGroup : Fragment;
  return (
    <Wrapper>
      {has(label) && (
        <Label id={labelId} htmlFor={fieldId} optional={optional}>
          {label}
        </Label>
      )}
      {has(description) && <Hint id={descriptionId}>{description}</Hint>}
      {has(error) && (
        <ErrorMessage id={errorId} role="alert">
          {error}
        </ErrorMessage>
      )}
      {children}
    </Wrapper>
  );
}
