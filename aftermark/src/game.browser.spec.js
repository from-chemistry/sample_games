import { expect, test } from '@playwright/test';

test('AFTERMARK hides the bot’s latest O while keeping the player turn interactive', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('http://127.0.0.1:3104');
  await expect(page.getByRole('heading', { name: 'AFTERMARK', exact: true })).toBeVisible();
  await page.getByRole('button', { name: '対局を始める', exact: true }).click();
  await page.getByRole('button', { name: 'マス 5 空きマス', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('相手の直前のOが1つ隠れています');
  await expect(page.locator('.mark-board .mark.o')).toHaveCount(0);
  await expect(page.locator('.mark-cell:not(.occupied)')).toHaveCount(8);
  await page.getByRole('button', { name: 'ルール', exact: true }).click();
  await expect(page.getByRole('dialog', { name: '見えない一手' })).toBeVisible();
  await page.getByRole('button', { name: 'ルールを閉じる' }).click();
  await expect(page.getByRole('dialog', { name: '見えない一手' })).toHaveCount(0);
  await page.screenshot({ path: 'test-results/aftermark-playing.png', fullPage: true });
  expect(errors).toEqual([]);
});

test('AFTERMARK board fits narrow and landscape displays', async ({ page }) => {
  await page.goto('http://127.0.0.1:3104');
  for (const viewport of [{ width: 390, height: 844 }, { width: 320, height: 568 }, { width: 844, height: 390 }]) {
    await page.setViewportSize(viewport);
    await expect(page.locator('.aftermark-stage')).toBeVisible();
    const fit = await page.evaluate(() => {
      const stage = document.querySelector('.aftermark-stage').getBoundingClientRect();
      return document.documentElement.scrollWidth <= innerWidth && stage.left >= 0 && stage.right <= innerWidth + 1;
    });
    expect(fit).toBe(true);
  }
});
