'use client';

import dynamic from 'next/dynamic';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { skillGroups } from '@/data/skills';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { SkillCards } from './SkillCards';
import { decalCanvas } from './cubeDecals';
import { type CubeController, type CubeSkill, type FallbackReason } from './cubeTypes';

const SkillsCube = dynamic(() => import('./SkillsCube'), { ssr: false });

type Mode = 'pending' | 'cube' | 'cards';

function supportsWebGL2() {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2');
    // Release the probe context right away; browsers cap live WebGL contexts per page.
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return !!gl;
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
          logos: s.logos,
          color: s.color,
        }))
      ),
    []
  );

  const [mode, setMode] = useState<Mode>('pending');
  const [allowFallback, setAllowFallback] = useState(true);
  const [coarse, setCoarse] = useState(false);
  const [focus, setFocus] = useState<number | null>(null);
  const [moves, setMoves] = useState(0);
  const [keysActive, setKeysActive] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);
  const controllerRef = useRef<CubeController | null>(null);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [fallbackReason, setFallbackReason] = useState<FallbackReason | null>(null);

  // Decide between cube and cards. The cube mounts right after the page loads (not when the
  // section scrolls into view) so its shaders, environment and logo textures are ready by the
  // time a visitor gets there; it renders its warm-up frames off-screen, then pauses.
  useEffect(() => {
    const force = new URLSearchParams(window.location.search).get('cube') === 'force';
    setAllowFallback(!force);
    setCoarse(window.matchMedia('(pointer: coarse)').matches);
    // Reduce Motion keeps the cube (it only moves when touched); see `reducedMotion` below.
    setReducedMotion(window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    if (!force && !supportsWebGL2()) {
      console.warn('[skills-cube] showing cards: this browser has no WebGL2');
      setFallbackReason('no-webgl2');
      setMode('cards');
      return;
    }
    let cancelled = false;
    const start = () => {
      if (cancelled) return;
      skills.forEach((s) => void decalCanvas(s).catch(() => {})); // draw logo decals now
      setMode('cube');
    };
    const hasIdle = 'requestIdleCallback' in window;
    // Let the hero paint first, then start within a second at most.
    const id = hasIdle ? window.requestIdleCallback(start, { timeout: 1000 }) : window.setTimeout(start, 300);
    return () => {
      cancelled = true;
      if (hasIdle) window.cancelIdleCallback(id);
      else clearTimeout(id);
    };
  }, [skills]);

  const onFocus = useCallback((index: number | null) => setFocus(index), []);
  const onFallback = useCallback((reason: FallbackReason) => {
    console.warn(`[skills-cube] showing cards: ${reason}`);
    setFallbackReason(reason);
    setMode('cards');
  }, []);
  const onHistory = useCallback((n: number, solved: boolean) => setMoves(solved ? 0 : n), []);

  if (mode === 'cards') {
    return (
      // data-cube-fallback says why the cube was replaced (inspect it on a device that shows cards).
      <div className="my-32" data-cube-fallback={fallbackReason ?? undefined}>
        <SkillCards />
      </div>
    );
  }

  const focused = focus === null ? null : skills[focus];


  return (
    <div className="my-40 md:my-56">
      {/* Accessible text for the canvas */}
      <h2 className="text-center text-3xl font-bold tracking-tight text-ink md:text-4xl">Skills</h2>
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

      <div
        ref={stageRef}
        tabIndex={0}
        role="application"
        aria-label="Skills cube. Keys R, L, U, D, F, B, M, E and S turn a layer; hold Shift to reverse."
        // No focus rectangle around the floating cube; keyboard focus shows as a caption hint.
        style={{ outline: 'none' }}
        onFocus={(e) => setKeysActive(e.currentTarget.matches(':focus-visible'))}
        onKeyDown={() => setKeysActive(true)}
        onBlur={() => setKeysActive(false)}
        className="relative -mt-6 h-[470px] sm:-mt-10 sm:h-[648px] md:-mt-16 md:h-[744px]">
        {mode === 'cube' && (
          <SkillsCube
            skills={skills}
            controllerRef={controllerRef}
            onFocus={onFocus}
            onFallback={onFallback}
            onHistory={onHistory}
            allowFallback={allowFallback}
            reducedMotion={reducedMotion}
          />
        )}
      </div>

      {/* Caption under the floating cube */}
      <div className="mx-auto mt-2 flex min-h-[132px] max-w-md flex-col items-center justify-end text-center" aria-live="polite">
        {focused ? (
          <>
            <p className={cn(label, 'flex items-center gap-2 text-muted')}>
              <span className="inline-block h-2 w-2" style={{ backgroundColor: focused.color }} />
              {focused.groupTitle}
            </p>
            <p className="mt-2 text-xl font-semibold tracking-tight text-ink">{focused.name}</p>
            <p className="mt-1 text-sm text-muted">{focused.description}</p>
            <p className="mt-3 text-sm text-ink">
              <span className={cn(label, 'mr-2 text-accent')}>Used in</span>
              {focused.projects.length ? focused.projects.join(', ') : 'Personal projects and coursework'}
            </p>
          </>
        ) : (
          <>
            <p className={cn(label, 'text-muted')}>
              {moves === 0 ? '27 pieces, sorted' : `${moves} ${moves === 1 ? 'move' : 'moves'} from sorted`}
            </p>
          </>
        )}
        {keysActive && <p className={cn(label, 'mt-3 text-accent')}>Keys on: R L U D F B M E S, Shift reverses</p>}
      </div>

      <div className="mt-3 flex flex-wrap justify-center gap-3">
        <button type="button" className={buttonVariants({ variant: 'outline', size: 'sm' })} onClick={() => controllerRef.current?.scramble()}>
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
