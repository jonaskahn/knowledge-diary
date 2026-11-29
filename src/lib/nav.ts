/**
 * Navigation helpers shared by every view: the router store, walk stepping and
 * link building all live here so a view never has to guess a hash format.
 */
import { derived, get, writable } from 'svelte/store';
import { walk, topicList, questionIndex } from '$lib/content';

/** Sections of a skill page, in learning order: see it, name it, compare it,
 * break it, do it, practise it, test it, then check where you stand. */
export const TABS = [
  'study',
  'explainer',
  'glossary',
  'cheat',
  'pitfalls',
  'drills',
  'questions',
  'quiz',
  'refs',
  'master',
] as const;

export type Tab = (typeof TABS)[number];

export const SECTION_LABEL: Record<Tab, string> = {
  study: 'Overview',
  explainer: 'Explainer',
  glossary: 'Glossary',
  cheat: 'Cheat sheet',
  pitfalls: 'Pitfalls',
  drills: 'Drills',
  questions: 'Questions',
  quiz: 'Quiz',
  refs: 'References',
  master: 'Mastery',
};

export type RouteKind =
  | 'overview'
  | 'stage'
  | 'skill'
  | 'question'
  | 'compare'
  | 'quiz'
  | 'path'
  | 'decisions'
  | 'numbers'
  | 'progress'
  | 'done'
  | 'session'
  | 'search'
  | 'notfound';

export interface Route {
  kind: RouteKind;
  id?: string;
  tab?: Tab;
  raw: string;
}

export function isTab(value: string | undefined): value is Tab {
  return Boolean(value) && (TABS as readonly string[]).includes(value!);
}

export function parse(hash: string): Route {
  const clean = hash.replace(/^#/, '');
  const parts = clean.split('/').filter(Boolean);
  const raw = hash || '#/';
  if (!parts.length) return { kind: 'overview', raw };
  const [head, second, third] = parts;
  switch (head) {
    case 'stage':
      return second ? { kind: 'stage', id: second, raw } : { kind: 'notfound', raw };
    case 'skill':
      return second
        ? { kind: 'skill', id: second, tab: isTab(third) ? third : 'study', raw }
        : { kind: 'notfound', raw };
    case 'q':
      return second ? { kind: 'question', id: second, raw } : { kind: 'notfound', raw };
    case 'compare':
      return second ? { kind: 'compare', id: second, raw } : { kind: 'notfound', raw };
    case 'quiz':
      return second ? { kind: 'quiz', id: second, raw } : { kind: 'notfound', raw };
    case 'path':
      return { kind: 'path', raw };
    case 'decisions':
      return { kind: 'decisions', raw };
    case 'numbers':
      return { kind: 'numbers', raw };
    case 'progress':
      return { kind: 'progress', raw };
    case 'done':
      return { kind: 'done', raw };
    case 'session':
      return { kind: 'session', raw };
    case 'search':
      return { kind: 'search', id: second ? decodeURIComponent(second) : '', raw };
    default:
      return { kind: 'notfound', raw };
  }
}

function currentHash(): string {
  return typeof location === 'undefined' ? '#/' : location.hash || '#/';
}

export const route = writable<Route>(parse(currentHash()));

if (typeof window !== 'undefined') {
  window.addEventListener('hashchange', () => route.set(parse(currentHash())));
}

export function goto(hash: string) {
  if (typeof location === 'undefined') return;
  if (location.hash === hash) {
    route.set(parse(hash));
    return;
  }
  location.hash = hash;
}

export function hashOf(...parts: (string | undefined | false)[]): string {
  return '#/' + parts.filter(Boolean).join('/');
}

export function skillHref(id: string, tab?: Tab): string {
  return hashOf('skill', id, tab);
}

export function questionHref(id: string): string {
  return hashOf('q', id);
}

export const routeKey = derived(route, ($route) => `${$route.kind}/${$route.id ?? ''}/${$route.tab ?? ''}`);

/* -------------------------------------------------------------------- walking */

const steps = walk.map(({ route: stepRoute, label, rank }) => ({ route: stepRoute, label, rank }));

export function walkStep(from: string, direction: 1 | -1) {
  const base = from.split('?')[0];
  let at = steps.findIndex((step) => step.route === base);
  if (at < 0 && base.startsWith('#/skill/')) {
    const skill = base.replace(/#\/skill\//, '').split('/')[0];
    at = steps.findIndex((step) => step.route === `#/skill/${skill}`);
  }
  if (at < 0) return undefined;
  return steps[at + direction];
}

export function walkPosition(from: string): { at: number; total: number; rank: number } {
  const base = from.split('?')[0];
  let at = steps.findIndex((step) => step.route === base);
  let rank = 1;
  if (at < 0 && base.startsWith('#/skill/')) {
    const skill = base.replace(/#\/skill\//, '').split('/')[0];
    at = steps.findIndex((step) => step.route === `#/skill/${skill}`);
    rank = steps[at]?.rank ?? 1;
  } else if (at >= 0) rank = steps[at].rank;
  return { at, total: steps.length, rank };
}

/* ------------------------------------------------------------------ neighbours */

export function topicMeta(id: string) {
  return topicList.find((t) => t.id === id);
}

export function questionMeta(id: string) {
  return questionIndex.find((q) => q.id === id);
}

/** Previous and next question inside the same topic, then across topics in walk order. */
export function neighbourQuestion(id: string, direction: 1 | -1): string | undefined {
  const at = questionIndex.findIndex((q) => q.id === id);
  if (at < 0) return undefined;
  return questionIndex[at + direction]?.id;
}

export function currentRoute(): Route {
  return get(route);
}
