/**
 * Plain-text corpus per topic, so a view can show "where the book says this".
 * Built lazily from the already-loaded topic, cached by topic id.
 */
import type { Topic } from '$lib/content';
import { plain } from '$lib/ui/text';

const cache = new Map<string, string[]>();

export function sentencesOf(topic: Topic): string[] {
  const cached = cache.get(topic.id);
  if (cached) return cached;
  const parts = [
    plain(topic.introHtml),
    ...topic.questions.map((q) => plain(q.answerHtml)),
    ...topic.compareTables.map((t) => plain(t.html)),
    ...topic.figures.map((f) => f.caption),
    ...topic.keyPoints.map((p) => plain(p)),
  ];
  const text = parts.join(' ').replace(/\s+/g, ' ');
  const sentences = text
    .split(/(?<=[.:!?])\s+(?=[A-Z(])/)
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence.length > 40 && sentence.length < 400);
  cache.set(topic.id, sentences);
  return sentences;
}

/** Sentences that mention a term, best first (shortest sentence wins ties). */
export function contextsFor(topic: Topic, term: string, limit = 3): string[] {
  const needle = term.toLowerCase();
  return sentencesOf(topic)
    .filter((sentence) => sentence.toLowerCase().includes(needle))
    .sort((a, b) => a.length - b.length)
    .slice(0, limit);
}
