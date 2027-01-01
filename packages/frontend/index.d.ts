/** Scan `root` for `[data-govbb-module]` elements and progressively enhance each one. */
export function initAll(root?: ParentNode): void;

/** Stepper buttons for `.govbb-number-input-wrapper` (`data-govbb-module="number-input"`). */
export class NumberInput {
  constructor(el: HTMLElement);
  destroy(): void;
}

/** Chosen-file list and file drops for `.govbb-file-upload` (`data-govbb-module="file-upload"`). */
export class FileUpload {
  constructor(el: HTMLElement);
  destroy(): void;
}

/**
 * The file-drop half of `FileUpload`, for the React wrapper. Returns a clean-up function.
 * @internal
 */
export function acceptFileDrops(el: HTMLElement): () => void;

/** Menu toggle for `.govbb-header` (`data-govbb-module="header"`). */
export class Header {
  constructor(el: HTMLElement);
  destroy(): void;
}

/**
 * Filterable listbox for `.govbb-combobox` (`data-govbb-module="combobox"`): over a
 * native <select> (value stays one of its options) or over a text <input> with a
 * <datalist> (free text; the datalist's options are the suggestions). Choosing
 * an option fires input + change on the value-carrying element, then a bubbling
 * `govbb-combobox-select` CustomEvent (detail: index, value, label) on the root.
 */
export class Combobox {
  constructor(el: HTMLElement);
  /** Re-read the wrapped control: mirror a select's state onto the enhanced
   *  input and re-render the list from the current options. */
  sync(): void;
  destroy(): void;
}

/**
 * Repeatable group of fields for `.govbb-add-another` (`data-govbb-module="add-another"`):
 * Add clones a blank copy of the first item, Remove drops one, items are renumbered
 * from their `%index%` template attributes (data-name, data-id, data-for,
 * data-describedby, data-controls, data-labelledby). Fires `govbb-add-another-add`
 * (detail: item, index) and `govbb-add-another-remove` (detail: index) on the root.
 */
export class AddAnother {
  constructor(el: HTMLElement);
  destroy(): void;
}
