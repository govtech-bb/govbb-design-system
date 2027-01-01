import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FileUpload, initAll } from '../../../index.js';

/* jsdom lacks DataTransfer; a minimal stand-in for the remove path. */
class FakeDataTransfer {
  constructor() {
    const files = [];
    this.items = { add: (file) => files.push(file) };
    this.files = files;
  }
}

function setFiles(input, files) {
  Object.defineProperty(input, 'files', {
    value: files,
    writable: true,
    configurable: true,
  });
}

function mount() {
  document.body.innerHTML = `
    <div class="govbb-file-upload" data-govbb-module="file-upload">
      <label class="govbb-file-upload__dropzone" for="f">
        <input class="govbb-visually-hidden" id="f" type="file" multiple />
      </label>
      <ul class="govbb-file-upload__list"></ul>
    </div>`;
  initAll();
  return document.querySelector('input');
}

describe('file-upload module', () => {
  beforeEach(() => {
    globalThis.DataTransfer = FakeDataTransfer;
  });

  it('mirrors chosen files into the list', () => {
    const input = mount();
    setFiles(input, [{ name: 'proof.pdf' }, { name: 'id.png' }]);
    input.dispatchEvent(new Event('change', { bubbles: true }));
    const names = [...document.querySelectorAll('.govbb-file-upload__name')];
    expect(names.map((n) => n.textContent)).toEqual(['proof.pdf', 'id.png']);
    expect(document.querySelectorAll('button').length).toBe(2);
  });

  it('removes a single file and re-renders', () => {
    const input = mount();
    setFiles(input, [{ name: 'proof.pdf' }, { name: 'id.png' }]);
    input.dispatchEvent(new Event('change', { bubbles: true }));
    document.querySelector('button[data-index="0"]').click();
    const names = [...document.querySelectorAll('.govbb-file-upload__name')];
    expect(names.map((n) => n.textContent)).toEqual(['id.png']);
  });

  it('announces removal and parks focus on the input', () => {
    const input = mount();
    setFiles(input, [{ name: 'proof.pdf' }, { name: 'id.png' }]);
    input.dispatchEvent(new Event('change', { bubbles: true }));
    document.querySelector('button[data-index="0"]').click();
    const status = document.querySelector('[role="status"]');
    expect(status.className).toBe('govbb-visually-hidden');
    expect(status.textContent).toBe('proof.pdf removed');
    expect(document.activeElement).toBe(input);
  });

  it('honours a custom remove label', () => {
    document.body.innerHTML = `
      <div class="govbb-file-upload" data-govbb-module="file-upload" data-remove-label="Delete">
        <input type="file" />
      </div>`;
    initAll();
    const input = document.querySelector('input');
    setFiles(input, [{ name: 'a.pdf' }]);
    input.dispatchEvent(new Event('change', { bubbles: true }));
    expect(document.querySelector('button').textContent).toBe('Delete');
  });

  it('removes files from controls rendered in another document', () => {
    const frame = document.createElement('iframe');
    document.body.replaceChildren(frame);
    const frameDocument = frame.contentDocument;
    frameDocument.body.innerHTML = `
      <div class="govbb-file-upload" data-govbb-module="file-upload">
        <input type="file" />
        <ul class="govbb-file-upload__list"></ul>
      </div>`;

    initAll(frameDocument);
    const input = frameDocument.querySelector('input');
    setFiles(input, [{ name: 'proof.pdf' }, { name: 'id.png' }]);
    input.dispatchEvent(
      new frame.contentWindow.Event('change', { bubbles: true }),
    );
    frameDocument.querySelector('button[data-index="0"]').click();

    const names = [
      ...frameDocument.querySelectorAll('.govbb-file-upload__name'),
    ];
    expect(names.map((name) => name.textContent)).toEqual(['id.png']);
  });
});

/* jsdom has no DragEvent. During dragover a browser gives `items`, not `files`. */
function drag(target, type, files, types = ['Files']) {
  const event = new Event(type, { bubbles: true, cancelable: true });
  event.dataTransfer = {
    types,
    items: files.map(({ isDirectory = false }) => ({
      kind: 'file',
      webkitGetAsEntry: () => ({ isDirectory }),
    })),
    files: type === 'drop' ? files : [],
    dropEffect: 'uninitialized',
  };
  target.dispatchEvent(event);
  return event;
}

describe('file-upload module: dropping files', () => {
  const pdf = { name: 'proof.pdf' };
  const png = { name: 'id.png' };
  const names = () =>
    [...document.querySelectorAll('.govbb-file-upload__name')].map(
      (name) => name.textContent,
    );

  /** `old.pdf` is already chosen, so a refused drop can be seen to keep it. */
  function mountWithFile(attributes = '') {
    const input = mount();
    input.multiple = attributes.includes('multiple');
    input.disabled = attributes.includes('disabled');
    setFiles(input, [{ name: 'old.pdf' }]);
    input.dispatchEvent(new Event('change', { bubbles: true }));
    return { input, dropzone: document.querySelector('label') };
  }

  it('puts the file in the input and fires the events a picker fires', () => {
    const { input, dropzone } = mountWithFile();
    const fired = [];
    for (const type of ['input', 'change'])
      document.body.addEventListener(type, () => fired.push(type), {
        once: true,
      });
    const over = drag(dropzone, 'dragover', [pdf]);
    expect(over.defaultPrevented).toBe(true);
    expect(over.dataTransfer.dropEffect).toBe('copy');
    expect(drag(dropzone, 'drop', [pdf]).defaultPrevented).toBe(true);
    expect(input.files).toEqual([pdf]);
    expect(fired).toEqual(['input', 'change']);
    expect(names()).toEqual(['proof.pdf']);
  });

  it('takes a drop on the file list', () => {
    mountWithFile();
    drag(document.querySelector('li'), 'drop', [pdf]);
    expect(names()).toEqual(['proof.pdf']);
  });

  it('takes several files when the input is multiple', () => {
    const { dropzone } = mountWithFile('multiple');
    const over = drag(dropzone, 'dragover', [pdf, png]);
    expect(over.dataTransfer.dropEffect).toBe('copy');
    drag(dropzone, 'drop', [pdf, png]);
    expect(names()).toEqual(['proof.pdf', 'id.png']);
  });

  it.each([
    ['several files on a single-file input', '', [pdf, png]],
    ['a file on a disabled input', 'disabled', [pdf]],
  ])('refuses %s without opening it', (_, attributes, files) => {
    const { dropzone } = mountWithFile(attributes);
    const over = drag(dropzone, 'dragover', files);
    expect(over.defaultPrevented).toBe(true);
    expect(over.dataTransfer.dropEffect).toBe('none');
    expect(drag(dropzone, 'drop', files).defaultPrevented).toBe(true);
    expect(names()).toEqual(['old.pdf']);
  });

  it('refuses a file when the whole fieldset is disabled', () => {
    const { dropzone } = mountWithFile();
    const fieldset = document.createElement('fieldset');
    fieldset.disabled = true;
    fieldset.append(...document.body.childNodes);
    document.body.append(fieldset);
    drag(dropzone, 'drop', [pdf]);
    expect(names()).toEqual(['old.pdf']);
  });

  it('keeps the chosen file when a drop brings no files', () => {
    const { dropzone } = mountWithFile();
    expect(drag(dropzone, 'drop', []).defaultPrevented).toBe(true);
    expect(names()).toEqual(['old.pdf']);
  });

  it('refuses a folder, even alongside a file', () => {
    const { dropzone } = mountWithFile('multiple');
    const folder = { name: 'documents', isDirectory: true };
    expect(drag(dropzone, 'drop', [pdf, folder]).defaultPrevented).toBe(true);
    expect(names()).toEqual(['old.pdf']);
  });

  it('does not open the file when there is no input', () => {
    const { input, dropzone } = mountWithFile();
    input.remove();
    const over = drag(dropzone, 'dragover', [pdf]);
    expect(over.dataTransfer.dropEffect).toBe('none');
    expect(drag(dropzone, 'drop', [pdf]).defaultPrevented).toBe(true);
  });

  it('leaves drags without files to the browser', () => {
    const { dropzone } = mountWithFile();
    for (const type of ['dragover', 'drop'])
      expect(drag(dropzone, type, [], ['text/plain']).defaultPrevented).toBe(
        false,
      );
    expect(names()).toEqual(['old.pdf']);
  });

  it('stops handling drops once destroyed', () => {
    document.body.innerHTML =
      '<div class="govbb-file-upload"><input type="file" /></div>';
    const el = document.querySelector('div');
    const input = document.querySelector('input');
    const onChange = vi.fn();
    input.addEventListener('change', onChange);
    new FileUpload(el).destroy();
    for (const type of ['dragover', 'drop'])
      expect(drag(el, type, [pdf]).defaultPrevented).toBe(false);
    expect(onChange).not.toHaveBeenCalled();
  });
});
