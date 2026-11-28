/**
 * Build the search index.
 *
 * Shape is optimised for transfer, not for reading: topic names are interned in a
 * dictionary and documents are positional arrays, which cuts the payload by about
 * a third compared with one object per document.
 *
 *   { topics: { id: name }, docs: [[kind, id, topicId, title, snippet, haystack], ...] }
 */
import { readFileSync, writeFileSync, readdirSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const TOPICS = join(ROOT, 'src/content/topics');
const KNOWLEDGE = join(ROOT, 'knowledge');
const OUT = join(ROOT, 'public/search.json');

const KINDS = ['question', 'glossary', 'table', 'drill', 'number', 'quiz', 'topic'];

const plain = (html) =>
  String(html || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const clip = (value, max) => {
  const text = String(value || '');
  return text.length > max ? `${text.slice(0, max)}…` : text;
};

const topics = {};
const docs = [];
const push = (kind, id, topic, title, snippet, haystack) => {
  docs.push([KINDS.indexOf(kind), id, topic, clip(title, 180), clip(snippet, 200), clip(haystack, 900).toLowerCase()]);
};

const overlays = existsSync(KNOWLEDGE)
  ? readdirSync(KNOWLEDGE)
      .filter((f) => f.endsWith('.json'))
      .sort()
  : [];

for (const file of readdirSync(TOPICS)
  .filter((f) => f.endsWith('.json'))
  .sort()) {
  const topic = JSON.parse(readFileSync(join(TOPICS, file), 'utf8'));
  const overlay = overlays.includes(`${topic.id}.json`)
    ? JSON.parse(readFileSync(join(KNOWLEDGE, `${topic.id}.json`), 'utf8'))
    : {};
  topics[topic.id] = topic.name;

  push(
    'topic',
    `topic-${topic.id}`,
    topic.id,
    topic.name,
    plain(topic.introHtml),
    `${topic.name} ${topic.role} ${plain(topic.introHtml)} ${plain(overlay.primer ?? '')}`,
  );

  for (const q of topic.questions) {
    push('question', q.id, topic.id, q.text, plain(q.answerHtml), `${q.text} ${plain(q.answerHtml)} ${q.kind}`);
  }

  const authored = (overlay.glossary ?? []).map((g) => ({ ...g }));
  const glossary = [
    ...authored,
    ...topic.glossary.filter((g) => !authored.some((o) => o.term.toLowerCase() === g.term.toLowerCase())),
  ];
  for (const entry of glossary) {
    push(
      'glossary',
      `g-${topic.id}-${entry.term}`,
      topic.id,
      entry.term,
      entry.def ?? '',
      `${entry.term} ${entry.def ?? ''} ${entry.why ?? ''}`,
    );
  }

  for (const [index, table] of topic.compareTables.entries()) {
    push(
      'table',
      `t-${topic.id}-${index}`,
      topic.id,
      table.heading || table.caption,
      plain(table.html),
      plain(table.html),
    );
  }

  for (const [index, drill] of [...topic.drills, ...(overlay.drills ?? [])].entries()) {
    push('drill', `d-${topic.id}-${index}`, topic.id, drill.body, '', drill.body);
  }

  for (const [index, entry] of [...topic.numbers, ...(overlay.numbers ?? [])].entries()) {
    push('number', `n-${topic.id}-${index}`, topic.id, entry.claim, entry.ref ?? '', entry.claim);
  }

  for (const card of topic.quiz) {
    push('quiz', card.id, topic.id, card.question, card.why, `${card.question} ${card.options.join(' ')} ${card.why}`);
  }
}

const payload = { v: 1, kinds: KINDS, topics, docs };
mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, JSON.stringify(payload));

const bytes = JSON.stringify(payload).length;
const byKind = {};
for (const doc of docs) byKind[KINDS[doc[0]]] = (byKind[KINDS[doc[0]]] ?? 0) + 1;
console.log(`search index: ${docs.length} documents, ${(bytes / 1024).toFixed(0)} KB raw`, byKind);
