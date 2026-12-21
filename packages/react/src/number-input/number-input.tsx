import { cx } from 'class-variance-authority';
import {
  forwardRef,
  useEffect,
  useState,
  useImperativeHandle,
  useRef,
  type InputHTMLAttributes,
  type InputEvent,
} from 'react';
import { FieldShell, useFieldIds, type FieldExtras } from '../form/field';
import { has } from '../form/form';

export type NumberInputProps = Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'type'
> &
  FieldExtras & {
    /** id of the field's <Label>, announced for the whole group. */
    labelId?: string;
    /** @default 'numeric' */
    inputMode?: InputHTMLAttributes<HTMLInputElement>['inputMode'];
  };

type NumericValue = string | number | readonly string[] | undefined;

function parseNumericValue(value: NumericValue) {
  if (value === undefined || value === '' || Array.isArray(value)) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

/** Ref goes to the <input>, not the wrapping group div. */
export const NumberInput = forwardRef<HTMLInputElement, NumberInputProps>(
  function NumberInput(
    {
      label,
      description,
      error,
      labelId,
      id,
      name,
      className,
      value,
      defaultValue,
      min,
      max,
      disabled,
      readOnly,
      inputMode = 'numeric',
      onInput,
      'aria-describedby': describedBy,
      'aria-invalid': ariaInvalid,
      ...props
    },
    ref,
  ) {
    const inputRef = useRef<HTMLInputElement>(null);
    const ids = useFieldIds(id ?? name, has(description), has(error));
    const composed = has(label) || has(description) || has(error);
    const inputId = composed ? ids.fieldId : (id ?? name);
    const resolvedLabelId =
      labelId ?? (has(label) ? `${ids.fieldId}-label` : undefined);
    const [uncontrolledValue, setUncontrolledValue] =
      useState<NumericValue>(defaultValue);
    useImperativeHandle(ref, () => inputRef.current!, []);

    const uncontrolled = value === undefined;
    useEffect(() => {
      const form = inputRef.current?.form;
      if (!uncontrolled || !form) return;
      let timer: ReturnType<typeof setTimeout> | undefined;
      const onReset = () => {
        // Even a microtask can run before a reset button restores the value.
        clearTimeout(timer);
        timer = setTimeout(
          () => setUncontrolledValue(inputRef.current?.value),
          0,
        );
      };
      form.addEventListener('reset', onReset);
      return () => {
        form.removeEventListener('reset', onReset);
        clearTimeout(timer);
      };
    }, [uncontrolled, props.form]);

    const currentValue = uncontrolled ? uncontrolledValue : value;
    const numericValue = parseNumericValue(currentValue);
    const numericMin = parseNumericValue(min);
    const numericMax = parseNumericValue(max);
    const unavailable = disabled || readOnly;
    const atMin =
      numericValue !== null &&
      numericMin !== null &&
      numericValue <= numericMin;
    const atMax =
      numericValue !== null &&
      numericMax !== null &&
      numericValue >= numericMax;

    const handleInput = (event: InputEvent<HTMLInputElement>) => {
      if (uncontrolled) setUncontrolledValue(event.currentTarget.value);
      onInput?.(event);
    };
    const step = (dir: 1 | -1) => {
      const el = inputRef.current;
      if (!el || el.disabled || el.readOnly) return;
      if (dir === 1) el.stepUp();
      else el.stepDown();
      // stepUp/stepDown bypass React's value tracking, so this synthetic input
      // event is not deduped and onChange fires with the new value. The change
      // event matches native steppers and the frontend PE runtime.
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    };
    const control = (
      <div
        className="govbb-number-input-wrapper"
        role="group"
        aria-labelledby={resolvedLabelId}
      >
        <input
          className={cx('govbb-number-input', className)}
          ref={inputRef}
          id={inputId}
          name={name}
          value={value}
          defaultValue={defaultValue}
          min={min}
          max={max}
          disabled={disabled}
          readOnly={readOnly}
          onInput={handleInput}
          aria-describedby={cx(ids.describedBy, describedBy) || undefined}
          aria-invalid={has(error) ? true : ariaInvalid}
          inputMode={inputMode}
          {...props}
          type="number"
        />
        <div className="govbb-number-input__steppers">
          <button
            className="govbb-number-input__step"
            type="button"
            tabIndex={-1}
            aria-label="Increment"
            aria-controls={inputId}
            disabled={unavailable || atMax}
            onClick={() => step(1)}
          ></button>
          <span
            className="govbb-number-input__divider"
            aria-hidden="true"
          ></span>
          <button
            className="govbb-number-input__step govbb-number-input__step--down"
            type="button"
            tabIndex={-1}
            aria-label="Decrement"
            aria-controls={inputId}
            disabled={unavailable || atMin}
            onClick={() => step(-1)}
          ></button>
        </div>
      </div>
    );
    if (!composed) return control;
    return (
      <FieldShell
        {...{ label, description, error, labelId: resolvedLabelId, ...ids }}
        optional={props.required === false}
      >
        {control}
      </FieldShell>
    );
  },
);
