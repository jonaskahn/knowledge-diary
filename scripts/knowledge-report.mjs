/**
 * Authoring coverage report: which topics still have no hand-written knowledge,
 * and which authored items still lack a definition or a fix.
 */
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const TOPICS = join(ROOT, 'src/content/topics');
const KNOWLEDGE = join(ROOT, 'knowledge');

const topics = readdirSync(TOPICS)
  .filter((f) => f.endsWith('.json'))
  .sort()
  .map((f) => JSON.parse(readFileSync(join(TOPICS, f), 'utf8')));

const overlays = existsSync(KNOWLEDGE)
  ? readdirSync(KNOWLEDGE)
      .filter((f) => f.endsWith('.json'))
      .sort()
  : [];
const have = new Set(overlays.map((f) => f.replace('.json', '')));

const rows = topics.map((topic) => {
  const file = join(KNOWLEDGE, `${topic.id}.json`);
  const overlay = have.has(topic.id) ? JSON.parse(readFileSync(file, 'utf8')) : null;
  const glossaryDone = topic.glossary.filter((g) => g.def).length;
  return {
    id: topic.id,
    name: topic.name,
    words: topic.words,
    questions: topic.questions.length,
    glossary: topic.glossary.length,
    glossaryDone,
    pitfalls: topic.pitfalls.length,
    drills: topic.drills.length,
    authored: Boolean(overlay),
    primer: Boolean(overlay?.primer),
    pitch: Boolean(overlay?.pitch60),
    refs: overlay?.refs?.length ?? 0,
    authoredPitfalls: overlay?.pitfalls?.length ?? 0,
  };
});

console.log('topic         inferred-words  questions  glossary(def)  pitfalls  drills  authored');
for (const row of rows) {
  console.log(
    [
      row.id.padEnd(13),
      String(row.words).padStart(14),
      String(row.questions).padStart(10),
      `${row.glossaryDone}/${row.glossary}`.padStart(15),
      String(row.pitfalls).padStart(9),
      String(row.drills).padStart(7),
      row.authored ? (row.primer && row.pitch ? 'primer+pitch' : 'partial') : '—',
    ].join(' '),
  );
}

const done = rows.filter((row) => row.primer && row.pitch);
const partial = rows.filter((row) => row.authored && !(row.primer && row.pitch));
console.log(
  `\n${done.length}/${rows.length} topics fully authored · ${partial.length} partial · ` +
    `${rows.reduce((n, row) => n + row.glossaryDone, 0)} glossary definitions inferred from the book`,
);
if (rows.some((row) => !row.authored)) {
  console.log(
    `still to author: ${rows
      .filter((row) => !row.authored)
      .map((row) => row.id)
      .join(', ')}`,
  );
}
