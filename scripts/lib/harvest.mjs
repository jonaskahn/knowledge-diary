/**
 * Content harvesting: turns prose into study material candidates.
 *
 * Everything produced here is a *candidate* with `kind: 'extracted'`. It is never
 * presented as final knowledge until an author accepts it — which is what the
 * citation linter enforces.
 *
 * The two reliable signals in the book are:
 *   1. `<li><b>Term:</b> definition` — 1,000+ real definitions
 *   2. bolded terms in prose — used to know which words matter
 */
import { clean, text, blockText } from './sanitize.mjs';

const FAILURE =
  /\b(fails?|failure|breaks?|broken|leaks?|loses?|stops?|blocks?|freezes?|hangs?|crash(es|ed)?|bloat|stale|wrong|slow|expensive|duplicate|starv|deadlock|overload|silently|dangerous|risk|avoids?|prevents?|cannot|can't|must not|never)\b/i;

const NUMBER_RE =
  /(\d[\d.,]*\s?(?:ms|µs|us|seconds?|sec|minutes?|min|hours?|days?|weeks?|months?|years?|KB|MB|GB|TB|%|percent|x|k|tokens?|partitions?|replicas?|threads?|cores?|nodes?|shards?|rows?|requests?|rps|QPS|pages?))\b/i;

/** Property words that appear as `<b>Cost:</b>` etc. They label a spec, not a term. */
const PROPERTY_LABELS = new Set([
  'cost',
  'costs',
  'fresh',
  'freshness',
  'trust',
  'risk',
  'risks',
  'trade-off',
  'trade-offs',
  'when to skip',
  'when to use',
  'when it breaks',
  'good',
  'bad',
  'good at',
  'weak at',
  'fix',
  'fixes',
  'example',
  'examples',
  'why it matters',
  'say it like this',
  'security',
  'security:',
  'operations',
  'observability',
  'privacy',
  'test',
  'tests',
  'benefit',
  'benefits',
  'drawback',
  'drawbacks',
  'limit',
  'limits',
  'rule',
  'rule of thumb',
  'main weakness',
  'best for',
  'warning',
  'note',
  'verdict',
  'real-life example (typical scenario)',
]);

/** Words that are bold in prose for emphasis, not as terms. */
const EMPHASIS = new Set([
  'before',
  'after',
  'better',
  'worse',
  'yes',
  'no',
  'not',
  'and',
  'but',
  'the',
  'a',
  'an',
  'why',
  'how',
  'what',
  'when',
  'which',
  'context',
  'cannot be trusted or cannot leave',
  'choose by data',
  'and',
  'so',
  'then',
  'here',
  'this',
  'that',
  'one',
  'two',
  'three',
  'first',
  'last',
  'again',
]);

export function extractSay(answerNode) {
  const say = answerNode?.querySelector('.say');
  return say ? clean(say, { src: 'say' }) : '';
}

export function extractExample(answerNode) {
  const ex = answerNode?.querySelector('.ex');
  return ex ? clean(ex, { src: 'example' }) : '';
}

/**
 * Definitions written as `<li><b>Term:</b> definition</li>`, in document order.
 * This is the highest-signal glossary source in the book.
 */
export function harvestDefinitions(section, limit = 60) {
  const html = section.innerHTML ?? '';
  const out = [];
  const seen = new Set();
  for (const match of html.matchAll(/<li>\s*<b>([^<]{2,48}?)\s*:<\/b>\s*([\s\S]{12,400}?)<\/li>/g)) {
    const term = normaliseTerm(match[1]);
    // a `<b>Term:</b>` in a bullet is a definition by construction, so the
    // noun-phrase heuristics are skipped; only the property-label blocklist
    // (Cost:, Best for:, …) disqualifies it
    if (!term || IMPERATIVE_PHRASE.test(term)) continue;
    const def = plain(match[2]).replace(/\.$/, '');
    if (!term || !def) continue;
    if (seen.has(term.toLowerCase())) continue;
    seen.add(term.toLowerCase());
    out.push({ term, def: def.length > 260 ? `${def.slice(0, 257)}…` : def });
    if (out.length >= limit) break;
  }
  return out;
}

/**
 * Glossary for one topic: definitions first (they win), then bolded terms that
 * have no definition yet and do look like terms.
 */
export function harvestGlossary(section) {
  const definitions = harvestDefinitions(section);
  const byTerm = new Map(definitions.map((entry) => [entry.term.toLowerCase(), entry]));

  const counts = new Map();
  for (const node of section.querySelectorAll('b')) {
    const term = normaliseTerm(text(node));
    if (!term || !looksLikeTerm(term)) continue;
    counts.set(term.toLowerCase(), { term, occ: (counts.get(term.toLowerCase())?.occ ?? 0) + 1 });
  }

  const out = [];
  for (const [key, entry] of byTerm) {
    const occ = counts.get(key)?.occ ?? 1;
    out.push({ term: entry.term, def: entry.def, why: '', occ, kind: 'extracted' });
  }

  const remaining = [...counts.entries()]
    .filter(([key]) => !byTerm.has(key))
    .sort((a, b) => b[1].occ - a[1].occ || a[1].term.localeCompare(b[1].term));

  for (const [, entry] of remaining) {
    if (out.length >= 24) break;
    out.push({ term: entry.term, def: '', why: '', occ: entry.occ, kind: 'extracted' });
  }

  return out;
}

/** Bullets that describe a failure mode, best first. */
export function claimPitfalls(answerHtml) {
  const items = [];
  for (const match of String(answerHtml || '').matchAll(/<li>([\s\S]*?)<\/li>/g)) {
    const raw = match[1];
    // `<b>Term:</b> explanation` is a spec or definition, not a failure mode
    if (/^\s*<b>[^<]{2,48}?\s*:<\/b>/.test(raw)) continue;
    const sentence = plain(raw);
    if (sentence.length < 34 || sentence.length > 190) continue;
    if (/^say it like/i.test(sentence)) continue;
    const failure = FAILURE.exec(sentence);
    if (!failure || (failure.index ?? 0) > 90) continue;
    const symptom = sentence.replace(/^[a-z]/, (c) => c.toUpperCase());
    items.push({ symptom: symptom.endsWith('.') ? symptom : `${symptom}.`, cause: '', detect: '', fix: '' });
  }
  return items.slice(0, 3);
}

/** Every figure in prose (not in tables), with the sentence it came from. */
export function harvestNumbers(section) {
  const found = new Map();
  for (const node of section.querySelectorAll('p, li')) {
    const sentence = blockText(node).replace(/\n/g, ' ');
    if (sentence.length < 20 || sentence.length > 300) continue;
    if (!NUMBER_RE.test(sentence)) continue;
    const key = sentence.toLowerCase();
    if (!found.has(key)) found.set(key, { claim: sentence, ref: null });
  }
  return [...found.values()].slice(0, 12);
}

/** "Do this" imperatives, used as drill seeds. */
export function harvestDrills(section) {
  const drills = [];
  const seen = new Set();
  for (const node of section.querySelectorAll('li')) {
    const body = text(node);
    if (body.length < 46 || body.length > 190) continue;
    if (
      !/^(measure|benchmark|try|start with|run|profile|compare|check|test|write|build|draw|add|keep|use)\b/i.test(body)
    ) {
      continue;
    }
    const key = body.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    drills.push({ kind: 'say', body, source: '' });
  }
  return drills.slice(0, 5);
}

/** A glossary entry is a noun phrase: short, no verbs-first, no clause punctuation. */
const IMPERATIVE =
  /^(use|keep|add|do not|don't|never|always|choose|decide|debug|test|write|run|start|pick|store|put|make|prefer|avoid|prevent|measure|compare|check|log|set|return|send|read|split|filter|index|catch|stop|move|remove|enable|disable|validate|prove|rate|treat|count|name|draw|show|explain|think|remember|note|watch|look|ask|answer|assume|expect|repeat|replay|retry|retain|prune|evict|warm|cache|shard|replicate|scale|tune|size|budget|trace|sample|label|rank|merge|dedupe|normalise|normalize)\b/i;

/** A sentence-shaped label: verb + article ("Use a queue", "Add the index"). */
const IMPERATIVE_PHRASE =
  /^(use|keep|add|do not|don't|never|always|choose|decide|debug|test|write|run|start|pick|store|put|make|prefer|avoid|prevent|measure|compare|check|log|set|return|send|read|split|filter|index|catch|stop|move|remove|enable|disable|validate|prove|rate|treat|count|name|draw|show|explain|think|remember|note|watch|look|ask|answer|assume|expect|repeat|replay|retry|retain|prune|evict|warm|cache|shard|replicate|scale|tune|size|budget|trace|sample|label|rank|merge|dedupe|normalise|normalize)\s+(a|an|the|your|this|that|it|them)\b/i;

/** Prepositional phrases ("in parallel", "inside retrieval") are prose, not terms. */
const PREPOSITIONAL =
  /^(in|on|at|for|with|by|from|of|to|into|inside|outside|about|over|under|between|across|through|per|every|each|all|most|some|any|no|not|only|also|then|here|there|when|where|while|before|after|without|within|against)\b/i;

function looksLikeTerm(term) {
  if (term.split(/\s+/).length > 4) return false;
  if (/[,;]/.test(term)) return false;
  if (IMPERATIVE.test(term)) return false;
  if (PREPOSITIONAL.test(term) && term.split(/\s+/).length > 1) return false;
  if (/^(and|or|but|so|then|also|however|because)\b/i.test(term)) return false;
  return true;
}

function normaliseTerm(value) {
  const term = String(value ?? '')
    .replace(/[:.]+$/, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (term.length < 3 || term.length > 40) return '';
  const lower = term.toLowerCase();
  if (PROPERTY_LABELS.has(lower) || EMPHASIS.has(lower)) return '';
  if (/^[\d(]/.test(term)) return '';
  if (/[?!]/.test(term)) return '';
  if (term.split(/\s+/).length > 6) return '';
  // a term is not a sentence
  if (/[.]\s/.test(term)) return '';
  return term;
}

function plain(htmlText) {
  return String(htmlText)
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}
