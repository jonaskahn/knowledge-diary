/**
 * Budget gate: fails the build when the payload grows past what a phone can take.
 *
 * The only number that matters for a first visit is the *critical path*: HTML +
 * the entry chunk + CSS + fonts. Topic bodies, `three` and the search index are
 * fetched later, so they are capped individually rather than summed — adding up
 * every lazy chunk would punish the very code-splitting we want.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DIST = join(ROOT, 'dist');
const ASSETS = join(DIST, 'assets');

const kB = (bytes) => `${(bytes / 1024).toFixed(1)} KB`;
const gz = (path) => gzipSync(readFileSync(path)).length;

const budgets = {
  critical: { raw: 420, gz: 150 }, // html + entry + css + fonts
  three: { raw: 700, gz: 175 },
  topic: { raw: 100, gz: 30 },
  search: { gz: 320 },
  css: { raw: 80, gz: 20 },
};

const files = readdirSync(ASSETS)
  .sort()
  .map((name) => ({
    name,
    path: join(ASSETS, name),
    size: statSync(join(ASSETS, name)).size,
  }));

const js = files.filter((file) => file.name.endsWith('.js'));
const css = files.filter((file) => file.name.endsWith('.css'));
const fonts = files.filter((file) => file.name.endsWith('.woff2'));
const entry = js.find((file) => /^index-.*\.js$/.test(file.name));
const three = js.find((file) => /^three-.*\.js$/.test(file.name));
const htmlPath = join(DIST, 'index.html');

const results = [];
const record = (label, ok, note) => results.push({ label, ok, note });

/* critical path ---------------------------------------------------------- */
{
  const parts = [entry, ...css, ...fonts].filter(Boolean);
  const raw = parts.reduce((sum, file) => sum + file.size, 0) + (exists(htmlPath) ? statSync(htmlPath).size : 0);
  const compressed = parts.reduce((sum, file) => sum + gz(file.path), 0);
  record(
    'critical path',
    raw <= budgets.critical.raw * 1024 && compressed <= budgets.critical.gz * 1024,
    `${kB(raw)} raw / ${kB(compressed)} gz vs ${budgets.critical.raw} KB / ${budgets.critical.gz} KB (html+entry+css+fonts)`,
  );
}

/* lazy chunks ------------------------------------------------------------ */
if (three) {
  record(
    'three',
    three.size <= budgets.three.raw * 1024 && gz(three.path) <= budgets.three.gz * 1024,
    `${kB(three.size)} raw / ${kB(gz(three.path))} gz vs ${budgets.three.raw} KB / ${budgets.three.gz} KB`,
  );
}

const topicChunks = js.filter((file) => !/^index-/.test(file.name) && !/^three-/.test(file.name));
const largest = [...topicChunks].sort((a, b) => b.size - a.size)[0];
if (largest) {
  record(
    `largest lazy chunk`,
    largest.size <= budgets.topic.raw * 1024 && gz(largest.path) <= budgets.topic.gz * 1024,
    `${largest.name} ${kB(largest.size)} raw / ${kB(gz(largest.path))} gz vs ${budgets.topic.raw} KB / ${budgets.topic.gz} KB`,
  );
}

/* css ------------------------------------------------------------------- */
{
  const raw = css.reduce((sum, file) => sum + file.size, 0);
  const compressed = css.reduce((sum, file) => sum + gz(file.path), 0);
  record(
    'css total',
    raw <= budgets.css.raw * 1024 && compressed <= budgets.css.gz * 1024,
    `${kB(raw)} raw / ${kB(compressed)} gz vs ${budgets.css.raw} KB / ${budgets.css.gz} KB`,
  );
}

/* search index ---------------------------------------------------------- */
{
  const path = join(DIST, 'search.json');
  if (exists(path)) {
    const size = statSync(path).size;
    const compressed = gz(path);
    record(
      'search index (lazy)',
      compressed <= budgets.search.gz * 1024,
      `${kB(size)} raw / ${kB(compressed)} gz vs ${budgets.search.gz} KB gz`,
    );
  } else {
    record('search index (lazy)', true, 'absent (fine for a test build)');
  }
}

/* informational ---------------------------------------------------------- */
{
  const raw = js.reduce((sum, file) => sum + file.size, 0);
  const compressed = js.reduce((sum, file) => sum + gz(file.path), 0);
  console.log(`info total javascript        ${kB(raw)} raw / ${kB(compressed)} gz across ${js.length} chunks`);
  console.log(`info topic chunks            ${topicChunks.length} (loaded one at a time)`);
  console.log('');
}

let failed = false;
for (const result of results) {
  console.log(`${result.ok ? 'ok  ' : 'FAIL'} ${result.label.padEnd(20)} ${result.note}`);
  if (!result.ok) failed = true;
}

if (failed) {
  console.error('\nbudget: at least one limit is over');
  process.exit(1);
}
console.log('\nbudget: all limits met');

function exists(path) {
  try {
    statSync(path);
    return true;
  } catch {
    return false;
  }
}
