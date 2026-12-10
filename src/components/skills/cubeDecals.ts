import type { CubeSkill } from './cubeTypes';

/**
 * Face decal for one piece: the skill's logo(s) above its name, printed onto the face, drawn once into a canvas
 * and reused as a texture on all six faces. Cached per skill for the page's lifetime, so a
 * remounted canvas (context loss, Fast Refresh) gets them instantly.
 */
export const DECAL_PX = 384;

const cache = new Map<string, Promise<HTMLCanvasElement>>();

/** Logos drawn in their own colours (AWS service icons: white glyph on the brand square). */
const RAW_LOGOS = new Set(['bedrock', 'ecs']);

/** Relative luminance check: light brand colours get ink labels, dark ones white. */
function isLight(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  const L = 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
  return L > 0.4;
}

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`logo failed to load: ${src}`));
    img.src = src;
  });
}

function wrap(g: CanvasRenderingContext2D, text: string, maxWidth: number) {
  const words = text.split(' ');
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const next = line ? `${line} ${w}` : w;
    if (g.measureText(next).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

async function draw(skill: CubeSkill): Promise<HTMLCanvasElement> {
  const mono = getComputedStyle(document.body).getPropertyValue('--font-jetbrains').trim() || 'ui-monospace, monospace';
  try {
    await document.fonts.load(`500 34px ${mono}`);
  } catch {
    /* fall back to whatever is available */
  }
  const imgs = await Promise.all(
    skill.logos.map((l) =>
      loadImage(`/logos/${l}.svg`)
        .then((img) => ({ img, raw: RAW_LOGOS.has(l) }))
        .catch(() => null)
    )
  );

  const S = DECAL_PX;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;

  // Printed straight onto the piece: white on dark brand colours, ink on light ones.
  const ink = isLight(skill.color) ? '#111111' : '#ffffff';
  const logoY = S * 0.42;

  // Single-colour marks in the label colour. The AWS service icons are already a white
  // glyph on a square of the piece's own colour, so they are drawn as they are.
  const present = imgs.filter(Boolean) as { img: HTMLImageElement; raw: boolean }[];
  const box = present.length > 1 ? S * 0.28 : S * 0.38;
  const gap = S * 0.07;
  const total = present.length * box + (present.length - 1) * gap;
  present.forEach(({ img, raw }, i) => {
    const w = img.naturalWidth || 1;
    const h = img.naturalHeight || 1;
    const k = Math.min(box / w, box / h);
    const dw = w * k;
    const dh = h * k;
    const cx = (S - total) / 2 + i * (box + gap) + box / 2;
    const x = cx - dw / 2;
    const y = logoY - dh / 2;
    if (raw) {
      g.drawImage(img, x, y, dw, dh);
      return;
    }
    const t = document.createElement('canvas');
    t.width = Math.ceil(dw);
    t.height = Math.ceil(dh);
    const tg = t.getContext('2d')!;
    tg.drawImage(img, 0, 0, dw, dh);
    tg.globalCompositeOperation = 'source-in';
    tg.fillStyle = ink;
    tg.fillRect(0, 0, t.width, t.height);
    g.drawImage(t, x, y);
  });

  // Label in the site's type: JetBrains Mono, uppercase, 0.16em tracking.
  const size = 40;
  g.font = `500 ${size}px ${mono}`;
  (g as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${Math.round(size * 0.16)}px`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = ink;
  const lines = wrap(g, skill.name.toUpperCase(), S * 0.86).slice(0, 2);
  const lh = size * 1.25;
  const y0 = S * 0.8 - ((lines.length - 1) * lh) / 2;
  lines.forEach((l, i) => g.fillText(l, S / 2, y0 + i * lh));
  return c;
}

export function decalCanvas(skill: CubeSkill) {
  const key = `${skill.name}|${skill.logos.join(',')}`;
  let p = cache.get(key);
  if (!p) {
    p = draw(skill);
    cache.set(key, p);
    p.catch(() => cache.delete(key));
  }
  return p;
}
