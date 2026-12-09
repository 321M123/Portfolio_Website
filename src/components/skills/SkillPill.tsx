import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { skillGroups, type Skill } from '@/data/skills';

/** Group 0 is drawn in ink, every other group in the accent colour. */
export type PillTone = 'ink' | 'accent';

export type StormItem = {
  skill: Skill;
  groupId: string;
  groupTitle: string;
  tone: PillTone;
};

/** Flat list of every skill, read straight from the data file (adding skills is a data-only change). */
export const stormItems: StormItem[] = skillGroups.flatMap((group, gi) =>
  group.skills.map((skill) => ({
    skill,
    groupId: group.id,
    groupTitle: group.title,
    tone: gi === 0 ? ('ink' as const) : ('accent' as const),
  }))
);

export function pillClass(tone: PillTone, pinned = false) {
  return cn(
    'inline-flex select-none items-center gap-1 sm:gap-1.5 whitespace-nowrap rounded-sm border bg-field',
    'px-2 py-1 sm:px-2.5 font-mono text-[10px] sm:text-[11px] uppercase leading-none tracking-[0.12em] sm:tracking-[0.14em]',
    'transition-[background-color,box-shadow,border-color] duration-200',
    '[&_svg]:size-3 sm:[&_svg]:size-3.5 [&_svg]:shrink-0',
    tone === 'ink' ? 'border-ink/80 text-ink [&_svg]:text-ink' : 'border-accent text-accent [&_svg]:text-accent',
    pinned && 'border-accent bg-[color-mix(in_srgb,var(--accent)_8%,var(--field))] shadow-[0_0_0_1px_var(--accent),0_0_0_4px_color-mix(in_srgb,var(--accent)_18%,transparent)]'
  );
}

export function PillInner({ icon, name }: { icon: ReactNode; name: string }) {
  return (
    <>
      <span aria-hidden="true" className="inline-flex items-center text-[11px] sm:text-xs leading-none">
        {icon}
      </span>
      <span>{name}</span>
    </>
  );
}

export function Legend() {
  return (
    <ul className="flex flex-wrap items-center gap-x-5 gap-y-2 font-mono text-[10px] uppercase tracking-[0.16em] text-muted">
      {skillGroups.map((group, gi) => (
        <li key={group.id} className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className={cn('inline-block size-2.5 rounded-[1px] border', gi === 0 ? 'border-ink' : 'border-accent bg-accent/15')}
          />
          {group.title}
        </li>
      ))}
    </ul>
  );
}
