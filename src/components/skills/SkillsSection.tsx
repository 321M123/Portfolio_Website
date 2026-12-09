'use client';

import dynamic from 'next/dynamic';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { skillGroups } from '@/data/skills';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { SkillCards } from './SkillCards';
import { GROUP_TINTS, type CubeController, type CubeSkill, type FallbackReason } from './cubeTypes';

const SkillsCube = dynamic(() => import('./SkillsCube'), { ssr: false });

type Mode = 'pending' | 'cube' | 'cards';

function supportsWebGL2() {
  try {
    const c = document.createElement('canvas');
    return !!c.getContext('webgl2');
  } catch {
    return false;
  }
}

const label = 'font-mono text-[10px] uppercase tracking-[0.2em]';

export function SkillsSection() {
  const skills = useMemo<CubeSkill[]>(
    () =>
      skillGroups.flatMap((g, gi) =>
        g.skills.slice(0, 9).map((s, si) => ({
          index: gi * 9 + si,
          groupIndex: gi,
          groupTitle: g.title,
          name: s.name,
          description: s.description,
          projects: s.projects,
        }))
      ),
    []
  );

  const [mode, setMode] = useState<Mode>('pending');
  const [allowFallback, setAllowFallback] = useState(true);
  const [coarse, setCoarse] = useState(false);
  const [focus, setFocus] = useState<number | null>(null);
  const [moves, setMoves] = useState(0);
  const stageRef = useRef<HTMLDivElement>(null);
  const controllerRef = useRef<CubeController | null>(null);

  // Decide between cube and cards, and mount the cube only once the section is near the viewport.
  useEffect(() => {
    const force = new URLSearchParams(window.location.search).get('cube') === 'force';
    setAllowFallback(!force);
    setCoarse(window.matchMedia('(pointer: coarse)').matches);
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!force && (reduced || !supportsWebGL2())) {
      setMode('cards');
      return;
    }
    const el = stageRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setMode('cube');
          io.disconnect();
        }
      },
      { rootMargin: '300px 0px' }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const onFocus = useCallback((index: number | null) => setFocus(index), []);
  const onFallback = useCallback((reason: FallbackReason) => {
    console.info(`[skills-cube] falling back to cards (${reason})`);
    setMode('cards');
  }, []);
  const onHistory = useCallback((n: number) => setMoves(n), []);

  if (mode === 'cards') {
    return (
      <div className="mt-32">
        <SkillCards />
      </div>
    );
  }

  const focused = focus === null ? null : skills[focus];

  return (
    <div className="mt-32 mb-12">
      <div className="flex items-baseline justify-between gap-4 border-b border-rule pb-3">
        <h3 className="text-ink text-2xl font-bold tracking-tight">Skills</h3>
        <p className={cn(label, 'text-muted')}>{moves === 0 ? '27 pieces, sorted' : `${moves} ${moves === 1 ? 'move' : 'moves'} from sorted`}</p>
      </div>

      {/* Accessible text for the canvas */}
      <ul className="sr-only">
        {skillGroups.map((g) => (
          <li key={g.id}>
            {g.title}
            <ul>
              {g.skills.map((s) => (
                <li key={s.id}>
                  {s.name}: {s.description}
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>

      <div className="mt-6 grid gap-6 md:grid-cols-[minmax(0,1fr)_240px] md:items-stretch">
        <div
          ref={stageRef}
          tabIndex={0}
          role="application"
          aria-label="Skills cube. Keys R, L, U, D, F, B, M, E and S turn a layer; hold Shift to reverse."
          className="relative h-[380px] sm:h-[440px] md:h-[500px]">
          {mode === 'cube' && (
            <SkillsCube
              skills={skills}
              controllerRef={controllerRef}
              onFocus={onFocus}
              onFallback={onFallback}
              onHistory={onHistory}
              allowFallback={allowFallback}
            />
          )}
        </div>

        <aside className="flex flex-col border-t border-rule pt-4 md:border-t-0 md:border-l md:pt-1 md:pl-6" aria-live="polite">
          {focused ? (
            <div>
              <p className={cn(label, 'flex items-center gap-2 text-muted')}>
                <span className="inline-block h-2 w-2" style={{ backgroundColor: GROUP_TINTS[focused.groupIndex] }} />
                {focused.groupTitle}
              </p>
              <p className="mt-3 text-xl font-semibold tracking-tight text-ink">{focused.name}</p>
              <p className="mt-1 text-sm text-muted">{focused.description}</p>
              <p className={cn(label, 'mt-5 text-accent')}>Used in</p>
              {focused.projects.length ? (
                <ul className="mt-2 space-y-1 text-sm text-ink">
                  {focused.projects.map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-sm text-muted">Robotics coursework and personal builds</p>
              )}
            </div>
          ) : (
            <div>
              <p className={cn(label, 'text-accent')}>Three layers</p>
              <ul className="mt-3 space-y-2">
                {skillGroups.map((g, gi) => (
                  <li key={g.id} className="flex items-center gap-2 text-sm text-ink">
                    <span className="inline-block h-2 w-2 shrink-0" style={{ backgroundColor: GROUP_TINTS[gi] }} />
                    <span>{g.title}</span>
                    <span className={cn(label, 'ml-auto text-muted')}>{['Front', 'Middle', 'Back'][gi]}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-5 text-sm text-muted">
                {coarse
                  ? 'Drag a piece to turn its row. Tap a piece to read it; tap again to look through to the one behind.'
                  : 'Drag a piece to turn its row, drag the background to look around. Hover a piece to read it; hold still to look through to the one behind.'}
              </p>
            </div>
          )}
          {!coarse && <p className={cn(label, 'mt-auto pt-6 text-muted')}>Keys: R L U D F B M E S, Shift reverses</p>}
        </aside>
      </div>

      <div className="mt-6 flex flex-wrap gap-3">
        <button type="button" className={buttonVariants({ variant: 'primary', size: 'sm' })} onClick={() => controllerRef.current?.scramble()}>
          Scramble
        </button>
        <button type="button" className={buttonVariants({ variant: 'outline', size: 'sm' })} onClick={() => controllerRef.current?.sort()}>
          Sort
        </button>
        <button type="button" className={buttonVariants({ variant: 'outline', size: 'sm' })} onClick={() => controllerRef.current?.resetView()}>
          Reset view
        </button>
        {coarse && (
          <button type="button" className={buttonVariants({ variant: 'outline', size: 'sm' })} onClick={() => controllerRef.current?.rotateView()}>
            Rotate
          </button>
        )}
      </div>
    </div>
  );
}
