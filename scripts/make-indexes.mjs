/**
 * Walk order and flat indexes, generated alongside the content so the shell never
 * has to import every topic just to know where it can navigate.
 */
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'src/content');
const topicsDir = join(OUT, 'topics');

const meta = JSON.parse(readFileSync(join(OUT, 'meta.json'), 'utf8'));
const topics = readdirSync(topicsDir)
  .filter((f) => f.endsWith('.json'))
  .sort()
  .map((f) => JSON.parse(readFileSync(join(topicsDir, f), 'utf8')));
const byId = new Map(topics.map((t) => [t.id, t]));

/* question index: everything needed to render a list row or a "where am I" label */
const questions = topics.flatMap((t) =>
  t.questions.map((q) => ({ id: q.id, topic: t.id, text: q.text, group: q.group, level: q.level, kind: q.kind })),
);
writeFileSync(join(OUT, 'questions.json'), JSON.stringify(questions) + '\n');

/* walk order: the arrow-key sequence, with the rank that each pass unlocks */
const walk = [
  { route: '#/', label: 'Platform', rank: 1 },
  { route: '#/path', label: 'Learning path', rank: 1 },
  { route: '#/decisions', label: 'Decision index', rank: 2 },
  { route: '#/numbers', label: 'Numbers sheet', rank: 2 },
];
for (const stage of meta.stages) {
  walk.push({ route: `#/stage/${stage.id}`, label: stage.name, rank: 1 });
  for (const [id] of stage.skills) {
    const topic = byId.get(id);
    if (!topic) continue;
    walk.push({ route: `#/skill/${id}`, label: topic.name, rank: 1 });
    for (const q of topic.questions) {
      walk.push({
        route: `#/q/${q.id}`,
        label: q.text,
        rank: 1 + (q.group === 'senior' || q.group === 'deep' || q.level === 'a' ? 2 : 1),
      });
    }
  }
}
walk.push({ route: '#/progress', label: 'Progress', rank: 1 });
walk.push({ route: '#/done', label: 'Review', rank: 1 });
writeFileSync(join(OUT, 'walk.json'), JSON.stringify(walk) + '\n');

console.log(`indexes: ${questions.length} questions · ${walk.length} walk steps`);
