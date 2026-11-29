/**
 * Shared UI state: the notes drawer, and "jump to the text a note quotes".
 */
import { get, writable } from 'svelte/store';
import { route, type Route } from '$lib/nav';
import { outlineSkill } from '$lib/learn';
import { stages } from '$lib/content';

export interface Compose {
  ref: string;
  where: string;
  kind: 'note' | 'question';
  quote?: string;
  anchor?: string;
}

export const drawer = writable<{ open: boolean; compose: Compose | null }>({ open: false, compose: null });

export function openDrawer(compose: Compose | null = null) {
  drawer.set({ open: true, compose });
}

export function closeDrawer() {
  drawer.set({ open: false, compose: null });
}

/** The note scope of a page: lessons, skills and checkpoints have notes. */
export function pageScope(r: Route): { ref: string; where: string; topic?: string } | null {
  if (r.kind === 'lesson' && r.id) {
    const skill = outlineSkill(r.id);
    const title = skill.lessons[r.n ?? 0]?.title ?? '';
    return { ref: `lesson:${r.id}/${r.n ?? 0}`, where: `${skill.name} · ${title}`, topic: r.id };
  }
  if (r.kind === 'skill' && r.id) return { ref: `skill:${r.id}`, where: outlineSkill(r.id).name, topic: r.id };
  if (r.kind === 'checkpoint' && r.id) {
    const st = stages.find((s) => s.id === r.id);
    return { ref: `checkpoint:${r.id}`, where: `Checkpoint · ${st?.name ?? r.id}` };
  }
  return null;
}

/** Route for a note's ref, e.g. `lesson:rag/1#learn` → `#/lesson/rag/1/learn`. */
export function refHref(ref: string): string {
  const [kind, rest = ''] = ref.split(':');
  const [base, step] = rest.split('#');
  if (kind === 'lesson') return `#/lesson/${base}${step ? '/' + step : ''}`;
  if (kind === 'skill') return `#/skill/${base}`;
  if (kind === 'checkpoint') return `#/checkpoint/${base}`;
  return '#/notes';
}

/* ------------------------------------------------------------- jump to text */

/** Find `quote` in the page (preferring the anchor element) and return a Range. */
export function findQuote(quote: string, anchor?: string): Range | null {
  const roots = [anchor ? document.getElementById(anchor) : null, document.getElementById('main')].filter(
    Boolean,
  ) as HTMLElement[];
  const needle = quote.replace(/\s+/g, ' ').trim();
  if (!needle) return null;
  for (const root of roots) {
    // flatten text nodes with a whitespace-normalised index back into the DOM
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: (n) =>
        n.parentElement?.closest('textarea, script, style, .no-quote')
          ? NodeFilter.FILTER_REJECT
          : NodeFilter.FILTER_ACCEPT,
    });
    const map: { node: Text; offset: number }[] = [];
    let flat = '';
    let lastSpace = true;
    for (let node = walker.nextNode() as Text | null; node; node = walker.nextNode() as Text | null) {
      const text = node.nodeValue ?? '';
      for (let i = 0; i < text.length; i++) {
        const ch = /\s/.test(text[i]) ? ' ' : text[i];
        if (ch === ' ' && lastSpace) continue;
        flat += ch;
        map.push({ node, offset: i });
        lastSpace = ch === ' ';
      }
    }
    const at = flat.indexOf(needle);
    if (at < 0) continue;
    const start = map[at];
    const end = map[at + needle.length - 1];
    const range = document.createRange();
    range.setStart(start.node, start.offset);
    range.setEnd(end.node, end.offset + 1);
    return range;
  }
  return null;
}

let flashTimer: ReturnType<typeof setTimeout> | undefined;

/** Scroll to the quote and highlight it. Retries while the page loads. */
export function jumpTo(quote: string | undefined, anchor?: string, tries = 30) {
  if (!quote) {
    if (anchor) document.getElementById(anchor)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    return;
  }
  const range = findQuote(quote, anchor);
  if (!range) {
    if (tries > 0) setTimeout(() => jumpTo(quote, anchor, tries - 1), 120);
    else if (anchor) document.getElementById(anchor)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    return;
  }
  const el = range.startContainer.parentElement;
  el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  const highlights = (CSS as unknown as { highlights?: Map<string, unknown> }).highlights;
  const HighlightCtor = (globalThis as unknown as { Highlight?: new (r: Range) => unknown }).Highlight;
  if (highlights && HighlightCtor) {
    highlights.set('kh-note', new HighlightCtor(range));
    clearTimeout(flashTimer);
    flashTimer = setTimeout(() => highlights.delete('kh-note'), 4000);
  } else {
    const sel = getSelection();
    sel?.removeAllRanges();
    sel?.addRange(range);
  }
}

/** Open a note's place, then jump to its quote. */
export function openNote(n: { ref: string; quote?: string; anchor?: string }) {
  const href = refHref(n.ref);
  const here = location.hash || '#/';
  const samePage = here.split('/').slice(0, 4).join('/') === href.split('/').slice(0, 4).join('/');
  if (!samePage) location.hash = href.replace(/\/(learn|example|check|interview|exercise)$/, '');
  const step = n.ref.split('#')[1];
  const anchor = n.anchor ?? (step ? `s-${step}` : undefined);
  setTimeout(() => jumpTo(n.quote, anchor), samePage ? 0 : 150);
}

export function currentScope() {
  return pageScope(get(route));
}
