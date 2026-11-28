/**
 * Content invariants. This is the guard that stops a refactor from quietly
 * losing part of the book: the numbers below are the book as shipped.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const load = (path) => JSON.parse(readFileSync(join(ROOT, path), 'utf8'));

const meta = load('src/content/meta.json');
const topics = readdirSync(join(ROOT, 'src/content/topics'))
  .filter((f) => f.endsWith('.json'))
  .sort()
  .map((f) => load(`src/content/topics/${f}`));

const expected = {
  topics: 24,
  stages: 10,
  zones: 5,
  questions: 371,
  core: 268,
  senior: 55,
  deep: 48,
  quiz: 133,
  tables: 27,
  figures: 26,
};

const errors = [];
const check = (label, actual, want) => {
  if (actual !== want) errors.push(`${label}: expected ${want}, got ${actual}`);
};

check('topics', topics.length, expected.topics);
check('stages', meta.stages.length, expected.stages);
check('zones', meta.zones.length, expected.zones);
check(
  'questions',
  topics.reduce((n, t) => n + t.questions.length, 0),
  expected.questions,
);
check(
  'core questions',
  topics.reduce((n, t) => n + t.questions.filter((q) => q.group === 'core').length, 0),
  expected.core,
);
check(
  'senior questions',
  topics.reduce((n, t) => n + t.questions.filter((q) => q.group === 'senior').length, 0),
  expected.senior,
);
check(
  'deep questions',
  topics.reduce((n, t) => n + t.questions.filter((q) => q.group === 'deep').length, 0),
  expected.deep,
);
check(
  'quiz cards',
  topics.reduce((n, t) => n + t.quiz.length, 0),
  expected.quiz,
);
check(
  'compare tables',
  topics.reduce((n, t) => n + t.compareTables.length, 0),
  expected.tables,
);
check(
  'figures',
  topics.reduce((n, t) => n + t.figures.length, 0),
  expected.figures,
);

// every stage skill must exist as a topic, or the walk loses a page
const stageSkills = meta.stages.flatMap((s) => s.skills.map(([id]) => id));
const topicIds = new Set(topics.map((t) => t.id));
for (const id of stageSkills) if (!topicIds.has(id)) errors.push(`stage skill "${id}" has no topic`);

// ids must be unique across the whole book (they are used as routes and as keys)
const ids = topics.flatMap((t) => t.questions.map((q) => q.id));
const seen = new Set();
for (const id of ids) {
  if (seen.has(id)) errors.push(`duplicate question id "${id}"`);
  seen.add(id);
}

// quiz cards must reference an existing option
for (const topic of topics) {
  for (const card of topic.quiz) {
    for (const answer of card.answers) {
      if (answer < 0 || answer >= card.options.length) {
        errors.push(`${card.id}: answer index ${answer} outside ${card.options.length} options`);
      }
    }
    if (!card.answers.length) errors.push(`${card.id}: no answer marked`);
  }
}

// no executable content survived sanitation
for (const topic of topics) {
  const blob = JSON.stringify(topic);
  for (const bad of ['<script', 'javascript:', 'onerror=', 'onclick=']) {
    if (blob.includes(bad)) errors.push(`${topic.id}: contains ${bad}`);
  }
}

if (errors.length) {
  for (const error of errors) console.error(`error ${error}`);
  console.error(`\ndata check failed with ${errors.length} problem(s)`);
  process.exit(1);
}

console.log(
  `data ok: ${expected.topics} topics · ${expected.stages} stages · ${expected.questions} questions ` +
    `(${expected.core}/${expected.senior}/${expected.deep}) · ${expected.quiz} quiz · ` +
    `${expected.tables} tables · ${expected.figures} figures`,
);
