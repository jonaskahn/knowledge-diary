import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { planLessons, planCheckpoint, pointsFrom, shortTitle } from '../../src/lib/learn/plan';
import type { Topic, Overlay, Stage } from '../../src/lib/content';

const json = (path: string) => JSON.parse(readFileSync(path, 'utf8'));
const ids = readdirSync('src/content/topics').map((f) => f.replace('.json', ''));
const topic = (id: string) => json(`src/content/topics/${id}.json`) as Topic;
const overlay = (id: string) =>
  existsSync(`knowledge/${id}.json`) ? (json(`knowledge/${id}.json`) as Overlay) : undefined;
const authored = (id: string) =>
  existsSync(`knowledge/lessons/${id}.json`) ? json(`knowledge/lessons/${id}.json`) : undefined;
const stages = json('src/content/meta.json').stages as Stage[];

describe('planLessons from the book', () => {
  it.each(ids)('%s: every core question is taught in exactly one lesson', (id) => {
    const t = topic(id);
    const lessons = planLessons(t, overlay(id));
    const taught = lessons.flatMap((l) => l.learn.map((c) => c.id)).filter((x) => t.questions.some((q) => q.id === x));
    const core = t.questions.filter((q) => q.group === 'core').map((q) => q.id);
    expect(taught.sort()).toEqual([...core].sort());
  });

  it.each(ids)('%s: lessons are short and well formed', (id) => {
    const lessons = planLessons(topic(id), overlay(id));
    expect(lessons[0].title).toBe('The big picture');
    lessons.forEach((l, i) => {
      expect(l.key).toBe(`${id}/${i}`);
      expect(l.learn.length).toBeGreaterThan(0);
      expect(l.learn.length).toBeLessThanOrEqual(2);
      expect(l.minutes).toBeGreaterThanOrEqual(4);
    });
  });

  it.each(ids)('%s: every quiz card is used once', (id) => {
    const t = topic(id);
    const used = planLessons(t, overlay(id))
      .map((l) => l.check?.id)
      .filter(Boolean);
    expect(new Set(used).size).toBe(used.length);
    expect(used.length).toBe(Math.min(t.quiz.length, planLessons(t, overlay(id)).length));
  });
});

describe('authored lessons', () => {
  const files = existsSync('knowledge/lessons')
    ? readdirSync('knowledge/lessons').filter((f) => f.endsWith('.json'))
    : [];

  it.each(files)('%s is valid', (file) => {
    const id = file.replace('.json', '');
    expect(ids).toContain(id);
    const data = authored(id);
    const lessons = planLessons(topic(id), overlay(id), data);
    expect(lessons.length).toBe(data.lessons.length);
    for (const l of lessons) {
      expect(l.authored).toBe(true);
      expect(l.title.length).toBeGreaterThan(3);
      if (l.check) {
        expect(l.check.answers.length).toBeGreaterThan(0);
        for (const a of l.check.answers) expect(a).toBeLessThan(l.check.options.length);
      }
      for (const q of l.questionIds) expect(topic(id).questions.some((x) => x.id === q)).toBe(true);
    }
  });
});

describe('planCheckpoint', () => {
  it.each(stages.map((s) => [s.id, s] as const))('%s has exercises with sample answers', (_, stage) => {
    const loaded = stage.skills.map(([id]) => {
      const t = topic(id);
      const a = authored(id);
      return { topic: t, lessons: planLessons(t, overlay(id), a), authored: a };
    });
    const cp = planCheckpoint(stage, loaded);
    expect(cp.items.length).toBeGreaterThanOrEqual(stage.skills.length);
    for (const item of cp.items) expect(item.sampleHtml.length).toBeGreaterThan(20);
    expect(new Set(cp.items.map((i) => i.id)).size).toBe(cp.items.length);
  });
});

describe('helpers', () => {
  it('shortens long titles on a word boundary', () => {
    expect(shortTitle('Why do we split documents into chunks? How do you pick the size?', 30)).toBe(
      'Why do we split documents…',
    );
    expect(shortTitle('Short one?')).toBe('Short one');
  });

  it('takes bold phrases as points to hit', () => {
    expect(pointsFrom('<p><b>Fresh:</b> x <b>Trust.</b> y <b>Fresh</b></p>')).toEqual(['Fresh', 'Trust']);
  });
});
