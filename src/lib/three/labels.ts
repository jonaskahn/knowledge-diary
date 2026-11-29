/**
 * Text labels for 3D scenes.
 *
 * A sprite is the cheapest way to put readable text in a WebGL scene: it always
 * faces the camera, needs no font geometry, and one canvas texture per label is
 * fine at this scale. Colours come from CSS so a label matches its own theme.
 *
 * The sprite's world height is what callers choose (`size`); the canvas is sized
 * to the measured text, so a long label is wide but never tiny or squashed.
 */
import { CanvasTexture, LinearFilter, SRGBColorSpace, Sprite, SpriteMaterial } from 'three';

export interface LabelOptions {
  /** text colour, any CSS colour */
  color?: string;
  /** drawn behind the text so it stays readable over a node; `''` for none */
  background?: string;
  /** world height of one line of text */
  size?: number;
  /** characters per line before wrapping */
  chars?: number;
  /** maximum lines before truncating */
  lines?: number;
  bold?: boolean;
}

const FONT_STACK = 'Outfit, "Segoe UI", system-ui, sans-serif';

/** Wrap on words to at most `max` characters per line, at most `lines` lines. */
export function wrap(text: string, max = 18, lines = 2): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [''];
  const out: string[] = [];
  let line = '';
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (candidate.length > max && line) {
      out.push(line);
      line = word;
      if (out.length === lines) break;
    } else {
      line = candidate;
    }
  }
  if (out.length < lines && line) out.push(line);
  if (out.join(' ').length < text.trim().length) {
    out[out.length - 1] = `${out[out.length - 1].replace(/\s+\S+$/, '')}…`;
  }
  return out;
}

/**
 * Build a camera-facing label sprite centred on the origin.
 *
 * `size` is the world height of one line, so two labels on two scenes read at the
 * same scale even when one has far more text.
 */
export function textSprite(text: string, options: LabelOptions = {}): Sprite {
  const { color = '#17171a', background = 'rgba(255,255,255,0.82)', size = 0.18, chars = 18, lines = 2 } = options;

  const rows = wrap(text, chars, lines);
  const fontPx = 48;
  const lineHeight = Math.round(fontPx * 1.24);
  const padY = background ? Math.round(fontPx * 0.3) : 0;
  const padX = background ? Math.round(fontPx * 0.45) : 4;

  const measure = document.createElement('canvas').getContext('2d');
  const font = `${options.bold ? 700 : 600} ${fontPx}px ${FONT_STACK}`;
  let textWidth = 0;
  if (measure) {
    measure.font = font;
    for (const row of rows) textWidth = Math.max(textWidth, measure.measureText(row).width);
  }
  if (!textWidth) textWidth = fontPx * 4;

  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(textWidth + padX * 2);
  canvas.height = Math.ceil(rows.length * lineHeight + padY * 2);

  const ctx = canvas.getContext('2d');
  if (!ctx) return new Sprite(new SpriteMaterial());

  if (background) {
    ctx.fillStyle = background;
    roundRect(ctx, 0, 0, canvas.width, canvas.height, Math.min(18, canvas.height / 3));
    ctx.fill();
  }

  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  rows.forEach((row, index) => {
    ctx.fillText(row, canvas.width / 2, padY + lineHeight * (index + 0.5));
  });

  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.minFilter = LinearFilter;
  texture.magFilter = LinearFilter;
  texture.generateMipmaps = false;

  const sprite = new Sprite(new SpriteMaterial({ map: texture, transparent: true, depthWrite: false }));
  // one line of text is `size` tall in world units; the sprite keeps its aspect
  const worldHeight = size * rows.length * 1.24 + (background ? size * 0.6 : 0);
  const scale = worldHeight / canvas.height;
  sprite.scale.set(canvas.width * scale, worldHeight, 1);
  return sprite;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
