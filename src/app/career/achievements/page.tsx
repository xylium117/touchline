'use client';

import * as React from 'react';
import { CheckCircle2, Lock, Trophy } from 'lucide-react';
import { api } from '@/lib/api';
import { useCareerSession } from '@/lib/useCareer';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Progress } from '@/components/ui/Progress';
import { ClubPageHero } from '@/components/ui/TouchlineShell';

export default function AchievementsPage() {
  const { careerId, resolving } = useCareerSession();
  const [achievements, setAchievements] = React.useState<any[]>([]);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    if (!careerId) return;
    api.getAchievements(careerId).then((r) => setAchievements(r.achievements || [])).finally(() => setLoading(false));
  }, [careerId]);

  if (resolving || loading) return <div className="p-6 text-muted-foreground">Loading achievements...</div>;

  const unlockedCount = achievements.filter((a) => a.unlocked_at).length;

  return (
    <div className="space-y-6">
      <ClubPageHero
        eyebrow={`${unlockedCount} / ${achievements.length} Unlocked`}
        title="Achievements"
        subtitle="Event-driven managerial milestones earned across your career"
        leading={
          <div
            className="flex h-14 w-14 items-center justify-center rounded-2xl border border-white/15"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--club-primary) 18%, transparent)',
              color: 'var(--club-primary)',
            }}
          >
            <Trophy className="h-7 w-7" />
          </div>
        }
      />

      <div className="grid gap-4 md:grid-cols-2">
        {achievements.map((a) => {
          const unlocked = Boolean(a.unlocked_at);
          return (
            <Card key={a.id} className={unlocked ? 'border-primary/50' : 'opacity-85'}>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="flex items-center gap-2 text-base">
                  {unlocked ? <CheckCircle2 className="h-5 w-5 text-green-500" /> : <Lock className="h-5 w-5 text-muted-foreground" />}
                  {a.title}
                </CardTitle>
                <Badge variant={unlocked ? 'default' : 'outline'}>{a.category}</Badge>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-sm text-muted-foreground">{a.description}</p>
                <div className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span>Progress: {a.progress} / {a.target}</span>
                    {unlocked && <span className="text-green-500">Unlocked {a.unlocked_at}</span>}
                  </div>
                  <Progress value={(a.progress / Math.max(1, a.target)) * 100} />
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
