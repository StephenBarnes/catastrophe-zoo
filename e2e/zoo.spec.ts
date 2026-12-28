import { expect, test, type Page } from '@playwright/test';

const ids = ['fold', 'cusp', 'cusp-at-sea', 'swallowtail', 'butterfly', 'elliptic', 'hyperbolic', 'parabolic'];

function noErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  return errors;
}
/** How many of a coarse grid of canvas pixels differ from an earlier look. */
const look = (page: Page) => page.evaluate(() => {
  const c = document.querySelector<HTMLCanvasElement>('#view')!, small = document.createElement('canvas');
  small.width = 160; small.height = 90;
  const g = small.getContext('2d')!; g.drawImage(c, 0, 0, 160, 90);
  return [...g.getImageData(0, 0, 160, 90).data];
});

test('menu opens toys, and Escape comes back', async ({ page }) => {
  const errors = noErrors(page);
  await page.goto('/');
  await expect(page.locator('.tile')).toHaveCount(ids.length);
  await page.getByRole('button', { name: 'Butterfly' }).click();
  await expect(page).toHaveURL(/#butterfly$/);
  await expect(page.locator('#stage')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#menu')).toBeVisible();
  expect(errors).toEqual([]);
});

for (const id of ids) test(`${id} follows the mouse, without words`, async ({ page }) => {
  const errors = noErrors(page);
  await page.goto(`/#${id}`);
  await page.mouse.move(300, 500);
  await page.waitForTimeout(500);
  const before = await look(page);
  await page.mouse.move(620, 220, { steps: 10 });
  await page.waitForTimeout(500);
  const after = await look(page);
  expect(after.filter((v, i) => Math.abs(v - before[i]!) > 24).length).toBeGreaterThan(60);
  expect((await page.locator('#stage').innerText()).trim()).toBe('');
  expect(errors).toEqual([]);
});
