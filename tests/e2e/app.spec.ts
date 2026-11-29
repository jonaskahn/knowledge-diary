import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  // start clean once per test, but keep data across reloads inside the test
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('e2e-clean')) {
      localStorage.clear();
      sessionStorage.setItem('e2e-clean', '1');
    }
  });
});

test.describe('path', () => {
  test('home shows all ten stages and a continue card', async ({ page }) => {
    await page.goto('/#/');
    await expect(page.locator('.resume')).toContainText('Continue');
    await expect(page.locator('.stage')).toHaveCount(10);
    // the current stage is open and shows a connected trail
    await expect(page.locator('.stage.open .trail').first()).toBeVisible();
    await expect(page.locator('.stage.open .stop.now')).toHaveCount(1);
  });

  test('stages fold and unfold', async ({ page }) => {
    await page.goto('/#/');
    const last = page.locator('.stage').last();
    await last.locator('.fold').click();
    await expect(last).toHaveClass(/open/);
    await last.locator('.fold').click();
    await expect(last).not.toHaveClass(/open/);
  });
});

test.describe('lesson', () => {
  test('has the five steps and can be finished', async ({ page }) => {
    await page.goto('/#/lesson/rag/1');
    await expect(page.locator('h1')).toContainText('Chunking');
    for (const id of ['learn', 'example', 'check', 'interview', 'exercise']) {
      await expect(page.locator(`#s-${id}`)).toHaveCount(1);
    }
    await page.locator('#s-check .opt').nth(1).click();
    await expect(page.locator('#s-check .why')).toContainText('Right');
    await page.getByRole('button', { name: 'Show sample answer' }).first().click();
    await expect(page.locator('#s-interview .sample')).toBeVisible();
    await page.getByRole('button', { name: 'Finish lesson' }).click();
    await expect(page).toHaveURL(/#\/lesson\/rag\/2$/);
  });

  test('a book-generated lesson renders', async ({ page }) => {
    await page.goto('/#/lesson/db/1');
    await expect(page.locator('#s-learn h2').first()).toBeVisible();
  });

  test('notes and questions are saved and listed', async ({ page }) => {
    await page.goto('/#/lesson/rag/0');
    await page.getByRole('button', { name: 'Ask a question' }).click();
    await page.locator('.composer textarea').fill('Is 15% overlap a rule?');
    await page.locator('.composer').getByRole('button', { name: 'Save' }).click();
    await expect(page.locator('.aside .note.q')).toContainText('15% overlap');
    await page.goto('/#/notes');
    await expect(page.locator('.note.q')).toContainText('15% overlap');
    await page.reload();
    await expect(page.locator('.note.q')).toContainText('15% overlap');
  });
});

test.describe('skill and checkpoint', () => {
  test('skill page has a trail and a toolbox', async ({ page }) => {
    await page.goto('/#/skill/rag/glossary');
    await expect(page.locator('.trail .stop')).toHaveCount(7);
    await expect(page.locator('dl.gl dt').first()).toBeVisible();
    await page.getByRole('tab', { name: 'All questions' }).click();
    await expect(page.locator('.qa')).toHaveCount(12);
  });

  test('checkpoint shows exercises with sample answers', async ({ page }) => {
    await page.goto('/#/checkpoint/answer');
    await expect(page.locator('.ex').first()).toBeVisible();
    await page
      .locator('.ex')
      .first()
      .getByRole('button', { name: /Show sample/ })
      .click();
    await expect(page.locator('.ex .sample').first()).toBeVisible();
  });

  test('old question links open the lesson that teaches them', async ({ page }) => {
    await page.goto('/#/q/rag4');
    await expect(page).toHaveURL(/#\/lesson\/rag\/2$/);
  });
});

test('search palette opens with the keyboard', async ({ page }) => {
  await page.goto('/#/');
  await page.keyboard.press('/');
  await page.locator('dialog input').fill('reranker');
  await expect(page.locator('dialog li').first()).toBeVisible();
});
