import { expect, test, type Page } from '@playwright/test';

/*
 * An element with the hidden attribute must not be displayed, whatever
 * display its component class sets.
 */
async function render(page: Page, html: string) {
  await page.goto('/');
  await page.setContent(
    `<!doctype html><html lang="en"><head><meta charset="utf-8">
<link rel="stylesheet" href="/src/index.css"></head><body>${html}</body></html>`,
    { waitUntil: 'networkidle' },
  );
}

const header = `<header class="govbb-header" data-govbb-module="header">
  <div class="govbb-width-container govbb-header__inner">
    <a class="govbb-header__home" href="/">gov.bb</a>
    <div class="govbb-header__controls">
      <button class="govbb-button govbb-button--ghost govbb-header__toggle" type="button" hidden>Menu</button>
    </div>
    <nav class="govbb-header__nav" aria-label="Menu">
      <div class="govbb-header__nav-inner"><a class="govbb-link" href="#">Services</a></div>
    </nav>
  </div>
</header>`;

test.describe('header on a phone', () => {
  test.use({ viewport: { width: 360, height: 800 } });

  test.describe('without JavaScript', () => {
    test.use({ javaScriptEnabled: false });

    test('the Menu button is hidden and the navigation is open', async ({
      page,
    }) => {
      await render(page, header);
      await expect(page.getByRole('link', { name: 'Services' })).toBeVisible();
      await expect(page.locator('.govbb-header__toggle')).toBeHidden();
    });
  });

  test('the module reveals the Menu button', async ({ page }) => {
    await render(
      page,
      `${header}<script type="module">import { initAll } from '/index.js'; initAll();</script>`,
    );
    const toggle = page.getByRole('button', { name: 'Menu' });
    await expect(toggle).toBeVisible();
    await expect(page.getByRole('link', { name: 'Services' })).toBeHidden();
    await toggle.click();
    await expect(page.getByRole('link', { name: 'Services' })).toBeVisible();
  });
});

const button = (modifier: string) => `govbb-button govbb-button--${modifier}`;

test('hidden beats the display a component class sets', async ({ page }) => {
  const classes = [
    'govbb-button',
    ...['secondary', 'tertiary', 'ghost', 'text', 'negative', 'inverse'].map(
      button,
    ),
    `${button('text')} govbb-add-another__add`,
    `${button('text')} govbb-add-another__remove`,
    'govbb-error-message',
  ];
  const elements = (attribute: string) =>
    classes.map((name) => `<p class="${name}" ${attribute}>x</p>`).join('');

  await render(page, elements(''));
  await expect(page.locator('p:visible')).toHaveCount(classes.length);
  await render(page, elements('hidden'));
  await expect(page.locator('p:visible')).toHaveCount(0);
});

test('hidden="until-found" stays available to find-in-page', async ({
  page,
}) => {
  await render(page, '<p hidden="until-found">Opening hours</p>');
  await expect(page.locator('p')).not.toHaveCSS('display', 'none');
});
