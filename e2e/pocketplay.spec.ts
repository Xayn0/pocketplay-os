import { mkdirSync } from 'node:fs';
import { expect, test, type Locator, type Page } from '@playwright/test';

const SCREENSHOT_DIR = 'e2e/screenshots';
const CREATE_PROMPT = 'Dodger + gravity flip arcade game with turbo mode';
const EVOLVE_PROMPT = 'switch to light mode and move buttons to top';

mkdirSync(SCREENSHOT_DIR, { recursive: true });

// Any uncaught exception or console.error fails the test.
let problems: string[] = [];

test.beforeEach(async ({ page }) => {
  problems = [];
  page.on('pageerror', (err) => problems.push(`pageerror: ${err.message}`));
  page.on('console', (msg) => {
    if (msg.type() !== 'error') return;
    // Browsers log a failed favicon fetch as a console error; it is not an app fault.
    if (/favicon/i.test(msg.text()) || /favicon/i.test(msg.location().url)) return;
    problems.push(`console.error: ${msg.text()}`);
  });
  // Native confirm()/alert() dialogs (delete, clean slate) are accepted.
  page.on('dialog', (dialog) => void dialog.accept());
});

test.afterEach(() => {
  expect(problems, 'page must not throw or log console errors').toEqual([]);
});

async function openHome(page: Page) {
  await page.goto('/');
  await expect(page.getByTestId('os-home-screen')).toBeVisible();
}

async function expectNoHorizontalOverflow(page: Page) {
  const overflow = await page.evaluate(() => {
    const el = document.documentElement;
    return { scrollWidth: el.scrollWidth, clientWidth: el.clientWidth };
  });
  expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.clientWidth);
}

async function toyTitles(page: Page): Promise<string[]> {
  return page.getByTestId('toy-card').evaluateAll((els) =>
    els.map((el) => el.getAttribute('data-app-title') ?? ''),
  );
}

async function createToy(page: Page, prompt: string) {
  await page.getByTestId('btn-create-toy').click();
  await expect(page.getByTestId('creator-modal')).toBeVisible();
  await page.getByTestId('creator-prompt-input').fill(prompt);
  await page.getByTestId('creator-submit-btn').click();
  await expect(page.getByTestId('toy-runner')).toBeVisible();
}

// Clicks `locator` if it is on screen; returns whether it did.
async function clickIfVisible(locator: Locator): Promise<boolean> {
  if (await locator.first().isVisible()) {
    await locator.first().click();
    return true;
  }
  return false;
}

test('home screen renders FlapSling and starter toys without layout overflow', async ({ page }, testInfo) => {
  await openHome(page);

  await expect(page.getByTestId('toy-icon-flapsling')).toBeVisible();
  const cards = page.getByTestId('toy-card');
  await expect(cards.first()).toBeVisible();
  // FlapSling plus at least the curated physics / audio / AI starters.
  expect(await cards.count()).toBeGreaterThanOrEqual(4);
  await expect(page.locator('[data-testid="toy-card"][data-app-slug="flapsling"]')).toHaveCount(1);

  await expectNoHorizontalOverflow(page);
  await page.screenshot({ path: `${SCREENSHOT_DIR}/home-${testInfo.project.name}.png`, fullPage: true });
});

test('FlapSling launches in an opaque sandbox with a live canvas', async ({ page }, testInfo) => {
  await openHome(page);
  await page.getByTestId('toy-icon-flapsling').click();

  const iframe = page.getByTestId('toy-runner-iframe');
  await expect(page.getByTestId('toy-runner')).toBeVisible();
  await expect(iframe).toBeVisible();

  const sandbox = (await iframe.getAttribute('sandbox')) ?? '';
  expect(sandbox).toContain('allow-scripts');
  expect(sandbox).not.toContain('allow-same-origin');

  const canvas = page.frameLocator('[data-testid="toy-runner-iframe"]').locator('canvas').first();
  await expect(canvas).toBeVisible();
  const size = await canvas.evaluate((el) => {
    const c = el as HTMLCanvasElement;
    return { width: c.width, height: c.height };
  });
  expect(size.width).toBeGreaterThan(0);
  expect(size.height).toBeGreaterThan(0);

  await expectNoHorizontalOverflow(page);
  await page.screenshot({ path: `${SCREENSHOT_DIR}/flapsling-${testInfo.project.name}.png` });
});

test('a toy that navigates its frame is reloaded from its clean srcdoc', async ({ page }) => {
  await openHome(page);
  await page.getByTestId('toy-icon-flapsling').click();
  const toy = page.frameLocator('[data-testid="toy-runner-iframe"]');
  await expect(toy.locator('canvas').first()).toBeVisible();

  // A normal srcdoc load must never trip the guard.
  await page.waitForTimeout(1000);
  await expect(page.getByRole('alert')).toHaveCount(0);

  await toy.locator('body').evaluate(() => {
    window.location.href = 'about:blank';
  });
  await expect(page.getByRole('alert')).toContainText('Blocked unexpected navigation inside toy sandbox.');
  await expect(toy.locator('canvas').first()).toBeVisible();
});

test('create a toy, evolve it, and roll back through the Time Machine', async ({ page }) => {
  await openHome(page);
  await createToy(page, CREATE_PROMPT);
  await expect(page.getByTestId('toy-runner-iframe')).toBeVisible();

  await page.getByTestId('runner-evolve-btn').click();
  await page.getByTestId('evolve-prompt-input').fill(EVOLVE_PROMPT);
  await page.getByTestId('evolve-submit-btn').click();
  await expect(page.getByTestId('toy-runner')).toBeVisible();

  await page.getByTestId('runner-timemachine-btn').click();
  await expect(page.getByTestId('timemachine-version-1')).toBeVisible();
  await expect(page.getByTestId('timemachine-version-2')).toBeVisible();

  // Roll back to the original version; the runner must keep working.
  await page.getByTestId('timemachine-version-1').click();
  await expect(page.getByTestId('toy-runner')).toBeVisible();
  await expect(page.getByTestId('toy-runner-iframe')).toBeVisible();
});

test('delete a custom toy, clean slate, and restore starters', async ({ page }) => {
  await openHome(page);
  const starterTitles = await toyTitles(page);
  await createToy(page, CREATE_PROMPT);

  await page.getByTestId('runner-home-btn').click();
  await expect(page.getByTestId('os-home-screen')).toBeVisible();

  const withCustom = await toyTitles(page);
  expect(withCustom.length).toBe(starterTitles.length + 1);
  const customTitle = withCustom.find((t) => !starterTitles.includes(t));
  expect(customTitle, 'custom toy appears on the home screen').toBeTruthy();

  // Delete it. The delete control may sit on the card itself or inside the toy's customize panel.
  const customCard = page.locator(`[data-testid="toy-card"][data-app-title="${customTitle}"]`);
  const deleteBtn = page.getByTestId('btn-delete-toy');
  if (!(await clickIfVisible(deleteBtn))) {
    await customCard.hover();
    if (!(await clickIfVisible(deleteBtn))) {
      await customCard.click();
      await expect(page.getByTestId('toy-runner')).toBeVisible();
      await clickIfVisible(page.getByTestId('runner-customize-btn'));
      await deleteBtn.first().click();
    }
  }
  if (!(await page.getByTestId('os-home-screen').isVisible())) {
    await clickIfVisible(page.getByTestId('runner-home-btn'));
  }
  await expect(page.getByTestId('os-home-screen')).toBeVisible();
  await expect.poll(() => toyTitles(page)).not.toContain(customTitle);

  // Settings: wipe everything, then bring the curated starters back.
  await page.getByTestId('btn-settings').click();
  await page.getByTestId('btn-clean-slate').click();
  const restore = page.getByTestId('btn-restore-starters');
  if (!(await restore.isVisible())) await page.getByTestId('btn-settings').click();
  await restore.click();

  await expect(page.getByTestId('toy-icon-flapsling')).toBeVisible();
  await expect.poll(async () => (await toyTitles(page)).length).toBeGreaterThanOrEqual(starterTitles.length);
});

test('creating "sodoku game" builds a playable 9x9 Sudoku puzzle and AI errors never add duplicate apps', async ({
  page,
}, testInfo) => {
  await openHome(page);
  const initialCount = await page.getByTestId('toy-card').count();

  // Route Pollinations to 402 rate limit -> must show error banner & add ZERO apps to Home Screen.
  await page.route('**/text.pollinations.ai/**', (route) =>
    route.fulfill({
      status: 402,
      contentType: 'application/json',
      body: JSON.stringify({
        status: 402,
        error: { code: 'FREE_LIMIT', message: 'Free limit reached: 1 reply every 45 seconds per IP. Retry after 19s' },
      }),
    }),
  );

  await page.getByTestId('btn-create-toy').click();
  await page.getByTestId('engine-chip-pollinations').click();
  await page.getByTestId('creator-prompt-input').fill('sodoku game');
  await page.getByTestId('creator-submit-btn').click();

  await expect(page.getByTestId('creator-error-banner')).toBeVisible();
  await expect(page.getByTestId('creator-error-banner')).toContainText(/45s|Retry after 19s|cooldown/i);
  await expect(page.getByTestId('creator-fallback-offline-btn')).toBeVisible();

  // Clear Chromium's expected network log from our mocked 402 response above.
  problems = problems.filter((entry) => !/status of 402/i.test(entry));

  // Closing the modal leaves Home Screen untouched (zero duplicates created on failure).
  await page.getByRole('button', { name: /Close Creator Studio/i }).click();
  await expect(page.getByTestId('toy-card')).toHaveCount(initialCount);

  // Switch to the built-in Smart Engine and create "sodoku game" -> builds a real 9x9 Sudoku inside the sandboxed iframe.
  await page.unroute('**/text.pollinations.ai/**');
  await page.getByTestId('btn-create-toy').click();
  await expect(page.getByTestId('creator-modal')).toBeVisible();
  await page.getByTestId('engine-chip-builtin-smart').click();
  await page.getByTestId('creator-prompt-input').fill('sodoku game');
  await page.getByTestId('creator-submit-btn').click();
  await expect(page.getByTestId('toy-runner')).toBeVisible();
  const frame = page.frameLocator('[data-testid="toy-runner-iframe"]');
  await expect(frame.locator('[data-pz-cell]')).toHaveCount(81);
  await expect(frame.locator('.pz-key')).toHaveCount(10); // digits 1-9 + erase

  await expectNoHorizontalOverflow(page);
  await page.screenshot({ path: `${SCREENSHOT_DIR}/sudoku-${testInfo.project.name}.png` });
});

test('creating "make me a pdf reader" with Pollinations names it PDF Reader and Customize preserves its code', async ({
  page,
}, testInfo) => {
  await openHome(page);

  const customPdfHtml =
    '<!DOCTYPE html><html data-theme-mode="dark" data-button-layout="bottom"><head><title>PDF Workbench</title><meta name="viewport" content="width=device-width,initial-scale=1"><style>:root{--pp-primary:#ff6d5a;--pp-bg:#141519;}body{margin:0;padding:16px;background:var(--pp-bg);color:#f3f4f6;font-family:system-ui;touch-action:manipulation}</style></head><body><main id="custom-pdf-root"><h1>PDF Workbench</h1><p id="pdf-page">Page 1 ready</p></main><script>window.PocketPlay && window.PocketPlay.reportError;</script></body></html>';

  await page.route('**/text.pollinations.ai/**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ choices: [{ message: { content: customPdfHtml }, finish_reason: 'stop' }] }),
    }),
  );

  await page.getByTestId('btn-create-toy').click();
  await expect(page.getByTestId('creator-modal')).toBeVisible();
  await page.getByTestId('engine-chip-pollinations').click();
  await page.getByTestId('creator-prompt-input').fill('make me a pdf reader');
  await expect(page.getByTestId('creator-title-input')).toHaveAttribute('placeholder', /PDF Reader/);
  await page.getByTestId('creator-submit-btn').click();

  await expect(page.getByTestId('toy-runner')).toBeVisible();
  await expect(page.getByTestId('toy-runner')).toContainText('PDF Reader');
  await expect(page.getByTestId('toy-runner')).not.toContainText('Dodge Rush');

  const frame = page.frameLocator('[data-testid="toy-runner-iframe"]');
  await expect(frame.locator('#custom-pdf-root')).toBeVisible();

  await page.getByTestId('runner-customize-btn').click();
  const customize = page.getByTestId('customize-modal');
  await customize.getByLabel('App Title').fill('Study PDF Reader');
  await customize.getByRole('button', { name: /Save Changes/i }).click();

  await expect(page.getByTestId('toy-runner')).toContainText('Study PDF Reader');
  await expect(frame.locator('#custom-pdf-root')).toBeVisible();

  await page.getByTestId('runner-home-btn').click();
  await expect(page.getByTestId('os-home-screen')).toBeVisible();
  await expect(page.locator('[data-testid="toy-card"][data-app-title="Study PDF Reader"]')).toHaveCount(1);
  await expectNoHorizontalOverflow(page);
  await page.screenshot({ path: `${SCREENSHOT_DIR}/saas-home-${testInfo.project.name}.png` });
});
