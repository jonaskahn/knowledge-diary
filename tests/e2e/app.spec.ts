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
    await page.evaluate(() => {
      const el = document.querySelector('#s-learn .key')!;
      el.scrollIntoView({ block: 'center' });
      const range = document.createRange();
      range.selectNodeContents(el);
      getSelection()!.addRange(range);
    });
    await page.locator('.bar button', { hasText: 'Ask' }).click();
    await page.locator('.drawer .composer textarea').fill('Is 15% overlap a rule?');
    await page.locator('.drawer .composer').getByRole('button', { name: 'Save' }).click();
    await page.keyboard.press('Escape');
    await expect(page.locator('.aside .note.q').first()).toContainText('15% overlap');
    await expect(page.locator('.aside .add')).toHaveCount(0);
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

test.describe('notes on the page', () => {
  test('a figure opens full size in a modal', async ({ page }) => {
    await page.goto('/#/lesson/rag/1');
    await page.locator('.zoom').first().click();
    await expect(page.locator('dialog.modal[open] .big svg')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('dialog.modal[open]')).toHaveCount(0);
  });

  test('the Notes button opens the notes of this page', async ({ page, isMobile }) => {
    await page.goto('/#/lesson/rag/1');
    const button = isMobile ? page.locator('.bnav button', { hasText: 'Notes' }) : page.locator('.tabs .tab');
    await button.click();
    await expect(page.locator('.drawer')).toBeVisible();
    await expect(page.locator('.drawer h2')).toContainText('Chunking');
  });

  test('select text, note it, then jump back to it', async ({ page }) => {
    await page.goto('/#/lesson/rag/1');
    await page.locator('#s-learn .key').first().waitFor();
    await page.evaluate(() => {
      const el = document.querySelector('#s-example .story p')!;
      el.scrollIntoView({ block: 'center' });
      const range = document.createRange();
      range.selectNodeContents(el.firstChild!);
      getSelection()!.removeAllRanges();
      getSelection()!.addRange(range);
    });
    await page.locator('.bar button', { hasText: 'Note' }).click();
    await expect(page.locator('.drawer .composer q')).toContainText('Cut a cookbook');
    await page.locator('.drawer .composer textarea').fill('Remember the cookbook');
    await page.locator('.drawer .composer').getByRole('button', { name: 'Save' }).click();
    await expect(page.locator('.drawer .note q')).toContainText('Cut a cookbook');

    // from the notes page, a click opens the lesson and highlights the quote
    await page.goto('/#/notes');
    await page.locator('.note .go').first().click();
    await expect(page).toHaveURL(/#\/lesson\/rag\/1$/);
    await expect
      .poll(() =>
        page.evaluate(() => (CSS as unknown as { highlights: Map<string, unknown> }).highlights.has('kh-note')),
      )
      .toBe(true);
  });
});
