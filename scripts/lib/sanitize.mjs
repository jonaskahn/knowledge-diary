/**
 * HTML sanitation + text helpers shared by the build scripts.
 *
 * The walkthrough source is trusted (it is the book), but the extractor must still
 * guarantee that nothing executable or unexpected reaches the app. Everything that
 * does not appear in TAG_RULES is dropped, and the build fails on unknown tags so
 * that new markup in the source cannot slip through silently.
 */

export const VOID = new Set(['br', 'img', 'hr', 'input', 'meta', 'link']);

/** tag -> allowed attributes */
export const TAG_RULES = {
  section: [],
  div: ['class'],
  span: ['class'],
  p: [],
  c: [],
  b: [],
  i: [],
  em: [],
  strong: [],
  code: [],
  pre: [],
  br: [],
  ul: [],
  ol: [],
  li: [],
  h2: [],
  h3: [],
  h4: [],
  figure: ['class'],
  figcaption: [],
  table: ['class'],
  thead: [],
  tbody: [],
  tr: [],
  th: ['colspan', 'rowspan'],
  td: ['colspan', 'rowspan'],
  details: [],
  summary: [],
  svg: ['viewBox', 'role', 'aria-label', 'aria-hidden'],
  g: [],
  defs: [],
  marker: ['id', 'viewBox', 'refX', 'refY', 'markerWidth', 'markerHeight', 'orient'],
  text: ['x', 'y', 'class', 'text-anchor', 'transform'],
  tspan: [],
  rect: ['x', 'y', 'width', 'height', 'rx', 'class', 'transform'],
  circle: ['cx', 'cy', 'r', 'class'],
  line: ['x1', 'y1', 'x2', 'y2', 'class'],
  path: ['d', 'class', 'style', 'marker-end', 'fill'],
  polygon: ['points', 'class'],
};

const BLOCKED_CLASSES = new Set(['js', 'script']);

export class SanitizeError extends Error {}

function esc(value) {
  return String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/**
 * @param {any} node linkedom node
 * @param {{ strict?: boolean, src?: string }} [opts]
 * @returns {string}
 */
export function clean(node, opts = {}) {
  const { strict = true, src = '<content>' } = opts;
  if (!node) return '';
  const out = [];
  walk(node, out, { strict, src });
  return out.join('');
}

function walk(node, out, ctx) {
  // text node
  if (node.nodeType === 3) {
    out.push(esc(node.nodeValue ?? ''));
    return;
  }
  if (node.nodeType !== 1) return;

  const tag = String(node.tagName || node.nodeName || '').toLowerCase();
  if (!tag) return;

  const rule = TAG_RULES[tag];
  if (!rule) {
    if (ctx.strict) {
      const parent = node.parentNode?.tagName?.toLowerCase?.() ?? 'root';
      throw new SanitizeError(
        `unknown tag <${tag}> inside <${parent}> in ${ctx.src}. ` +
          `Add it to TAG_RULES in scripts/lib/sanitize.mjs if it is intentional.`,
      );
    }
    return;
  }

  if (tag === 'script' || tag === 'style' || tag === 'iframe' || tag === 'object') return;

  const attrs = [];
  for (const name of rule) {
    // linkedom exposes getAttribute; guard for svg camelCase
    let value = node.getAttribute?.(name);
    if (value == null) continue;
    if (name === 'class') {
      value = value
        .split(/\s+/)
        .filter((token) => token && !BLOCKED_CLASSES.has(token) && !token.startsWith('on'))
        .join(' ');
      if (!value) continue;
    }
    if (name === 'style') {
      // keep only the harmless min-width hint used by the source tables
      if (!/^\s*min-width\s*:\s*0\s*;?\s*$/.test(value)) continue;
    }
    if (name === 'd' || name === 'points') {
      if (!/^[\s0-9.,MmLlHhVvCcSsQqTtAaZz-]+$/.test(value)) continue;
    }
    attrs.push(`${name}="${esc(value).replace(/&quot;/g, "'")}"`);
  }

  const attrText = attrs.length ? ' ' + attrs.join(' ') : '';
  if (VOID.has(tag)) {
    out.push(`<${tag}${attrText}>`);
    return;
  }
  out.push(`<${tag}${attrText}>`);
  for (const child of node.childNodes ?? []) walk(child, out, ctx);
  out.push(`</${tag}>`);
}

/** Plain text, whitespace collapsed. */
export function text(node) {
  if (!node) return '';
  return String(node.textContent ?? '')
    .replace(/\u00a0/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Block-level text with newlines preserved, for word counting and search. */
export function blockText(node) {
  if (!node) return '';
  return String(node.textContent ?? '')
    .replace(/\u00a0/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .replace(/\s*\n\s*/g, '\n')
    .trim();
}

export function words(value) {
  return String(value || '')
    .split(/\s+/)
    .filter(Boolean).length;
}

/** Extract fenced/relevant <code> and <pre> blocks from a node. */
export function codeBlocks(node) {
  if (!node) return [];
  const blocks = [...node.querySelectorAll('pre')].map((pre) => ({
    kind: 'pre',
    lang: (pre.getAttribute('class') || '').replace(/^language-/, '') || 'text',
    body: String(pre.textContent ?? '').replace(/^\n+|\n+$/g, ''),
  }));
  if (blocks.length) return blocks;
  return [...node.querySelectorAll('code')]
    .map((code) => String(code.textContent ?? '').trim())
    .filter((body) => body.length > 2 && body.length < 400)
    .map((body) => ({ kind: 'inline', lang: 'text', body }));
}
