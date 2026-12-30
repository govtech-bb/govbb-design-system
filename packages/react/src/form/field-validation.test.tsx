import { fireEvent, render } from '@testing-library/react';
import { expect, it } from 'vitest';
import { Autocomplete } from '../autocomplete/autocomplete';
import { Combobox } from '../combobox/combobox';
import { FileUpload } from '../file-upload/file-upload';
import { Input, TextArea } from '../input/input';
import { NumberInput } from '../number-input/number-input';
import { Select } from '../select/select';

type Control = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;

const options = [
  { value: '', label: 'Choose' },
  { value: 'bb', label: 'Barbados' },
];

it.each([
  { name: 'Input', Field: Input, answer: 'Bridgetown' },
  { name: 'TextArea', Field: TextArea, answer: 'Bay Street' },
  { name: 'Select', Field: Select, answer: 'bb' },
  { name: 'Autocomplete', Field: Autocomplete, answer: 'Parish' },
  { name: 'Combobox', Field: Combobox, answer: 'bb' },
  { name: 'NumberInput', Field: NumberInput, answer: '42' },
  {
    name: 'FileUpload',
    Field: FileUpload,
    answer: new File(['a'], 'bill.txt'),
  },
])(
  '$name keeps an uncontrolled answer when an error appears and clears',
  ({ Field, answer }) => {
    let forwarded: Control | null = null;
    const ref = (node: Control | null) => {
      forwarded = node;
    };
    const field = (error?: string) => (
      <form>
        <Field
          name="answer"
          aria-label="Answer"
          ref={ref}
          error={error}
          {...(Field === Select || Field === Combobox ? { options } : {})}
        />
      </form>
    );
    const { container, rerender } = render(field());
    const form = container.querySelector('form')!;
    const control = form.querySelector<Control>('[name="answer"]')!;
    const target =
      form.querySelector<HTMLInputElement>('[role="combobox"]') ?? control;
    fireEvent.change(control, {
      target: answer instanceof File ? { files: [answer] } : { value: answer },
    });
    target.focus();

    for (const error of ['Check your answer', undefined]) {
      rerender(field(error));
      expect(form.querySelector('[name="answer"]')).toBe(control);
      expect(forwarded).toBe(control);
      expect(document.activeElement).toBe(target);
      if (answer instanceof File) {
        // jsdom's FormData does not include files supplied by fireEvent.
        expect((control as HTMLInputElement).files?.[0]).toBe(answer);
      } else {
        expect(new FormData(form).get('answer')).toBe(answer);
      }
      const alert = form.querySelector('[role="alert"]');
      expect(alert?.textContent).toBe(error ? `Error: ${error}` : undefined);
      // An enhanced combobox submits the select but focuses a separate input.
      for (const node of new Set([control, target])) {
        expect(node.getAttribute('aria-invalid')).toBe(error ? 'true' : null);
        expect(node.getAttribute('aria-describedby')).toBe(alert?.id ?? null);
      }
    }
  },
);
