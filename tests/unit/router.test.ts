import { describe, expect, it } from 'vitest';
import { parse } from '../../src/lib/nav';

describe('router', () => {
  it('maps home', () => {
    expect(parse('').kind).toBe('home');
    expect(parse('#/').kind).toBe('home');
  });

  it('maps a skill and its toolbox tab', () => {
    expect(parse('#/skill/rag')).toMatchObject({ kind: 'skill', id: 'rag', tool: undefined });
    expect(parse('#/skill/rag/glossary')).toMatchObject({ kind: 'skill', id: 'rag', tool: 'glossary' });
  });

  it('maps a lesson and an optional step', () => {
    expect(parse('#/lesson/rag/2')).toMatchObject({ kind: 'lesson', id: 'rag', n: 2, step: undefined });
    expect(parse('#/lesson/rag/2/interview')).toMatchObject({ kind: 'lesson', n: 2, step: 'interview' });
    expect(parse('#/lesson/rag/2/nope').step).toBeUndefined();
    expect(parse('#/lesson/rag/-1').kind).toBe('notfound');
  });

  it('maps checkpoints, notes, revise and search', () => {
    expect(parse('#/checkpoint/answer')).toMatchObject({ kind: 'checkpoint', id: 'answer' });
    expect(parse('#/notes').kind).toBe('notes');
    expect(parse('#/revise').kind).toBe('revise');
    expect(parse('#/search/hybrid%20search')).toMatchObject({ kind: 'search', id: 'hybrid search' });
  });

  it('keeps old links working', () => {
    expect(parse('#/q/rag4')).toMatchObject({ kind: 'question', id: 'rag4' });
    expect(parse('#/compare/rag')).toMatchObject({ kind: 'skill', id: 'rag', tool: 'cheat' });
    expect(parse('#/skill/rag/drills')).toMatchObject({ kind: 'skill', tool: 'pitfalls' });
    expect(parse('#/skill/rag/quiz').tool).toBe('questions');
    expect(parse('#/done').kind).toBe('revise');
    expect(parse('#/path').kind).toBe('home');
  });

  it('never throws on a malformed hash', () => {
    for (const hash of ['#', '#!/x', '#/nope', '#/skill', '#/q', '#/lesson', '#/lesson/x/abc']) {
      expect(parse(hash).kind).toBeTypeOf('string');
    }
  });
});
