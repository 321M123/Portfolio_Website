import type { CubeSkill } from './cubeTypes';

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

async function draw(skill: CubeSkill): Promise<HTMLCanvasElement> {
  const family = getComputedStyle(document.body).fontFamily || 'Inter, system-ui, sans-serif';
  try {
    await document.fonts.load(`600 40px ${family}`);
  } catch {
    /* fall back to whatever is available */
  }
  const imgs = await Promise.all(skill.logos.map((l) => loadImage(`/logos/${l}.svg`).catch(() => null)));

  const S = DECAL_PX;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;

  // Soft light behind the mark so it reads on any tint and over busy refraction.
  const glow = g.createRadialGradient(S / 2, S * 0.32, 0, S / 2, S * 0.32, S * 0.38);
  glow.addColorStop(0, 'rgba(255,255,255,0.55)');
  glow.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = glow;
  g.fillRect(0, 0, S, S);

  // Logos: one large mark, or two side by side.
  const present = imgs.filter(Boolean) as HTMLImageElement[];
  const box = present.length > 1 ? S * 0.3 : S * 0.4;
  const gap = S * 0.06;
  const total = present.length * box + (present.length - 1) * gap;
  present.forEach((img, i) => {
    const w = img.naturalWidth || 1;
    const h = img.naturalHeight || 1;
    const k = Math.min(box / w, box / h);
    const dw = w * k;
    const dh = h * k;
    const cx = (S - total) / 2 + i * (box + gap) + box / 2;
    const cy = S * 0.32;
    g.drawImage(img, cx - dw / 2, cy - dh / 2, dw, dh);
  });

  // Name, up to two lines, with a light halo for contrast on tinted glass.
  let size = 62;
  g.font = `600 ${size}px ${family}`;
  let lines = wrap(g, skill.name, S * 0.94);
  if (lines.length > 1) {
    size = 52;
    g.font = `600 ${size}px ${family}`;
    lines = wrap(g, skill.name, S * 0.94).slice(0, 2);
  }
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const lh = size * 1.12;
  const y0 = S * 0.76 - ((lines.length - 1) * lh) / 2;
  // Frosted strip behind the name so it reads at a glance, whatever is behind the glass.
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
