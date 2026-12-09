import type { CubeSkill } from './cubeTypes';
import type { Look } from './cubeLooks';

/**
 * Face decal for one piece: the skill's logo(s) above its name, drawn once into a canvas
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

async function draw(skill: CubeSkill, look: Look): Promise<HTMLCanvasElement> {
  const sans = getComputedStyle(document.body).fontFamily || 'Inter, system-ui, sans-serif';
  const mono = getComputedStyle(document.body).getPropertyValue('--font-jetbrains').trim() || 'ui-monospace, monospace';
  try {
    await Promise.all([document.fonts.load(`600 40px ${sans}`), document.fonts.load(`500 30px ${mono}`)]);
  } catch {
    /* fall back to whatever is available */
  }
  const imgs = await Promise.all(skill.logos.map((l) => loadImage(`/logos/${l}.svg`).catch(() => null)));

  const S = DECAL_PX;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;
  const strip = look.label === 'strip';
  const logoY = strip ? S * 0.32 : S * 0.38;

  // Soft light behind the mark so it reads on any tint and over busy refraction.
  if (look.glow > 0) {
    const glow = g.createRadialGradient(S / 2, logoY, 0, S / 2, logoY, S * 0.38);
    glow.addColorStop(0, `rgba(255,255,255,${look.glow})`);
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = glow;
    g.fillRect(0, 0, S, S);
  }

  // Logos: one large mark, or two side by side.
  const present = imgs.filter(Boolean) as HTMLImageElement[];
  const box = present.length > 1 ? S * 0.3 : S * (strip ? 0.4 : 0.42);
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

  if (strip) {
    // Name, up to two lines, on a frosted strip.
    let size = 62;
    g.font = `600 ${size}px ${sans}`;
    let lines = wrap(g, skill.name, S * 0.94);
    if (lines.length > 1) {
      size = 52;
      g.font = `600 ${size}px ${sans}`;
      lines = wrap(g, skill.name, S * 0.94).slice(0, 2);
    }
    const lh = size * 1.12;
    const y0 = S * 0.76 - ((lines.length - 1) * lh) / 2;
    const stripH = lines.length * lh + size * 0.5;
    const stripW = Math.min(S * 0.96, Math.max(...lines.map((l) => g.measureText(l).width)) + size * 0.9);
    g.fillStyle = 'rgba(255,255,255,0.72)';
    g.beginPath();
    g.roundRect((S - stripW) / 2, y0 - lh / 2 - size * 0.25, stripW, stripH, size * 0.3);
    g.fill();
    g.lineJoin = 'round';
    g.lineWidth = 6;
    g.strokeStyle = 'rgba(255,255,255,0.7)';
    g.fillStyle = '#111111';
    lines.forEach((l, i) => {
      g.strokeText(l, S / 2, y0 + i * lh);
      g.fillText(l, S / 2, y0 + i * lh);
    });
    return c;
  }

  // Site-style label: JetBrains Mono, uppercase, wide tracking (0.16em).
  const size = 34;
  g.font = `500 ${size}px ${mono}`;
  (g as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${Math.round(size * 0.16)}px`;
  const text = skill.name.toUpperCase();
  const lines = wrap(g, text, S * (look.label === 'badge' ? 0.8 : 0.84)).slice(0, 2);
  const lh = size * 1.25;
  const y0 = S * 0.8 - ((lines.length - 1) * lh) / 2;
  const widest = Math.max(...lines.map((l) => g.measureText(l).width));

  if (look.label === 'badge') {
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

  // Plain mono label with a brand-colour square, like the caption under the cube.
  const sq = size * 0.5;
  const gapSq = size * 0.45;
  g.fillStyle = look.label === 'mono-light' ? '#f4f4f2' : '#111111';
  lines.forEach((l, i) => {
    const w = g.measureText(l).width;
    const shift = i === 0 ? (sq + gapSq) / 2 : 0;
    g.fillText(l, S / 2 + shift, y0 + i * lh);
    if (i === 0) {
      g.save();
      g.fillStyle = skill.color;
      g.fillRect(S / 2 + shift - w / 2 - gapSq - sq, y0 - sq / 2, sq, sq);
      g.restore();
    }
  });
  return c;
}

export function decalCanvas(skill: CubeSkill, look: Look) {
  const key = `${look.id}|${skill.name}|${skill.logos.join(',')}`;
  let p = cache.get(key);
  if (!p) {
    p = draw(skill, look);
    cache.set(key, p);
    p.catch(() => cache.delete(key));
  }
  return p;
}
