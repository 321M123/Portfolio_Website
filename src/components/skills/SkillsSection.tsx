'use client';

import dynamic from 'next/dynamic';
import { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { SkillCards } from './SkillCards';
import { Legend, PillInner, pillClass, stormItems } from './SkillPill';

/** Static stand-in shown during SSR and while the physics chunk loads: same box, pills wrapped in rows. */
function StormPlaceholder() {
  return (
    <div>
      <div className="relative flex min-h-[440px] sm:min-h-[380px] flex-wrap content-center items-center justify-center gap-2.5 rounded-sm border border-rule p-6">
        {stormItems.map(({ skill, tone }) => (
          <span key={skill.id} className={pillClass(tone)}>
            <PillInner icon={skill.icon} name={skill.name} />
          </span>
        ))}
      </div>
      <div className="min-h-[112px]" />
    </div>
  );
}

const SkillStorm = dynamic(() => import('./SkillStorm'), { ssr: false, loading: () => <StormPlaceholder /> });

export function SkillsSection() {
  // null until mounted, so the server render and the first client render match.
  const [reducedMotion, setReducedMotion] = useState<boolean | null>(null);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReducedMotion(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  if (reducedMotion) return <SkillCards />;

  return (
    <Card className="mt-32 mb-12 py-6 px-2 sm:px-4 md:px-8">
      <CardHeader className="gap-3 px-4 sm:px-6">
        <CardTitle className="text-ink text-2xl font-bold tracking-tight">Skills</CardTitle>
        <Legend />
      </CardHeader>
      <CardContent className="px-2 sm:px-6">
        {reducedMotion === null ? <StormPlaceholder /> : <SkillStorm />}
      </CardContent>
    </Card>
  );
}
