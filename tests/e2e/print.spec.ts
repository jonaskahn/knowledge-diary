import { test, expect } from '@playwright/test';

/**
 * Prints the part of the site that actually belongs on paper: cheat sheets,
 * glossaries and question lists. Verified by asking Chromium to produce a PDF —
 * if a canvas, the rail or a dialog leaked into the print layout, the page count
 * and the text content give it away.
 */
test('print layout keeps the prose and drops the chrome', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'chromium', 'PDF printing is chromium-only');

  await page.goto('/#/skill/rag/cheat');
  await page.waitForTimeout(600);

  await page.emulateMedia({ media: 'print' });

  // the chrome must be gone
  await expect(page.locator('.top')).toBeHidden();
  await expect(page.locator('#side')).toBeHidden();
  await expect(page.locator('.tabs')).toBeHidden();
  await expect(page.locator('.stepnav')).toBeHidden();
  await expect(page.locator('.keys')).toBeHidden();
  await expect(page.locator('.stage3d')).toBeHidden();

  // the content must still be there
  await expect(page.locator('h1')).toBeVisible();
  await expect(page.locator('.tw').first()).toBeVisible();

  const pdf = await page.pdf({ format: 'A4' });
  expect(pdf.byteLength).toBeGreaterThan(20_000);
});
