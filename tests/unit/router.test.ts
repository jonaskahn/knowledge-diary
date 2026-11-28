import { describe, expect, it } from 'vitest';
import { parse } from '../../src/lib/nav';

describe('router', () => {
  it('maps the overview', () => {
    expect(parse('').kind).toBe('overview');
    expect(parse('#/').kind).toBe('overview');
  });

  it('maps a skill and its tab', () => {
    const route = parse('#/skill/evdeep/glossary');
    expect(route).toMatchObject({ kind: 'skill', id: 'evdeep', tab: 'glossary' });
  });

  it('falls back to the study tab when the tab is unknown', () => {
    expect(parse('#/skill/rag/nonsense').tab).toBe('study');
    expect(parse('#/skill/rag').tab).toBe('study');
  });

  it('maps questions, quizzes and compares', () => {
    expect(parse('#/q/evd1')).toMatchObject({ kind: 'question', id: 'evd1' });
    expect(parse('#/quiz/missed')).toMatchObject({ kind: 'quiz', id: 'missed' });
    expect(parse('#/compare/rag')).toMatchObject({ kind: 'compare', id: 'rag' });
  });

  it('never throws on a malformed hash', () => {
    for (const hash of ['#', '#!/x', '#/nope', '#/skill', '#/q']) {
      expect(parse(hash).kind).toBeTypeOf('string');
    }
  });
});
