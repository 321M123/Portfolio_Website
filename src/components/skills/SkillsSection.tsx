'use client';

import dynamic from 'next/dynamic';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { TechBadge } from '@/components/ui/tech-badge';
import { skillGroups } from '@/data/skills';
import { cn } from '@/lib/utils';
import { cycleOrder, flatSkills, tintFor, type FlatSkill } from './skillTints';
import type { FogWord } from './SkillFog';

const SkillFog = dynamic(() => import('./SkillFog'), { ssr: false, loading: () => null });

const FORM_HOLD_MS = 4300; // word visible (including the 1.5s condense)
const CYCLE_MS = 7000; // one auto-cycle step: condense, hold, disperse, drift
const RESUME_MS = 2500; // idle time after interaction before auto-cycling resumes

/** The original two cards: fallback for reduced motion and no WebGL. */
export function SkillCards({ className }: { className?: string }) {
  return (
    <div className={className}>
      {skillGroups.map((group) => (
        <Card key={group.id} className="py-6 px-4 md:px-8 mb-12">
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
    </div>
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

type Mode = 'pending' | 'fog' | 'cards';

export function SkillsSection({ className }: { className?: string }) {
  const [mode, setMode] = useState<Mode>('pending');

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const decide = () => setMode(mq.matches || !hasWebGL() ? 'cards' : 'fog');
    decide();
    mq.addEventListener('change', decide);
    return () => mq.removeEventListener('change', decide);
  }, []);

  if (mode === 'cards') return <SkillCards className={className} />;
  return <SkillCloud className={className} enabled={mode === 'fog'} />;
}

function SkillLabel({
  skill,
  active,
  onPreview,
  onRelease,
  onTap,
}: {
  skill: FlatSkill;
  active: boolean;
  onPreview: (s: FlatSkill) => void;
  onRelease: () => void;
  onTap: (s: FlatSkill) => void;
}) {
  return (
    <li>
      <button
        type="button"
        aria-pressed={active}
        onPointerEnter={(e) => e.pointerType === 'mouse' && onPreview(skill)}
        onPointerLeave={(e) => e.pointerType === 'mouse' && onRelease()}
        onFocus={() => onPreview(skill)}
        onBlur={onRelease}
        onClick={() => onTap(skill)}
        className={cn(
          'group flex w-full items-center gap-2 py-1 text-left font-mono leading-4 text-[10.5px] uppercase tracking-[0.08em] transition-colors md:text-[11px] md:tracking-[0.14em]',
          active ? 'text-ink' : 'text-muted hover:text-ink'
        )}>
        <span
          aria-hidden="true"
          className={cn('h-px shrink-0 transition-all duration-300', active ? 'w-4' : 'w-1.5 group-hover:w-3')}
          style={{ backgroundColor: tintFor(skill.groupIndex) }}
        />
        <span>{skill.name}</span>
        <span className="sr-only">: {skill.description}</span>
      </button>
    </li>
  );
}

function GroupList({
  groupIndex,
  activeId,
  ...handlers
}: {
  groupIndex: number;
  activeId: string | null;
  onPreview: (s: FlatSkill) => void;
  onRelease: () => void;
  onTap: (s: FlatSkill) => void;
}) {
  const group = skillGroups[groupIndex];
  return (
    <div>
      <h4
        className="mb-3 flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em]"
        style={{ color: tintFor(groupIndex) }}>
        <span aria-hidden="true" className="inline-block h-1.5 w-1.5 rounded-full" style={{ backgroundColor: tintFor(groupIndex) }} />
        {group.title}
      </h4>
      <ul>
        {flatSkills
          .filter((s) => s.groupIndex === groupIndex)
          .map((s) => (
            <SkillLabel key={s.id} skill={s} active={activeId === s.id} {...handlers} />
          ))}
      </ul>
    </div>
  );
}

function SkillCloud({ className, enabled }: { className?: string; enabled: boolean }) {
  const sectionRef = useRef<HTMLDivElement>(null);
  const [mounted, setMounted] = useState(false); // canvas mounted once first scrolled into view
  const [onScreen, setOnScreen] = useState(false);
  const [tabVisible, setTabVisible] = useState(true);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [shownId, setShownId] = useState<string | null>(null); // keeps text during fade-out
  const [interacting, setInteracting] = useState(false);
  const [count, setCount] = useState(3200);
  const resumeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cycleIdx = useRef(0);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el || !enabled) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        setOnScreen(entry.isIntersecting);
        if (entry.isIntersecting) setMounted(true);
      },
      { rootMargin: '120px 0px' }
    );
    io.observe(el);
    const onVis = () => setTabVisible(!document.hidden);
    document.addEventListener('visibilitychange', onVis);
    const w = window.innerWidth;
    const cores = navigator.hardwareConcurrency || 4;
    setCount(w < 640 ? 1500 : w < 1024 ? 2200 : cores <= 4 ? 2600 : 3400);
    return () => {
      io.disconnect();
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [enabled]);

  useEffect(() => {
    if (activeId) setShownId(activeId);
  }, [activeId]);

  const running = mounted && onScreen && tabVisible;

  // Idle auto-cycle: condense a skill, hold it, let it go back to fog.
  useEffect(() => {
    if (!running || interacting) return;
    let holdTimer: ReturnType<typeof setTimeout>;
    const step = () => {
      const s = cycleOrder[cycleIdx.current % cycleOrder.length];
      cycleIdx.current++;
      setActiveId(s.id);
      holdTimer = setTimeout(() => setActiveId(null), FORM_HOLD_MS);
    };
    const first = setTimeout(step, 1400);
    const interval = setInterval(step, CYCLE_MS);
    return () => {
      clearTimeout(first);
      clearTimeout(holdTimer);
      clearInterval(interval);
    };
  }, [running, interacting]);

  // Off screen or hidden tab: let the current word go back to fog.
  useEffect(() => {
    if (!running) setActiveId(null);
  }, [running]);

  useEffect(() => () => {
    if (resumeTimer.current) clearTimeout(resumeTimer.current);
  }, []);

  const preview = useCallback((s: FlatSkill) => {
    if (resumeTimer.current) clearTimeout(resumeTimer.current);
    setInteracting(true);
    setActiveId(s.id);
  }, []);

  const release = useCallback(() => {
    setActiveId(null);
    if (resumeTimer.current) clearTimeout(resumeTimer.current);
    resumeTimer.current = setTimeout(() => setInteracting(false), RESUME_MS);
  }, []);

  const tap = useCallback((s: FlatSkill) => {
    if (resumeTimer.current) clearTimeout(resumeTimer.current);
    setInteracting(true);
    setActiveId(s.id);
    // Touch has no hover-out: hold the word a while, then disperse and resume.
    resumeTimer.current = setTimeout(() => {
      setActiveId(null);
      resumeTimer.current = setTimeout(() => setInteracting(false), RESUME_MS);
    }, FORM_HOLD_MS + 1500);
  }, []);

  const active = flatSkills.find((s) => s.id === activeId) ?? null;
  const shown = flatSkills.find((s) => s.id === shownId) ?? null;
  const word: FogWord = active ? { key: active.id, text: active.name, groupIndex: active.groupIndex } : null;
  const handlers = { activeId, onPreview: preview, onRelease: release, onTap: tap };

  const groupIdx = skillGroups.map((_, i) => i);
  const left = groupIdx.filter((i) => i % 2 === 0);
  const right = groupIdx.filter((i) => i % 2 === 1);

  return (
    <Card ref={sectionRef} className={cn('py-6 px-4 md:px-8 mb-12', className)}>
      <CardHeader>
        <CardTitle className="text-ink text-2xl font-bold tracking-tight">Skills</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="mt-2 grid grid-cols-2 gap-x-6 gap-y-8 md:grid-cols-[minmax(0,11rem)_minmax(0,1fr)_minmax(0,11rem)] md:gap-x-4">
          <div className="order-2 space-y-8 md:order-1 md:self-center">
            {left.map((gi) => (
              <GroupList key={gi} groupIndex={gi} {...handlers} />
            ))}
          </div>

          <div className="relative order-1 col-span-2 h-[340px] overflow-hidden rounded-sm border border-rule md:order-2 md:col-span-1 md:h-auto md:min-h-[460px]">
            <div className="absolute inset-0 bg-field/70" />
            <div className="absolute inset-0">
              {mounted && <SkillFog word={word} running={running} count={count} />}
            </div>
            <div
              className={cn(
                'pointer-events-none absolute inset-x-4 bottom-4 text-center transition-opacity duration-500',
                active ? 'opacity-100 delay-700' : 'opacity-0'
              )}>
              {shown && (
                <>
                  <p className="inline-block bg-field/85 px-2 text-sm text-ink">{shown.description}</p>
                  {shown.projects.length > 0 && (
                    <p className="mx-auto mt-1.5 w-fit bg-field/85 px-2 font-mono text-[10px] uppercase tracking-[0.14em] text-muted">
                      Used in: {shown.projects.join(' · ')}
                    </p>
                  )}
                </>
              )}
            </div>
            <p
              aria-hidden="true"
              className={cn(
                'pointer-events-none absolute left-3 top-3 font-mono text-[10px] uppercase tracking-[0.2em] text-muted transition-opacity duration-500',
                active ? 'opacity-0' : 'opacity-100'
              )}>
              Hover or tap a skill
            </p>
          </div>

          <div className="order-3 space-y-8 md:self-center">
            {right.map((gi) => (
              <GroupList key={gi} groupIndex={gi} {...handlers} />
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
