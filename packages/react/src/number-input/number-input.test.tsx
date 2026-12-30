import { Label } from '../form/form';
import { expectNoAxeViolations } from '../testing/axe';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { createRef, useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { NumberInput } from './number-input';

describe('NumberInput', () => {
  it('self-composes a labelled field with a description', () => {
    const { container } = render(
      <NumberInput
        label="Quantity"
        description="Between 1 and 10"
        name="quantity"
      />,
    );
    const input = screen.getByRole('spinbutton', { name: 'Quantity' });
    const description = screen.getByText('Between 1 and 10');
    expect(input.id).toBe('quantity');
    expect(input.getAttribute('aria-describedby')).toBe(description.id);
    expect(container.querySelector('.govbb-form-group')).not.toBeNull();
    expect(screen.getByRole('group', { name: 'Quantity' })).toBeDefined();
  });

  it('self-composes an error and marks the input invalid', () => {
    render(
      <NumberInput label="Quantity" error="Enter a quantity" name="quantity" />,
    );
    const input = screen.getByRole('spinbutton', { name: 'Quantity' });
    const error = screen.getByText('Enter a quantity');
    expect(input.getAttribute('aria-describedby')).toBe(error.id);
    expect(input.getAttribute('aria-invalid')).toBe('true');
  });

  it('keeps its description alongside an error', () => {
    render(
      <NumberInput
        label="Quantity"
        description="Between 1 and 10"
        error="Enter a quantity"
        name="quantity"
      />,
    );
    const input = screen.getByRole('spinbutton', { name: 'Quantity' });
    const description = screen.getByText('Between 1 and 10');
    const error = screen.getByText('Enter a quantity');
    expect(input.getAttribute('aria-describedby')).toBe(
      `${description.id} ${error.id}`,
    );
  });

  it('steps and fires onChange from the stepper buttons', () => {
    function Qty() {
      const [value, setValue] = useState('1');
      return (
        <NumberInput
          aria-label="Quantity"
          min={1}
          max={10}
          value={value}
          onChange={(e) => setValue(e.target.value)}
        />
      );
    }
    render(<Qty />);
    const input = screen.getByRole('spinbutton', {
      name: 'Quantity',
    }) as HTMLInputElement;
    fireEvent.click(screen.getByRole('button', { name: 'Increment' }));
    expect(input.value).toBe('2');
    fireEvent.click(screen.getByRole('button', { name: 'Decrement' }));
    expect(input.value).toBe('1');
  });

  it('disables each stepper when its limit is reached', () => {
    render(
      <NumberInput aria-label="Quantity" min={1} max={2} defaultValue={1} />,
    );
    const input = screen.getByRole('spinbutton', {
      name: 'Quantity',
    }) as HTMLInputElement;
    const up = screen.getByRole('button', {
      name: 'Increment',
    }) as HTMLButtonElement;
    const down = screen.getByRole('button', {
      name: 'Decrement',
    }) as HTMLButtonElement;

    expect(up.disabled).toBe(false);
    expect(down.disabled).toBe(true);

    fireEvent.click(up);
    expect(input.value).toBe('2');
    expect(up.disabled).toBe(true);
    expect(down.disabled).toBe(false);

    fireEvent.input(input, { target: { value: '1' } });
    expect(up.disabled).toBe(false);
    expect(down.disabled).toBe(true);
  });

  it.each([
    { initial: 1, edited: 3 },
    { initial: 2, edited: 3, external: true },
    { initial: 3, edited: 1 },
    { initial: 1, edited: 3, cancelled: true },
  ])(
    'syncs steppers on form reset: %o',
    async ({ initial, edited, external, cancelled }) => {
      const change = vi.fn();
      const field = (
        <NumberInput
          aria-label="Quantity"
          min={1}
          max={3}
          defaultValue={initial}
          form={external ? 'qty' : undefined}
          onInput={change}
          onChange={change}
        />
      );
      render(
        <>
          <form
            id="qty"
            onReset={cancelled ? (e) => e.preventDefault() : undefined}
          >
            {!external && field}
            <button type="reset">Reset</button>
          </form>
          {external && field}
        </>,
      );
      const input = screen.getByRole('spinbutton') as HTMLInputElement;
      fireEvent.input(input, { target: { value: String(edited) } });
      change.mockClear();
      fireEvent.click(screen.getByRole('button', { name: 'Reset' }));
      await act(() => new Promise<void>((resolve) => setTimeout(resolve, 0)));

      const expected = cancelled ? edited : initial;
      expect(input.valueAsNumber).toBe(expected);
      const up = screen.getByRole('button', {
        name: 'Increment',
      }) as HTMLButtonElement;
      const down = screen.getByRole('button', {
        name: 'Decrement',
      }) as HTMLButtonElement;
      expect(up.disabled).toBe(expected === 3);
      expect(down.disabled).toBe(expected === 1);
      expect(change).not.toHaveBeenCalled();
    },
  );

  it('leaves a controlled read-only field alone on reset', () => {
    render(
      <form>
        <NumberInput aria-label="Quantity" value="2" readOnly />
      </form>,
    );
    const input = screen.getByRole('spinbutton') as HTMLInputElement;
    input.form!.reset();
    expect(input.value).toBe('2');
    for (const button of screen.getAllByRole('button')) {
      expect(button.hasAttribute('disabled')).toBe(true);
    }
  });

  it('cancels pending and future reset work on unmount', () => {
    vi.useFakeTimers();
    try {
      const { unmount } = render(
        <form>
          <NumberInput aria-label="Quantity" />
        </form>,
      );
      const form = (screen.getByRole('spinbutton') as HTMLInputElement).form!;
      form.reset();
      unmount();
      form.reset();
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });

  it('does nothing when disabled', () => {
    const onChange = vi.fn();
    render(
      <NumberInput
        aria-label="Qty"
        defaultValue={1}
        disabled
        onChange={onChange}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Increment' }));
    expect(onChange).not.toHaveBeenCalled();
  });

  it('forwards the ref to the input', () => {
    const ref = createRef<HTMLInputElement>();
    render(<NumberInput ref={ref} aria-label="Qty" />);
    expect(ref.current).toBe(screen.getByRole('spinbutton', { name: 'Qty' }));
  });

  it('keeps its native input type fixed', () => {
    // @ts-expect-error NumberInput intentionally does not expose the native type prop.
    render(<NumberInput aria-label="Qty" type="text" />);
    expect(screen.getByRole('spinbutton', { name: 'Qty' })).toBeDefined();
  });

  it('requests the numeric keypad by default', () => {
    render(<NumberInput aria-label="Qty" />);
    expect(
      screen.getByRole('spinbutton', { name: 'Qty' }).getAttribute('inputmode'),
    ).toBe('numeric');
  });

  it('keeps the numeric keypad when a wrapper forwards an undefined inputMode', () => {
    render(<NumberInput aria-label="Qty" inputMode={undefined} />);
    expect(
      screen.getByRole('spinbutton', { name: 'Qty' }).getAttribute('inputmode'),
    ).toBe('numeric');
  });

  it('keeps an explicit inputMode', () => {
    render(<NumberInput aria-label="Price" inputMode="decimal" />);
    expect(
      screen
        .getByRole('spinbutton', { name: 'Price' })
        .getAttribute('inputmode'),
    ).toBe('decimal');
  });
});

it('has no axe violations', async () => {
  const { container } = render(
    <>
      <Label id="qty-label" htmlFor="qty">
        Quantity
      </Label>
      <NumberInput
        id="qty"
        labelId="qty-label"
        min={1}
        max={10}
        defaultValue={1}
      />
    </>,
  );
  await expectNoAxeViolations(container);
});
