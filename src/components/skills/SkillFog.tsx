'use client';

import { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Points } from '@react-three/drei';
import * as THREE from 'three';
import gsap from 'gsap';
import { GROUP_TINTS } from './skillTints';

export type FogWord = { key: string; text: string; groupIndex: number } | null;

type Props = {
  word: FogWord;
  /** Render loop runs only while true (section on screen and tab visible). */
  running: boolean;
  count: number;
};

const STAGGER = 0.35; // max per-particle delay, as a fraction of the morph
const WORD_SHARE = 0.72; // at most this share of particles forms the word

/** Linear-space RGB for an sRGB hex mixed toward white by `light` (0..1), mixed in sRGB. */
function rgb(hex: string, light = 0) {
  const c = new THREE.Color(hex);
  const s = { r: 0, g: 0, b: 0 };
  c.getRGB(s, THREE.SRGBColorSpace);
  const mix = (v: number) => v + (1 - v) * light;
  return new THREE.Color().setRGB(mix(s.r), mix(s.g), mix(s.b), THREE.SRGBColorSpace);
}

/** Draw the word to an offscreen canvas and return filled pixel centres in world units (1 unit = 1 css px, origin centre). */
function sampleWord(text: string, w: number, h: number, maxPoints: number): Float32Array {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.floor(w));
  canvas.height = Math.max(1, Math.floor(h));
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return new Float32Array();

  const family = getComputedStyle(document.body).fontFamily || 'Inter, ui-sans-serif, system-ui, sans-serif';
  const maxWidth = w * 0.84;
  const maxSize = Math.min(h * 0.24, 120);
  const minSize = Math.max(30, Math.min(44, w * 0.1));

  const fit = (lines: string[]) => {
    ctx.font = `700 100px ${family}`;
    const widest = Math.max(...lines.map((l) => ctx.measureText(l).width));
    const byHeight = lines.length === 1 ? maxSize : Math.min(maxSize, (h * 0.42) / (lines.length * 1.05));
    return Math.min(byHeight, (maxWidth / widest) * 100);
  };

  let lines = [text];
  let size = fit(lines);
  if (size < minSize && text.includes(' ')) {
    // Split at the space closest to the middle for a two-line word.
    const mid = text.length / 2;
    let best = -1;
    for (let i = 0; i < text.length; i++) if (text[i] === ' ' && (best < 0 || Math.abs(i - mid) < Math.abs(best - mid))) best = i;
    const two = [text.slice(0, best), text.slice(best + 1)];
    const size2 = fit(two);
    if (size2 > size) {
      lines = two;
      size = size2;
    }
  }

  ctx.font = `700 ${size}px ${family}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#000';
  const lineH = size * 1.05;
  const cy = h * 0.43; // a little above centre, leaving room for the description
  lines.forEach((l, i) => ctx.fillText(l, w / 2, cy + (i - (lines.length - 1) / 2) * lineH));

  const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
  // Choose a sampling step so the glyphs are covered evenly with about maxPoints points.
  let filled = 0;
  for (let i = 3; i < data.length; i += 4) if (data[i] > 128) filled++;
  const step = Math.max(1, Math.sqrt(filled / maxPoints));

  const pts: number[] = [];
  for (let y = 0; y < canvas.height; y += step) {
    for (let x = 0; x < canvas.width; x += step) {
      const jx = x + Math.random() * step * 0.6;
      const jy = y + Math.random() * step * 0.6;
      const idx = (Math.floor(jy) * canvas.width + Math.floor(jx)) * 4 + 3;
      if (data[idx] > 128) pts.push(jx - w / 2, h / 2 - jy);
    }
  }
  // Shuffle pairs so a cap (if hit) thins the word uniformly.
  for (let i = pts.length / 2 - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pts[2 * i], pts[2 * j]] = [pts[2 * j], pts[2 * i]];
    [pts[2 * i + 1], pts[2 * j + 1]] = [pts[2 * j + 1], pts[2 * i + 1]];
  }
  return new Float32Array(pts.slice(0, maxPoints * 2));
}

function Fog({ word, count }: { word: FogWord; count: number }) {
  const size = useThree((s) => s.size);
  const pointsRef = useRef<THREE.Points>(null);

  const sim = useMemo(() => {
    const homeU = new Float32Array(count * 2); // normalised home, -1..1
    const pos = new Float32Array(count * 2); // fog position, px
    const delay = new Float32Array(count);
    const phase = new Float32Array(count);
    const fogCol = new Float32Array(count * 3);
    const order = new Uint32Array(count);
    const ink = GROUP_TINTS[0];
    const accent = GROUP_TINTS[1];
    for (let i = 0; i < count; i++) {
      // Soft elliptical cloud, denser in the middle.
      const r = Math.pow(Math.random(), 0.75);
      const a = Math.random() * Math.PI * 2;
      homeU[2 * i] = Math.cos(a) * r;
      homeU[2 * i + 1] = Math.sin(a) * r;
      delay[i] = Math.random() * STAGGER;
      phase[i] = Math.random() * Math.PI * 2;
      const c = rgb(Math.random() < 0.5 ? ink : accent, 0.5 + Math.random() * 0.35);
      fogCol.set([c.r, c.g, c.b], i * 3);
      order[i] = i;
    }
    for (let i = count - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    return {
      homeU,
      pos,
      delay,
      phase,
      fogCol,
      order,
      target: new Float32Array(count * 2),
      hasTarget: new Uint8Array(count),
      wordCol: rgb(ink),
      placed: false,
      morph: { p: 0 },
    };
  }, [count]);

  const positions = useMemo(() => new Float32Array(count * 3), [count]);
  const colors = useMemo(() => new Float32Array(sim.fogCol), [sim]);

  // Cloud extents follow the canvas size.
  const rx = size.width * 0.42;
  const ry = size.height * 0.36;

  useEffect(() => {
    if (sim.placed) return;
    for (let i = 0; i < count; i++) {
      sim.pos[2 * i] = sim.homeU[2 * i] * rx;
      sim.pos[2 * i + 1] = sim.homeU[2 * i + 1] * ry;
    }
    sim.placed = true;
  }, [sim, count, rx, ry]);

  // Word changes drive the gsap morph: condense, hold (implicit), disperse.
  const currentKey = useRef<string | null>(null);
  useEffect(() => {
    const m = sim.morph;
    const assign = (w: NonNullable<FogWord>) => {
      const pts = sampleWord(w.text, size.width, size.height, Math.floor(count * WORD_SHARE));
      sim.hasTarget.fill(0);
      const n = pts.length / 2;
      for (let k = 0; k < n; k++) {
        const i = sim.order[k];
        sim.target[2 * i] = pts[2 * k];
        sim.target[2 * i + 1] = pts[2 * k + 1];
        sim.hasTarget[i] = 1;
      }
      sim.wordCol = rgb(GROUP_TINTS[w.groupIndex % GROUP_TINTS.length]);
      currentKey.current = w.key;
    };

    gsap.killTweensOf(m);
    if (!word) {
      gsap.to(m, { p: 0, duration: 1.7, ease: 'sine.inOut' });
      return;
    }
    if (m.p > 0.02 && currentKey.current !== word.key) {
      gsap
        .timeline()
        .to(m, { p: 0, duration: 0.6, ease: 'power2.in' })
        .call(() => assign(word))
        .to(m, { p: 1, duration: 1.5, ease: 'power3.out' });
    } else {
      if (currentKey.current !== word.key || m.p < 0.02) assign(word);
      gsap.to(m, { p: 1, duration: 1.5, ease: 'power3.out' });
    }
    return () => {
      gsap.killTweensOf(m);
    };
    // size is read when a word is assigned; re-sampling on resize happens on the next word.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [word?.key, sim, count]);

  useFrame((state, dt) => {
    const pts = pointsRef.current;
    if (!pts) return;
    const t = state.clock.elapsedTime;
    const d = Math.min(dt, 1 / 20);
    const p = sim.morph.p;
    const k = 1 / 190; // flow-field wavelength ~1200px
    const speed = 34;
    const wc = sim.wordCol;
    const span = 1 - STAGGER;
    // The whole cloud turns very slowly, like a weather system seen from above.
    const rot = t * 0.035;
    const cr = Math.cos(rot);
    const sr = Math.sin(rot);

    for (let i = 0; i < count; i++) {
      const ix = 2 * i;
      let x = sim.pos[ix];
      let y = sim.pos[ix + 1];
      // Divergence-free (curl) flow from an analytic stream function: gentle, swirling, never clumping.
      const X = x * k;
      const Y = y * k;
      const a1 = X + t * 0.05;
      const b1 = Y * 1.3 - t * 0.07;
      const a2 = (X + Y) * 0.7 + t * 0.04;
      // psi = sin(a1)cos(b1) + 0.6 sin(a2) + 0.35 cos(1.9X - 1.4Y + t*0.06)
      const c3 = 1.9 * X - 1.4 * Y + t * 0.06;
      const dpsidx = Math.cos(a1) * Math.cos(b1) + 0.6 * 0.7 * Math.cos(a2) - 0.35 * 1.9 * Math.sin(c3);
      const dpsidy = -1.3 * Math.sin(a1) * Math.sin(b1) + 0.6 * 0.7 * Math.cos(a2) + 0.35 * 1.4 * Math.sin(c3);
      const ux = sim.homeU[ix];
      const uy = sim.homeU[ix + 1];
      const hx = (ux * cr - uy * sr) * rx;
      const hy = (ux * sr + uy * cr) * ry;
      // Flow pushes particles around; a soft spring keeps them in the cloud (equilibrium offset ~ speed / 0.55).
      x += (dpsidy * speed + (hx - x) * 0.55) * d;
      y += (-dpsidx * speed + (hy - y) * 0.55) * d;
      sim.pos[ix] = x;
      sim.pos[ix + 1] = y;

      let outX = x;
      let outY = y;
      let lt = 0;
      if (sim.hasTarget[i] && p > 0) {
        lt = Math.min(1, Math.max(0, (p - sim.delay[i]) / span));
        lt = lt * lt * (3 - 2 * lt);
        // A faint breathing wobble keeps the formed word alive.
        const ph = sim.phase[i];
        const tx = sim.target[ix] + Math.sin(t * 1.3 + ph) * 0.6;
        const ty = sim.target[ix + 1] + Math.cos(t * 1.1 + ph) * 0.6;
        outX = x + (tx - x) * lt;
        outY = y + (ty - y) * lt;
      }
      positions[3 * i] = outX;
      positions[3 * i + 1] = outY;
      positions[3 * i + 2] = lt; // formed particles draw on top

      const ci = 3 * i;
      colors[ci] = sim.fogCol[ci] + (wc.r - sim.fogCol[ci]) * lt;
      colors[ci + 1] = sim.fogCol[ci + 1] + (wc.g - sim.fogCol[ci + 1]) * lt;
      colors[ci + 2] = sim.fogCol[ci + 2] + (wc.b - sim.fogCol[ci + 2]) * lt;
    }
    const geo = pts.geometry;
    geo.attributes.position.needsUpdate = true;
    geo.attributes.color.needsUpdate = true;
  });

  const isSmall = size.width < 640;
  const dpr = useThree((s) => s.viewport.dpr);

  return (
    <Points ref={pointsRef} positions={positions} colors={colors} frustumCulled={false}>
      {/* Crisp square points: at 2-3 px a soft round mask only washes the tints out. */}
      <pointsMaterial
        vertexColors
        size={(isSmall ? 2 : 2.4) * dpr}
        sizeAttenuation={false}
        depthWrite={false}
        toneMapped={false}
      />
    </Points>
  );
}

export default function SkillFog({ word, running, count }: Props) {
  return (
    <Canvas
      orthographic
      camera={{ zoom: 1, position: [0, 0, 10], near: 0.1, far: 100 }}
      dpr={[1, 1.5]}
      frameloop={running ? 'always' : 'never'}
      gl={{ antialias: false, alpha: true, powerPreference: 'low-power' }}
      aria-hidden="true">
      <Fog word={word} count={count} />
    </Canvas>
  );
}
