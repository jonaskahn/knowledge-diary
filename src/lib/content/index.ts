/**
 * Typed content access.
 *
 * Content is extracted from the book at build time. The shell only loads the small
 * indexes (meta, topic list, question list, walk order); a topic body is a dynamic
 * import, so the first paint never waits for 1.3 MB of prose.
 */
import metaJson from '$content/meta.json';
import topicsIndex from '$content/topics.json';
import questionIndexJson from '$content/questions.json';
import walkJson from '$content/walk.json';

export type Level = 'b' | 'i' | 'a';
export type Group = 'core' | 'senior' | 'deep';

export interface Figure {
  caption: string;
  label: string;
  svg: string;
}

export interface CompareTable {
  heading: string;
  caption: string;
  html: string;
}

export interface Question {
  id: string;
  topic: string;
  level: Level;
  kind: string;
  group: Group;
  text: string;
  answerHtml: string;
  say: string;
  example: string;
  words: number;
}

export interface GlossaryTerm {
  term: string;
  def: string;
  why?: string;
  occ: number;
  kind: 'extracted' | 'authored';
  ref?: string | null;
}

export interface NumberClaim {
  claim: string;
  ref: string | null;
  kind: string;
  source: string;
}

export interface Drill {
  kind: string;
  body: string;
  source: string;
}

export interface Pitfall {
  symptom: string;
  cause: string;
  detect: string;
  fix: string;
  source: string;
  kind: string;
}

export interface QuizCard {
  id: string;
  topic: string;
  multi: boolean;
  question: string;
  options: string[];
  answers: number[];
  why: string;
}

export interface Topic {
  id: string;
  quizTopic: string;
  name: string;
  title: string;
  stage: string;
  role: string;
  cv: string;
  introHtml: string;
  figures: Figure[];
  compareTables: CompareTable[];
  questions: Question[];
  quiz: QuizCard[];
  sayBoxes: string[];
  examples: string[];
  keyPoints: string[];
  glossary: GlossaryTerm[];
  numbers: NumberClaim[];
  drills: Drill[];
  pitfalls: Pitfall[];
  counts: Record<string, number>;
  words: number;
}

/** Authored overlay merged over a topic. */
export interface Overlay {
  primer?: string;
  pitch60?: string;
  prereqs?: string[];
  refs?: { id: string; title: string; url: string; as_of?: string }[];
  probes?: { q: string; why: string }[];
  explainer?: string;
  cvEvidence?: { project: string; claim: string; star: string }[];
  glossary?: GlossaryTerm[];
  numbers?: NumberClaim[];
  pitfalls?: Pitfall[];
  drills?: Drill[];
  keyPoints?: string[];
  sayBoxes?: string[];
  examples?: string[];
}

export interface Stage {
  id: string;
  zone: string;
  name: string;
  job: string;
  record: string;
  input: string;
  output: string;
  breaks: string[];
  minute: string;
  handoff: string;
  skills: [string, string, string][];
  number: number;
}

export interface QuestionIndexEntry {
  id: string;
  topic: string;
  text: string;
  group: Group;
  level: Level;
  kind: string;
}

export const meta = metaJson as unknown as {
  schema: number;
  source: { path: string; sha256: string; bytes: number };
  stages: Stage[];
  zones: [string, string][];
  levels: Record<Level, string>;
  groups: Record<Group, string>;
  counts: {
    stages: number;
    topics: number;
    questions: number;
    byGroup: Record<Group, number>;
    byLevel: Record<Level, number>;
    quiz: number;
    tables: number;
    figures: number;
    words: number;
  };
};

export const stages: Stage[] = meta.stages;
export const zones = meta.zones;
export const levels = meta.levels;
export const groups = meta.groups;
export const counts = meta.counts;

export const topicList = topicsIndex as unknown as {
  id: string;
  name: string;
  title: string;
  stage: string;
  counts: Record<string, number>;
  words: number;
}[];

export const questionIndex = questionIndexJson as unknown as QuestionIndexEntry[];
export const walk = walkJson as unknown as { route: string; label: string; rank: number }[];

export function topicIds(): string[] {
  return topicList.map((t) => t.id);
}

const loaders = import.meta.glob<{ default: Topic }>('$content/topics/*.json');
const overlayLoaders = import.meta.glob<{ default: Overlay }>('/knowledge/*.json');

const topicCache = new Map<string, Topic>();
const overlayCache = new Map<string, Overlay>();

function keyFor(map: Record<string, unknown>, id: string): string | undefined {
  return Object.keys(map).find((path) => path.includes(`/${id}.json`));
}

/** Load and merge a topic. Cached, so navigating back is instant. */
export async function loadTopic(id: string): Promise<Topic | undefined> {
  const cached = topicCache.get(id);
  if (cached) return cached;
  const path = keyFor(loaders, id);
  if (!path) return undefined;
  const mod = await loaders[path]();
  const base = mod.default;
  const overlayPath = keyFor(overlayLoaders, id);
  const overlay = overlayPath ? (await overlayLoaders[overlayPath]()).default : undefined;
  if (overlay) overlayCache.set(id, overlay);
  const merged: Topic = overlay ? { ...base, ...extendArrays(base, overlay) } : base;
  topicCache.set(id, merged);
  return merged;
}

/**
 * Overlays extend the book's own lists instead of replacing them.
 *
 * A plain spread would have silently thrown away every harvested pitfall and
 * drill as soon as a topic had one authored entry, which is the opposite of
 * what the overlays are for. Authors write *additional* material, so append and
 * de-duplicate by text.
 */
function extendArrays<T extends object>(base: T, overlay: Partial<T>): Partial<T> {
  const out: Record<string, unknown> = { ...overlay };
  const listKeys = ['drills', 'pitfalls', 'keyPoints', 'sayBoxes', 'examples', 'numbers'];
  for (const key of listKeys) {
    const mine = (base as Record<string, unknown>)[key];
    const theirs = out[key];
    if (!Array.isArray(mine) || !Array.isArray(theirs)) continue;
    const seen = new Set(mine.map(itemKey));
    const extra = theirs.filter((item) => {
      const text = itemKey(item);
      if (seen.has(text)) return false;
      seen.add(text);
      return true;
    });
    out[key] = [...(mine as unknown[]), ...extra];
  }
  return out as Partial<T>;
}

function itemKey(value: unknown): string {
  if (typeof value === 'string') return value.trim().toLowerCase();
  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    const text = record.body ?? record.symptom ?? record.claim ?? record;
    return String(text).trim().toLowerCase();
  }
  return String(value);
}

export function cachedTopic(id: string): Topic | undefined {
  return topicCache.get(id);
}

export function overlayOf(id: string): Overlay | undefined {
  return overlayCache.get(id);
}

/** Glossary: authored definitions first, then extracted terms not yet covered. */
export function glossaryOf(t: Topic, overlay?: Overlay): GlossaryTerm[] {
  const authored = new Map((overlay?.glossary ?? []).map((g) => [g.term.toLowerCase(), g]));
  const out: GlossaryTerm[] = [];
  for (const entry of authored.values()) {
    out.push({
      ...entry,
      kind: 'authored',
      occ: t.glossary.find((g) => g.term.toLowerCase() === entry.term.toLowerCase())?.occ ?? 0,
    });
  }
  for (const entry of t.glossary) {
    if (authored.has(entry.term.toLowerCase())) continue;
    out.push(entry);
  }
  return out.sort((a, b) => {
    if (a.kind !== b.kind) return a.kind === 'authored' ? -1 : 1;
    return b.occ - a.occ || a.term.localeCompare(b.term);
  });
}

/* ------------------------------------------------------------ flat helpers */

export function questionMeta(id: string): QuestionIndexEntry | undefined {
  return questionIndex.find((q) => q.id === id);
}

export function stageForTopic(id: string): Stage | undefined {
  return stages.find((stage) => stage.skills.some(([skillId]) => skillId === id));
}

export function topicsInStage(stageId: string): typeof topicList {
  const stage = stages.find((s) => s.id === stageId);
  if (!stage) return [];
  return stage.skills.map(([id]) => topicList.find((t) => t.id === id)).filter(Boolean) as typeof topicList;
}

export function questionGroups(t: Topic): { id: Group; label: string; questions: Question[] }[] {
  return (['core', 'senior', 'deep'] as Group[])
    .map((id) => ({ id, label: groups[id], questions: t.questions.filter((q) => q.group === id) }))
    .filter((g) => g.questions.length);
}

export function walkSteps(): { route: string; label: string }[] {
  return walk.map(({ route, label }) => ({ route, label }));
}

/** Topics that must be understood before this one — authored, defaulting to the stage order. */
export function prereqsOf(id: string): string[] {
  const overlay = overlayCache.get(id);
  if (overlay?.prereqs?.length) return overlay.prereqs;
  const stage = stageForTopic(id);
  if (!stage) return [];
  const at = stage.skills.findIndex(([skillId]) => skillId === id);
  return at > 0 ? [stage.skills[at - 1][0]] : [];
}
