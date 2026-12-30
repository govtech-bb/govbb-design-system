import { describe, expect, it, vi } from 'vitest';
import { initAll, NumberInput } from '../../../index.js';

function markup(value = 1, external = false) {
  return `
    <div class="govbb-number-input-wrapper" data-govbb-module="number-input">
      <input class="govbb-number-input" type="number" min="1" max="3" value="${value}" ${external ? 'form="qty"' : ''} />
      <div class="govbb-number-input__steppers">
        <button class="govbb-number-input__step" type="button" aria-label="Increment"></button>
        <button class="govbb-number-input__step govbb-number-input__step--down" type="button" aria-label="Decrement"></button>
      </div>
    </div>`;
}

function mount() {
  document.body.innerHTML = markup();
  initAll();
  return {
    input: document.querySelector('input'),
    up: document.querySelector('.govbb-number-input__step'),
    down: document.querySelector('.govbb-number-input__step--down'),
  };
}

describe('number-input module', () => {
  it('steps controls rendered in another document', () => {
    const frame = document.createElement('iframe');
    document.body.replaceChildren(frame);
    const frameDocument = frame.contentDocument;
    frameDocument.body.innerHTML = `
      <div class="govbb-number-input-wrapper" data-govbb-module="number-input">
        <input class="govbb-number-input" type="number" value="1" />
        <button class="govbb-number-input__step" type="button" aria-label="Increment"></button>
      </div>`;

    initAll(frameDocument);
    const input = frameDocument.querySelector('input');
    frameDocument.querySelector('button').click();

    expect(input.value).toBe('2');
  });

  it('steps up and down and emits input and change', () => {
    const { input, up, down } = mount();
    const onChange = vi.fn();
    const onInput = vi.fn();
    input.addEventListener('change', onChange);
    input.addEventListener('input', onInput);
    up.click();
    expect(input.value).toBe('2');
    down.click();
    expect(input.value).toBe('1');
    expect(onChange).toHaveBeenCalledTimes(2);
    expect(onInput).toHaveBeenCalledTimes(2);
  });

  it('disables each stepper when its limit is reached', () => {
    const { input, up, down } = mount();

    expect(up.disabled).toBe(false);
    expect(down.disabled).toBe(true);

    up.click();
    up.click();
    expect(input.value).toBe('3');
    expect(up.disabled).toBe(true);
    expect(down.disabled).toBe(false);

    input.value = '1';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    expect(up.disabled).toBe(false);
    expect(down.disabled).toBe(true);
  });

  it('clamps at max', () => {
    const { input, up } = mount();
    input.value = '3';
    up.click();
    expect(input.value).toBe('3');
  });

  it.each([
    { initial: 1, edited: 3 },
    { initial: 2, edited: 3, external: true },
    { initial: 3, edited: 1 },
    { initial: 1, edited: 3, cancelled: true },
    { initial: 1, edited: 2, disabled: true },
  ])(
    'syncs steppers on form reset: %o',
    async ({ initial, edited, external, cancelled, disabled }) => {
      document.body.innerHTML = external
        ? `<form id="qty"></form>${markup(initial, true)}`
        : `<form>${markup(initial)}</form>`;
      initAll();
      const input = document.querySelector('input');
      const [up, down] = document.querySelectorAll('button');
      input.value = String(edited);
      input.dispatchEvent(new Event('input'));
      if (disabled) input.disabled = true;
      if (cancelled)
        input.form.addEventListener('reset', (e) => e.preventDefault());
      const change = vi.fn();
      input.addEventListener('input', change);
      input.addEventListener('change', change);

      input.form.reset();
      await new Promise((resolve) => setTimeout(resolve, 0));
      const expected = cancelled ? edited : initial;
      expect(input.valueAsNumber).toBe(expected);
      expect(up.disabled).toBe(disabled || expected === 3);
      expect(down.disabled).toBe(disabled || expected === 1);
      expect(change).not.toHaveBeenCalled();
    },
  );

  it('ignores pending and future resets after destroy', async () => {
    document.body.innerHTML = `<form>${markup()}</form>`;
    const form = document.querySelector('form');
    const instance = new NumberInput(form.firstElementChild);
    const up = form.querySelector('button');
    form.reset();
    instance.destroy();
    up.disabled = true;
    form.reset();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(up.disabled).toBe(true);
  });

  it('ignores clicks while disabled', () => {
    const { input, up } = mount();
    input.disabled = true;
    up.click();
    expect(input.value).toBe('1');
  });
});
