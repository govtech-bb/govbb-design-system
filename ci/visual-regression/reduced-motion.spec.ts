import { expect, test, type Page } from '@playwright/test';
import { renderIsolated } from './harness';

const SHOW_HIDE = `<details class="govbb-show-hide">
  <summary class="govbb-show-hide__summary">Help with this form</summary>
  <div class="govbb-show-hide__content"><p>Check the back of your card.</p></div>
</details>`;

const triangle = (page: Page) =>
  page.locator('summary').evaluate((summary) => {
    const { transform, transitionDuration } = getComputedStyle(
      summary,
      '::before',
    );
    return { transform, transitionDuration };
  });

const CLOSED = 'none';
const OPEN = 'matrix(0, 1, -1, 0, 0, 0)';

test('reduced motion: the show/hide triangle turns without animating', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await renderIsolated(page, SHOW_HIDE);
  const content = page.getByText('Check the back of your card.');

  expect(await triangle(page)).toEqual({
    transform: CLOSED,
    transitionDuration: '0s',
  });
  await expect(content).toBeHidden();

  await page.locator('summary').click();
  expect((await triangle(page)).transform).toBe(OPEN);
  await expect(content).toBeVisible();

  await page.locator('summary').click();
  expect((await triangle(page)).transform).toBe(CLOSED);
  await expect(content).toBeHidden();
});

test('normal motion: the show/hide triangle still animates', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await renderIsolated(page, SHOW_HIDE);
  expect((await triangle(page)).transitionDuration).toBe('0.2s');
});
