'use client';

import { useCallback, useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import ForceGraph from 'r3f-forcegraph';
import SpriteText from 'three-spritetext';
import * as THREE from 'three';
import type { GraphLink, GraphNode } from './graphData';

export type GraphPalette = {
  groups: string[]; // one tint per skill group, cycled
  project: string;
  projectLabel: string;
};

export type GraphFonts = { sans: string; mono: string };

type Props = {
  nodes: GraphNode[];
  links: GraphLink[];
  activeId: string | null;
  running: boolean;
  palette: GraphPalette;
  fonts: GraphFonts;
  onHover: (id: string | null) => void;
  onSelect: (node: GraphNode, pointerType: string) => void;
  onClear: () => void;
};

// Opacity levels for the calm highlight fade.
const NODE_DIM = 0.14;
// Fallback label room (world units) before a node's label has been measured.
const LINK_BASE = 0.32;
const LINK_LIT = 0.95;
const LINK_DIM = 0.05;
const LABEL_MARGIN = 14;

type Fadeable = { mats: THREE.Material[]; base: number[]; value: number };

function makeTexture(draw: (ctx: CanvasRenderingContext2D, s: number) => void) {
  const s = 64;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = s;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#fff';
  ctx.strokeStyle = '#fff';
  draw(ctx, s);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Greedy word wrap for canvas labels. */
function wrapLabel(text: string, max: number) {
  const lines: string[] = [];
  text.split(' ').forEach((word) => {
    const last = lines[lines.length - 1];
    if (last !== undefined && (last + ' ' + word).length <= max) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  });
  return lines;
}

const nodeOf = (end: string | GraphNode) => (typeof end === 'string' ? null : end);

function Graph({ nodes, links, activeId, palette, fonts, onHover, onSelect }: Omit<Props, 'running' | 'onClear'>) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const fgRef = useRef<any>(undefined);
  const { camera, size, gl } = useThree();

  // Stable graph data object: the simulation mutates node positions in place.
  const graphData = useMemo(() => ({ nodes, links }), [nodes, links]);

  const textures = useMemo(
    () => ({
      dot: makeTexture((ctx, s) => {
        ctx.beginPath();
        ctx.arc(s / 2, s / 2, s / 2 - 4, 0, Math.PI * 2);
        ctx.fill();
      }),
      square: makeTexture((ctx, s) => {
        ctx.lineWidth = 7;
        ctx.strokeRect(10, 10, s - 20, s - 20);
      }),
    }),
    []
  );

  const fades = useRef(new Map<string, Fadeable>());
  const linkFades = useRef(new Map<GraphLink, Fadeable>());
  const labelWidths = useRef(new Map<string, number>());
  const activeRef = useRef(activeId);
  activeRef.current = activeId;

  const tint = useCallback((n: GraphNode) => palette.groups[n.group % palette.groups.length], [palette]);

  const nodeThreeObject = useCallback(
    (n: GraphNode) => {
      const group = new THREE.Group();
      if (n.kind === 'hub') return group;
      const isSkill = n.kind === 'skill';
      const color = isSkill ? tint(n) : palette.project;

      const markerSize = isSkill ? 3.8 : 3.4;
      const markerMat = new THREE.SpriteMaterial({
        map: isSkill ? textures.dot : textures.square,
        color,
        transparent: true,
        depthWrite: false,
      });
      const marker = new THREE.Sprite(markerMat);
      marker.scale.set(markerSize, markerSize, 1);
      group.add(marker);

      // Long names wrap onto stacked, left-aligned lines so the graph stays compact.
      const height = isSkill ? 5 : 4;
      const lines = wrapLabel(isSkill ? n.name : n.name.toUpperCase(), isSkill ? 16 : 20);
      const lineGap = height * 1.15;
      let width = 0;
      const labelMats = lines.map((line, i) => {
        const label = new SpriteText(line, height, isSkill ? color : palette.projectLabel);
        label.fontFace = isSkill ? fonts.sans : fonts.mono;
        label.fontWeight = isSkill ? '600' : '500';
        label.fontSize = 72;
        label.padding = 0;
        label.center.set(0, 0.5);
        label.position.set(markerSize * 0.75, ((lines.length - 1) / 2 - i) * lineGap, 0);
        width = Math.max(width, label.position.x + label.scale.x);
        const mat = label.material as THREE.SpriteMaterial;
        mat.depthWrite = false;
        group.add(label);
        return mat;
      });

      labelWidths.current.set(n.id, width);
      fades.current.set(n.id, {
        mats: [markerMat, ...labelMats],
        base: [1, ...labelMats.map(() => (isSkill ? 1 : 0.9))],
        value: 1,
      });
      return group;
    },
    [fonts, palette, textures, tint]
  );

  const linkMaterial = useCallback(
    (l: GraphLink) => {
      const src = nodeOf(l.source);
      const mat = new THREE.LineBasicMaterial({
        color: src ? tint(src) : palette.project,
        transparent: true,
        opacity: LINK_BASE,
        depthWrite: false,
      });
      linkFades.current.set(l, { mats: [mat], base: [1], value: LINK_BASE });
      return mat;
    },
    [palette, tint]
  );

  // Low-energy forces plus a tiny, never-ending "breathing" drift.
  useEffect(() => {
    const fg = fgRef.current;
    if (!fg) return;
    fg.d3Force('link')
      ?.distance((l: GraphLink) => (l.hub ? 16 : 24))
      .strength((l: GraphLink) => (l.hub ? 0.3 : 0.45));
    fg.d3Force('charge')?.strength((n: GraphNode) => (n.kind === 'hub' ? -25 : -42));

    let simNodes: GraphNode[] = [];
    let t = 0;
    const breathe = Object.assign(
      () => {
        t += 1;
        simNodes.forEach((n, i) => {
          const p = i * 1.7;
          n.vx = (n.vx ?? 0) + Math.sin(t * 0.008 + p) * 0.01;
          n.vy = (n.vy ?? 0) + Math.cos(t * 0.0065 + p) * 0.01;
          n.vz = (n.vz ?? 0) + Math.sin(t * 0.007 + p * 1.3) * 0.01;
        });
      },
      { initialize: (ns: GraphNode[]) => (simNodes = ns) }
    );
    fg.d3Force('breathe', breathe);
    // The stage is wide, so gently flatten the cloud vertically to match it.
    let flatNodes: GraphNode[] = [];
    fg.d3Force(
      'flatten',
      Object.assign((alpha: number) => flatNodes.forEach((n) => (n.vy = (n.vy ?? 0) - (n.y ?? 0) * 0.06 * alpha)), {
        initialize: (ns: GraphNode[]) => (flatNodes = ns),
      })
    );
    fg.d3ReheatSimulation();
  }, [graphData]);

  const orbit = useRef({
    angle: 0.6,
    dist: 160,
    center: new THREE.Vector3(),
    frame: 0,
    radiusH: 60,
    radiusV: 30,
  });

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.1);
    const fg = fgRef.current;
    fg?.tickFrame();

    // Highlight fade.
    const active = activeRef.current;
    const lit = new Set<string>();
    if (active) {
      lit.add(active);
      nodes.find((n) => n.id === active)?.neighbours.forEach((id) => lit.add(id));
    }
    const k = Math.min(1, dt * 6);
    fades.current.forEach((f, id) => {
      const target = !active || lit.has(id) ? 1 : NODE_DIM;
      f.value += (target - f.value) * k;
      f.mats.forEach((m, i) => (m.opacity = f.value * f.base[i]));
    });
    linkFades.current.forEach((f, l) => {
      const src = nodeOf(l.source);
      const tgt = nodeOf(l.target);
      const touches = !!active && (src?.id === active || tgt?.id === active);
      const target = !active ? LINK_BASE : touches ? LINK_LIT : LINK_DIM;
      f.value += (target - f.value) * k;
      f.mats[0].opacity = f.value;
    });

    // Re-fit the graph to the viewport every few frames so it never drifts off-screen.
    // The camera orbits around Y, so fit the horizontal radius (x/z) and the height (y) separately.
    const o = orbit.current;
    if (o.frame++ % 15 === 0) {
      const visible = nodes.filter((n) => n.kind !== 'hub' && n.x !== undefined);
      if (visible.length) {
        const c = new THREE.Vector3();
        visible.forEach((n) => c.add(new THREE.Vector3(n.x, n.y, n.z)));
        c.divideScalar(visible.length);
        o.center.lerp(c, o.frame < 20 ? 1 : 0.3);
        let h = 0;
        let v = 0;
        visible.forEach((n) => {
          const reach = Math.hypot((n.x ?? 0) - o.center.x, (n.z ?? 0) - o.center.z);
          h = Math.max(h, reach + (labelWidths.current.get(n.id) ?? LABEL_MARGIN));
          v = Math.max(v, Math.abs((n.y ?? 0) - o.center.y));
        });
        o.radiusH = h + 4;
        o.radiusV = v + 22; // two-line labels and the legend strip
      }
    }
    const cam = camera as THREE.PerspectiveCamera;
    const vfov = THREE.MathUtils.degToRad(cam.fov);
    const hfov = 2 * Math.atan(Math.tan(vfov / 2) * (size.width / size.height));
    const fitDist = Math.max(o.radiusH / Math.tan(hfov / 2), o.radiusV / Math.tan(vfov / 2)) + o.radiusH * 0.15;
    o.dist += (fitDist - o.dist) * Math.min(1, dt * 1.5);

    // Slow auto-orbit with a gentle vertical sway.
    o.angle += dt * 0.06;
    cam.position.set(
      o.center.x + Math.sin(o.angle) * o.dist,
      o.center.y + Math.sin(o.angle * 0.5) * o.dist * 0.18,
      o.center.z + Math.cos(o.angle) * o.dist
    );
    cam.lookAt(o.center);
  });

  return (
    <ForceGraph
      ref={fgRef}
      graphData={graphData}
      nodeThreeObject={nodeThreeObject}
      nodeVisibility={(n: GraphNode) => n.kind !== 'hub'}
      linkVisibility={(l: GraphLink) => !l.hub}
      linkMaterial={linkMaterial}
      linkWidth={0}
      d3AlphaDecay={0.03}
      d3VelocityDecay={0.55}
      d3AlphaMin={0}
      d3AlphaTarget={0.004}
      warmupTicks={60}
      cooldownTicks={Infinity}
      cooldownTime={Infinity}
      onNodeHover={(n: GraphNode | null) => {
        gl.domElement.style.cursor = n ? 'pointer' : '';
        onHover(n ? n.id : null);
      }}
      onNodeClick={(n: GraphNode, e: React.MouseEvent) => {
        const native = (e as unknown as { nativeEvent?: PointerEvent }).nativeEvent;
        onSelect(n, native?.pointerType ?? 'mouse');
      }}
    />
  );
}

export default function SkillsGraphCanvas({ running, onClear, onHover, ...rest }: Props) {
  return (
    <Canvas
      className="!absolute inset-0"
      frameloop={running ? 'always' : 'never'}
      dpr={[1, 1.5]}
      gl={{ alpha: true, antialias: true, powerPreference: 'low-power' }}
      camera={{ fov: 30, near: 1, far: 2000, position: [0, 0, 160] }}
      style={{ background: 'transparent' }}
      onPointerMissed={onClear}
      onPointerLeave={() => onHover(null)}>
      <Graph {...rest} onHover={onHover} />
    </Canvas>
  );
}
