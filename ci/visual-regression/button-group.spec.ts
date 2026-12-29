import { expect, test } from '@playwright/test';

/*
 * In a vertical group everything but a text link fills the width. A link that
 * did would be clickable in the empty space beside its text. The playground
 * screenshot can't show this: its group is only as wide as its contents.
 */
test('vertical button group: buttons fill the width, a link does not', async ({
  page,
}) => {
  await page.goto('/');
  await page.setContent(
    `<!doctype html><html lang="en"><head><meta charset="utf-8">
<link rel="stylesheet" href="/src/index.css"></head><body>
<div class="govbb-button-group govbb-button-group--vertical" style="width: 600px">
  <button class="govbb-button" type="button">Save and continue</button>
  <a class="govbb-button govbb-button--secondary" href="#">Save as draft</a>
  <a class="govbb-link" href="#">Cancel</a>
  <form><button class="govbb-button" style="width: 100%">Submit</button></form>
</div>
<div class="govbb-button-group govbb-button-group--vertical" style="width: 280px">
  <a class="govbb-link" href="#">a.long.address.that.does.not.fit@department.gov.bb</a>
</div></body></html>`,
    { waitUntil: 'networkidle' },
  );
  const width = async (name: string) =>
    (await page.getByText(name, { exact: true }).boundingBox())?.width;

  expect(await width('Save and continue')).toBe(600);
  expect(await width('Save as draft')).toBe(600);
  expect(await width('Cancel')).toBeLessThan(150);
  expect(await width('Submit')).toBe(600);
  expect(
    await width('a.long.address.that.does.not.fit@department.gov.bb'),
  ).toBeLessThanOrEqual(280);
});
