/*
 * Lets people drop files anywhere on a .govbb-file-upload. The browser would
 * otherwise open the file, taking them away from the form. Dropped files go
 * through the input, with the events the file picker fires. Shared with the
 * React FileUpload.
 */

/**
 * @param {HTMLElement} el
 * @returns {() => void} Stop handling drops.
 */
export function acceptFileDrops(el) {
  /** The input, if it can take this many files. */
  const inputFor = (count) => {
    const input = el.querySelector('input[type="file"]');
    if (!input || input.matches(':disabled')) return null;
    return count <= 1 || input.multiple ? input : null;
  };

  const hasFiles = ({ dataTransfer }) =>
    dataTransfer != null &&
    (Array.from(dataTransfer.types).includes('Files') ||
      dataTransfer.files.length > 0);

  const onDragOver = (event) => {
    if (!hasFiles(event)) return;
    event.preventDefault();
    // `files` stays empty until the drop. Safari may not give `items` either,
    // so the count is checked again on drop.
    const count = Array.from(event.dataTransfer.items ?? []).filter(
      (item) => item.kind === 'file',
    ).length;
    event.dataTransfer.dropEffect = inputFor(count) ? 'copy' : 'none';
  };

  const onDrop = (event) => {
    if (!hasFiles(event)) return;
    event.preventDefault();
    const { files, items } = event.dataTransfer;
    const input = inputFor(files.length);
    // A folder arrives as a file that cannot be read, which breaks submitting
    // the form. An empty list would clear what is already chosen.
    const hasFolder = Array.from(items ?? []).some(
      (item) => item.webkitGetAsEntry?.()?.isDirectory,
    );
    if (!input || hasFolder || files.length === 0) return;
    input.files = files;
    const { Event } = el.ownerDocument.defaultView;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  };

  el.addEventListener('dragover', onDragOver);
  el.addEventListener('drop', onDrop);
  return () => {
    el.removeEventListener('dragover', onDragOver);
    el.removeEventListener('drop', onDrop);
  };
}
