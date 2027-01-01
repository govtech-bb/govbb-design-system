import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';

/*
 * Dropping a real file on the file upload must select it and leave the form
 * alone. When the drop is not handled, Chromium opens the file in a new tab
 * and other browsers may open it in place of the form.
 */
const file = fileURLToPath(import.meta.url);
const folder = fileURLToPath(new URL('.', import.meta.url));

for (const { name, attributes, files, chosen } of [
  { name: 'one file', attributes: '', files: [file], chosen: 1 },
  { name: 'two files', attributes: 'multiple', files: [file, file], chosen: 2 },
  { name: 'too many files', attributes: '', files: [file, file], chosen: 0 },
  { name: 'a folder', attributes: '', files: [folder], chosen: 0 },
  { name: 'disabled', attributes: 'disabled', files: [file], chosen: 0 },
]) {
  test(`file upload: a drop never leaves the form (${name})`, async ({
    page,
    context,
  }) => {
    await page.goto('/');
    await page.setContent(
      `<!doctype html><html lang="en"><head><meta charset="utf-8">
<link rel="stylesheet" href="/src/index.css"></head><body>
<label for="full-name">Full name</label><input id="full-name">
<div class="govbb-file-upload" data-govbb-module="file-upload">
  <label class="govbb-file-upload__dropzone" for="proof">
    <span class="govbb-file-upload__title">Upload a file</span>
    <input class="govbb-file-upload__input govbb-visually-hidden" id="proof" type="file" ${attributes}>
  </label>
</div>
<script type="module">import { initAll } from '/index.js'; initAll();</script>
</body></html>`,
      { waitUntil: 'networkidle' },
    );
    const url = page.url();
    await page.getByLabel('Full name').fill('Ama Clarke');

    const box = (await page
      .locator('.govbb-file-upload__dropzone')
      .boundingBox())!;
    const cdp = await context.newCDPSession(page);
    for (const type of ['dragEnter', 'dragOver', 'drop'] as const)
      await cdp.send('Input.dispatchDragEvent', {
        type,
        x: box.x + box.width / 2,
        y: box.y + box.height / 2,
        data: { items: [], files, dragOperationsMask: 1 },
      });

    await expect(page.locator('.govbb-file-upload__item')).toHaveCount(chosen);
    expect(
      await page
        .getByLabel('Upload a file')
        .evaluate((input: HTMLInputElement) => input.files?.length),
    ).toBe(chosen);
    await page.waitForTimeout(500); // long enough for an unhandled drop to open
    expect(context.pages()).toHaveLength(1);
    expect(page.url()).toBe(url);
    await expect(page.getByLabel('Full name')).toHaveValue('Ama Clarke');
  });
}
