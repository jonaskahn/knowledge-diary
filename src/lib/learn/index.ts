/**
 * Learning layer: skills → lessons → stage checkpoints.
 *
 * `outline*` functions are synchronous and use only the small indexes, so the
 * home path renders without loading a single topic body. `load*` functions
 * fetch the full topic and build real lessons.
 */
import {
  loadTopic,
  overlayOf,
  questionIndex,
  stages,
  topicList,
  type Stage,
  type Topic,
  type Overlay,
} from '$lib/content';
import authoredTitles from '$content/lessons.json';
import { planCheckpoint, planLessons, shortTitle, type AuthoredLessons, type Checkpoint, type Lesson } from './plan';

export * from './plan';

/** Authored lesson bodies are lazy chunks; only their titles are in the shell. */
const authoredFiles = import.meta.glob<AuthoredLessons>('/knowledge/lessons/*.json', { import: 'default' });
const titleIndex = authoredTitles as Record<string, string[]>;

export async function authoredFor(id: string): Promise<AuthoredLessons | undefined> {
  const path = Object.keys(authoredFiles).find((p) => p.endsWith(`/${id}.json`));
  return path ? authoredFiles[path]() : undefined;
}

/* ---------------------------------------------------------------- outline */

export interface LessonOutline {
  key: string;
  topic: string;
  index: number;
  title: string;
}

export interface SkillOutline {
  id: string;
  name: string;
  stage: string;
  lessons: LessonOutline[];
}

export interface StageOutline {
  stage: Stage;
  skills: SkillOutline[];
}

const outlineCache = new Map<string, SkillOutline>();

/** Lesson titles for a skill, from the index only. Mirrors `planLessons`. */
export function outlineSkill(id: string): SkillOutline {
  const hit = outlineCache.get(id);
  if (hit) return hit;
  const meta = topicList.find((t) => t.id === id);
  let titles: string[];
  if (titleIndex[id]?.length) titles = titleIndex[id];
  else {
    const core = questionIndex.filter((q) => q.topic === id && q.group === 'core');
    titles = ['The big picture'];
    for (let i = 0; i < core.length; i += 2) titles.push(shortTitle(core[i].text));
  }
  const out: SkillOutline = {
    id,
    name: meta?.name ?? id,
    stage: meta?.stage ?? '',
    lessons: titles.map((title, index) => ({ key: `${id}/${index}`, topic: id, index, title })),
  };
  outlineCache.set(id, out);
  return out;
}

export function outline(): StageOutline[] {
  return stages.map((stage) => ({
    stage,
    skills: stage.skills.map(([id]) => outlineSkill(id)),
  }));
}

/** Every lesson in learning order. */
export function allLessonKeys(): LessonOutline[] {
  return outline().flatMap((s) => s.skills.flatMap((k) => k.lessons));
}

/* ------------------------------------------------------------------ load */

export interface LoadedSkill {
  topic: Topic;
  overlay?: Overlay;
  lessons: Lesson[];
  authored?: AuthoredLessons;
}

const skillCache = new Map<string, LoadedSkill>();

export async function loadSkill(id: string): Promise<LoadedSkill | undefined> {
  const hit = skillCache.get(id);
  if (hit) return hit;
  const topic = await loadTopic(id);
  if (!topic) return undefined;
  const overlay = overlayOf(id);
  const authored = await authoredFor(id);
  const loaded = { topic, overlay, authored, lessons: planLessons(topic, overlay, authored) };
  skillCache.set(id, loaded);
  return loaded;
}

export async function loadCheckpoint(stageId: string): Promise<{ stage: Stage; checkpoint: Checkpoint } | undefined> {
  const stage = stages.find((s) => s.id === stageId);
  if (!stage) return undefined;
  const loaded = (await Promise.all(stage.skills.map(([id]) => loadSkill(id)))).filter(Boolean) as LoadedSkill[];
  return { stage, checkpoint: planCheckpoint(stage, loaded) };
}

/** Which lesson teaches a given book question (for old `#/q/<id>` links and search). */
export async function lessonForQuestion(qid: string): Promise<string | undefined> {
  const meta = questionIndex.find((q) => q.id === qid);
  if (!meta) return undefined;
  const skill = await loadSkill(meta.topic);
  const lesson = skill?.lessons.find((l) => l.questionIds.includes(qid) || l.learn.some((c) => c.id === qid));
  if (lesson) return `#/lesson/${meta.topic}/${lesson.index}`;
  return meta.group === 'core' ? `#/skill/${meta.topic}` : `#/skill/${meta.topic}/questions`;
}
