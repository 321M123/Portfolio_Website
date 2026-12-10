'use client';

import { useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState, type RefObject } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import {
  ContactShadows,
  Environment,
  Lightformer,
  PerformanceMonitor,
} from '@react-three/drei';
import { RoundedBoxGeometry } from 'three-stdlib';
import gsap from 'gsap';
import { CubePuzzle, KEY_MOVES, type Axis, type Dir, type Layer, type Move, type PieceState } from '@/lib/cubePuzzle';
import { decalCanvas } from './cubeDecals';
import { LOOK } from './cubeLooks';
import { POOL_COLORS, type CubeController, type CubeSkill, type FallbackReason } from './cubeTypes';

/* ------------------------------------------------------------------ constants */

const PIECE = 0.94; // piece edge
const SPACING = 1.04; // centre-to-centre (gap = 0.1)
const HALF = PIECE / 2;
const QUARTER = Math.PI / 2;
const AXES = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1)];

const VIEW = { azimuth: 0.62, elevation: 0.38 };
const FLOOR_Y = -1.95;


const IDLE_FLOAT_MS = 3500;
/** Median frame time (back-to-back frames, on screen) above which quality steps down: ~12 fps. */
const SLOW_FRAME_MS = 80;
const IDLE_AUTOTURN_MS = 12000;
const AUTOTURN_EVERY_MS = 6000;


/* ------------------------------------------------------------------ helpers */

const tmpM4 = new THREE.Matrix4();
function quatFromRot(rot: PieceState['rot'], out: THREE.Quaternion) {
  tmpM4.set(rot[0], rot[1], rot[2], 0, rot[3], rot[4], rot[5], 0, rot[6], rot[7], rot[8], 0, 0, 0, 0, 1);
  return out.setFromRotationMatrix(tmpM4);
}

/** The six faces of a piece (piece-local): every face carries the skill's decal. */
const FACES: { position: [number, number, number]; rotation: [number, number, number] }[] = (() => {
  const o = HALF + 0.004;
  return [
    { position: [0, 0, o], rotation: [0, 0, 0] },
    { position: [0, 0, -o], rotation: [0, Math.PI, 0] },
    { position: [o, 0, 0], rotation: [0, Math.PI / 2, 0] },
    { position: [-o, 0, 0], rotation: [0, -Math.PI / 2, 0] },
    { position: [0, o, 0], rotation: [-Math.PI / 2, 0, 0] },
    { position: [0, -o, 0], rotation: [Math.PI / 2, 0, 0] },
  ];
})();
const DECAL_SIZE = 0.8;

function makePoolTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.45, 'rgba(255,255,255,0.45)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/* ------------------------------------------------------------------ scene */

type SceneProps = {
  skills: CubeSkill[];
  active: boolean;
  allowFallback: boolean;
  coarse: boolean;
  controllerRef: RefObject<CubeController | null>;
  onFocus: (index: number | null, source: 'hover' | 'tap') => void;
  onContextLost: () => void;
  onContextRestored: () => void;
  onHistory: (moves: number, solved: boolean) => void;
  puzzle: CubePuzzle;
  onWarm: () => void;
  /** Called when the cube renders below ~12 fps on screen; the wrapper steps quality down or falls back. */
  onSlow: (medianMs: number) => void;
  /** prefers-reduced-motion: no idle float or auto-turns, quicker turns. */
  reducedMotion: boolean;
};

type DragState =
  | { kind: 'orbit'; x: number; y: number; pointerId: number }
  | { kind: 'hold'; pointerId: number }
  | {
      kind: 'piece';
      pointerId: number;
      index: number;
      x: number;
      y: number;
      normal: THREE.Vector3; // cube-local, axis aligned
      point: THREE.Vector3; // cube-local hit point
      twist: null | {
        axis: Axis;
        layer: Layer;
        axisSign: number;
        screenDir: THREE.Vector2; // unit screen direction of +u
        pxPerUnit: number;
        angle: number;
        members: number[];
      };
    };

function Scene({
  skills,
  active,
  allowFallback,
  coarse,
  controllerRef,
  onFocus,
  onContextLost,
  onContextRestored,
  onHistory,
  puzzle,
  onWarm,
  onSlow,
  reducedMotion,
}: SceneProps) {
  const { gl, camera, size, invalidate } = useThree();

  const rootRef = useRef<THREE.Group>(null);
  const pieceRefs = useRef<(THREE.Group | null)[]>([]);
  const meshRefs = useRef<(THREE.Mesh | null)[]>([]);
  const matRefs = useRef<(THREE.MeshPhysicalMaterial | null)[]>([]);

  const geometry = useMemo(() => new RoundedBoxGeometry(PIECE, PIECE, PIECE, 4, LOOK.radius), []);
  useEffect(() => () => geometry.dispose(), [geometry]);

  // Each piece is a solid, satin piece in its logo's brand colour.
  const white = useMemo(() => new THREE.Color('#ffffff'), []);
  const baseColors = useMemo(() => skills.map((sk) => new THREE.Color(sk.color)), [skills]);

  /* ---- face decals: logo + name, one texture per skill on all six faces */
  const planeGeo = useMemo(() => new THREE.PlaneGeometry(DECAL_SIZE, DECAL_SIZE), []);
  const decalMats = useMemo(
    () =>
      skills.map(
        () =>
          new THREE.MeshBasicMaterial({
            transparent: true,
            depthWrite: false,
            toneMapped: false,
            opacity: 0, // shown once the texture is drawn
          })
      ),
    [skills]
  );
  useEffect(() => {
    let alive = true;
    const textures: THREE.Texture[] = [];
    const aniso = Math.min(8, gl.capabilities.getMaxAnisotropy());
    skills.forEach((sk, i) => {
      decalCanvas(sk)
        .then((canvas) => {
          if (!alive) return;
          const tex = new THREE.CanvasTexture(canvas);
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.anisotropy = aniso;
          textures.push(tex);
          decalMats[i].map = tex;
          decalMats[i].opacity = 1;
          decalMats[i].needsUpdate = true;
          invalidate();
        })
        .catch((err) => console.warn('[skills-cube]', err));
    });
    return () => {
      alive = false;
      textures.forEach((t) => t.dispose());
    };
  }, [skills, decalMats, gl, invalidate]);
  useEffect(
    () => () => {
      planeGeo.dispose();
      decalMats.forEach((m) => m.dispose());
    },
    [planeGeo, decalMats]
  );
  const poolTexture = useMemo(() => (typeof document === 'undefined' ? null : makePoolTexture()), []);
  useEffect(
    () => () => {
      poolTexture?.dispose();
    },
    [poolTexture]
  );

  /* ---- camera orbit */
  const view = useRef({ ...VIEW });
  const placeCamera = useCallback(() => {
    const aspect = size.width / Math.max(1, size.height);
    // Desktop gets its extra size from the taller stage; portrait screens (where width sets
    // the cube's size) move the camera closer instead.
    const base = 12.2 - 2.05 * THREE.MathUtils.clamp((1.1 - aspect) / 0.3, 0, 1);
    const dist = base / Math.min(1, Math.pow(aspect, 0.85));
    const { azimuth, elevation } = view.current;
    camera.position.set(
      dist * Math.cos(elevation) * Math.sin(azimuth),
      dist * Math.sin(elevation),
      dist * Math.cos(elevation) * Math.cos(azimuth)
    );
    camera.lookAt(0, -0.15, 0);
    camera.updateMatrixWorld();
  }, [camera, size.width, size.height]);
  useEffect(() => {
    placeCamera();
    invalidate();
  }, [placeCamera, invalidate]);

  /* ---- applying state to the scene graph */
  const tmpQ = useMemo(() => new THREE.Quaternion(), []);
  const tmpQ2 = useMemo(() => new THREE.Quaternion(), []);
  const tmpV = useMemo(() => new THREE.Vector3(), []);

  const placePiece = useCallback(
    (p: PieceState, layerQ?: THREE.Quaternion) => {
      const g = pieceRefs.current[p.id];
      if (!g) return;
      tmpV.set(p.pos[0] * SPACING, p.pos[1] * SPACING, p.pos[2] * SPACING);
      quatFromRot(p.rot, tmpQ2);
      if (layerQ) {
        tmpV.applyQuaternion(layerQ);
        tmpQ2.premultiply(layerQ);
      }
      g.position.copy(tmpV);
      g.quaternion.copy(tmpQ2);
    },
    [tmpQ2, tmpV]
  );

  const applyAll = useCallback(() => {
    for (const p of puzzle.pieces) placePiece(p);
    invalidate();
  }, [puzzle, placePiece, invalidate]);

  /** Virtual pivot: rotates the members of one layer by `angle` about the positive axis. */
  const setLayerAngle = useCallback(
    (members: number[], axis: Axis, angle: number) => {
      tmpQ.setFromAxisAngle(AXES[axis], angle);
      for (const id of members) placePiece(puzzle.pieces[id], tmpQ);
      invalidate();
    },
    [puzzle, placePiece, tmpQ, invalidate]
  );

  useEffect(() => {
    applyAll();
    onHistory(puzzle.history.length, puzzle.isSolved());
  }, [applyAll, onHistory, puzzle]);

  /* ---- move queue
   * One serial queue. `busy` is true while exactly one layer is off-grid: a queued turn
   * (turnTween) or a drag-twist and its release. Nothing else may start a pivot. */
  const busy = useRef(false);
  const queue = useRef<{ move: Move; duration: number; ease: string }[]>([]);
  const animating = useRef(false);
  const turnTween = useRef<gsap.core.Tween | null>(null);
  const tweens = useRef(new Set<gsap.core.Tween>());
  const disposed = useRef(false);
  const own = useCallback((t: gsap.core.Tween) => {
    tweens.current.add(t);
    t.eventCallback('onInterrupt', () => void tweens.current.delete(t));
    return t;
  }, []);
  useEffect(() => {
    disposed.current = false;
    const set = tweens.current;
    return () => {
      // Unmount (StrictMode, Fast Refresh, navigation, canvas remount): stop everything that
      // could write to a stale scene or puzzle. Uncommitted turns are simply dropped.
      disposed.current = true;
      set.forEach((t) => t.kill());
      set.clear();
      queue.current = [];
      busy.current = false;
      animating.current = false;
      turnTween.current = null;
    };
  }, []);

  const commit = useCallback(
    (move: Move, quarters = 1) => {
      for (let i = 0; i < quarters; i++) puzzle.apply(move);
      applyAll();
      onHistory(puzzle.history.length, puzzle.isSolved());
    },
    [puzzle, applyAll, onHistory]
  );

  const runQueue = useCallback(() => {
    if (busy.current || disposed.current) return;
    const next = queue.current.shift();
    if (!next) return;
    busy.current = true;
    animating.current = true;
    const { move, ease } = next;
    // A backlog (key mashing, long sorts) plays faster instead of lagging seconds behind.
    const duration = (next.duration / (1 + Math.min(queue.current.length, 8) * 0.25)) * (reducedMotion ? 0.4 : 1);
    const members = puzzle.layerPieces(move.axis, move.layer).map((p) => p.id);
    const tween = { a: 0 };
    const t = own(
      gsap.to(tween, {
        a: move.dir * QUARTER,
        duration,
        ease,
        onUpdate: () => setLayerAngle(members, move.axis, tween.a),
        onComplete: () => {
          tweens.current.delete(t);
          turnTween.current = null;
          commit(move);
          busy.current = false;
          animating.current = false;
          runQueue();
        },
      })
    );
    turnTween.current = t;
  }, [puzzle, setLayerAngle, commit, own, reducedMotion]);

  const enqueue = useCallback(
    (moves: Move[], duration: number, ease = 'power2.inOut') => {
      for (const move of moves) queue.current.push({ move, duration, ease });
      runQueue();
    },
    [runQueue]
  );

  /* ---- idle life */
  const lastInteraction = useRef(performance.now());
  const autoStack = useRef<Move[]>([]);
  const lastAuto = useRef(0);
  const interacted = useRef(false);
  /** Hover only pauses idle life; a real interaction (`engaged`) ends auto-turns for good. */
  const touch = useCallback((engaged = false) => {
    lastInteraction.current = performance.now();
    if (engaged) {
      interacted.current = true;
      autoStack.current = [];
    }
  }, []);

  /* ---- view tweens */
  const tweenView = useCallback(
    (to: { azimuth: number; elevation: number }, duration = 0.8) => {
      gsap.killTweensOf(view.current);
      own(
        gsap.to(view.current, {
          ...to,
          duration,
          ease: 'power3.inOut',
          onUpdate: () => {
            placeCamera();
            invalidate();
          },
        })
      );
    },
    [placeCamera, invalidate, own]
  );

  /* ---- sort replay: waits only for a drag-twist to be released */
  const sortPending = useRef(false);
  const flushSort = useCallback(() => {
    if (!sortPending.current || busy.current || disposed.current) return;
    sortPending.current = false;
    if (puzzle.isSolved()) {
      // Already sorted (e.g. r r r r): just forget the history.
      puzzle.history = [];
      onHistory(0, true);
      return;
    }
    const moves = [...puzzle.history].reverse().map((m) => ({ ...m, dir: (m.dir === 1 ? -1 : 1) as Dir }));
    // Keep the whole replay around three seconds.
    const d = Math.max(0.07, Math.min(0.28, 3 / Math.max(1, moves.length)));
    // Ahead of anything queued after Sort was pressed (e.g. Scramble during a drag release).
    queue.current.unshift(...moves.map((move) => ({ move, duration: d, ease: 'power1.inOut' })));
    runQueue();
  }, [puzzle, onHistory, runQueue]);

  /* ---- controller exposed to the DOM UI */
  useImperativeHandle(
    controllerRef,
    () => ({
      scramble: () => {
        touch(true);
        const last = puzzle.history[puzzle.history.length - 1];
        enqueue(CubePuzzle.randomMoves(16, Math.random, last), 0.16, 'power1.inOut');
      },
      sort: () => {
        touch(true);
        // Drop pending turns and snap the running one to its end, so history is final.
        queue.current = [];
        sortPending.current = true;
        if (turnTween.current) turnTween.current.progress(1);
        flushSort();
      },
      resetView: () => {
        touch();
        tweenView(VIEW, reducedMotion ? 0.25 : 0.8);
      },
      rotateView: () => {
        touch();
        tweenView({ azimuth: view.current.azimuth + QUARTER, elevation: view.current.elevation }, reducedMotion ? 0.25 : 0.7);
      },
      move: (move: Move) => {
        touch(true);
        enqueue([move], 0.3);
      },
    }),
    [puzzle, enqueue, tweenView, touch, flushSort, reducedMotion]
  );

  /* ---- debug probe for the stress tests (?cube=force or ?cube=debug only) */
  useEffect(() => {
    if (!/[?&]cube=(force|debug)/.test(window.location.search)) return;
    const w = window as unknown as { __skillsCube?: unknown };
    w.__skillsCube = {
      snapshot: () => ({
        busy: busy.current,
        queue: queue.current.length,
        dragging: !!drag.current,
        history: puzzle.history.length,
        solved: puzzle.isSolved(),
        interacted: interacted.current,
        pieces: puzzle.pieces.map((p) => {
          const g = pieceRefs.current[p.id];
          return {
            id: p.id,
            pos: [...p.pos],
            rot: [...p.rot],
            meshPos: g ? g.position.toArray().map((v) => v / SPACING) : null,
            meshQuat: g ? g.quaternion.toArray() : null,
            expectQuat: quatFromRot(p.rot, new THREE.Quaternion()).toArray(),
          };
        }),
      }),
    };
    return () => {
      delete w.__skillsCube;
    };
  });

  /* ---- picking */
  const raycaster = useMemo(() => new THREE.Raycaster(), []);
  const ndc = useMemo(() => new THREE.Vector2(), []);
  const pick = useCallback(
    (clientX: number, clientY: number) => {
      const rect = gl.domElement.getBoundingClientRect();
      ndc.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
      raycaster.setFromCamera(ndc, camera);
      const meshes = meshRefs.current.filter(Boolean) as THREE.Mesh[];
      const hit = raycaster.intersectObjects(meshes, false)[0];
      if (!hit || !hit.face) return null;
      return { index: hit.object.userData.index as number, hit };
    },
    [gl, camera, raycaster, ndc]
  );

  /** Every piece under the pointer, front to back (to look through the glass). */
  const pickAll = useCallback(
    (clientX: number, clientY: number) => {
      const rect = gl.domElement.getBoundingClientRect();
      ndc.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
      raycaster.setFromCamera(ndc, camera);
      const meshes = meshRefs.current.filter(Boolean) as THREE.Mesh[];
      const out: number[] = [];
      for (const h of raycaster.intersectObjects(meshes, false)) {
        const i = h.object.userData.index as number;
        if (!out.includes(i)) out.push(i);
      }
      return out;
    },
    [gl, camera, raycaster, ndc]
  );

  const toScreen = useCallback(
    (local: THREE.Vector3) => {
      const v = local.clone();
      rootRef.current!.localToWorld(v);
      v.project(camera);
      return new THREE.Vector2(((v.x + 1) / 2) * size.width, ((1 - v.y) / 2) * size.height);
    },
    [camera, size.width, size.height]
  );

  /* ---- hover / focus visuals */
  const hovered = useRef<number | null>(null);
  const emphasis = useRef<number[]>(new Array(27).fill(0)); // -1 dim .. 1 bright

  const setHovered = useCallback(
    (index: number | null, source: 'hover' | 'tap') => {
      if (hovered.current === index) return;
      hovered.current = index;
      onFocus(index, source);
      invalidate();
    },
    [onFocus, invalidate]
  );

  /* ---- pointer handling (native, so touch scrolling can be decided per gesture) */
  const drag = useRef<DragState | null>(null);
  const hoverRaf = useRef(0);
  const deeper = useRef<{ x: number; y: number; stack: number[]; depth: number; timer: ReturnType<typeof setTimeout> | null }>({
    x: 0,
    y: 0,
    stack: [],
    depth: 0,
    timer: null,
  });

  useEffect(() => {
    const el = gl.domElement;
    el.style.touchAction = 'pan-y pinch-zoom';
    const dpState = deeper.current;

    const onDown = (e: PointerEvent) => {
      if (e.button !== 0 || drag.current) return; // ignore a second finger mid-gesture
      const picked = pick(e.clientX, e.clientY);
      touch(true);
      if (picked && !busy.current && queue.current.length === 0) {
        const root = rootRef.current!;
        const inv = root.matrixWorld.clone().invert();
        const point = picked.hit.point.clone().applyMatrix4(inv);
        const n = picked.hit.face!.normal.clone().transformDirection(picked.hit.object.matrixWorld);
        n.transformDirection(inv);
        const ax = Math.abs(n.x) > Math.abs(n.y) ? (Math.abs(n.x) > Math.abs(n.z) ? 0 : 2) : Math.abs(n.y) > Math.abs(n.z) ? 1 : 2;
        const normal = new THREE.Vector3();
        normal.setComponent(ax, Math.sign(n.getComponent(ax)) || 1);
        drag.current = { kind: 'piece', pointerId: e.pointerId, index: picked.index, x: e.clientX, y: e.clientY, normal, point, twist: null };
        el.setPointerCapture(e.pointerId);
      } else if (picked) {
        // A turn is still animating: hold the gesture so a touch on a piece never scrolls.
        drag.current = { kind: 'hold', pointerId: e.pointerId };
        el.setPointerCapture(e.pointerId);
      } else if (e.pointerType !== 'touch') {
        drag.current = { kind: 'orbit', pointerId: e.pointerId, x: e.clientX, y: e.clientY };
        el.setPointerCapture(e.pointerId);
        el.style.cursor = 'grabbing';
      } else {
        drag.current = null;
      }
    };

    const onTouchStart = (e: TouchEvent) => {
      // pointerdown already ran: a touch that starts on a piece twists instead of scrolling.
      if (drag.current && drag.current.kind !== 'orbit') e.preventDefault();
    };
    const onTouchMove = (e: TouchEvent) => {
      if (drag.current && drag.current.kind !== 'orbit') e.preventDefault();
    };

    const onMove = (e: PointerEvent) => {
      const d = drag.current;
      if (!d || d.pointerId !== e.pointerId) {
        if (e.pointerType === 'mouse' && !drag.current) {
          cancelAnimationFrame(hoverRaf.current);
          const { clientX, clientY } = e;
          touch();
          hoverRaf.current = requestAnimationFrame(() => {
            const stack = pickAll(clientX, clientY);
            el.style.cursor = stack.length ? 'pointer' : 'grab';
            const dp = deeper.current;
            if (dp.timer) clearTimeout(dp.timer);
            if (dp.stack[0] !== stack[0] || Math.hypot(clientX - dp.x, clientY - dp.y) > 6) {
              Object.assign(dp, { x: clientX, y: clientY, stack, depth: 0 });
              setHovered(stack.length ? stack[0] : null, 'hover');
            }
            // Holding still looks one piece deeper into the glass, down to the back.
            const step = () => {
              if (dp.depth >= dp.stack.length - 1 || drag.current) return;
              dp.depth += 1;
              setHovered(dp.stack[dp.depth], 'hover');
              dp.timer = setTimeout(step, 1100);
            };
            if (stack.length > 1) dp.timer = setTimeout(step, 1100);
          });
        }
        return;
      }
      touch();
      if (d.kind === 'hold') return;
      if (d.kind === 'orbit') {
        const dx = e.clientX - d.x;
        const dy = e.clientY - d.y;
        d.x = e.clientX;
        d.y = e.clientY;
        view.current.azimuth -= dx * 0.008;
        view.current.elevation = THREE.MathUtils.clamp(view.current.elevation + dy * 0.006, -0.35, 1.25);
        placeCamera();
        invalidate();
        return;
      }
      const dx = e.clientX - d.x;
      const dy = e.clientY - d.y;
      if (!d.twist) {
        if (Math.hypot(dx, dy) < 7) return;
        // The two directions you can slide across this face; pick the one closest to the drag.
        const drag2 = new THREE.Vector2(dx, dy).normalize();
        const start = toScreen(d.point);
        let best: { u: THREE.Vector3; dot: number; dir: THREE.Vector2; len: number } | null = null;
        for (let k = 0; k < 3; k++) {
          if (d.normal.getComponent(k) !== 0) continue;
          const u = new THREE.Vector3();
          u.setComponent(k, 1);
          const s = toScreen(d.point.clone().add(u)).sub(start);
          const len = s.length();
          if (len < 1e-3) continue;
          const dir = s.clone().divideScalar(len);
          const dot = dir.dot(drag2);
          if (!best || Math.abs(dot) > Math.abs(best.dot)) best = { u, dot, dir, len };
        }
        if (!best) return;
        // Sliding along +u on a face with outward normal n turns about a = n x u.
        const a = d.normal.clone().cross(best.u);
        const axis = (Math.abs(a.x) > 0.5 ? 0 : Math.abs(a.y) > 0.5 ? 1 : 2) as Axis;
        const axisSign = Math.sign(a.getComponent(axis));
        const piece = puzzle.pieces[d.index];
        const layer = piece.pos[axis] as Layer;
        d.twist = {
          axis,
          layer,
          axisSign,
          screenDir: best.dir,
          pxPerUnit: best.len,
          angle: 0,
          members: puzzle.layerPieces(axis, layer).map((p) => p.id),
        };
        busy.current = true;
        animating.current = true;
        touch(true);
        setHovered(d.index, 'tap');
      }
      const t = d.twist;
      const along = dx * t.screenDir.x + dy * t.screenDir.y;
      // Arc length over the face radius (~1.5 units) gives the angle.
      t.angle = t.axisSign * (along / t.pxPerUnit / 1.45);
      setLayerAngle(t.members, t.axis, t.angle);
    };

    const onUp = (e: { pointerId: number; clientX: number; clientY: number }) => {
      const d = drag.current;
      if (!d || d.pointerId !== e.pointerId) return;
      drag.current = null;
      if (el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId);
      el.style.cursor = '';
      if (d.kind !== 'piece') return;
      if (!d.twist) {
        // A tap selects the piece (touch has no hover); tapping the same spot again looks deeper.
        const dp = deeper.current;
        const stack = pickAll(e.clientX, e.clientY);
        if (stack.length && dp.stack[0] === stack[0] && Math.hypot(e.clientX - dp.x, e.clientY - dp.y) < 24 && hovered.current !== null) {
          dp.depth = (dp.depth + 1) % stack.length;
        } else Object.assign(dp, { x: e.clientX, y: e.clientY, stack, depth: 0 });
        dp.stack = stack;
        setHovered(stack.length ? stack[dp.depth] : d.index, 'tap');
        return;
      }
      const t = d.twist;
      const angle = Number.isFinite(t.angle) ? t.angle : 0;
      const quarters = Math.max(-2, Math.min(2, Math.round(angle / QUARTER)));
      const tween = { a: angle };
      const rt = own(
        gsap.to(tween, {
          a: quarters * QUARTER,
          duration: 0.22 + 0.06 * Math.abs(quarters * QUARTER - angle),
          ease: 'power2.out',
          onUpdate: () => setLayerAngle(t.members, t.axis, tween.a),
          onComplete: () => {
            tweens.current.delete(rt);
            turnTween.current = null;
            if (quarters !== 0) {
              commit({ axis: t.axis, layer: t.layer, dir: (quarters > 0 ? 1 : -1) as Dir }, Math.abs(quarters));
            } else applyAll();
            busy.current = false;
            animating.current = false;
            flushSort();
            runQueue();
          },
        })
      );
      // Sort pressed during the release finishes this tween first.
      turnTween.current = rt;
    };

    // The gesture can end without a pointerup: capture lost, window blurred, tab hidden.
    const onLostCapture = (e: PointerEvent) => onUp(e);
    const endGesture = () => {
      const d = drag.current;
      if (d) onUp({ pointerId: d.pointerId, clientX: 'x' in d ? d.x : 0, clientY: 'y' in d ? d.y : 0 });
    };

    const onLeave = (e: PointerEvent) => {
      // Touch pointers "leave" on lift; keep the tapped piece selected.
      if (e.pointerType === 'mouse' && !drag.current) {
        cancelAnimationFrame(hoverRaf.current);
        if (deeper.current.timer) clearTimeout(deeper.current.timer);
        deeper.current.stack = [];
        setHovered(null, 'hover');
      }
    };

    el.addEventListener('pointerdown', onDown);
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerup', onUp);
    el.addEventListener('pointercancel', onUp);
    el.addEventListener('pointerleave', onLeave);
    el.addEventListener('lostpointercapture', onLostCapture);
    window.addEventListener('blur', endGesture);
    document.addEventListener('visibilitychange', endGesture);
    el.addEventListener('touchstart', onTouchStart, { passive: false });
    el.addEventListener('touchmove', onTouchMove, { passive: false });
    return () => {
      el.removeEventListener('pointerdown', onDown);
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerup', onUp);
      el.removeEventListener('pointercancel', onUp);
      el.removeEventListener('pointerleave', onLeave);
      el.removeEventListener('lostpointercapture', onLostCapture);
      window.removeEventListener('blur', endGesture);
      document.removeEventListener('visibilitychange', endGesture);
      el.removeEventListener('touchstart', onTouchStart);
      el.removeEventListener('touchmove', onTouchMove);
      cancelAnimationFrame(hoverRaf.current);
      if (dpState.timer) clearTimeout(dpState.timer);
    };
  }, [gl, pick, pickAll, toScreen, touch, placeCamera, invalidate, setHovered, setLayerAngle, puzzle, commit, applyAll, runQueue, flushSort, own]);

  /* ---- context loss: report it; the wrapper waits for a restore or remounts the canvas */
  useEffect(() => {
    const el = gl.domElement;
    const lost = (e: Event) => {
      e.preventDefault(); // allows the browser to restore the context
      onContextLost();
    };
    const restored = () => {
      onContextRestored();
      invalidate();
    };
    el.addEventListener('webglcontextlost', lost);
    el.addEventListener('webglcontextrestored', restored);
    return () => {
      el.removeEventListener('webglcontextlost', lost);
      el.removeEventListener('webglcontextrestored', restored);
    };
  }, [gl, onContextLost, onContextRestored, invalidate]);

  const warmedUp = useRef(false);

  /* ---- frame timing (fallback when the device cannot keep ~30 fps) */
  const mountedAt = useRef(performance.now());
  const frameTimes = useRef<number[]>([]);
  const lastFrameAt = useRef(0);
  const backToBack = useRef(false);
  const loggedTiming = useRef(false);
  const floatTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (floatTimer.current) clearTimeout(floatTimer.current);
    },
    []
  );

  /* ---- render loop: shared transmission buffer, then the main pass */
  useFrame((state, delta) => {
    const now = performance.now();
    const sinceMount = now - mountedAt.current;
    const idleFor = now - lastInteraction.current;
    const root = rootRef.current;
    if (!root) return;

    // Frame timing: only frames rendered back to back (a turn, a drag, the warm-up) while the
    // cube is on screen. Throttled frames (the 30 fps float, Low Power Mode's 30 Hz cap) stay
    // far below the threshold, so only a genuinely struggling device steps quality down.
    const interval = now - lastFrameAt.current;
    if (backToBack.current && active && sinceMount > 2500 && interval < 1000) frameTimes.current.push(interval);
    lastFrameAt.current = now;
    backToBack.current = false;
    if (frameTimes.current.length >= 45) {
      const sorted = [...frameTimes.current].sort((x, y) => x - y);
      const median = sorted[Math.floor(sorted.length / 2)];
      frameTimes.current = [];
      (window as unknown as { __cubeFrameMs?: number }).__cubeFrameMs = median;
      if (!loggedTiming.current) {
        loggedTiming.current = true;
        console.info(`[skills-cube] median frame ${median.toFixed(1)} ms`);
      }
      if (allowFallback && median > SLOW_FRAME_MS) onSlow(median);
    }

    // Idle float.
    const floating = !reducedMotion && idleFor > IDLE_FLOAT_MS;
    const t = state.clock.elapsedTime;
    const targetY = floating ? Math.sin(t * 0.7) * 0.06 : 0;
    const targetRot = floating ? Math.sin(t * 0.23) * 0.06 : 0;
    root.position.y += (targetY - root.position.y) * Math.min(1, delta * 3);
    root.rotation.y += (targetRot - root.rotation.y) * Math.min(1, delta * 3);
    const settling = Math.abs(root.position.y - targetY) > 1e-4 || Math.abs(root.rotation.y - targetRot) > 1e-4;

    // Occasional slow auto-turns, undone over time so the cube stays near sorted.
    if (
      idleFor > IDLE_AUTOTURN_MS &&
      !interacted.current &&
      !reducedMotion &&
      !busy.current &&
      !drag.current &&
      queue.current.length === 0 &&
      now - lastAuto.current > AUTOTURN_EVERY_MS
    ) {
      lastAuto.current = now;
      let move: Move;
      if (autoStack.current.length >= 2 || (autoStack.current.length > 0 && Math.random() < 0.5)) {
        const last = autoStack.current.pop()!;
        move = { ...last, dir: (last.dir === 1 ? -1 : 1) as Dir };
      } else {
        move = CubePuzzle.randomMoves(1, Math.random, autoStack.current[autoStack.current.length - 1])[0];
        autoStack.current.push(move);
      }
      queue.current.push({ move, duration: 1.4, ease: 'power2.inOut' });
      runQueue();
    }

    // Hover emphasis eases towards its target.
    let easing = false;
    for (let i = 0; i < 27; i++) {
      const target = hovered.current === null ? 0 : hovered.current === i ? 1 : -1;
      const cur = emphasis.current[i];
      const next = cur + (target - cur) * Math.min(1, delta * 10);
      emphasis.current[i] = Math.abs(next - target) < 0.002 ? target : next;
      if (emphasis.current[i] !== target) easing = true;
      const e = emphasis.current[i];
      const mat = matRefs.current[i];
      pieceRefs.current[i]?.scale.setScalar(1 + Math.max(0, e) * 0.04);
      if (mat) {
        // Hovered piece lifts towards white a touch; the others recede slightly.
        mat.color.copy(baseColors[i]);
        if (e > 0) mat.color.lerp(white, e * 0.12);
        else mat.color.multiplyScalar(1 + e * 0.22);
      }
      const dm = decalMats[i];
      if (dm.map) dm.opacity = e >= 0 ? 1 : 1 + e * 0.45;
    }

    const { gl: renderer, scene, camera: cam } = state;
    // Neutral tone mapping keeps brand colours true (R3F defaults to ACES, which muddies them).
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.render(scene, cam);

    // Keep frames coming only while something moves.
    const warmup = sinceMount < 5700;
    // Warm-up frames run even off-screen (pre-render: shaders, env map, decal uploads).
    if (!warmup && !warmedUp.current) {
      warmedUp.current = true;
      onWarm();
    }
    if (!active && !warmup) return;
    if (warmup || animating.current || drag.current || easing || settling) {
      backToBack.current = true;
      invalidate();
    } else if (floating) {
      // The float is slow; 30 fps is plenty.
      if (floatTimer.current) clearTimeout(floatTimer.current);
      floatTimer.current = setTimeout(() => invalidate(), 33);
    } else if (idleFor <= IDLE_FLOAT_MS) {
      if (floatTimer.current) clearTimeout(floatTimer.current);
      floatTimer.current = setTimeout(() => invalidate(), IDLE_FLOAT_MS - idleFor + 20);
    }
  }, 1);

  // Kick the loop when becoming active again.
  useEffect(() => {
    if (active) invalidate();
  }, [active, invalidate]);

  return (
    <>
      {/* Soft, even studio light: clean colour, gentle shading, one crisp highlight. */}
      <Environment resolution={256} frames={1}>
        <color attach="background" args={['#d9dce1']} />
        <Lightformer form="rect" intensity={1.6} color="#ffffff" position={[0, 6, 1]} rotation-x={Math.PI / 2} scale={[12, 8, 1]} />
        <Lightformer form="rect" intensity={0.9} color="#ffffff" position={[-6, 1, 3]} rotation-y={Math.PI / 2} scale={[8, 6, 1]} />
        <Lightformer form="rect" intensity={0.7} color="#ffffff" position={[6, 1, 3]} rotation-y={-Math.PI / 2} scale={[8, 6, 1]} />
        <Lightformer form="rect" intensity={2.5} color="#ffffff" position={[2.5, 3, 6]} scale={[0.5, 8, 1]} />
      </Environment>

      <group ref={rootRef}>
        {skills.map((s) => {
          return (
            <group key={s.index} ref={(g) => void (pieceRefs.current[s.index] = g)}>
              <mesh
                ref={(m) => {
                  meshRefs.current[s.index] = m;
                  if (m) m.userData.index = s.index;
                }}
                geometry={geometry}>
                <meshPhysicalMaterial
                  ref={(m) => void (matRefs.current[s.index] = m)}
                  color={baseColors[s.index]}
                  roughness={LOOK.roughness}
                  metalness={0}
                  clearcoat={LOOK.clearcoat}
                  clearcoatRoughness={LOOK.clearcoatRoughness}
                  envMapIntensity={LOOK.envMapIntensity}
                />
              </mesh>
              <group>
                {FACES.map((f, fi) => (
                  <mesh key={fi} geometry={planeGeo} material={decalMats[s.index]} position={f.position} rotation={f.rotation} />
                ))}
              </group>
            </group>
          );
        })}
      </group>

      {/* Soft tinted light pools: fake caustics cast by the tinted glass */}
      {poolTexture && (
        <group position={[0, FLOOR_Y + 0.002, 0]} rotation-x={-Math.PI / 2}>
          <mesh position={[1.25, -0.9, 0]} scale={[3.6, 2.3, 1]}>
            <planeGeometry />
            <meshBasicMaterial map={poolTexture} color={POOL_COLORS[0]} transparent opacity={0.14} depthWrite={false} toneMapped={false} />
          </mesh>
          <mesh position={[-1.1, 0.7, 0]} scale={[3.2, 2.1, 1]}>
            <planeGeometry />
            <meshBasicMaterial map={poolTexture} color={POOL_COLORS[1]} transparent opacity={0.13} depthWrite={false} toneMapped={false} />
          </mesh>
        </group>
      )}
      {/* The cube's footprint is always the same square, so the shadow is drawn once
          instead of every frame (its blur passes were the priciest part of a frame on phones). */}
      <ContactShadows
        frames={3}
        position={[0, FLOOR_Y, 0]}
        scale={9}
        resolution={coarse ? 256 : 512}
        blur={2.6}
        far={3.4}
        opacity={0.32}
        color="#1f2933"
      />
    </>
  );
}

/* ------------------------------------------------------------------ canvas wrapper */

export type SkillsCubeProps = {
  skills: CubeSkill[];
  controllerRef: RefObject<CubeController | null>;
  onFocus: (index: number | null, source: 'hover' | 'tap') => void;
  onFallback: (reason: FallbackReason) => void;
  onHistory: (moves: number, solved: boolean) => void;
  allowFallback: boolean;
  reducedMotion: boolean;
};

/** DPR steps tried before giving up on a slow device. */
const DPR_STEPS = [1.5, 1.25, 1, 0.75];

export default function SkillsCube({
  skills,
  controllerRef,
  onFocus,
  onFallback,
  onHistory,
  allowFallback,
  reducedMotion,
}: SkillsCubeProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [coarse] = useState(() => typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches);
  // Logical cube state outlives the canvas: a remount after a lost context keeps the cube as it was.
  const [puzzle] = useState(() => new CubePuzzle());
  // Phones draw at 1x: plenty sharp for flat-coloured pieces, and far cheaper.
  const maxDpr = coarse ? 1 : 1.5;
  const [dpr, setDpr] = useState(maxDpr);
  const [inView, setInView] = useState(true);
  const [tabVisible, setTabVisible] = useState(true);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { rootMargin: '80px' });
    io.observe(el);
    const vis = () => setTabVisible(document.visibilityState === 'visible');
    document.addEventListener('visibilitychange', vis);
    return () => {
      io.disconnect();
      document.removeEventListener('visibilitychange', vis);
    };
  }, []);

  const active = inView && tabVisible;

  // Too slow on screen: lower the resolution step by step; only fall back to the cards when
  // even 0.75x cannot reach ~12 fps.
  const dprRef = useRef(maxDpr);
  dprRef.current = dpr;
  const onSlow = useCallback(
    (median: number) => {
      const next = DPR_STEPS.find((d) => d < dprRef.current - 1e-3);
      if (next !== undefined) {
        console.info(`[skills-cube] ${median.toFixed(0)} ms per frame; drawing at ${next}x`);
        setDpr(next);
      } else onFallback('slow');
    },
    [onFallback]
  );
  // Each fresh canvas renders a few seconds of warm-up frames even off-screen.
  const [warming, setWarming] = useState(true);
  const onWarm = useCallback(() => setWarming(false), []);

  // A lost WebGL context (GPU reset, driver hiccup, or a renderer torn down underneath us)
  // is not fatal. GPU-side content such as the one-shot environment map does not survive a
  // loss, so instead of patching the old canvas we mount a fresh one, as soon as the browser
  // restores the context or after a short wait. Only fall back to the cards if it keeps happening.
  const [canvasKey, setCanvasKey] = useState(0);
  const remounts = useRef(0);
  const lostTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stableTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const remount = useCallback(() => {
    if (lostTimer.current) clearTimeout(lostTimer.current);
    lostTimer.current = null;
    // Mobile browsers drop WebGL while the page is in the background; rebuild once it is
    // visible again rather than creating a context the browser may refuse.
    if (document.visibilityState !== 'visible') {
      const onVisible = () => {
        if (document.visibilityState !== 'visible') return;
        document.removeEventListener('visibilitychange', onVisible);
        remount();
      };
      document.addEventListener('visibilitychange', onVisible);
      return;
    }
    if (remounts.current >= 3) return onFallback('context-lost');
    remounts.current += 1;
    console.info(`[skills-cube] WebGL context lost; mounting a fresh canvas (${remounts.current}/3)`);
    setWarming(true);
    setCanvasKey((k) => k + 1);
    // Switching apps a few times over a long visit should never use up the retries.
    if (stableTimer.current) clearTimeout(stableTimer.current);
    stableTimer.current = setTimeout(() => (remounts.current = 0), 30000);
  }, [onFallback]);
  const onContextLost = useCallback(() => {
    if (lostTimer.current) clearTimeout(lostTimer.current);
    lostTimer.current = setTimeout(remount, 1200);
  }, [remount]);
  const onContextRestored = useCallback(() => {
    if (lostTimer.current) remount();
  }, [remount]);
  useEffect(
    () => () => {
      if (lostTimer.current) clearTimeout(lostTimer.current);
      if (stableTimer.current) clearTimeout(stableTimer.current);
    },
    []
  );

  // Keyboard moves need the controller too; they arrive through `controllerRef`.
  useEffect(() => {
    const el = wrapRef.current?.parentElement;
    if (!el) return;
    const onKey = (e: KeyboardEvent) => {
      const m = KEY_MOVES[e.key.toLowerCase()];
      if (!m || e.metaKey || e.ctrlKey || e.altKey) return;
      e.preventDefault();
      controllerRef.current?.move(e.shiftKey ? { ...m, dir: (m.dir === 1 ? -1 : 1) as Dir } : m);
    };
    el.addEventListener('keydown', onKey);
    return () => el.removeEventListener('keydown', onKey);
  }, [controllerRef]);

  return (
    <div ref={wrapRef} className="absolute inset-0">
      <Canvas
        key={canvasKey}
        frameloop={active || warming ? 'demand' : 'never'}
        dpr={[1, dpr]}
        gl={{ alpha: true, antialias: true, powerPreference: 'high-performance' }}
        camera={{ fov: 30, near: 0.1, far: 60, position: [6, 4, 8] }}
        style={{ touchAction: 'pan-y pinch-zoom' }}
        aria-hidden="true">
        <PerformanceMonitor onDecline={() => setDpr((d) => Math.min(d, 1))}>
          <Scene
            skills={skills}
            active={active}
            allowFallback={allowFallback}
            coarse={coarse}
            controllerRef={controllerRef}
            onFocus={onFocus}
            onContextLost={onContextLost}
            onContextRestored={onContextRestored}
            onHistory={onHistory}
            puzzle={puzzle}
            onWarm={onWarm}
            onSlow={onSlow}
            reducedMotion={reducedMotion}
          />
        </PerformanceMonitor>
      </Canvas>
    </div>
  );
}
