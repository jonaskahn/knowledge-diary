/**
 * Hash router. One place that knows every URL shape.
 *
 *   #/                         path (home)
 *   #/skill/<id>[/<tool>]      skill page, optional toolbox tab
 *   #/lesson/<id>/<n>[/<step>] lesson n of a skill, optional step
 *   #/checkpoint/<stage>       stage checkpoint
 *   #/notes  #/revise  #/search/<q>
 *
 * Old links from the previous app (#/q/<id>, #/compare/<id>, #/skill/<id>/<tab>)
 * still resolve, so bookmarks and the search index keep working.
 */
import { derived, get, writable } from 'svelte/store';
import type { StepId } from '$lib/learn/plan';

export const TOOLS = ['glossary', 'cheat', 'pitfalls', 'questions', 'refs'] as const;
export type Tool = (typeof TOOLS)[number];

export const TOOL_LABEL: Record<Tool, string> = {
  glossary: 'Glossary',
  cheat: 'Cheat sheet',
  pitfalls: 'Pitfalls',
  questions: 'All questions',
  refs: 'References',
};

/** old tab names → new tools */
const LEGACY_TAB: Record<string, Tool> = {
  glossary: 'glossary',
  cheat: 'cheat',
  pitfalls: 'pitfalls',
  drills: 'pitfalls',
  questions: 'questions',
  quiz: 'questions',
  refs: 'refs',
};

const STEPS: StepId[] = ['learn', 'example', 'check', 'interview', 'exercise'];

export type RouteKind =
  | 'home'
  | 'skill'
  | 'lesson'
  | 'checkpoint'
  | 'notes'
  | 'revise'
  | 'search'
  | 'question'
  | 'notfound';

export interface Route {
  kind: RouteKind;
  id?: string;
  n?: number;
  tool?: Tool;
  step?: StepId;
  raw: string;
}

export function parse(hash: string): Route {
  const raw = hash || '#/';
  const parts = raw.replace(/^#/, '').split('/').filter(Boolean);
  if (!parts.length) return { kind: 'home', raw };
  const [head, a, b, c] = parts;
  switch (head) {
    case 'skill':
      if (!a) return { kind: 'notfound', raw };
      return { kind: 'skill', id: a, tool: b ? LEGACY_TAB[b] : undefined, raw };
    case 'lesson': {
      const n = Number(b ?? 0);
      if (!a || !Number.isInteger(n) || n < 0) return { kind: 'notfound', raw };
      return { kind: 'lesson', id: a, n, step: STEPS.includes(c as StepId) ? (c as StepId) : undefined, raw };
    }
    case 'checkpoint':
      return a ? { kind: 'checkpoint', id: a, raw } : { kind: 'notfound', raw };
    case 'notes':
      return { kind: 'notes', raw };
    case 'revise':
    case 'done':
      return { kind: 'revise', raw };
    case 'search':
      return { kind: 'search', id: a ? decodeURIComponent(a) : '', raw };
    case 'q':
      return a ? { kind: 'question', id: a, raw } : { kind: 'notfound', raw };
    case 'compare':
      return a ? { kind: 'skill', id: a, tool: 'cheat', raw } : { kind: 'notfound', raw };
    case 'path':
    case 'progress':
    case 'session':
      return { kind: 'home', raw };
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

export function goto(hash: string, replace = false) {
  if (typeof location === 'undefined') return;
  if (location.hash === hash) return route.set(parse(hash));
  if (replace) {
    history.replaceState(null, '', hash);
    route.set(parse(hash));
  } else location.hash = hash;
}

export const routeKey = derived(route, (r) => `${r.kind}/${r.id ?? ''}/${r.n ?? ''}`);

export const skillHref = (id: string, tool?: Tool) => (tool ? `#/skill/${id}/${tool}` : `#/skill/${id}`);
export const lessonHref = (id: string, n: number, step?: StepId) =>
  step ? `#/lesson/${id}/${n}/${step}` : `#/lesson/${id}/${n}`;
export const checkpointHref = (stage: string) => `#/checkpoint/${stage}`;
/** `topic/n` → href */
export const keyHref = (key: string) => {
  const [id, n] = key.split('/');
  return lessonHref(id, Number(n));
};

export function currentRoute(): Route {
  return get(route);
}
