import type { CubeSkill } from './cubeTypes';

/**
 * Face decal for one piece: the skill's logo(s) above its name in the site's tag style, drawn once into a canvas
 * and reused as a texture on all six faces. Cached per skill for the page's lifetime, so a
 * remounted canvas (context loss, Fast Refresh) gets them instantly.
 */
export const DECAL_PX = 384;

const cache = new Map<string, Promise<HTMLCanvasElement>>();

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
  const imgs = await Promise.all(skill.logos.map((l) => loadImage(`/logos/${l}.svg`).catch(() => null)));

  const S = DECAL_PX;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;
  const logoY = S * 0.38;

  // Logos: one large mark, or two side by side.
  const present = imgs.filter(Boolean) as HTMLImageElement[];
  const box = present.length > 1 ? S * 0.3 : S * 0.42;
  const gap = S * 0.06;
  const total = present.length * box + (present.length - 1) * gap;
  present.forEach((img, i) => {
    const w = img.naturalWidth || 1;
    const h = img.naturalHeight || 1;
    const k = Math.min(box / w, box / h);
    const dw = w * k;
    const dh = h * k;
    const cx = (S - total) / 2 + i * (box + gap) + box / 2;
    g.drawImage(img, cx - dw / 2, logoY - dh / 2, dw, dh);
  });

  g.textAlign = 'center';
  g.textBaseline = 'middle';

  // Site-style label: JetBrains Mono, uppercase, wide tracking (0.16em).
  const size = 34;
  g.font = `500 ${size}px ${mono}`;
  (g as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${Math.round(size * 0.16)}px`;
  const text = skill.name.toUpperCase();
  const lines = wrap(g, text, S * 0.8).slice(0, 2);
  const lh = size * 1.25;
  const y0 = S * 0.8 - ((lines.length - 1) * lh) / 2;
  const widest = Math.max(...lines.map((l) => g.measureText(l).width));

  // Like the site's tags: white field, hairline rule border, 2px corners.
  const padX = size * 0.55;
  const padY = size * 0.42;
  const bw = widest + padX * 2;
  const bh = lines.length * lh + padY * 2 - (lh - size);
  const bx = (S - bw) / 2;
  const by = y0 - size / 2 - padY;
  g.fillStyle = '#ffffff';
  g.strokeStyle = '#d8d8d8';
  g.lineWidth = 3;
  g.beginPath();
  g.roundRect(bx, by, bw, bh, 4);
  g.fill();
  g.stroke();
  g.fillStyle = '#111111';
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
