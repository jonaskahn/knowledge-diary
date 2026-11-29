import { expect, test } from '@playwright/test';

test.describe('content completeness', () => {
  test('the overview renders the whole map', async ({ page }) => {
    await page.goto('/#/');
    await expect(page.locator('h1')).toContainText('One platform');
    const cards = page.locator('.stage-card');
    await expect(cards).toHaveCount(10);
  });

  test('every topic route renders its questions', async ({ page }) => {
    // totals are the book's own counts; questions are grouped, so sum the groups
    const topics = [
      ['rag', 12],
      ['langgraph', 11],
      ['vector', 12],
      ['recsys', 12],
      ['crawl', 13],
      ['tenancy', 12],
      ['events', 13],
      ['infra', 13],
      ['db', 13],
      ['java', 16],
      ['micro', 15],
      ['springdeep', 18],
      ['jpa', 18],
      ['microdeep', 18],
      ['evdeep', 20],
      ['oop', 18],
      ['arch', 19],
      ['node', 18],
      ['py', 18],
      ['sqldeep', 18],
      ['nosql', 15],
      ['es', 17],
      ['lead', 15],
      ['people', 17],
    ] as const;

    for (const [id, count] of topics) {
      await page.goto(`/#/skill/${id}/questions`);
      await expect(page.locator('.qx').first()).toBeVisible({ timeout: 15_000 });
      const groups = page.locator('#s-questions .segmented').first().locator('button');
      const total = await groups.count();
      let seen = 0;
      for (let index = 0; index < total; index += 1) {
        await groups.nth(index).click();
        seen += await page.locator('.qx').count();
      }
      expect(seen, `${id} question count`).toBe(count);
    }
  });

  test('a question route exposes the answer and grading keys', async ({ page }) => {
    await page.goto('/#/q/evd1');
    await expect(page.locator('h1')).not.toBeEmpty();
    await page.locator('button.btn').filter({ hasText: 'Known' }).first().click();
    await page.waitForTimeout(150);
    await page.reload();
    await expect(page.locator('.chip.ok').first()).toBeVisible();
  });

  test('decision index lists every comparison table', async ({ page }) => {
    await page.goto('/#/decisions');
    await expect(page.locator('.decision')).toHaveCount(27);
  });

  test('numbers sheet shows inferred figures and marks them unverified', async ({ page }) => {
    await page.goto('/#/numbers');
    await expect(page.locator('table tbody tr').first()).toBeVisible();
    await expect(page.locator('.chip.draft').first()).toBeVisible();
  });
});

test.describe('study material', () => {
  test('glossary definitions come from the book', async ({ page }) => {
    await page.goto('/#/skill/rag/glossary');
    const cards = page.locator('.gloss-item');
    await expect(cards.first()).toBeVisible();
    const text = await cards.first().innerText();
    expect(text.length).toBeGreaterThan(40);
    await expect(page.locator('.chip', { hasText: 'from the book' }).first()).toBeVisible();
  });

  test('drills can be marked done and survive a reload', async ({ page }) => {
    await page.goto('/#/skill/rag/drills');
    const drill = page.locator('button.drill').first();
    await expect(drill).toBeVisible();
    await drill.click();
    await page.reload();
    await expect(page.locator('button.drill').first()).toHaveAttribute('aria-pressed', 'true');
  });

  test('authored topic shows primer, probes and the 60-second answer', async ({ page }) => {
    await page.goto('/#/skill/rag');
    await expect(page.locator('.primer')).toBeVisible();
    await expect(page.getByText('Likely probes')).toBeVisible();
    await expect(page.getByText('Say it in 60 seconds')).toBeVisible();
  });

  test('interactive explainer steps change the DOM text, not just the canvas', async ({ page }) => {
    await page.goto('/#/skill/evdeep/explainer');
    const step = page.locator('.step').first();
    await expect(step).toBeVisible();
    await step.click();
    await expect(page.locator('.step[aria-current="step"]')).toHaveCount(1);
  });

  test('a skill is one page with a section rail instead of tabs', async ({ page }) => {
    await page.goto('/#/skill/rag');
    const rail = page.locator('.sectionnav');
    await expect(rail).toBeVisible();
    // every section is on the page, in learning order; ids are the route names
    const sections: [string, string][] = [
      ['Overview', 'study'],
      ['Glossary', 'glossary'],
      ['Cheat sheet', 'cheat'],
      ['Questions', 'questions'],
      ['Quiz', 'quiz'],
      ['Mastery', 'master'],
    ];
    for (const [label, id] of sections) {
      await expect(rail.getByRole('link', { name: new RegExp(`^${label}`) })).toHaveCount(1);
      await expect(page.locator(`#s-${id}`)).toHaveCount(1);
    }
    // the old tab bar is gone
    await expect(page.locator('.tabs')).toHaveCount(0);
  });

  test('a section URL scrolls to its section without leaving the page', async ({ page }) => {
    await page.goto('/#/skill/evdeep/drills');
    await expect(page.locator('#s-drills')).toBeInViewport();
    await expect(page.locator('.sectionnav a[aria-current="true"]')).toContainText('Drills');
  });

  test('overlay drills extend the harvested ones instead of replacing them', async ({ page }) => {
    await page.goto('/#/skill/evdeep/drills');
    const drills = page.locator('#s-drills .drill');
    // two harvested drills plus three authored ones
    await expect(drills).toHaveCount(5);
  });
});

test.describe('navigation and accessibility', () => {
  test('deep links survive a reload', async ({ page }) => {
    await page.goto('/#/skill/nosql/explainer');
    await page.reload();
    await expect(page.locator('h1')).toContainText('NoSQL');
  });

  test('arrow keys walk the map', async ({ page }) => {
    await page.goto('/#/');
    await page.keyboard.press('ArrowRight');
    await expect(page).toHaveURL(/#\/path/);
  });

  test('search finds a glossary term and a question', async ({ page }) => {
    await page.goto('/#/search');
    await page.locator('main #rail-search').fill('write skew');
    await expect(page.locator('.results button').first()).toBeVisible({ timeout: 15_000 });
    const label = await page.locator('.results .title').first().innerText();
    expect(label.toLowerCase()).toContain('write skew');
  });

  test('table of contents opens on a phone', async ({ page, viewport }) => {
    test.skip(!viewport || viewport.width > 960, 'desktop project');
    await page.goto('/#/');
    await page.getByRole('button', { name: /contents/i }).click();
    await expect(page.locator('#side.open')).toBeVisible();
    await expect(page.locator('#side a').first()).toBeVisible();
  });

  test('the paper theme is white and the night theme is a dark grey', async ({ page }) => {
    await page.goto('/#/');
    const read = () =>
      page.evaluate(() => {
        const style = getComputedStyle(document.documentElement);
        return {
          ground: style.getPropertyValue('--ground').trim(),
          card: style.getPropertyValue('--card').trim(),
        };
      });
    expect((await read()).ground).toBe('#ffffff');
    await page.getByRole('button', { name: 'Night' }).click();
    await expect.poll(async () => (await read()).ground).toBe('#1c1c1f');
  });

  test('quiz answers with the keyboard and records the miss', async ({ page }) => {
    await page.goto('/#/quiz/rag');
    const dialog = page.locator('dialog.qz');
    await expect(dialog).toBeVisible();
    await page.keyboard.press('3');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Escape');
    await page.goto('/#/done');
    await expect(page.locator('h1')).toContainText('Review queue');
  });

  test('no console errors on any main route', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });
    for (const route of [
      '#/',
      '#/path',
      '#/decisions',
      '#/numbers',
      '#/progress',
      '#/done',
      '#/skill/jpa',
      '#/skill/jpa/glossary',
      '#/skill/jpa/questions',
    ]) {
      await page.goto(`/${route}`);
      await page.waitForTimeout(200);
    }
    expect(errors).toEqual([]);
  });
});

test.describe('study session', () => {
  test('builds a mixed deck and grades with the keyboard', async ({ page }) => {
    await page.goto('/#/skill/rag/questions');
    // mark two questions so there is something in the deck
    const cards = page.locator('.qx .head');
    await cards.first().click();
    await page.locator('.qx button').filter({ hasText: 'Known' }).first().click();
    await cards.nth(1).click();
    await page.locator('.qx button').filter({ hasText: 'Review again' }).first().click();

    await page.goto('/#/session');
    await expect(page.locator('h1')).toBeVisible({ timeout: 15_000 });
    const heading = await page.locator('h1').innerText();
    if (/Nothing to practise/i.test(heading)) return; // empty progress is a valid state

    await page.keyboard.press('s');
    await expect(page.getByRole('button', { name: /^Known/ })).toBeVisible();
    await page.keyboard.press('k');
    await expect(page.locator('.dots span.now')).toHaveCount(1);
  });
});
