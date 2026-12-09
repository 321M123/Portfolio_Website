import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { TechBadge } from '@/components/ui/tech-badge';
import { skillGroups } from '@/data/skills';

/** The original two-card grid. Used as the reduced-motion fallback for the skills storm. */
export function SkillCards() {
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
