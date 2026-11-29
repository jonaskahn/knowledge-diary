/**
 * Lesson planner.
 *
 * Turns one skill (extracted topic + authored overlay + optional authored
 * lessons) into a short, ordered list of lessons. Every lesson has the same
 * five steps, so the reader learns the pattern once:
 *
 *   learn → example → check → interview → exercise
 *
 * Authored lessons (knowledge/lessons/<id>.json) win. Without them, lessons are
 * built from the book: a "big picture" lesson first, then the core questions in
 * pairs. Every core question lands in exactly one lesson, so nothing from the
 * book is lost — the rest stays reachable from the skill's Toolbox.
 *
 * Pure functions only: easy to unit test, no DOM, no stores.
 */
import type { Drill, Overlay, Pitfall, Question, QuizCard, Stage, Topic } from '$lib/content';

export type StepId = 'learn' | 'example' | 'check' | 'interview' | 'exercise';

export const STEP_LABEL: Record<StepId, string> = {
  learn: 'Learn',
  example: 'Example',
  check: 'Check',
  interview: 'Interview',
  exercise: 'Exercise',
};

export interface LearnCard {
  id: string;
  title: string;
  html: string;
  /** one sentence worth remembering, shown as a highlight */
  key?: string;
}

export interface Interview {
  id: string;
  question: string;
  sampleHtml: string;
  /** short phrases a good answer should hit */
  points: string[];
  sayHtml?: string;
}

export interface Exercise {
  id: string;
  body: string;
  hint?: string;
  sampleHtml?: string;
}

export interface Lesson {
  key: string; // `${topic}/${index}`
  topic: string;
  index: number;
  title: string;
  minutes: number;
  learn: LearnCard[];
  example?: { title: string; html: string };
  check?: QuizCard;
  interview?: Interview;
  exercise?: Exercise;
  /** book questions covered by this lesson */
  questionIds: string[];
  authored: boolean;
}

export interface CheckpointItem {
  id: string;
  kind: 'Design' | 'Debug' | 'Trade-off' | 'Explain' | 'Interview';
  topic: string;
  prompt: string;
  sampleHtml: string;
  why?: string;
}

export interface Checkpoint {
  stage: string;
  items: CheckpointItem[];
}

/* ----------------------------------------------------------- authored shape */

export interface AuthoredLesson {
  title: string;
  minutes?: number;
  learn: { title: string; html: string; key?: string }[];
  example?: { title: string; html: string };
  check?: { question: string; options: string[]; answers: number[]; why: string; multi?: boolean };
  interview?: { question: string; sample: string; points?: string[] };
  exercise?: { body: string; hint?: string; sample?: string };
  questions?: string[];
}

export interface AuthoredLessons {
  lessons: AuthoredLesson[];
  checkpoint?: { kind: CheckpointItem['kind']; prompt: string; sample: string; why?: string }[];
}

/* ------------------------------------------------------------------ helpers */

const WORDS_PER_MIN = 160;

function words(html: string): number {
  return html
    .replace(/<[^>]+>/g, ' ')
    .split(/\s+/)
    .filter(Boolean).length;
}

function minutesFor(lesson: Omit<Lesson, 'minutes'>): number {
  let w = lesson.learn.reduce((sum, c) => sum + words(c.html), 0);
  if (lesson.example) w += words(lesson.example.html);
  if (lesson.interview) w += words(lesson.interview.sampleHtml);
  // reading + 1 min check + 2 min answering + 2 min exercise
  return Math.max(4, Math.round(w / WORDS_PER_MIN + 5));
}

export function shortTitle(text: string, max = 60): string {
  const clean = text.replace(/\s+/g, ' ').replace(/[?.]$/, '').trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max);
  return cut.slice(0, cut.lastIndexOf(' ')) + '…';
}

function paragraphs(text: string): string {
  return text
    .split(/\n{2,}/)
    .map((p) => `<p>${escape(p.trim())}</p>`)
    .join('');
}

function escape(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/** Bold phrases inside an answer make good "points to hit". */
export function pointsFrom(html: string, max = 4): string[] {
  const out: string[] = [];
  for (const m of html.matchAll(/<b>([^<]{3,40})<\/b>/g)) {
    const p = m[1].replace(/[:.]$/, '').trim();
    if (!out.some((x) => x.toLowerCase() === p.toLowerCase())) out.push(p);
    if (out.length >= max) break;
  }
  return out;
}

function drillExercise(d: Drill, id: string): Exercise {
  return { id, body: d.body };
}

function pitfallExercise(p: Pitfall, id: string): Exercise | undefined {
  if (!p.cause || !p.fix) return undefined;
  return {
    id,
    body: `Diagnose this: ${p.symptom} What is the likely cause, how would you confirm it, and what is the fix?`,
    hint: 'Name the cause first, then one way to detect it.',
    sampleHtml: pitfallSample(p),
  };
}

function pitfallSample(p: Pitfall): string {
  return [
    p.cause && `<p><b>Cause.</b> ${escape(p.cause)}</p>`,
    p.detect && `<p><b>Detect.</b> ${escape(p.detect)}</p>`,
    p.fix && `<p><b>Fix.</b> ${escape(p.fix)}</p>`,
  ]
    .filter(Boolean)
    .join('');
}

function questionInterview(q: Question): Interview {
  return {
    id: q.id,
    question: q.text,
    sampleHtml: q.answerHtml,
    points: pointsFrom(q.answerHtml),
    sayHtml: q.say || undefined,
  };
}

/* --------------------------------------------------------------- planning */

export function planLessons(t: Topic, overlay?: Overlay, authored?: AuthoredLessons): Lesson[] {
  if (authored?.lessons?.length) return fromAuthored(t, authored);
  return fromBook(t, overlay);
}

function fromAuthored(t: Topic, a: AuthoredLessons): Lesson[] {
  return a.lessons.map((l, index) => {
    const key = `${t.id}/${index}`;
    const base: Omit<Lesson, 'minutes'> = {
      key,
      topic: t.id,
      index,
      title: l.title,
      learn: l.learn.map((c, i) => ({ id: `${key}/learn/${i}`, ...c })),
      example: l.example,
      check: l.check
        ? { id: `${key}/check`, topic: t.id, multi: l.check.multi ?? l.check.answers.length > 1, ...l.check }
        : undefined,
      interview: l.interview
        ? {
            id: `${key}/interview`,
            question: l.interview.question,
            sampleHtml: l.interview.sample,
            points: l.interview.points ?? [],
          }
        : undefined,
      exercise: l.exercise
        ? { id: `${key}/exercise`, body: l.exercise.body, hint: l.exercise.hint, sampleHtml: l.exercise.sample }
        : undefined,
      questionIds: l.questions ?? [],
      authored: true,
    };
    return { ...base, minutes: l.minutes ?? minutesFor(base) };
  });
}

function fromBook(t: Topic, overlay?: Overlay): Lesson[] {
  const core = t.questions.filter((q) => q.group === 'core');
  const senior = t.questions.filter((q) => q.group === 'senior');
  const quiz = [...t.quiz];
  const drills = [...t.drills];
  const pitfalls = t.pitfalls.filter((p) => p.cause && p.fix);

  const lessons: Omit<Lesson, 'minutes'>[] = [];

  // 0 · big picture
  const introCards: LearnCard[] = [
    {
      id: `${t.id}/0/learn/0`,
      title: t.role || t.name,
      html: t.introHtml + (overlay?.primer ? `<p>${escape(overlay.primer)}</p>` : ''),
      key: t.role || undefined,
    },
  ];
  if (t.compareTables[0]) {
    introCards.push({
      id: `${t.id}/0/learn/1`,
      title: sentenceStart(t.compareTables[0].heading),
      html: t.compareTables[0].html,
    });
  }
  lessons.push({
    key: `${t.id}/0`,
    topic: t.id,
    index: 0,
    title: 'The big picture',
    learn: introCards,
    check: quiz.shift(),
    interview: overlay?.pitch60
      ? {
          id: `${t.id}/0/interview`,
          question: `Give me the 60-second version: how do you approach ${t.name}?`,
          sampleHtml: paragraphs(overlay.pitch60),
          points: [],
        }
      : undefined,
    exercise: drills.length ? drillExercise(drills.shift()!, `${t.id}/0/exercise`) : undefined,
    questionIds: [],
    authored: false,
  });

  // 1..n · core questions in pairs
  for (let i = 0; i < core.length; i += 2) {
    const pair = core.slice(i, i + 2);
    const index = lessons.length;
    const key = `${t.id}/${index}`;
    const seniorQ = senior.shift();
    let exercise: Exercise | undefined;
    if (drills.length) exercise = drillExercise(drills.shift()!, `${key}/exercise`);
    else if (pitfalls.length) exercise = pitfallExercise(pitfalls.shift()!, `${key}/exercise`);
    lessons.push({
      key,
      topic: t.id,
      index,
      title: shortTitle(pair[0].text),
      learn: pair.map((q) => ({ id: q.id, title: q.text, html: q.answerHtml + (q.say ?? '') })),
      check: quiz.shift(),
      interview: seniorQ ? questionInterview(seniorQ) : undefined,
      exercise,
      questionIds: [...pair.map((q) => q.id), ...(seniorQ ? [seniorQ.id] : [])],
      authored: false,
    });
  }

  // leftover quiz cards join the last lessons, one each, newest first
  for (let i = lessons.length - 1; i > 0 && quiz.length; i--) {
    if (!lessons[i].check) lessons[i].check = quiz.shift();
  }

  return lessons.map((l) => ({ ...l, minutes: minutesFor(l) }));
}

function sentenceStart(text: string): string {
  return text ? text[0].toUpperCase() + text.slice(1) : text;
}

/* ------------------------------------------------------------- checkpoint */

/**
 * One checkpoint per stage: deep questions, unused senior questions and
 * diagnosable pitfalls from every skill in the stage, each with a sample
 * answer. Authored checkpoint items are added first.
 */
export function planCheckpoint(
  stage: Stage,
  topics: { topic: Topic; lessons: Lesson[]; authored?: AuthoredLessons }[],
): Checkpoint {
  const items: CheckpointItem[] = [];
  for (const { topic, lessons, authored } of topics) {
    authored?.checkpoint?.forEach((c, i) =>
      items.push({
        id: `${topic.id}/cp/a${i}`,
        topic: topic.id,
        kind: c.kind,
        prompt: c.prompt,
        sampleHtml: c.sample,
        why: c.why,
      }),
    );
    const used = new Set(lessons.flatMap((l) => l.questionIds));
    for (const q of topic.questions.filter((q) => q.group === 'deep' || (q.group === 'senior' && !used.has(q.id)))) {
      items.push({
        id: q.id,
        topic: topic.id,
        kind: q.group === 'deep' ? 'Design' : 'Interview',
        prompt: q.text,
        sampleHtml: q.answerHtml + (q.say ?? ''),
      });
    }
    const pit = topic.pitfalls.find((p) => p.cause && p.fix);
    if (pit) {
      items.push({
        id: `${topic.id}/cp/pit`,
        topic: topic.id,
        kind: 'Debug',
        prompt: `${pit.symptom} Walk through the cause, how you would confirm it, and the fix.`,
        sampleHtml: pitfallSample(pit),
        why: 'Name the cause first, then prove it with evidence, then fix it.',
      });
    }
  }
  return { stage: stage.id, items };
}
