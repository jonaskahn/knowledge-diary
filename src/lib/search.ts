/**
 * Search: one query across everything in the book.
 *
 * The index is a static file fetched on the first keystroke, so it is not part of
 * the JS bundle. Wire format (compact arrays) is decoded once into objects.
 */
import type { Hit } from './search-types';

interface Payload {
  v: number;
  kinds: string[];
  topics: Record<string, string>;
  docs: [number, string, string, string, string, string][];
}

let docs: Hit[] | null = null;
let loading: Promise<Hit[]> | null = null;

const WEIGHT: Record<string, number> = {
  question: 3,
  glossary: 2.6,
  table: 2.2,
  quiz: 1.6,
  drill: 1.2,
  topic: 1.5,
  number: 1,
};

export async function ensureIndex(): Promise<Hit[]> {
  if (docs) return docs;
  if (!loading) {
    const url = `${import.meta.env.BASE_URL}search.json`;
    loading = fetch(url)
      .then((response) => {
        if (!response.ok) throw new Error(`search index: ${response.status}`);
        return response.json() as Promise<Payload>;
      })
      .then((payload) => {
        docs = payload.docs.map(([kind, id, topic, title, snippet, haystack]) => ({
          k: payload.kinds[kind] as Hit['k'],
          id,
          t: topic,
          n: payload.topics[topic] ?? topic,
          title,
          s: snippet,
          h: haystack,
        }));
        return docs;
      })
      .catch((error) => {
        console.error('search index failed to load', error);
        docs = [];
        return docs;
      });
  }
  return loading;
}

export async function search(query: string, limit = 40): Promise<{ hit: Hit; score: number }[]> {
  const index = await ensureIndex();
  const terms = query
    .toLowerCase()
    .split(/\s+/)
    .filter((term) => term.length > 1);
  if (!terms.length) return [];
  const out: { hit: Hit; score: number }[] = [];
  for (const doc of index) {
    let score = 0;
    for (const term of terms) {
      const at = doc.h.indexOf(term);
      if (at < 0) continue;
      score += 1;
      if (at < 40) score += 0.5;
      if (doc.title.toLowerCase().includes(term)) score += 1.5;
    }
    if (!score) continue;
    out.push({ hit: doc, score: score * (WEIGHT[doc.k] ?? 1) });
  }
  out.sort((a, b) => b.score - a.score || a.hit.title.localeCompare(b.hit.title));
  return out.slice(0, limit);
}

export const KIND_LABEL: Record<string, string> = {
  question: 'Question',
  glossary: 'Term',
  table: 'Table',
  quiz: 'Quiz',
  drill: 'Drill',
  topic: 'Skill',
  number: 'Number',
};

export function hrefOf(hit: Hit): string {
  switch (hit.k) {
    case 'question':
      return `#/q/${hit.id}`;
    case 'glossary':
      return `#/skill/${hit.t}/glossary`;
    case 'table':
      return `#/compare/${hit.t}`;
    case 'quiz':
      return `#/skill/${hit.t}/quiz`;
    case 'drill':
      return `#/skill/${hit.t}/drills`;
    case 'number':
      return hit.t ? `#/skill/${hit.t}` : '#/';
    default:
      return `#/skill/${hit.t}`;
  }
}
