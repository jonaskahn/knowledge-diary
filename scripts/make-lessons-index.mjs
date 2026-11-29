#!/usr/bin/env node
/**
 * Lesson title index: knowledge/lessons/<id>.json → src/content/lessons.json
 *
 * The home path needs every lesson title on first paint, but not the lesson
 * bodies. This keeps the authored bodies in lazy chunks. Deterministic.
 */
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIR = join(ROOT, 'knowledge', 'lessons');
const OUT = join(ROOT, 'src', 'content', 'lessons.json');

const index = {};
if (existsSync(DIR)) {
  for (const file of readdirSync(DIR)
    .filter((f) => f.endsWith('.json'))
    .sort()) {
    const data = JSON.parse(readFileSync(join(DIR, file), 'utf8'));
    index[file.replace('.json', '')] = (data.lessons ?? []).map((l) => l.title);
  }
}
writeFileSync(OUT, JSON.stringify(index, null, 2) + '\n');
console.log(`lessons index: ${Object.keys(index).length} authored skill(s)`);
