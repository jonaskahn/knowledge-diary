/**
 * Parse the subset of SVG the book's figures use into nodes and edges.
 *
 * Kept free of any `three` import so it can run in the main bundle: parsing is
 * cheap and synchronous, and only the 3D rendering behind it is lazy.
 */

export interface DiagramNode {
  id: string;
  label: string;
  sub: string;
  accent: boolean;
}

export interface DiagramEdge {
  from: string;
  to: string;
  dashed: boolean;
}

export interface DiagramModel {
  nodes: DiagramNode[];
  edges: DiagramEdge[];
  labels: string[];
  problems: string[];
}

export function parseDiagram(svg: string): DiagramModel {
  const problems: string[] = [];
  const rects = [...svg.matchAll(/<rect([^>]*)\/?>/g)].map((match) => ({
    x: numberAttr(match[1], 'x'),
    y: numberAttr(match[1], 'y'),
    w: numberAttr(match[1], 'width'),
    h: numberAttr(match[1], 'height'),
    cls: textAttr(match[1], 'class'),
  }));

  const texts = [...svg.matchAll(/<text([^>]*)>([\s\S]*?)<\/text>/g)].map((match) => ({
    x: numberAttr(match[1], 'x'),
    y: numberAttr(match[1], 'y'),
    body: decodeEntities(match[2].replace(/<[^>]+>/g, '').trim()),
    cls: textAttr(match[1], 'class'),
  }));

  const nodes: DiagramNode[] = [];
  const kept: typeof rects = [];
  for (const rect of rects) {
    if (rect.w < 40 || rect.h < 20) continue;
    const inside = texts.filter(
      (text) =>
        text.x >= rect.x - 4 && text.x <= rect.x + rect.w + 4 && text.y >= rect.y && text.y <= rect.y + rect.h + 4,
    );
    const title = inside.find((text) => text.cls.includes('tx'));
    const sub = inside.find((text) => text.cls.includes('tm'));
    nodes.push({
      id: `n${nodes.length}`,
      label: title?.body ?? '',
      sub: sub?.body ?? '',
      accent: rect.cls.includes('ac'),
    });
    kept.push(rect);
  }

  const edges: DiagramEdge[] = [];
  const seen = new Set<string>();
  for (const match of svg.matchAll(/<path([^>]*)d="([^"]+)"([^>]*)>/g)) {
    const [, , d, tail] = match;
    const from = nearestNode(kept, nodes, pointOf(d, 'start'));
    const to = nearestNode(kept, nodes, pointOf(d, 'end'));
    if (!from || !to || from === to) continue;
    const key = `${from}>${to}`;
    if (seen.has(key)) continue;
    seen.add(key);
    edges.push({ from, to, dashed: /class="ar d"/.test(tail) });
  }

  const labels = texts.filter((text) => text.cls.includes('tl')).map((text) => text.body);
  if (!nodes.length) problems.push('no boxes recognised');
  else if (nodes.some((node) => !node.label)) problems.push('a box has no label');

  return { nodes, edges, labels, problems };
}

/** The book's SVG text carries XML entities; print the character, not the entity. */
function decodeEntities(value: string): string {
  return value
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCharCode(Number(code)))
    .replace(/&amp;/g, '&');
}

function numberAttr(attrs: string, name: string): number {
  const match = new RegExp(`${name}="(-?[\\d.]+)"`).exec(attrs);
  return match ? Number(match[1]) : 0;
}

function textAttr(attrs: string, name: string): string {
  const match = new RegExp(`${name}="([^"]*)"`).exec(attrs);
  return match ? match[1] : '';
}

function pointOf(d: string, which: 'start' | 'end'): [number, number] | null {
  if (which === 'start') {
    const match = /M\s*(-?[\d.]+)[\s,]+(-?[\d.]+)/.exec(d);
    if (match) return [Number(match[1]), Number(match[2])];
    return null;
  }
  // "M110 35H198" ends on a horizontal run: the y value is inherited.
  const endX = /H\s*(-?[\d.]+)\s*$/.exec(d);
  if (endX) {
    const start = /M\s*(-?[\d.]+)[\s,]+(-?[\d.]+)/.exec(d);
    return [Number(endX[1]), start ? Number(start[2]) : 0];
  }
  // "M110 35V90" ends on a vertical run: the x value is inherited.
  const endY = /V\s*(-?[\d.]+)\s*$/.exec(d);
  if (endY) {
    const start = /M\s*(-?[\d.]+)[\s,]+(-?[\d.]+)/.exec(d);
    return [start ? Number(start[1]) : 0, Number(endY[1])];
  }
  // paths in the book are often compact ("M110 35H198"), so take the trailing
  // coordinate pair: either "x y" or a single trailing axis value.
  const pair = /(-?[\d.]+)[\s,]+(-?[\d.]+)\s*$/.exec(d);
  if (pair) return [Number(pair[1]), Number(pair[2])];
  const numbers = d.match(/-?[\d.]+/g);
  if (!numbers || numbers.length < 2) return null;
  return [Number(numbers[numbers.length - 1]), Number(numbers[numbers.length - 1])];
}

function nearestNode(
  rects: { x: number; y: number; w: number; h: number }[],
  nodes: DiagramNode[],
  point: [number, number] | null,
): string | null {
  if (!point) return null;
  let bestId: string | null = null;
  let bestDistance = Number.POSITIVE_INFINITY;
  for (let index = 0; index < nodes.length; index += 1) {
    const rect = rects[index];
    if (!rect) continue;
    const dx = Math.max(0, Math.abs(point[0] - (rect.x + rect.w / 2)) - rect.w / 2);
    const dy = Math.max(0, Math.abs(point[1] - (rect.y + rect.h / 2)) - rect.h / 2);
    const distance = Math.hypot(dx, dy);
    if (distance > 70 || distance >= bestDistance) continue;
    bestDistance = distance;
    bestId = nodes[index].id;
  }
  return bestId;
}
