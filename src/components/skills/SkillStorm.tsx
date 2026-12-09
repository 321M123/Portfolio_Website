'use client';

import Matter from 'matter-js';
import { AnimatePresence, motion } from 'framer-motion';
import { useCallback, useEffect, useRef, useState } from 'react';
import { skillGroups } from '@/data/skills';
import { PillInner, pillClass, stormItems } from './SkillPill';

const { Engine, Bodies, Body, Composite } = Matter;

/* ---------- tuning (velocities are px per 16.7 ms physics step) ---------- */
const STEP = 1000 / 60;
const WALL = 200; // wall thickness, all of it outside the box
const AIR = 0.05; // high air friction keeps everything calm
const WIND_GAIN = 0.05; // fraction of the gap to the wind velocity closed per step
const MAX_SPEED = 2.2;
const EDGE = 36; // soft cushion near the walls, keeps pills from hugging them
const CENTRE_PULL = 0.7;
const SPACE = 1.9; // personal-space radius, in units of combined half-size
const SPACE_PUSH = 1.5;

type Vortex = { ax: number; ay: number; fx: number; fy: number; phase: number; spin: number };

/** Three slow vortices wandering on Lissajous paths; their sum is a divergence-free swirl. */
const VORTICES: Vortex[] = [
  { ax: 0.26, ay: 0.22, fx: 0.000083, fy: 0.000121, phase: 0, spin: 1 },
  { ax: 0.3, ay: 0.26, fx: 0.000097, fy: 0.000067, phase: 2.1, spin: -1 },
  { ax: 0.22, ay: 0.24, fx: 0.000059, fy: 0.000103, phase: 4.2, spin: 0.85 },
];

type Layout = { mobile: boolean; minH: number; maxH: number; fill: number; wind: number; gust: boolean };

function layoutFor(width: number): Layout {
  const mobile = width < 600;
  return mobile
    ? { mobile, minH: 440, maxH: 820, fill: 0.36, wind: 0.9, gust: false }
    : { mobile, minH: 380, maxH: 720, fill: 0.25, wind: 1.25, gust: true };
}

function vortexCentre(v: Vortex, t: number, w: number, h: number) {
  return {
    x: w / 2 + v.ax * w * Math.sin(v.fx * t + v.phase),
    y: h / 2 + v.ay * h * Math.cos(v.fy * t + v.phase * 1.3),
  };
}

export default function SkillStorm() {
  const boxRef = useRef<HTMLDivElement>(null);
  const pillRefs = useRef<(HTMLLIElement | null)[]>([]);
  const ringRefs = useRef<(HTMLDivElement | null)[]>([]);
  const bodiesRef = useRef<Matter.Body[]>([]);
  const pinnedRef = useRef<number | null>(null);
  const [pinned, setPinned] = useState<number | null>(null);
  const [ready, setReady] = useState(false);
  const [canHover, setCanHover] = useState(false);

  /* ---------- pin / release ---------- */
  const setPin = useCallback((index: number | null) => {
    const bodies = bodiesRef.current;
    const prev = pinnedRef.current;
    if (prev !== null && bodies[prev]) {
      Body.setStatic(bodies[prev], false);
      Body.setInertia(bodies[prev], Infinity);
    }
    if (index !== null && bodies[index]) {
      Body.setStatic(bodies[index], true);
    }
    pinnedRef.current = index;
    setPinned(index);
  }, []);

  useEffect(() => {
    setCanHover(window.matchMedia('(hover: hover) and (pointer: fine)').matches);
  }, []);

  // Click/tap anywhere outside a pill or the detail panel releases the pin; so does Escape.
  useEffect(() => {
    if (pinned === null) return;
    const onDown = (e: PointerEvent) => {
      const target = e.target as Element | null;
      if (target?.closest('[data-skill-pill],[data-skill-panel]')) return;
      setPin(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPin(null);
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [pinned, setPin]);

  /* ---------- physics ---------- */
  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;

    const engine = Engine.create({ gravity: { x: 0, y: 0, scale: 0 } });
    engine.positionIterations = 8;
    engine.velocityIterations = 6;

    let W = 0;
    let H = 0;
    let layout = layoutFor(box.clientWidth);
    let sizes: { w: number; h: number }[] = [];
    let simTime = 0;
    const noise = stormItems.map((_, i) => ({ f: 0.0004 + ((i * 37) % 11) * 0.00004, p: i * 1.7 }));

    // Gust: pointer position plus an energy that rises with pointer speed and decays each step.
    const gust = { x: -9999, y: -9999, energy: 0, lastX: 0, lastY: 0, lastT: 0 };

    const build = () => {
      const width = box.clientWidth;
      if (!width) return;
      const prevW = W;
      const prevH = H;
      const prev = bodiesRef.current.map((b) => ({ x: b.position.x, y: b.position.y }));
      layout = layoutFor(width);

      sizes = pillRefs.current.map((el) => ({ w: el?.offsetWidth ?? 80, h: el?.offsetHeight ?? 24 }));
      const area = sizes.reduce((sum, s) => sum + s.w * s.h, 0);
      W = width;
      H = Math.round(Math.min(layout.maxH, Math.max(layout.minH, area / (W * layout.fill))));
      box.style.height = `${H}px`;

      Composite.clear(engine.world, false);
      const wallOpts = { isStatic: true, restitution: 0.2, friction: 0 };
      Composite.add(engine.world, [
        Bodies.rectangle(W / 2, -WALL / 2, W + WALL * 2, WALL, wallOpts),
        Bodies.rectangle(W / 2, H + WALL / 2, W + WALL * 2, WALL, wallOpts),
        Bodies.rectangle(-WALL / 2, H / 2, WALL, H + WALL * 2, wallOpts),
        Bodies.rectangle(W + WALL / 2, H / 2, WALL, H + WALL * 2, wallOpts),
      ]);

      // Starting spots: kept positions scaled to the new box, else a jittered grid in shuffled order.
      const n = sizes.length;
      const avgW = sizes.reduce((s, z) => s + z.w, 0) / Math.max(1, n);
      const cols = Math.max(1, Math.min(n, Math.floor(W / (avgW * 1.15))));
      const rows = Math.ceil(n / cols);
      const order = sizes.map((_, i) => i).sort((a, b) => ((a * 7919) % 13) - ((b * 7919) % 13));

      bodiesRef.current = sizes.map((s, i) => {
        let x: number;
        let y: number;
        if (prev[i] && prevW && prevH) {
          x = (prev[i].x / prevW) * W;
          y = (prev[i].y / prevH) * H;
        } else {
          const slot = order.indexOf(i);
          const c = slot % cols;
          const r = Math.floor(slot / cols);
          x = ((c + 0.5) / cols) * W + (Math.random() - 0.5) * 20;
          y = ((r + 0.5) / rows) * H + (Math.random() - 0.5) * 16;
        }
        x = Math.min(W - s.w / 2 - 2, Math.max(s.w / 2 + 2, x));
        y = Math.min(H - s.h / 2 - 2, Math.max(s.h / 2 + 2, y));
        const body = Bodies.rectangle(x, y, s.w, s.h, {
          chamfer: { radius: 3 },
          frictionAir: AIR,
          friction: 0.02,
          restitution: 0.25,
          inertia: Infinity, // never rotate: text stays level and crisp
          slop: 0.02,
        });
        if (pinnedRef.current === i) Body.setStatic(body, true);
        return body;
      });
      Composite.add(engine.world, bodiesRef.current);
      sync();
      setReady(true);
    };

    const sync = () => {
      const bodies = bodiesRef.current;
      for (let i = 0; i < bodies.length; i++) {
        const el = pillRefs.current[i];
        const s = sizes[i];
        if (!el || !s) continue;
        const { x, y } = bodies[i].position;
        el.style.transform = `translate3d(${(x - s.w / 2).toFixed(1)}px, ${(y - s.h / 2).toFixed(1)}px, 0)`;
      }
      VORTICES.forEach((v, i) => {
        const el = ringRefs.current[i];
        if (!el) return;
        const c = vortexCentre(v, simTime, W, H);
        el.style.transform = `translate3d(${c.x.toFixed(1)}px, ${c.y.toFixed(1)}px, 0) rotate(${((simTime * 0.006 * v.spin) % 360).toFixed(1)}deg)`;
      });
    };

    const applyForces = () => {
      const bodies = bodiesRef.current;
      const sigma = 0.32 * Math.max(W, H);
      const twoSigma2 = 2 * sigma * sigma;
      const centres = VORTICES.map((v) => vortexCentre(v, simTime, W, H));
      const S = layout.wind;
      const gustR = 150;

      for (let i = 0; i < bodies.length; i++) {
        const b = bodies[i];
        if (b.isStatic) continue;
        const { x, y } = b.position;

        // Swirl: velocity of a Gaussian vortex is perpendicular to the radius, strongest at r = sigma.
        let vx = 0;
        let vy = 0;
        for (let k = 0; k < centres.length; k++) {
          const dx = x - centres[k].x;
          const dy = y - centres[k].y;
          const g = (S * VORTICES[k].spin * Math.exp(-(dx * dx + dy * dy) / twoSigma2)) / sigma;
          vx += -dy * g * 1.2;
          vy += dx * g * 1.2;
        }
        // A little per-pill wander so no two pills ride the same streamline.
        const nz = noise[i];
        vx += 0.22 * S * Math.sin(simTime * nz.f + nz.p);
        vy += 0.22 * S * Math.cos(simTime * nz.f * 1.3 + nz.p);
        // Gentle pull towards the middle: orbiting is centrifugal, this keeps the cloud a cloud.
        vx += CENTRE_PULL * S * ((W / 2 - x) / (W / 2));
        vy += CENTRE_PULL * S * ((H / 2 - y) / (H / 2));
        // Personal space: pills ease apart before they touch, so the cloud stays evenly spread.
        const s = sizes[i];
        for (let j = 0; j < bodies.length; j++) {
          if (j === i) continue;
          const o = bodies[j].position;
          const dx = x - o.x;
          const dy = y - o.y;
          const nx = dx / ((s.w + sizes[j].w) / 2 + 10);
          const ny = dy / ((s.h + sizes[j].h) / 2 + 22);
          const q = Math.hypot(nx, ny);
          if (q < SPACE && q > 0.0001) {
            const push = (SPACE_PUSH * S * (SPACE - q)) / SPACE;
            const d = Math.hypot(dx, dy) || 1;
            vx += (dx / d) * push;
            vy += (dy / d) * push;
          }
        }
        // Soft cushion near the walls, so nothing settles into a corner.
        const left = x - s.w / 2;
        const right = W - (x + s.w / 2);
        const top = y - s.h / 2;
        const bottom = H - (y + s.h / 2);
        if (left < EDGE) vx += (S * 1.1 * (EDGE - left)) / EDGE;
        if (right < EDGE) vx -= (S * 1.1 * (EDGE - right)) / EDGE;
        if (top < EDGE) vy += (S * 1.1 * (EDGE - top)) / EDGE;
        if (bottom < EDGE) vy -= (S * 1.1 * (EDGE - bottom)) / EDGE;

        const k = (WIND_GAIN * b.mass) / (STEP * STEP);
        let fx = (vx - b.velocity.x) * k;
        let fy = (vy - b.velocity.y) * k;

        // Gust: radial push away from the cursor, falling off with distance.
        if (gust.energy > 0.01) {
          const dx = x - gust.x;
          const dy = y - gust.y;
          const d = Math.hypot(dx, dy);
          if (d < gustR && d > 0.001) {
            const fall = (1 - d / gustR) ** 2;
            const push = (gust.energy * 0.45 * fall * b.mass) / (STEP * STEP);
            fx += (dx / d) * push;
            fy += (dy / d) * push;
          }
        }
        Body.applyForce(b, b.position, { x: fx, y: fy });
      }
      gust.energy *= 0.9;
    };

    const settle = () => {
      const bodies = bodiesRef.current;
      for (let i = 0; i < bodies.length; i++) {
        const b = bodies[i];
        if (b.isStatic) continue;
        const sp = Math.hypot(b.velocity.x, b.velocity.y);
        if (sp > MAX_SPEED) Body.setVelocity(b, { x: (b.velocity.x / sp) * MAX_SPEED, y: (b.velocity.y / sp) * MAX_SPEED });
        // Belt and braces: never let a pill leave the box.
        const s = sizes[i];
        const cx = Math.min(W - s.w / 2, Math.max(s.w / 2, b.position.x));
        const cy = Math.min(H - s.h / 2, Math.max(s.h / 2, b.position.y));
        if (cx !== b.position.x || cy !== b.position.y) Body.setPosition(b, { x: cx, y: cy });
      }
    };

    /* ---------- loop: fixed-step physics, runs only while visible ---------- */
    let raf = 0;
    let running = false;
    let last = 0;
    let acc = 0;
    let inView = false;

    const tick = (now: number) => {
      acc += Math.min(now - last, 100);
      last = now;
      let steps = 0;
      while (acc >= STEP && steps < 3) {
        simTime += STEP;
        applyForces();
        Engine.update(engine, STEP);
        settle();
        acc -= STEP;
        steps++;
      }
      if (steps === 3) acc = 0;
      sync();
      raf = requestAnimationFrame(tick);
    };
    const start = () => {
      if (running) return;
      running = true;
      last = performance.now();
      acc = 0;
      raf = requestAnimationFrame(tick);
    };
    const stop = () => {
      running = false;
      cancelAnimationFrame(raf);
    };
    const update = () => (inView && !document.hidden ? start() : stop());

    build();
    // Webfonts change pill widths: rebuild once they are in.
    document.fonts?.ready.then(() => build());

    const io = new IntersectionObserver(
      ([entry]) => {
        inView = entry.isIntersecting;
        update();
      },
      { rootMargin: '80px 0px' }
    );
    io.observe(box);
    document.addEventListener('visibilitychange', update);

    let lastWidth = box.clientWidth;
    const ro = new ResizeObserver(() => {
      const w = box.clientWidth;
      if (Math.abs(w - lastWidth) < 1) return;
      lastWidth = w;
      build();
    });
    ro.observe(box);

    const onMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch' || !layout.gust) return;
      const rect = box.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const now = performance.now();
      const dt = Math.max(1, now - gust.lastT);
      const speed = gust.lastT ? Math.hypot(x - gust.lastX, y - gust.lastY) / dt : 0; // px per ms
      gust.energy = Math.min(1, gust.energy + speed * 0.35);
      gust.x = x;
      gust.y = y;
      gust.lastX = x;
      gust.lastY = y;
      gust.lastT = now;
    };
    const onLeave = () => {
      gust.lastT = 0;
      gust.x = gust.y = -9999;
    };
    box.addEventListener('pointermove', onMove, { passive: true });
    box.addEventListener('pointerleave', onLeave);

    return () => {
      stop();
      io.disconnect();
      ro.disconnect();
      document.removeEventListener('visibilitychange', update);
      box.removeEventListener('pointermove', onMove);
      box.removeEventListener('pointerleave', onLeave);
      Composite.clear(engine.world, false);
      Engine.clear(engine);
      bodiesRef.current = [];
    };
  }, []);

  const active = pinned !== null ? stormItems[pinned] : null;

  return (
    <div>
      <div
        ref={boxRef}
        className="relative min-h-[440px] sm:min-h-[380px] overflow-hidden rounded-sm border border-rule bg-[radial-gradient(circle,color-mix(in_srgb,var(--rule)_80%,transparent)_1px,transparent_1.2px)] [background-size:16px_16px]">
        {/* Faint isobar rings mark where each vortex currently sits. */}
        {VORTICES.map((v, i) => (
          <div
            key={i}
            ref={(el) => {
              ringRefs.current[i] = el;
            }}
            aria-hidden="true"
            className="pointer-events-none absolute left-0 top-0 h-0 w-0">
            {[56, 112, 176].map((r, j) => (
              <span
                key={r}
                className="absolute rounded-full border border-dashed border-rule"
                style={{ width: r * 2, height: r * 2, left: -r, top: -r, opacity: 0.75 - j * 0.2 }}
              />
            ))}
          </div>
        ))}

        {skillGroups.map((group) => (
          <ul
            key={group.id}
            aria-label={group.title}
            className={`pointer-events-none absolute inset-0 transition-opacity duration-700 ${ready ? 'opacity-100' : 'opacity-0'}`}>
            {stormItems.map((item, i) =>
              item.groupId !== group.id ? null : (
                <li
                  key={item.skill.id}
                  ref={(el) => {
                    pillRefs.current[i] = el;
                  }}
                  className="pointer-events-auto absolute left-0 top-0 will-change-transform"
                  style={{ zIndex: pinned === i ? 2 : 1 }}>
                  <button
                    type="button"
                    data-skill-pill=""
                    aria-pressed={pinned === i}
                    aria-controls="skill-storm-detail"
                    onClick={() => setPin(pinned === i ? null : i)}
                    className={`${pillClass(item.tone, pinned === i)} cursor-pointer touch-manipulation hover:bg-[color-mix(in_srgb,var(--accent)_6%,var(--field))]`}>
                    <PillInner icon={item.skill.icon} name={item.skill.name} />
                  </button>
                </li>
              )
            )}
          </ul>
        ))}
      </div>

      <div id="skill-storm-detail" data-skill-panel="" aria-live="polite" className="relative min-h-[112px] pt-4">
        <AnimatePresence mode="wait" initial={false}>
          {active ? (
            <motion.div
              key={active.skill.id}
              initial={{ opacity: 0, y: 8, filter: 'blur(3px)' }}
              animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
              exit={{ opacity: 0, y: -6, filter: 'blur(3px)' }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              className="rounded-sm border border-accent/60 border-l-2 border-l-accent bg-[color-mix(in_srgb,var(--accent)_4%,var(--field))] px-4 py-3">
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <p className="font-semibold text-ink">{active.skill.name}</p>
                <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted">{active.groupTitle}</p>
              </div>
              <p className="mt-1 text-sm text-muted">{active.skill.description}</p>
              {active.skill.projects.length > 0 && (
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted">Used in</span>
                  {active.skill.projects.map((p) => (
                    <span
                      key={p}
                      className="rounded-sm border border-rule bg-field px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.12em] text-ink">
                      {p}
                    </span>
                  ))}
                </div>
              )}
            </motion.div>
          ) : (
            <motion.p
              key="hint"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted">
              {canHover ? 'Move the cursor to stir the cloud. Click a skill to pin it.' : 'Tap a skill to pin it.'}
            </motion.p>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
