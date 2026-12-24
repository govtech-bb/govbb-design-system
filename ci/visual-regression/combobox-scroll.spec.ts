import { expect, test, type Page } from '@playwright/test';

/*
 * Scrolling past either end of a floating combobox list must not move the page
 * behind it. The inline list has no scroll of its own, so the page must still
 * scroll when the pointer is over it.
 */
async function openCombobox(page: Page, modifier = '') {
  const options = Array.from(
    { length: 30 },
    (_, index) => `<option value="${index + 1}">Option ${index + 1}</option>`,
  ).join('');
  await page.goto('/');
  await page.setContent(
    `<!doctype html><html lang="en"><head><meta charset="utf-8">
<link rel="stylesheet" href="/src/index.css">
<style>body { margin: 0; padding-block: 2000px; }</style></head><body>
<label class="govbb-label" for="choice">Choice</label>
<div class="govbb-combobox ${modifier}" data-govbb-module="combobox">
  <select class="govbb-select" id="choice"><option value=""></option>${options}</select>
</div>
<script type="module">import { initAll } from '/index.js'; initAll();</script>
</body></html>`,
    { waitUntil: 'networkidle' },
  );
  // Leaves room to scroll both ways, with the whole floating list in view.
  await page.evaluate(() => window.scrollTo(0, 1900));
  await page.getByRole('combobox').click();
  const list = page.getByRole('listbox');
  await expect(list).toBeVisible();
  return list;
}

const scrollY = (page: Page) => page.evaluate(() => window.scrollY);

/** The page's scroll position once it has stopped moving. */
const settledScrollY = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        let last = window.scrollY;
        let stillFrames = 0;
        const check = () => {
          stillFrames = window.scrollY === last ? stillFrames + 1 : 0;
          last = window.scrollY;
          if (stillFrames === 20) resolve(last);
          else requestAnimationFrame(check);
        };
        requestAnimationFrame(check);
      }),
  );

for (const [end, direction] of [
  ['bottom', 1],
  ['top', -1],
] as const) {
  test(`combobox: scrolling past the ${end} of the list leaves the page still`, async ({
    page,
  }) => {
    const list = await openCombobox(page);
    const maxScroll = await list.evaluate(
      (el) => el.scrollHeight - el.clientHeight,
    );
    expect(maxScroll).toBeGreaterThan(0);
    const scrollTop = () => list.evaluate((el) => Math.round(el.scrollTop));

    await list.hover();
    if (end === 'top') {
      await page.mouse.wheel(0, 300);
      await expect.poll(scrollTop).toBeGreaterThan(0);
    }
    await page.mouse.wheel(0, direction * 3000);
    await expect.poll(scrollTop).toBe(end === 'top' ? 0 : maxScroll);
    const start = await settledScrollY(page);

    await page.mouse.wheel(0, direction * 300);
    // A wheel outside the list moves the page by its own distance only, which
    // also proves the wheel before it had been handled.
    await page.mouse.move(500, 20);
    await page.mouse.wheel(0, direction * 100);
    await expect.poll(() => scrollY(page)).not.toBe(start);
    expect(await settledScrollY(page)).toBe(start + direction * 100);
  });
}

test('combobox: the page scrolls with the pointer over an inline list', async ({
  page,
}) => {
  const list = await openCombobox(page, 'govbb-combobox--inline');
  await list.getByRole('option').first().hover();
  const start = await settledScrollY(page);
  await page.mouse.wheel(0, 200);
  await expect.poll(() => scrollY(page)).toBe(start + 200);
});

test('combobox: arrow keys scroll the list and a click chooses an option', async ({
  page,
}) => {
  const list = await openCombobox(page);
  const input = page.getByRole('combobox');
  for (let press = 0; press < 12; press++) await input.press('ArrowDown');
  await expect(list.getByRole('option', { selected: true })).toHaveText(
    'Option 12',
  );
  expect(await list.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
  await input.press('Enter');
  await expect(input).toHaveValue('Option 12');

  await input.click();
  await list.getByRole('option', { name: 'Option 14', exact: true }).click();
  await expect(input).toHaveValue('Option 14');
});
