'use client';

import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { Billboard, Float, Line, OrbitControls, Text } from '@react-three/drei';
import * as THREE from 'three';
import { skillGroups, type Skill } from '@/data/skills';
import { GROUP_TINTS } from './tints';


const FONT_URL = '/fonts/inter-latin-500-normal.woff';
const FOV = 36;
/** Labels are wide, so the cloud is stretched horizontally (ellipsoid) to fill a landscape frame. */
const STRETCH_X = 1.25;
/** Rough half-width of the longest label, so names at the sides are not clipped. */
const LABEL_HALF_WIDTH = 1.1;

type Node = {
  skill: Skill;
  groupIndex: number;
  position: THREE.Vector3;
};

type Layout = {
  nodes: Node[];
  /** Pairs of node indices that share at least one project. */
  links: [number, number][];
  rings: { radius: number; tint: string }[];
  outerRadius: number;
  fontSize: number;
};

function fibonacciSphere(count: number, radius: number, phase: number): THREE.Vector3[] {
  const golden = Math.PI * (3 - Math.sqrt(5));
  return Array.from({ length: count }, (_, i) => {
    const y = 1 - ((i + 0.5) / count) * 2;
    const r = Math.sqrt(1 - y * y);
    const theta = golden * i + phase;
    return new THREE.Vector3(Math.cos(theta) * r * radius * STRETCH_X, y * radius, Math.sin(theta) * r * radius * STRETCH_X);
  });
}

function buildLayout(): Layout {
  const groupCount = skillGroups.length;
  const total = skillGroups.reduce((n, g) => n + g.skills.length, 0);
  // Shells spread between an inner and an outer radius; a shell grows slightly as it gets more skills.
  const inner = 1.45;
  const outer = 2.45;
  const nodes: Node[] = [];
  const rings: Layout['rings'] = [];
  skillGroups.forEach((group, gi) => {
    const base = groupCount === 1 ? outer : inner + ((outer - inner) * gi) / (groupCount - 1);
    const radius = base * Math.min(1.25, Math.max(1, Math.sqrt(group.skills.length / 9)));
    const tint = GROUP_TINTS[gi % GROUP_TINTS.length];
    rings.push({ radius, tint });
    fibonacciSphere(group.skills.length, radius, gi * 1.1).forEach((position, si) => {
      nodes.push({ skill: group.skills[si], groupIndex: gi, position });
    });
  });

  const links: [number, number][] = [];
  for (let a = 0; a < nodes.length; a++) {
    for (let b = a + 1; b < nodes.length; b++) {
      if (nodes[a].skill.projects.some((p) => nodes[b].skill.projects.includes(p))) links.push([a, b]);
    }
  }

  const outerRadius = Math.max(...rings.map((r) => r.radius));
  const fontSize = 0.2 * Math.min(1, Math.max(0.78, Math.sqrt(18 / total)));
  return { nodes, links, rings, outerRadius, fontSize };
}

function segmentsGeometry(nodes: Node[], pairs: [number, number][]) {
  const positions = new Float32Array(pairs.length * 6);
  pairs.forEach(([a, b], i) => {
    nodes[a].position.toArray(positions, i * 6);
    nodes[b].position.toArray(positions, i * 6 + 3);
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  return geometry;
}

const tmp = new THREE.Vector3();

type LabelProps = {
  node: Node;
  fontSize: number;
  outerRadius: number;
  state: 'idle' | 'active' | 'linked' | 'dimmed';
  textMaterial: THREE.Material;
  onOver: (id: string) => void;
  onOut: (id: string) => void;
  onTap: (id: string) => void;
};

function SkillLabel({ node, fontSize, outerRadius, state, textMaterial, onOver, onOut, onTap }: LabelProps) {
  const groupRef = useRef<THREE.Group>(null);
  const textRef = useRef<THREE.Mesh & { fillOpacity: number }>(null);
  const dotRef = useRef<THREE.MeshBasicMaterial>(null);
  const opacity = useRef(0);
  const tint = GROUP_TINTS[node.groupIndex % GROUP_TINTS.length];

  useFrame(({ camera }, dt) => {
    const group = groupRef.current;
    const text = textRef.current;
    if (!group || !text) return;
    // Depth cue: labels on the far side of the cloud fade back so the front stays legible.
    group.getWorldPosition(tmp);
    const camDist = camera.position.length();
    const depth = THREE.MathUtils.clamp((tmp.distanceTo(camera.position) - (camDist - outerRadius)) / (2 * outerRadius), 0, 1);
    const depthOpacity = THREE.MathUtils.lerp(1, 0.16, depth);
    const target =
      state === 'active' ? 1 : state === 'linked' ? Math.max(0.6, depthOpacity) : state === 'dimmed' ? depthOpacity * 0.22 : depthOpacity;
    const k = Math.min(1, dt * 7);
    opacity.current += (target - opacity.current) * k;
    text.fillOpacity = opacity.current;
    if (dotRef.current) dotRef.current.opacity = opacity.current * 0.9;
    const scale = state === 'active' ? 1.18 : 1;
    group.scale.setScalar(THREE.MathUtils.lerp(group.scale.x, scale, k));
  });

  const over = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    onOver(node.skill.id);
  };

  return (
    <group position={node.position}>
      <mesh>
        <sphereGeometry args={[0.022, 10, 10]} />
        <meshBasicMaterial ref={dotRef} color={tint} transparent depthWrite={false} />
      </mesh>
      <Billboard ref={groupRef}>
        <Text
          ref={textRef}
          font={FONT_URL}
          fontSize={fontSize}
          letterSpacing={-0.01}
          color={tint}
          anchorX="center"
          anchorY="bottom"
          position={[0, 0.055, 0]}
          material={textMaterial}
          onPointerOver={over}
          onPointerOut={(e) => {
            e.stopPropagation();
            onOut(node.skill.id);
          }}
          onClick={(e) => {
            e.stopPropagation();
            onTap(node.skill.id);
          }}>
          {node.skill.name}
        </Text>
      </Billboard>
    </group>
  );
}

type CloudProps = {
  activeId: string | null;
  onHover: (id: string) => void;
  onOut: (id: string) => void;
  onTap: (id: string) => void;
};

function Cloud({ activeId, onHover, onOut, onTap }: CloudProps) {
  const layout = useMemo(buildLayout, []);
  const textMaterial = useMemo(() => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }), []);

  // Faint cross-group links at rest (at most the two shortest per skill, so the web stays calm as
  // skills are added); every link of the active skill when one is selected.
  const restGeometry = useMemo(() => {
    const { nodes } = layout;
    const length = ([a, b]: [number, number]) => nodes[a].position.distanceTo(nodes[b].position);
    const cross = layout.links.filter(([a, b]) => nodes[a].groupIndex !== nodes[b].groupIndex).sort((p, q) => length(p) - length(q));
    const degree = new Map<number, number>();
    const kept = cross.filter(([a, b]) => {
      if ((degree.get(a) ?? 0) >= 2 || (degree.get(b) ?? 0) >= 2) return false;
      degree.set(a, (degree.get(a) ?? 0) + 1);
      degree.set(b, (degree.get(b) ?? 0) + 1);
      return true;
    });
    return segmentsGeometry(nodes, kept);
  }, [layout]);
  const activeIndex = activeId ? layout.nodes.findIndex((n) => n.skill.id === activeId) : -1;
  const activeLinks = useMemo(
    () => (activeIndex < 0 ? [] : layout.links.filter(([a, b]) => a === activeIndex || b === activeIndex)),
    [layout, activeIndex],
  );
  const activeGeometry = useMemo(() => segmentsGeometry(layout.nodes, activeLinks), [layout, activeLinks]);
  const linked = useMemo(() => new Set(activeLinks.flat()), [activeLinks]);

  const ringPoints = useMemo(
    () =>
      layout.rings.map(({ radius }) =>
        Array.from({ length: 129 }, (_, i) => {
          const t = (i / 128) * Math.PI * 2;
          return new THREE.Vector3(Math.cos(t) * radius * STRETCH_X, 0, Math.sin(t) * radius * STRETCH_X);
        }),
      ),
    [layout],
  );

  return (
    <Float speed={0.8} rotationIntensity={0.12} floatIntensity={0.25} floatingRange={[-0.06, 0.06]}>
      {layout.rings.map((ring, i) => (
        <Line key={i} points={ringPoints[i]} color={ring.tint} lineWidth={1} transparent opacity={0.1} dashed dashSize={0.06} gapSize={0.08} />
      ))}
      <lineSegments geometry={restGeometry}>
        <lineBasicMaterial color={GROUP_TINTS[1]} transparent opacity={activeId ? 0.03 : 0.1} depthWrite={false} />
      </lineSegments>
      {activeLinks.length > 0 && (
        <lineSegments geometry={activeGeometry}>
          <lineBasicMaterial color={GROUP_TINTS[1]} transparent opacity={0.45} depthWrite={false} />
        </lineSegments>
      )}
      {layout.nodes.map((node, i) => (
        <SkillLabel
          key={node.skill.id}
          node={node}
          fontSize={layout.fontSize}
          outerRadius={layout.outerRadius}
          textMaterial={textMaterial}
          state={activeIndex < 0 ? 'idle' : i === activeIndex ? 'active' : linked.has(i) ? 'linked' : 'dimmed'}
          onOver={onHover}
          onOut={onOut}
          onTap={onTap}
        />
      ))}
    </Float>
  );
}

/** Keeps the whole cloud, labels included, inside the frame at any aspect ratio. */
function CameraFit({ outerRadius }: { outerRadius: number }) {
  const camera = useThree((s) => s.camera);
  const { width, height } = useThree((s) => s.size);
  useEffect(() => {
    const tan = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    const aspect = width / Math.max(1, height);
    const halfHeight = outerRadius + 0.35;
    const halfWidth = outerRadius * STRETCH_X + LABEL_HALF_WIDTH;
    // Front labels sit closer to the camera than the cloud centre, hence the extra radius.
    const distance = Math.max(halfHeight / tan, halfWidth / (tan * aspect)) + outerRadius * 0.55;
    camera.position.setLength(distance);
    camera.updateProjectionMatrix();
  }, [camera, width, height, outerRadius]);
  return null;
}

type SkillSphereProps = {
  /** Render loop runs only while the section is on screen and the tab is visible. */
  running: boolean;
  onActiveChange: (id: string | null) => void;
};

export default function SkillSphere({ running, onActiveChange }: SkillSphereProps) {
  const [hoverId, setHoverId] = useState<string | null>(null);
  const [pinnedId, setPinnedId] = useState<string | null>(null);
  const activeId = hoverId ?? pinnedId;
  const outerRadius = useMemo(() => buildLayout().outerRadius, []);

  useEffect(() => onActiveChange(activeId), [activeId, onActiveChange]);

  return (
    <Canvas
      aria-hidden
      frameloop={running ? 'always' : 'never'}
      dpr={[1, 1.5]}
      gl={{ antialias: true, alpha: true }}
      camera={{ position: [0, 0.12, 1], fov: FOV }}
      onPointerMissed={() => setPinnedId(null)}
      style={{ cursor: hoverId ? 'pointer' : 'grab' }}>
      <CameraFit outerRadius={outerRadius} />
      <Suspense fallback={null}>
        <Cloud
          activeId={activeId}
          onHover={setHoverId}
          onOut={(id) => setHoverId((h) => (h === id ? null : h))}
          onTap={(id) => setPinnedId((p) => (p === id ? null : id))}
        />
      </Suspense>
      <OrbitControls
        enableZoom={false}
        enablePan={false}
        enableDamping
        dampingFactor={0.07}
        rotateSpeed={0.5}
        autoRotate={!activeId}
        autoRotateSpeed={0.45}
        minPolarAngle={Math.PI * 0.3}
        maxPolarAngle={Math.PI * 0.7}
      />
    </Canvas>
  );
}
