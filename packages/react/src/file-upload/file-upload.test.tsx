import { expectNoAxeViolations } from '../testing/axe';
import { render, screen, fireEvent } from '@testing-library/react';
import { createRef, type ChangeEvent } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { FileUpload } from './file-upload';

describe('FileUpload', () => {
  it('self-composes a labelled field with a description', () => {
    const { container } = render(
      <FileUpload
        label="Proof of address"
        description="Upload a recent utility bill"
        name="proof"
      />,
    );
    const input = screen.getByLabelText('Proof of address');
    const description = screen.getByText('Upload a recent utility bill');
    expect(input.id).toBe('proof');
    expect(input.getAttribute('aria-describedby')).toBe(description.id);
    expect(container.querySelector('.govbb-form-group')).not.toBeNull();
  });

  it('self-composes an error and marks the input invalid', () => {
    render(
      <FileUpload
        label="Proof of address"
        error="Select a file"
        name="proof"
      />,
    );
    const input = screen.getByLabelText('Proof of address');
    const error = screen.getByText('Select a file');
    expect(input.getAttribute('aria-describedby')).toBe(error.id);
    expect(input.getAttribute('aria-invalid')).toBe('true');
  });

  it('keeps its description alongside an error', () => {
    render(
      <FileUpload
        label="Proof of address"
        description="Upload a recent utility bill"
        error="Select a file"
        name="proof"
      />,
    );
    const input = screen.getByLabelText('Proof of address');
    const description = screen.getByText('Upload a recent utility bill');
    const error = screen.getByText('Select a file');
    expect(input.getAttribute('aria-describedby')).toBe(
      `${description.id} ${error.id}`,
    );
  });

  it('lists files and calls onRemove', () => {
    const onRemove = vi.fn();
    render(
      <FileUpload
        aria-label="Proof of address"
        files={[{ name: 'proof.pdf', onRemove }]}
      />,
    );
    expect(screen.getByText('proof.pdf')).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'Remove proof.pdf' }));
    expect(onRemove).toHaveBeenCalledOnce();
  });

  it('announces removal and parks focus on the input', () => {
    const { container } = render(
      <FileUpload
        aria-label="Proof of address"
        files={[{ name: 'proof.pdf', onRemove: () => {} }]}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Remove proof.pdf' }));
    expect(screen.getByRole('status').textContent).toBe('proof.pdf removed');
    expect(document.activeElement).toBe(
      container.querySelector('input[type="file"]'),
    );
  });

  it('hides the decorative picker button from the accessible name', () => {
    render(<FileUpload aria-label="Upload" maxSize="Maximum size: 25MB" />);
    const fake = document.querySelector('.govbb-button--tertiary')!;
    expect(fake.getAttribute('aria-hidden')).toBe('true');
  });

  it('forwards the ref to the file input', () => {
    const ref = createRef<HTMLInputElement>();
    render(<FileUpload ref={ref} aria-label="Upload" />);
    expect(ref.current?.type).toBe('file');
  });

  it('keeps its native input type fixed', () => {
    // @ts-expect-error FileUpload intentionally does not expose the native type prop.
    render(<FileUpload aria-label="Upload" type="text" />);
    expect(screen.getByLabelText('Upload').getAttribute('type')).toBe('file');
  });
});

describe('FileUpload: dropping files', () => {
  /** jsdom cannot build a FileList, so the input's `files` becomes writable. */
  function drop(files: File[]) {
    const input = screen.getByLabelText<HTMLInputElement>('Proof of address');
    Object.defineProperty(input, 'files', { value: [], writable: true });
    fireEvent.drop(document.querySelector('.govbb-file-upload__dropzone')!, {
      dataTransfer: { types: ['Files'], files },
    });
  }
  const file = new File(['proof'], 'proof.pdf');

  it('passes a dropped file to onChange once', () => {
    const onChange = vi.fn((event: ChangeEvent<HTMLInputElement>) =>
      Array.from(event.currentTarget.files ?? [], ({ name }) => name),
    );
    render(<FileUpload aria-label="Proof of address" onChange={onChange} />);
    drop([file]);
    expect(onChange).toHaveBeenCalledOnce();
    expect(onChange).toHaveReturnedWith(['proof.pdf']);
  });

  it('does not pass a dropped file to a disabled input', () => {
    const onChange = vi.fn();
    render(
      <FileUpload aria-label="Proof of address" disabled onChange={onChange} />,
    );
    drop([file]);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('still takes a drop after an error first appears', () => {
    const onChange = vi.fn();
    const props = { 'aria-label': 'Proof of address', name: 'proof', onChange };
    const { rerender } = render(<FileUpload {...props} />);
    rerender(<FileUpload {...props} error="Select a file" />);
    drop([file]);
    expect(onChange).toHaveBeenCalledOnce();
  });
});

it('has no axe violations', async () => {
  const { container } = render(
    <FileUpload
      label="Proof of address"
      description="Attach a .pdf file"
      subtitle="Attach a .pdf file"
      maxSize="Maximum size: 25MB"
      files={[{ name: 'proof.pdf', onRemove: () => {} }]}
    />,
  );
  await expectNoAxeViolations(container);
});
