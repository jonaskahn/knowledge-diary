import { describe, expect, it } from 'vitest';
import { dueList, isDue, lessonRating, type StudyState } from '../../src/lib/stores/study';

const DAY = 86_400_000;
const base: StudyState = {
  schema: 1,
  done: {},
  step: {},
  rating: {},
  quiz: {},
  drafts: {},
  notes: [],
  last: null,
  theme: 'system',
};

describe('revise schedule', () => {
  const now = Date.UTC(2026, 10, 30);

  it('brings back weak lessons sooner', () => {
    const s: StudyState = {
      ...base,
      done: { 'rag/1': now - 3 * DAY, 'rag/2': now - 3 * DAY },
      rating: { 'rag/1/interview': { r: 0, at: now }, 'rag/2/interview': { r: 2, at: now } },
    };
    expect(isDue('rag/1', s, now)).toBe(true);
    expect(isDue('rag/2', s, now)).toBe(false);
    expect(dueList(s, now).map((d) => d.lesson)).toEqual(['rag/1']);
  });

  it('uses the worst rating inside a lesson', () => {
    const s: StudyState = {
      ...base,
      rating: { 'rag/1/interview': { r: 2, at: 0 }, 'rag/1/exercise': { r: 1, at: 0 }, 'rag/10/x': { r: 0, at: 0 } },
    };
    expect(lessonRating('rag/1', s)).toBe(1);
  });

  it('unrated lessons come back after two weeks', () => {
    const s: StudyState = { ...base, done: { 'db/0': now - 13 * DAY, 'db/1': now - 15 * DAY } };
    expect(dueList(s, now).map((d) => d.lesson)).toEqual(['db/1']);
  });
});
