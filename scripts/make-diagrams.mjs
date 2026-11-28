/**
 * Diagram linter: parse all 26 figures and report what the 3D lift could not
 * understand. Output is a report, not a gate, so an imperfect figure never breaks
 * the build — it just keeps its 2D default.
 */
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const TOPICS = join(ROOT, 'src/content/topics');
const OUT = join(ROOT, 'src/content/diagrams.json');

const report = [];
let total = 0;
let clean = 0;

for (const file of readdirSync(TOPICS)
  .filter((f) => f.endsWith('.json'))
  .sort()) {
  const topic = JSON.parse(readFileSync(join(TOPICS, file), 'utf8'));
  for (const [index, figure] of topic.figures.entries()) {
    total += 1;
    const svg = figure.svg || '';
    const nodes = (svg.match(/<rect[^>]*class="bx/g) ?? []).length;
    const labels = (svg.match(/<text[^>]*class="tx"/g) ?? []).length;
    const arrows = (svg.match(/class="ar/g) ?? []).length;
    const problems = [];
    if (!nodes) problems.push('no boxes');
    if (!labels) problems.push('no box labels');
    if (labels && labels !== nodes) problems.push(`${nodes} boxes but ${labels} labels`);
    if (!arrows && nodes > 1) problems.push('no arrows');
    if (problems.length) report.push({ topic: topic.id, index, caption: figure.caption, problems });
    else clean += 1;
  }
}

mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, JSON.stringify({ total, clean, report }, null, 2) + '\n');

console.log(`diagrams: ${clean}/${total} convertible to 3D without hand work`);
for (const item of report) console.log(`  ${item.topic}#${item.index}: ${item.problems.join(', ')}`);
