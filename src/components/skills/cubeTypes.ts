import type { Move } from '@/lib/cubePuzzle';

export type CubeSkill = {
  /** 0..26, group * 9 + index in group. */
  index: number;
  groupIndex: number;
  groupTitle: string;
  name: string;
  description: string;
  projects: string[];
  /** Logo files in /public/logos. */
  logos: string[];
  /** Brand colour; tints the piece's glass. */
  color: string;
};

export type CubeController = {
  scramble: () => void;
  sort: () => void;
  resetView: () => void;
  rotateView: () => void;
  move: (move: Move) => void;
};

export type FallbackReason = 'slow' | 'context-lost' | 'no-webgl2';

/** Colours of the two soft light pools under the cube (fake caustics). */
export const POOL_COLORS = ['#4F43DD', '#F38020'] as const;
