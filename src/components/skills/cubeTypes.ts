import type { Move } from '@/lib/cubePuzzle';

export type CubeSkill = {
  /** 0..26, group * 9 + index in group. */
  index: number;
  groupIndex: number;
  groupTitle: string;
  name: string;
  description: string;
  projects: string[];
};

export type CubeController = {
  scramble: () => void;
  sort: () => void;
  resetView: () => void;
  rotateView: () => void;
  move: (move: Move) => void;
};

export type FallbackReason = 'slow' | 'context-lost';

/** Tints per group: graphite, accent slate blue, warm muted amber. */
export const GROUP_TINTS = ['#1f2933', '#3a5a7a', '#9a6b2f'] as const;
