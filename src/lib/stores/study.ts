/**
 * Study store — everything the reader does, kept in localStorage only.
 *
 * One key, one JSON object, a schema number for future migrations. Export and
 * import let you move your diary between browsers by hand.
 */
import { derived, get, writable } from 'svelte/store';

export type Rating = 0 | 1 | 2; // missed a lot · mostly · nailed it
export type ThemePref = 'system' | 'light' | 'dark';

export interface Note {
  id: string;
  /** what it is attached to: `lesson:<topic>/<n>#<section>`, `skill:<id>`, `checkpoint:<stage>` */
  ref: string;
  /** human label of the place, frozen at write time so notes stay readable */
  where: string;
  topic?: string;
  kind: 'note' | 'question';
  text: string;
  /** the text you selected when you wrote the note */
  quote?: string;
  /** id of the element the quote lives in (a lesson step, an exercise…) */
  anchor?: string;
  answer?: string;
  resolved?: boolean;
  created: number;
  updated: number;
}

export interface StudyState {
  schema: 1;
  /** lesson key → finished at (ms) */
  done: Record<string, number>;
  /** lesson key → furthest step index reached */
  step: Record<string, number>;
  /** interview / exercise / checkpoint item id → self rating */
  rating: Record<string, { r: Rating; at: number }>;
  /** quiz card id → answered correctly last time */
  quiz: Record<string, boolean>;
  /** draft answers, item id → text */
  drafts: Record<string, string>;
  notes: Note[];
  /** last lesson opened, for "Continue" */
  last: string | null;
  theme: ThemePref;
}

const KEY = 'kh-study-v1';

const EMPTY: StudyState = {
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

function load(): StudyState {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...EMPTY };
    const parsed = JSON.parse(raw) as Partial<StudyState>;
    return { ...EMPTY, ...parsed, schema: 1 };
  } catch {
    return { ...EMPTY };
  }
}

export const study = writable<StudyState>(typeof localStorage === 'undefined' ? { ...EMPTY } : load());

// Writes are synchronous: the state is small, and a debounced write can be lost
// when the tab closes right after a note is saved.
study.subscribe((value) => {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(KEY, JSON.stringify(value));
  } catch {
    /* storage full or blocked: the session still works */
  }
});

/* ---------------------------------------------------------------- lessons */

export function reachStep(lesson: string, at: number) {
  study.update((s) => ({ ...s, last: lesson, step: { ...s.step, [lesson]: Math.max(s.step[lesson] ?? 0, at) } }));
}

export function openLesson(lesson: string) {
  study.update((s) => ({ ...s, last: lesson }));
}

export function finishLesson(lesson: string) {
  study.update((s) => ({ ...s, done: { ...s.done, [lesson]: Date.now() } }));
}

export function rate(id: string, r: Rating) {
  study.update((s) => ({ ...s, rating: { ...s.rating, [id]: { r, at: Date.now() } } }));
}

export function answerQuiz(id: string, correct: boolean) {
  study.update((s) => ({ ...s, quiz: { ...s.quiz, [id]: correct } }));
}

export function saveDraft(id: string, text: string) {
  study.update((s) => ({ ...s, drafts: { ...s.drafts, [id]: text } }));
}

/* ------------------------------------------------------------------ notes */

function uid() {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

export function addNote(note: Pick<Note, 'ref' | 'where' | 'kind' | 'text' | 'topic' | 'quote' | 'anchor'>): string {
  const id = uid();
  const now = Date.now();
  study.update((s) => ({ ...s, notes: [{ ...note, id, created: now, updated: now }, ...s.notes] }));
  return id;
}

export function updateNote(id: string, patch: Partial<Pick<Note, 'text' | 'answer' | 'resolved' | 'kind'>>) {
  study.update((s) => ({
    ...s,
    notes: s.notes.map((n) => (n.id === id ? { ...n, ...patch, updated: Date.now() } : n)),
  }));
}

export function deleteNote(id: string) {
  study.update((s) => ({ ...s, notes: s.notes.filter((n) => n.id !== id) }));
}

export const openQuestions = derived(study, (s) => s.notes.filter((n) => n.kind === 'question' && !n.resolved));

export function notesFor(ref: string, s: StudyState): Note[] {
  return s.notes.filter((n) => n.ref === ref || n.ref.startsWith(ref + '#'));
}

/* ----------------------------------------------------------------- revise */

const DAY = 86_400_000;
/** days until a finished lesson comes back, by its worst self rating */
const INTERVAL: Record<Rating | 'none', number> = { 0: 2, 1: 7, 2: 21, none: 14 };

export function lessonRating(lesson: string, s: StudyState): Rating | undefined {
  let worst: Rating | undefined;
  for (const [id, { r }] of Object.entries(s.rating)) {
    if (!id.startsWith(lesson + '/') && id !== lesson) continue;
    worst = worst === undefined ? r : (Math.min(worst, r) as Rating);
  }
  return worst;
}

export interface Due {
  lesson: string;
  days: number; // days since finished
  overdue: number; // days past its interval
}

export function dueList(s: StudyState, now = Date.now()): Due[] {
  return Object.entries(s.done)
    .map(([lesson, at]) => {
      const r = lessonRating(lesson, s);
      const days = Math.floor((now - at) / DAY);
      return { lesson, days, overdue: days - INTERVAL[r ?? 'none'] };
    })
    .filter((d) => d.overdue >= 0)
    .sort((a, b) => b.overdue - a.overdue);
}

export function isDue(lesson: string, s: StudyState, now = Date.now()): boolean {
  const at = s.done[lesson];
  if (!at) return false;
  const r = lessonRating(lesson, s);
  return (now - at) / DAY >= INTERVAL[r ?? 'none'];
}

/** Re-reading a due lesson resets its clock. */
export function revised(lesson: string) {
  finishLesson(lesson);
}

/* ------------------------------------------------------------------ theme */

export function setTheme(theme: ThemePref) {
  study.update((s) => ({ ...s, theme }));
}

/* --------------------------------------------------------- import / export */

export function exportJson(): string {
  return JSON.stringify(get(study), null, 2);
}

export function importJson(text: string): boolean {
  try {
    const data = JSON.parse(text) as Partial<StudyState>;
    if (typeof data !== 'object' || !data || !Array.isArray(data.notes ?? [])) return false;
    study.set({ ...EMPTY, ...data, schema: 1 });
    return true;
  } catch {
    return false;
  }
}

export function ago(ms: number, now = Date.now()): string {
  const d = Math.floor((now - ms) / DAY);
  if (d <= 0) return 'today';
  if (d === 1) return 'yesterday';
  if (d < 30) return `${d} days ago`;
  const m = Math.floor(d / 30);
  return m === 1 ? 'a month ago' : `${m} months ago`;
}
