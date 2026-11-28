export function plain(html: string | undefined | null): string {
  if (!html) return '';
  return String(html)
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, ' ')
    .trim();
}

export function firstSentence(html: string | undefined | null, max = 160): string {
  const text = plain(html);
  const cut = text.search(/(?<=[.!?])\s/);
  const sentence = cut > 0 ? text.slice(0, cut + 1) : text;
  return short(sentence, max);
}

export function short(text: string, max = 90): string {
  const clean = String(text || '').trim();
  return clean.length > max ? clean.slice(0, max - 1).trimEnd() + '…' : clean;
}

export function clamp(value: number, min = 0, max = 1): number {
  return Math.min(max, Math.max(min, value));
}

export function fmtPercent(value: number): string {
  return `${Math.round(clamp(value) * 100)}%`;
}

export function plural(count: number, word: string, pluralWord = `${word}s`): string {
  return `${count} ${count === 1 ? word : pluralWord}`;
}

/** Title-case a source heading that lost its leading "Compare:". */
export function sentenceCase(value: string): string {
  const text = String(value || '').trim();
  if (!text) return '';
  return text.charAt(0).toUpperCase() + text.slice(1);
}
