'use client';

import dynamic from 'next/dynamic';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { TechBadge } from '@/components/ui/tech-badge';
import { skillGroups } from '@/data/skills';
import { GROUP_TINTS } from './tints';

const SkillSphere = dynamic(() => import('./SkillSphere'), { ssr: false });

const TINTS = GROUP_TINTS;

type Mode = 'cards' | 'sphere';

function hasWebGL() {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2') ?? canvas.getContext('webgl'));
  } catch {
    return false;
  }
}

/** Cards for reduced motion, no WebGL and phones (< 640px), the 3D cloud otherwise. */
function useMode(): Mode {
  const [mode, setMode] = useState<Mode>('cards');
  useEffect(() => {
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const wide = window.matchMedia('(min-width: 640px)');
    const webgl = hasWebGL();
    const update = () => setMode(webgl && wide.matches && !motion.matches ? 'sphere' : 'cards');
    update();
    motion.addEventListener('change', update);
    wide.addEventListener('change', update);
    return () => {
      motion.removeEventListener('change', update);
      wide.removeEventListener('change', update);
    };
  }, []);
  return mode;
}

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

const label = 'font-mono text-[11px] uppercase tracking-[0.18em]';

function SkillPanel({ activeId }: { activeId: string | null }) {
  const groupIndex = skillGroups.findIndex((g) => g.skills.some((s) => s.id === activeId));
  const group = skillGroups[groupIndex];
  const skill = group?.skills.find((s) => s.id === activeId);

  return (
    <div aria-live="polite" className="min-h-[5.5rem] border-t border-rule pt-4">
      {skill && group ? (
        <div className="flex flex-wrap items-start justify-between gap-x-10 gap-y-3">
          <div>
            <div className={`${label} flex items-center gap-2 text-muted`}>
              <span className="inline-block h-1.5 w-1.5 rounded-full" style={{ background: TINTS[groupIndex % TINTS.length] }} />
              {group.title}
            </div>
            <div className="mt-1.5 text-lg font-semibold text-ink leading-tight">{skill.name}</div>
            <div className="mt-0.5 text-sm text-muted leading-snug">{skill.description}</div>
          </div>
          {skill.projects.length > 0 && (
            <div>
              <div className={`${label} text-muted`}>Used in</div>
              <ul className="mt-1.5 space-y-0.5 text-sm text-accent">
                {skill.projects.map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      ) : (
        <div className={`${label} text-muted`}>Drag to spin. Hover or tap a skill to see where it was used.</div>
      )}
    </div>
  );
}

function SkillCloud() {
  const frameRef = useRef<HTMLDivElement>(null);
  const [mounted, setMounted] = useState(false);
  const [onScreen, setOnScreen] = useState(false);
  const [tabVisible, setTabVisible] = useState(true);
  const [activeId, setActiveId] = useState<string | null>(null);
  const onActiveChange = useCallback((id: string | null) => setActiveId(id), []);

  useEffect(() => {
    const el = frameRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        setOnScreen(entry.isIntersecting);
        if (entry.isIntersecting) setMounted(true);
      },
      { rootMargin: '200px 0px' },
    );
    observer.observe(el);
    const onVisibility = () => setTabVisible(document.visibilityState === 'visible');
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  return (
    <Card className="mt-32 mb-12 py-6 px-4 md:px-8">
      <CardHeader className="flex-row flex-wrap items-baseline justify-between gap-x-6 gap-y-2 space-y-0">
        <CardTitle className="text-ink text-2xl font-bold tracking-tight">Skills</CardTitle>
        <ul className="flex flex-wrap gap-x-5 gap-y-1" aria-hidden>
          {skillGroups.map((group, i) => (
            <li key={group.id} className={`${label} flex items-center gap-2 text-muted`}>
              <span className="inline-block h-1.5 w-1.5 rounded-full" style={{ background: TINTS[i % TINTS.length] }} />
              {group.title}
            </li>
          ))}
        </ul>
      </CardHeader>
      <CardContent>
        <div ref={frameRef} className="relative h-[440px] md:h-[500px]" data-testid="skill-sphere">
          {mounted && <SkillSphere running={onScreen && tabVisible} onActiveChange={onActiveChange} />}
        </div>
        <SkillPanel activeId={activeId} />
        {/* The canvas is aria-hidden; this list carries the same content for assistive tech. */}
        <div className="sr-only">
          {skillGroups.map((group) => (
            <div key={group.id}>
              <h4>{group.title}</h4>
              <ul>
                {group.skills.map((skill) => (
                  <li key={skill.id}>
                    {skill.name}: {skill.description}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

export default function SkillsSection() {
  return useMode() === 'sphere' ? <SkillCloud /> : <SkillCards />;
}
