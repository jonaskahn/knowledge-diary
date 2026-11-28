/**
 * Progress store.
 *
 * Keeps the original localStorage keys and JSON shapes, so progress recorded in
 * the old single-file walkthrough survives this migration. New collections are
 * additive.
 */
import { writable, get } from 'svelte/store';

export type Pass = 'map' | 'core' | 'all';
export type Status = 'known' | 'review' | '';
export type Theme = 'paper' | 'night';
export type Accent = 'blue' | 'green' | 'yellow' | 'ink';

export interface ProgressState {
  known: Record<string, true>;
  again: Record<string, true>;
  missed: Record<string, true>;
  pass: Pass;
  last: string | null;
  theme: Theme;
  accent: Accent;
  drills: Record<string, true>;
  glossary: Record<string, true>;
  labs: Record<string, true>;
  quizSeen: Record<string, true>;
}

const KEYS = {
  known: 'architect-drill-known',
  again: 'architect-walk-again',
  missed: 'architect-drill-quiz-missed',
  pass: 'architect-walk-pass',
  last: 'architect-walk-last',
  theme: 'architect-walk-theme',
  accent: 'architect-walk-accent',
  drills: 'architect-walk-drills',
  glossary: 'architect-walk-glossary',
  labs: 'architect-walk-labs',
  quizSeen: 'architect-walk-quiz-seen',
} as const;

export const PASSES: Record<Pass, { rank: number; label: string; note: string }> = {
  map: { rank: 1, label: 'Big picture', note: 'The map, every stage and every picture.' },
  core: { rank: 2, label: 'Core', note: 'Adds comparisons, beginner and intermediate questions, and quizzes.' },
  all: { rank: 3, label: 'Everything', note: 'Adds advanced, senior and deep dive questions.' },
};

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? fallback : (JSON.parse(raw) as T);
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* private mode or quota: progress is best effort */
  }
}

function asMap(value: unknown): Record<string, true> {
  return value && typeof value === 'object' ? (value as Record<string, true>) : {};
}

function initial(): ProgressState {
  return {
    known: asMap(read(KEYS.known, {})),
    again: asMap(read(KEYS.again, {})),
    missed: asMap(read(KEYS.missed, {})),
    pass: (read(KEYS.pass, 'map') as Pass) || 'map',
    last: read<string | null>(KEYS.last, null),
    theme: (read(KEYS.theme, 'paper') as Theme) || 'paper',
    accent: (read(KEYS.accent, 'blue') as Accent) || 'blue',
    drills: asMap(read(KEYS.drills, {})),
    glossary: asMap(read(KEYS.glossary, {})),
    labs: asMap(read(KEYS.labs, {})),
    quizSeen: asMap(read(KEYS.quizSeen, {})),
  };
}

export const progress = writable<ProgressState>(initial());

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (!event.key) return;
    if (!Object.values(KEYS).includes(event.key as never)) return;
    progress.set(initial());
  });
}

export function mark(id: string, value: 'known' | 'review') {
  progress.update((state) => {
    const next = { ...state, known: { ...state.known }, again: { ...state.again } };
    const target = value === 'known' ? next.known : next.again;
    const other = value === 'known' ? next.again : next.known;
    if (target[id]) delete target[id];
    else {
      target[id] = true;
      delete other[id];
    }
    write(KEYS.known, next.known);
    write(KEYS.again, next.again);
    return next;
  });
}

export function toggleDrill(key: string) {
  progress.update((state) => {
    const drills = { ...state.drills };
    if (drills[key]) delete drills[key];
    else drills[key] = true;
    write(KEYS.drills, drills);
    return { ...state, drills };
  });
}

export function toggleGlossary(term: string) {
  progress.update((state) => {
    const glossary = { ...state.glossary };
    if (glossary[term]) delete glossary[term];
    else glossary[term] = true;
    write(KEYS.glossary, glossary);
    return { ...state, glossary };
  });
}

export function recordQuiz(id: string, correct: boolean) {
  progress.update((state) => {
    const missed = { ...state.missed };
    if (correct) delete missed[id];
    else missed[id] = true;
    write(KEYS.missed, missed);
    const quizSeen = { ...state.quizSeen, [id]: true as const };
    write(KEYS.quizSeen, quizSeen);
    return { ...state, missed, quizSeen };
  });
}

export function setPass(pass: Pass) {
  progress.update((state) => {
    write(KEYS.pass, pass);
    return { ...state, pass };
  });
}

export function setTheme(theme: Theme) {
  progress.update((state) => {
    write(KEYS.theme, theme);
    return { ...state, theme };
  });
}

export function setAccent(accent: Accent) {
  progress.update((state) => {
    write(KEYS.accent, accent);
    return { ...state, accent };
  });
}

export function rememberRoute(route: string) {
  progress.update((state) => {
    if (state.last === route) return state;
    write(KEYS.last, route);
    return { ...state, last: route };
  });
}

/* ---------------------------------------------------------------- selectors */

export function statusOf(id: string): Status {
  const state = get(progress);
  if (state.known[id]) return 'known';
  if (state.again[id]) return 'review';
  return '';
}

export function knownCount(ids: string[]): number {
  const state = get(progress);
  return ids.filter((id) => state.known[id]).length;
}

export function readiness(ids?: string[]) {
  const state = get(progress);
  const list = ids ?? [];
  const known = list.filter((id) => state.known[id]).length;
  return {
    known,
    review: list.filter((id) => state.again[id]).length,
    total: list.length,
    ratio: list.length ? known / list.length : 0,
  };
}

export function overallReadiness(allIds: string[], quizIds: string[]) {
  const state = get(progress);
  const known = allIds.filter((id) => state.known[id]).length;
  const review = allIds.filter((id) => state.again[id]).length;
  const quizSeen = quizIds.filter((id) => state.quizSeen[id]).length;
  const missed = quizIds.filter((id) => state.missed[id]).length;
  return {
    questions: { known, review, total: allIds.length, ratio: allIds.length ? known / allIds.length : 0 },
    quiz: { seen: quizSeen, missed, total: quizIds.length, ratio: quizIds.length ? quizSeen / quizIds.length : 0 },
    drills: { done: Object.keys(state.drills).length },
    overall:
      (allIds.length ? known / allIds.length : 0) * 0.7 +
      (quizIds.length ? (quizSeen - missed) / quizIds.length : 0) * 0.3,
  };
}
