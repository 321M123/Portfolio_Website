import { skillGroups, type Skill } from '@/data/skills';

/** One tint per skill group (cycles if more groups are added). Matches --ink / --accent. */
export const GROUP_TINTS = ['#111111', '#3A5A7A', '#6B7F94'];

export const tintFor = (groupIndex: number) => GROUP_TINTS[groupIndex % GROUP_TINTS.length];

export type FlatSkill = Skill & { groupIndex: number; groupTitle: string };

/** All skills, flattened, read from the data file only. */
export const flatSkills: FlatSkill[] = skillGroups.flatMap((group, groupIndex) =>
  group.skills.map((skill) => ({ ...skill, groupIndex, groupTitle: group.title }))
);

/** Auto-cycle order: interleave the groups so consecutive words alternate tint. */
export const cycleOrder: FlatSkill[] = (() => {
  const lists = skillGroups.map((_, gi) => flatSkills.filter((s) => s.groupIndex === gi));
  const longest = Math.max(0, ...lists.map((l) => l.length));
  const out: FlatSkill[] = [];
  for (let i = 0; i < longest; i++) for (const l of lists) if (l[i]) out.push(l[i]);
  return out;
})();
