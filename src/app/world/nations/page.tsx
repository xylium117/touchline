'use client';

import * as React from 'react';
import { Globe } from 'lucide-react';
import { api } from '@/lib/api';
import { useCareerSession } from '@/lib/useCareer';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { ClubPageHero } from '@/components/ui/TouchlineShell';

export default function WorldNationsPage() {
  const { careerId, resolving } = useCareerSession();
  const [nations, setNations] = React.useState<any[]>([]);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    if (!careerId) return;
    api.getWorldNations(careerId).then((r) => setNations(r.nations || [])).finally(() => setLoading(false));
  }, [careerId]);

  if (resolving || loading) return <div className="p-6 text-muted-foreground">Loading nations...</div>;

  return (
    <div className="space-y-6">
      <ClubPageHero
        eyebrow="International Football"
        title="Football Nations"
        subtitle="Global football associations, FIFA ranking points, and youth production ratings"
        leading={
          <div
            className="flex h-14 w-14 items-center justify-center rounded-2xl border border-white/15"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--club-primary) 18%, transparent)',
              color: 'var(--club-primary)',
            }}
          >
            <Globe className="h-7 w-7" />
          </div>
        }
      />

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {nations.map((n, i) => (
          <Card key={n.id}>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="flex items-center gap-2 text-base">
                <Globe className="h-4 w-4 text-primary" />
                #{i + 1} {n.name}
              </CardTitle>
              <Badge variant="outline">{n.confederation}</Badge>
            </CardHeader>
            <CardContent className="space-y-1 text-sm text-muted-foreground">
              <div>Ranking Points: <span className="font-medium text-foreground">{Math.round(n.ranking_points)}</span></div>
              <div>Youth Rating: <span className="font-medium text-foreground">{n.youth_rating}/100</span></div>
              <div>Clubs: <span className="font-medium text-foreground">{n.club_count}</span> · Leagues: <span className="font-medium text-foreground">{n.league_count}</span></div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
