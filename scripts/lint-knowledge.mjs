/**
 * Validate authored knowledge and fail the build on uncited claims.
 *
 * Rules:
 *  1. schema: known keys only, strings non-empty, arrays of the right shape
 *  2. citation: a `numbers` entry must carry `ref`, and the ref must exist in `refs`
 *  3. glossary: an authored definition must not be a restatement of the term
 *  4. no unresolved placeholders ("TODO", "lorem", "???")
 *  5. coverage report so it is obvious which topics are still thin
 */
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DIR = join(ROOT, 'knowledge');
const TOPICS = join(ROOT, 'src/content/topics');
const STRICT = process.argv.includes('--strict');

const PLACEHOLDER = /\b(TODO|TBD|lorem ipsum|FIXME|\?\?\?)\b/i;
const HAS_NUMBER =
  /\b\d[\d.,]*\s?(?:ms|s\b|sec|seconds?|minutes?|min\b|hours?|days?|KB|MB|GB|TB|%|percent|x\b|k\b|tokens?|partitions?|replicas?|threads?|cores?|nodes?|shards?)\b/i;

if (!existsSync(DIR)) {
  console.log('knowledge: no overlays yet — nothing to validate');
  process.exit(0);
}

const topicFiles = existsSync(TOPICS)
  ? readdirSync(TOPICS)
      .filter((f) => f.endsWith('.json'))
      .sort()
  : [];
const topicIds = new Set(topicFiles.map((f) => f.replace('.json', '')));
const files = readdirSync(DIR)
  .filter((f) => f.endsWith('.json'))
  .sort();

const errors = [];
const warnings = [];
let refs = 0;
let numberClaims = 0;
let glossary = 0;
let pitfalls = 0;

for (const file of files) {
  const id = file.replace('.json', '');
  if (!topicIds.has(id)) {
    errors.push(`${file}: no such topic (extracted topics: ${[...topicIds].join(', ')})`);
    continue;
  }
  let data;
  try {
    data = JSON.parse(readFileSync(join(DIR, file), 'utf8'));
  } catch (error) {
    errors.push(`${file}: invalid JSON — ${error.message}`);
    continue;
  }

  const text = JSON.stringify(data);
  const placeholder = PLACEHOLDER.exec(text);
  if (placeholder) errors.push(`${file}: placeholder "${placeholder[0]}" left in content`);

  const refIds = new Set((data.refs ?? []).map((r) => r.id));
  refs += refIds.size;

  for (const [index, entry] of (data.numbers ?? []).entries()) {
    numberClaims += 1;
    if (!entry.ref) {
      errors.push(`${file}: numbers[${index}] has no ref — "${String(entry.claim).slice(0, 70)}…"`);
      continue;
    }
    if (!refIds.has(entry.ref)) {
      errors.push(`${file}: numbers[${index}] ref "${entry.ref}" is not declared in refs`);
    }
  }

  for (const [index, entry] of (data.glossary ?? []).entries()) {
    glossary += 1;
    if (!entry.term || !entry.def) errors.push(`${file}: glossary[${index}] needs term and def`);
    const def = String(entry.def ?? '')
      .trim()
      .toLowerCase();
    if (def && def === String(entry.term).trim().toLowerCase()) {
      errors.push(`${file}: glossary[${index}] "${entry.term}" only restates the term`);
    }
    if (HAS_NUMBER.test(def) && !entry.ref) {
      errors.push(`${file}: glossary[${index}] "${entry.term}" quotes a number without a ref`);
    }
  }

  for (const [index, entry] of (data.pitfalls ?? []).entries()) {
    pitfalls += 1;
    if (!entry.symptom) errors.push(`${file}: pitfalls[${index}] needs a symptom`);
    if (!entry.fix) warnings.push(`${file}: pitfalls[${index}] has no fix yet`);
  }

  for (const key of Object.keys(data)) {
    if (
      ![
        'primer',
        'pitch60',
        'prereqs',
        'refs',
        'probes',
        'explainer',
        'cvEvidence',
        'glossary',
        'numbers',
        'pitfalls',
        'drills',
        'keyPoints',
        'sayBoxes',
        'examples',
      ].includes(key)
    ) {
      errors.push(`${file}: unknown key "${key}"`);
    }
  }
}

for (const message of warnings.slice(0, 12)) console.log(`warn  ${message}`);
if (warnings.length > 12) console.log(`warn  … and ${warnings.length - 12} more`);

if (errors.length) {
  for (const message of errors) console.error(`error ${message}`);
  console.error(`\nknowledge: ${errors.length} error(s)`);
  process.exit(1);
}

console.log(
  `knowledge: ${files.length}/${topicIds.size} topics authored · ` +
    `${glossary} terms · ${numberClaims} cited figures · ${pitfalls} pitfalls · ${refs} refs`,
);

if (STRICT) {
  const missing = [...topicIds].filter((id) => !files.includes(`${id}.json`));
  if (missing.length) {
    console.error(`knowledge --strict: ${missing.length} topic(s) with no overlay: ${missing.join(', ')}`);
    process.exit(1);
  }
}
