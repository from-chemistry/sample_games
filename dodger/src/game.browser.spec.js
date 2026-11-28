import { expect, test } from '@playwright/test';

test('SIDEWIND starts, supports keyboard and touch steering, and resumes after help', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('http://127.0.0.1:3103');
  await expect(page.getByRole('heading', { name: 'SIDEWIND', exact: true })).toBeVisible();
  await page.getByRole('button', { name: '走り出す', exact: true }).click();
  await expect(page.getByRole('button', { name: '走り出す', exact: true })).toHaveCount(0);
  const runner = page.locator('.runner');
  const before = await runner.getAttribute('style');
  await page.keyboard.press('ArrowLeft');
  await expect(runner).not.toHaveAttribute('style', before);
  await page.getByRole('button', { name: '右へ移動' }).click();
  await page.getByRole('button', { name: '操作方法', exact: true }).click();
  await expect(page.getByRole('dialog', { name: '流れを横切る' })).toBeVisible();
  await page.getByRole('button', { name: '操作方法を閉じる' }).click();
  await expect(page.getByRole('dialog', { name: '流れを横切る' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: '一時停止', exact: true })).toBeVisible();
  await page.getByRole('button', { name: '一時停止', exact: true }).click();
  await expect(page.getByRole('heading', { name: '一時停止', exact: true })).toBeVisible();
  await page.getByRole('button', { name: '再開する', exact: true }).first().click();
  await expect(page.getByRole('heading', { name: '一時停止', exact: true })).toHaveCount(0);
  await page.screenshot({ path: 'test-results/dodger-playing.png', fullPage: true });
  expect(errors).toEqual([]);
});

test('SIDEWIND stays usable on narrow displays', async ({ page }) => {
  await page.goto('http://127.0.0.1:3103');
  for (const viewport of [{ width: 390, height: 844 }, { width: 320, height: 568 }, { width: 844, height: 390 }]) {
    await page.setViewportSize(viewport);
    await expect(page.locator('.drive-stage')).toBeVisible();
    const layout = await page.evaluate(() => {
      const stage = document.querySelector('.drive-stage').getBoundingClientRect();
      const root = document.documentElement;
      return { widthFits: root.scrollWidth <= innerWidth, stageFits: stage.left >= 0 && stage.right <= innerWidth + 1 };
    });
    expect(layout.widthFits).toBe(true);
    expect(layout.stageFits).toBe(true);
  }
});
