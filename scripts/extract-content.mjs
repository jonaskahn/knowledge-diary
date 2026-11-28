/**
 * Extract the walkthrough into first-class content.
 *
 *   content-source/interview-walkthrough.html  →  src/content/*.json
 *
 * Output is deterministic (stable ids, sorted glossary) so CI can run `make data`
 * and `git diff --exit-code` to prove the committed content still matches the book.
 */
import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { parseHTML } from 'linkedom';
import { clean, text, blockText, words } from './lib/sanitize.mjs';
import {
  extractSay,
  extractExample,
  claimPitfalls,
  harvestGlossary,
  harvestNumbers,
  harvestDrills,
} from './lib/harvest.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SOURCE = process.env.SOURCE || join(ROOT, 'content-source/interview-walkthrough.html');
const OUT = join(ROOT, 'src/content');

const LEVELS = { b: 'Beginner', i: 'Intermediate', a: 'Advanced' };
const GROUPS = { core: 'Core', senior: 'Senior level', deep: 'Deep dive' };
const QUIZ_TOPIC = { py: 'python' };

const raw = readFileSync(SOURCE);
const sha = createHash('sha256').update(raw).digest('hex');
const html = raw.toString('utf8');
const { document } = parseHTML(html);

/* ----------------------------------------------------------------- literals */

function readLiterals() {
  const start = html.indexOf('const STAGES');
  const end = html.indexOf('const ZONES');
  const quizTopicAt = html.indexOf('const QUIZ_TOPIC');
  if (start < 0 || end < 0 || quizTopicAt < 0) throw new Error('STAGES/ZONES literals not found in source');
  const sandbox = {};
  vm.createContext(sandbox);
  vm.runInContext(`${html.slice(start, quizTopicAt)}\nthis.out = { STAGES, ZONES };`, sandbox, { timeout: 2000 });
  return sandbox.out;
}

const { STAGES, ZONES } = readLiterals();

function readQuiz() {
  // Formatting of the book is not contractual: accept any whitespace/indent
  // between `<script>`, `QUIZ.push(` and the closing `</script>`.
  const blocks = [...html.matchAll(/<script[^>]*>\s*QUIZ\.push\(([\s\S]*?)\);?\s*<\/script>/g)];
  if (!blocks.length) throw new Error('no QUIZ.push blocks found');
  const sandbox = { QUIZ: [] };
  vm.createContext(sandbox);
  for (const block of blocks) vm.runInContext(`QUIZ.push(${block[1]});`, sandbox, { timeout: 2000 });
  const counters = {};
  return sandbox.QUIZ.map((item) => {
    counters[item.t] = (counters[item.t] || 0) + 1;
    return {
      id: `${item.t}-${counters[item.t]}`,
      topic: item.t,
      multi: Boolean(item.m),
      question: item.q,
      options: item.o,
      answers: item.a,
      why: item.w,
    };
  });
}

const quiz = readQuiz();

/* ----------------------------------------------------------------- content */

const template = document.querySelector('template#source');
if (!template) throw new Error('template#source not found');

const topics = [];
const questions = [];
const skillIndex = new Map(
  STAGES.flatMap((stage) => stage.skills.map(([id, name, role]) => [id, { name, role, stage: stage.id }])),
);

for (const section of template.content.querySelectorAll('section.topic')) {
  const id = section.getAttribute('id');
  const quizTopic = QUIZ_TOPIC[id] || id;
  const introP = [...section.children].find((child) => child.tagName === 'P');
  const figures = [...section.querySelectorAll(':scope > figure')];
  // .say / .ex / .pts are nested inside answers, so only direct children count.
  const direct = (tag) => [...section.children].filter((child) => child.tagName === tag.toUpperCase());

  const compareTables = [];
  const topicQuestions = [];
  const sayBoxes = direct('.say').map((node) => clean(node, { src: `#${id} say` }));
  const examples = direct('.ex').map((node) => clean(node, { src: `#${id} example` }));
  const keyPoints = direct('.pts').map((node) => clean(node, { src: `#${id} points` }));

  let heading = '';
  for (const child of section.children) {
    if (child.tagName === 'H3') {
      heading = text(child);
      continue;
    }
    if (child.classList?.contains('tw')) {
      compareTables.push({
        heading: heading.replace(/^Compare:\s*/, ''),
        caption: text(child.querySelector('tr') ?? child).slice(0, 180),
        html: clean(child, { src: `#${id} compare table` }),
      });
      continue;
    }
    if (child.classList?.contains('qs')) {
      const group = /^Senior/.test(heading) ? 'senior' : /^Deep/.test(heading) ? 'deep' : 'core';
      for (const card of child.querySelectorAll(':scope > details')) {
        const answerNode = card.querySelector('.ans');
        const question = {
          id: card.getAttribute('data-id'),
          topic: id,
          level: card.getAttribute('data-level') || 'i',
          kind: text(card.querySelector('.kind')),
          group,
          text: text(card.querySelector('.qt')),
          answerHtml: clean(answerNode, { src: `#${id} ${card.getAttribute('data-id')}` }),
          say: extractSay(answerNode),
          example: extractExample(answerNode),
          words: words(blockText(answerNode)),
        };
        topicQuestions.push(question);
        questions.push(question);
      }
      continue;
    }
  }

  const pitfalls = topicQuestions.flatMap((question) =>
    claimPitfalls(question.answerHtml).map((item) => ({ ...item, source: question.id, kind: 'extracted' })),
  );
  const glossary = harvestGlossary(section);
  const numbers = harvestNumbers(section).map((item) => ({ ...item, kind: 'extracted', source: id }));
  const drills = harvestDrills(section).map((item) => ({ ...item, kind: 'extracted', source: id }));
  const topicQuiz = quiz.filter((item) => item.topic === quizTopic);

  topics.push({
    id,
    quizTopic,
    name: skillIndex.get(id)?.name || text(section.querySelector('h2')),
    title: text(section.querySelector('h2')),
    stage: skillIndex.get(id)?.stage || '',
    role: skillIndex.get(id)?.role || '',
    cv: text(section.querySelector('.cv')),
    introHtml: introP ? clean(introP, { src: `#${id} intro` }) : '',
    figures: figures.map((figure) => ({
      caption: text(figure.querySelector('figcaption')),
      label: figure.querySelector('svg')?.getAttribute('aria-label') || '',
      svg: clean(figure.querySelector('svg'), { src: `#${id} svg` }),
    })),
    compareTables,
    questions: topicQuestions,
    quiz: topicQuiz,
    sayBoxes,
    examples,
    keyPoints,
    glossary,
    numbers,
    drills,
    pitfalls,
    counts: {
      questions: topicQuestions.length,
      tables: compareTables.length,
      figures: figures.length,
      quiz: topicQuiz.length,
      glossary: glossary.length,
      numbers: numbers.length,
      pitfalls: pitfalls.length,
      drills: drills.length,
    },
    words: words(blockText(section)),
  });
}

/* -------------------------------------------------------------- aggregates */

const stageModels = STAGES.map((stage, index) => ({ ...stage, number: index + 1 }));

const meta = {
  // deliberately not a clock reading: the file must be byte-stable so CI can
  // prove the committed content still matches the book
  schema: 1,
  source: { path: 'content-source/interview-walkthrough.html', sha256: sha, bytes: raw.length },
  stages: stageModels,
  zones: ZONES,
  levels: LEVELS,
  groups: GROUPS,
  counts: {
    stages: stageModels.length,
    topics: topics.length,
    questions: questions.length,
    byGroup: {
      core: questions.filter((q) => q.group === 'core').length,
      senior: questions.filter((q) => q.group === 'senior').length,
      deep: questions.filter((q) => q.group === 'deep').length,
    },
    byLevel: {
      b: questions.filter((q) => q.level === 'b').length,
      i: questions.filter((q) => q.level === 'i').length,
      a: questions.filter((q) => q.level === 'a').length,
    },
    quiz: quiz.length,
    tables: topics.reduce((n, t) => n + t.compareTables.length, 0),
    figures: topics.reduce((n, t) => n + t.figures.length, 0),
    words: topics.reduce((n, t) => n + t.words, 0),
  },
};

/* -------------------------------------------------------------------- write */

// only the extracted bodies are replaced; generated indexes live beside them
rmSync(join(OUT, 'topics'), { recursive: true, force: true });
rmSync(join(OUT, 'quiz'), { recursive: true, force: true });
mkdirSync(join(OUT, 'topics'), { recursive: true });
mkdirSync(join(OUT, 'quiz'), { recursive: true });
mkdirSync(join(ROOT, 'knowledge'), { recursive: true });

writeFileSync(join(OUT, 'meta.json'), JSON.stringify(meta, null, 2) + '\n');
for (const topic of topics) {
  writeFileSync(join(OUT, 'topics', `${topic.id}.json`), JSON.stringify(topic, null, 2) + '\n');
}

const quizByTopic = new Map();
for (const item of quiz) {
  if (!quizByTopic.has(item.topic)) quizByTopic.set(item.topic, []);
  quizByTopic.get(item.topic).push(item);
}
for (const [topic, items] of quizByTopic) {
  writeFileSync(join(OUT, 'quiz', `${topic}.json`), JSON.stringify(items, null, 2) + '\n');
}

writeFileSync(
  join(OUT, 'topics.json'),
  JSON.stringify(
    topics.map((t) => ({ id: t.id, name: t.name, title: t.title, stage: t.stage, counts: t.counts, words: t.words })),
    null,
    2,
  ) + '\n',
);

console.log(
  `extracted ${meta.counts.topics} topics, ${meta.counts.questions} questions ` +
    `(${meta.counts.byGroup.core}/${meta.counts.byGroup.senior}/${meta.counts.byGroup.deep}), ` +
    `${meta.counts.quiz} quiz cards, ${meta.counts.tables} tables, ${meta.counts.figures} figures, ` +
    `${meta.counts.words} words`,
);
