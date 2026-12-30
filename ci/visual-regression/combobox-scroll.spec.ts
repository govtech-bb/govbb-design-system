import { expect, test, type Locator, type Page } from '@playwright/test';

/*
 * Scrolling past either end of a floating combobox list must not move the page
 * behind it. The inline list has no scroll of its own, so the page must still
 * scroll when the pointer is over it. As the page no longer follows, every
 * option must be reachable by scrolling the floating list alone.
 */
async function openCombobox(
  page: Page,
  {
    modifier = '',
    wrap = (combobox: string) => combobox,
    top,
  }: {
    modifier?: string;
    wrap?: (combobox: string) => string;
    /** Where to put the top of the input, in pixels down the viewport. */
    top?: number;
  } = {},
) {
  const options = Array.from(
    { length: 30 },
    (_, index) => `<option value="${index + 1}">Option ${index + 1}</option>`,
  ).join('');
  await page.goto('/');
  await page.setContent(
    `<!doctype html><html lang="en"><head><meta charset="utf-8">
<link rel="stylesheet" href="/src/index.css">
<style>body { margin: 0; padding-block: 2000px; }</style></head><body>
${wrap(`<label class="govbb-label" for="choice">Choice</label>
<div class="govbb-combobox ${modifier}" data-govbb-module="combobox">
  <select class="govbb-select" id="choice"><option value=""></option>${options}</select>
</div>`)}
<script type="module">import { initAll } from '/index.js'; initAll();</script>
</body></html>`,
    { waitUntil: 'networkidle' },
  );
  // Leaves room to scroll both ways, with the whole floating list in view.
  await page.evaluate(() => window.scrollTo(0, 1900));
  const input = page.getByRole('combobox');
  if (top !== undefined) {
    await input.evaluate(
      (el, y) => window.scrollBy(0, el.getBoundingClientRect().top - y),
      top,
    );
  }
  const start = await scrollY(page);
  await input.click();
  const list = page.getByRole('listbox');
  await expect(list).toBeVisible();
  expect(await scrollY(page)).toBe(start);
  return list;
}

/** Edges of the field, the list and its last option, read without the
 *  scrolling into view that hover() and click() do. */
const edges = (list: Locator) =>
  list.evaluate((el) => {
    const edgesOf = (target: Element) => {
      const { top, bottom } = target.getBoundingClientRect();
      return { top, bottom };
    };
    return {
      field: edgesOf(el.parentElement!),
      list: edgesOf(el),
      last: edgesOf(el.lastElementChild!),
      viewport: window.innerHeight,
    };
  });

/** Scroll with the pointer over the part of the list that is on screen, then
 *  check the last option is in full view and the page has not moved. */
async function expectLastOptionReachable(page: Page, list: Locator) {
  await expect(list).toBeVisible();
  const start = await scrollY(page);
  const before = await edges(list);
  const visibleTop = Math.max(before.list.top, 0);
  const visibleBottom = Math.min(before.list.bottom, before.viewport);
  await page.mouse.move(100, (visibleTop + visibleBottom) / 2);
  await page.mouse.wheel(0, 3000);
  await expect
    .poll(() =>
      list.evaluate((el) =>
        Math.round(el.scrollHeight - el.clientHeight - el.scrollTop),
      ),
    )
    .toBe(0);
  expect(await settledScrollY(page)).toBe(start);
  const after = await edges(list);
  expect(after.last.top).toBeGreaterThanOrEqual(Math.max(after.list.top, 0));
  expect(after.last.bottom).toBeLessThanOrEqual(
    Math.min(after.list.bottom, after.viewport),
  );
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
  const list = await openCombobox(page, {
    modifier: 'govbb-combobox--inline',
  });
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

test.describe('combobox on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('a long list can be scrolled to its last option', async ({ page }) => {
    const list = await openCombobox(page, { top: 574 });
    await expectLastOptionReachable(page, list);
    // and a long way from the bottom, where the usual height fits
    const roomy = await openCombobox(page, { top: 200 });
    expect(await roomy.evaluate((el) => el.style.maxHeight)).toBe('');
    await expectLastOptionReachable(page, roomy);
  });

  test('a filtered list can be scrolled to its last option', async ({
    page,
  }) => {
    const list = await openCombobox(page, { top: 668 });
    await page.getByRole('combobox').fill('Option 2');
    await expect(list.getByRole('option')).toHaveCount(11);
    await expectLastOptionReachable(page, list);
    await page.getByRole('combobox').fill('Option 30');
    await expect(list.getByRole('option')).toHaveCount(1);
    await expectLastOptionReachable(page, list);
  });

  test('the list opens above the field near the bottom of the viewport', async ({
    page,
  }) => {
    const below = await edges(await openCombobox(page, { top: 200 }));
    const list = await openCombobox(page, { top: 760 });
    const above = await edges(list);
    expect(above.list.top).toBeGreaterThanOrEqual(0);
    expect(above.field.top - above.list.bottom).toBeCloseTo(
      below.list.top - below.field.bottom,
      1,
    );
    await expectLastOptionReachable(page, list);
  });

  test('arrow keys leave the page still', async ({ page }) => {
    for (const top of [574, 760]) {
      const list = await openCombobox(page, { top });
      const start = await scrollY(page);
      const input = page.getByRole('combobox');
      // to the last option, back round to the first, then down again
      for (const key of ['ArrowUp', 'ArrowDown', 'ArrowDown']) {
        await input.press(key);
        expect(await settledScrollY(page)).toBe(start);
      }
      await expect(list.getByRole('option', { selected: true })).toHaveText(
        'Option 2',
      );
    }
  });

  test('an open list keeps its place when the viewport shrinks', async ({
    page,
  }) => {
    const list = await openCombobox(page, { top: 300 });
    const inView = async () => {
      const { list: box, viewport } = await edges(list);
      return box.top >= 0 && box.bottom <= viewport;
    };
    // about what an on-screen keyboard leaves
    await page.setViewportSize({ width: 390, height: 664 });
    await expect.poll(inView).toBe(true);
    await expectLastOptionReachable(page, list);
    const scrollTop = () => list.evaluate((el) => Math.round(el.scrollTop));
    const place = await scrollTop();
    // and a little less, as when it shows a row of suggested words
    await page.setViewportSize({ width: 390, height: 650 });
    await settledScrollY(page); // the list may already fit, so give it time
    expect(await inView()).toBe(true);
    expect(await scrollTop()).toBe(place);
    await expectLastOptionReachable(page, list);
  });

  test('an open list is fitted again as the page scrolls', async ({ page }) => {
    const list = await openCombobox(page, { top: 760 });
    await page.mouse.move(100, 830);
    await page.mouse.wheel(0, 700);
    await expect
      .poll(async () => {
        const { field, list: box } = await edges(list);
        return box.top > field.bottom;
      })
      .toBe(true);
    await expectLastOptionReachable(page, list);
  });

  test('an inline list is never capped', async ({ page }) => {
    const list = await openCombobox(page, {
      modifier: 'govbb-combobox--inline',
      top: 760,
    });
    await expect(list).toHaveClass('govbb-combobox__list');
    expect(await list.getAttribute('style')).toBeNull();
    expect(await list.evaluate((el) => el.scrollHeight - el.clientHeight)).toBe(
      0,
    );
  });
});

const inTableContainer = (combobox: string) =>
  `<div class="govbb-table-container"><div style="width: 2000px; height: 600px">
<div style="width: 350px">${combobox}</div></div></div>`;

test('combobox: a sideways wheel over the list scrolls the container behind it', async ({
  page,
}) => {
  const list = await openCombobox(page, { wrap: inTableContainer, top: 200 });
  await list.hover();
  await page.mouse.wheel(150, 0);
  await expect
    .poll(() =>
      page.locator('.govbb-table-container').evaluate((el) => el.scrollLeft),
    )
    .toBe(150);
});

test('combobox: the list does not open above where a container would clip it', async ({
  page,
}) => {
  const list = await openCombobox(page, { wrap: inTableContainer, top: 500 });
  const { field, list: box } = await edges(list);
  expect(box.top).toBeGreaterThan(field.bottom);
  await expectLastOptionReachable(page, list);
});

test('combobox: a list that runs past the end of a short container can still be scrolled to its last option', async ({
  page,
}) => {
  const list = await openCombobox(page, {
    wrap: (combobox) =>
      `<div id="short" style="height: 217.7px; overflow: auto">${combobox}</div>`,
    top: 300,
  });
  const container = page.locator('#short');
  const lastInView = async () => {
    const { last } = await edges(list);
    const { top, bottom } = await container.evaluate((el) => {
      const box = el.getBoundingClientRect();
      return { top: box.top, bottom: box.bottom };
    });
    return last.top >= top && last.bottom <= bottom;
  };
  expect((await edges(list)).list.bottom).toBeGreaterThan(
    await container.evaluate((el) => el.getBoundingClientRect().bottom),
  );
  await page.mouse.move(
    100,
    await container.evaluate((el) => el.getBoundingClientRect().bottom - 15),
  );
  // the first gesture ends with the list; a later one moves the container
  await expect(async () => {
    await page.mouse.wheel(0, 3000);
    await settledScrollY(page);
    expect(await lastInView()).toBe(true);
  }).toPass({ timeout: 10_000 });
  // with the container at its end too, the page must stay still
  const start = await scrollY(page);
  await page.mouse.wheel(0, 300);
  expect(await settledScrollY(page)).toBe(start);
});
