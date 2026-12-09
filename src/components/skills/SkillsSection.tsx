'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { skillGroups } from '@/data/skills';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { TechBadge } from '@/components/ui/tech-badge';
import { buildGraph, skillNodeId, type GraphNode } from './graphData';
import type { GraphFonts, GraphPalette } from './SkillsGraphCanvas';

// three.js touches `window` at import time: load the graph on the client only.
const SkillsGraphCanvas = dynamic(() => import('./SkillsGraphCanvas'), {
  ssr: false,
});

type Mode = 'graph' | 'cards';

/** The original two-card grid, kept as the fallback (reduced motion, no WebGL, narrow phones). */
function SkillCards() {
  return (
    <>
      {skillGroups.map((group, i) => (
        <Card key={group.id} className={`py-6 px-4 md:px-8 ${i === 0 ? 'mt-32 ' : ''}mb-12 md:col-span-2`}>
          <CardHeader>
            <CardTitle className="text-ink text-2xl font-bold tracking-tight">{group.title}</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-x-6 gap-y-5 mt-4">
              {group.skills.map((skill) => (
                <TechBadge key={skill.id} icon={skill.icon} name={skill.name} description={skill.description} />
              ))}
            </div>
          </CardContent>
        </Card>
      ))}
    </>
  );
}

function hasWebGL() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

function cssVar(name: string) {
  return getComputedStyle(document.body).getPropertyValue(name).trim();
}

export default function SkillsSection() {
  const graph = useMemo(() => buildGraph(skillGroups), []);
  const [mode, setMode] = useState<Mode>('graph');
  const [inView, setInView] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [tabVisible, setTabVisible] = useState(true);
  const [theme, setTheme] = useState<{
    palette: GraphPalette;
    fonts: GraphFonts;
  } | null>(null);
  const [hoverId, setHoverId] = useState<string | null>(null);
  const [pinnedId, setPinnedId] = useState<string | null>(null);
  const stageRef = useRef<HTMLDivElement>(null);

  // Pick graph or cards, and keep it in sync with motion / width preferences.
  useEffect(() => {
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const wide = window.matchMedia('(min-width: 640px)');
    const webgl = hasWebGL();
    const update = () => setMode(webgl && !motion.matches && wide.matches ? 'graph' : 'cards');
    update();
    motion.addEventListener('change', update);
    wide.addEventListener('change', update);
    return () => {
      motion.removeEventListener('change', update);
      wide.removeEventListener('change', update);
    };
  }, []);

  // Mount on first approach, then pause whenever the stage is off-screen.
  useEffect(() => {
    const el = stageRef.current;
    if (!el || mode !== 'graph') return;
    const io = new IntersectionObserver(
      ([entry]) => {
        setInView(entry.isIntersecting);
        if (entry.isIntersecting) setMounted(true);
      },
      { rootMargin: '200px 0px' }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [mode]);

  useEffect(() => {
    const onVis = () => setTabVisible(document.visibilityState === 'visible');
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  // Read site tokens and wait for the web fonts so canvas labels use them.
  useEffect(() => {
    if (!mounted || theme) return;
    const sans = cssVar('--font-inter') || 'ui-sans-serif, system-ui, sans-serif';
    const mono = cssVar('--font-jetbrains') || 'ui-monospace, monospace';
    const palette: GraphPalette = {
      groups: [cssVar('--ink') || '#111111', cssVar('--accent') || '#3a5a7a', cssVar('--warm') || '#9a6a24'],
      project: cssVar('--muted') || '#6b7280',
      projectLabel: cssVar('--muted') || '#6b7280',
    };
    let cancelled = false;
    Promise.all([document.fonts.load(`600 32px ${sans}`), document.fonts.load(`500 32px ${mono}`)])
      .catch(() => undefined)
      .then(() => {
        if (!cancelled) setTheme({ palette, fonts: { sans, mono } });
      });
    return () => {
      cancelled = true;
    };
  }, [mounted, theme]);

  const activeId = hoverId ?? pinnedId;
  const active = activeId ? graph.nodes.find((n) => n.id === activeId) : undefined;

  const onSelect = useCallback(
    (node: GraphNode, pointerType: string) => {
      if (node.kind === 'project') {
        // On touch, the first tap previews the project; the second one navigates.
        if (pointerType === 'touch' && pinnedId !== node.id) {
          setPinnedId(node.id);
          return;
        }
        document.getElementById(node.anchor ?? 'projects')?.scrollIntoView({ behavior: 'smooth' });
        return;
      }
      setPinnedId((cur) => (cur === node.id ? null : node.id));
    },
    [pinnedId]
  );

  if (mode === 'cards') return <SkillCards />;

  const tints = ['bg-ink', 'bg-accent', 'bg-warm'];

  return (
    <div className="mt-32 mb-12">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-rule pb-3">
        <h3 className="text-ink text-2xl font-bold tracking-tight">Skills</h3>
        <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-muted">
          {graph.skillCount} skills / {graph.projectCount} projects
        </p>
      </div>

      <div ref={stageRef} className="relative h-[440px] md:h-[500px]" aria-hidden="true">
        {/* The canvas is transparent, so on wide screens it can bleed past the column for more room. */}
        <div className="absolute inset-y-0 left-0 right-0 xl:-left-24 xl:-right-24">
          {mounted && theme && (
            <SkillsGraphCanvas
              nodes={graph.nodes}
              links={graph.links}
              activeId={activeId}
              running={inView && tabVisible}
              palette={theme.palette}
              fonts={theme.fonts}
              onHover={setHoverId}
              onSelect={onSelect}
              onClear={() => setPinnedId(null)}
            />
          )}
        </div>

        {/* Hovered node details */}
        <div className="pointer-events-none absolute left-0 top-4 max-w-[19rem] border-l border-accent bg-field/85 py-1.5 pl-3 pr-2 backdrop-blur-[2px]">
          {active ? (
            <>
              <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-accent">
                {active.kind === 'skill' ? skillGroups[active.group]?.title : 'Project'}
              </p>
              <p className="mt-1 font-semibold leading-tight text-ink">{active.name}</p>
              <p className="mt-0.5 text-xs leading-snug text-muted">{active.description}</p>
              {active.kind === 'project' && (
                <p className="mt-1.5 font-mono text-[10px] uppercase tracking-[0.2em] text-muted">Click to view</p>
              )}
            </>
          ) : (
            <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-muted">Hover a skill or project</p>
          )}
        </div>

        {/* Legend */}
        <div className="pointer-events-none absolute bottom-3 left-0 flex flex-wrap gap-x-5 gap-y-1 font-mono text-[10px] uppercase tracking-[0.2em] text-muted">
          {skillGroups.map((g, i) => (
            <span key={g.id} className="flex items-center gap-2">
              <span className={`inline-block h-2 w-2 rounded-full ${tints[i % tints.length]}`} />
              {g.title}
            </span>
          ))}
          <span className="flex items-center gap-2">
            <span className="inline-block h-2 w-2 border border-muted" />
            Projects
          </span>
        </div>
      </div>

      {/* Index of skills: accessible text, and a keyboard / pointer way to light up the graph */}
      <div className="grid gap-4 border-t border-rule pt-4 sm:grid-cols-2 lg:grid-cols-3">
        {skillGroups.map((g) => (
          <div key={g.id}>
            <h4 className="mb-2 font-mono text-[11px] uppercase tracking-[0.2em] text-accent">{g.title}</h4>
            <ul className="flex flex-wrap gap-x-1 gap-y-1">
              {g.skills.map((s) => {
                const id = skillNodeId(s.id);
                const isActive = activeId === id;
                const isLinked = !isActive && !!active?.neighbours.includes(id);
                return (
                  <li key={s.id}>
                    <button
                      type="button"
                      title={s.description}
                      aria-pressed={pinnedId === id}
                      onMouseEnter={() => setHoverId(id)}
                      onMouseLeave={() => setHoverId(null)}
                      onFocus={() => setHoverId(id)}
                      onBlur={() => setHoverId(null)}
                      onClick={() => setPinnedId((cur) => (cur === id ? null : id))}
                      className={`rounded-sm px-1.5 py-0.5 text-sm transition-colors ${
                        isActive
                          ? 'bg-ink text-field'
                          : isLinked
                            ? 'text-ink underline decoration-accent underline-offset-4'
                            : 'text-muted hover:text-ink'
                      }`}>
                      {s.name}
                      <span className="sr-only">: {s.description}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}
