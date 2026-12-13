'use client';

import * as React from 'react';
import { Award, Trophy } from 'lucide-react';
import { api } from '@/lib/api';
import { useCareerSession } from '@/lib/useCareer';
import { formatCurrency } from '@/lib/formatters';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { ClubPageHero } from '@/components/ui/TouchlineShell';

export default function WorldCompetitionsPage() {
  const { careerId, resolving } = useCareerSession();
  const [data, setData] = React.useState<any>(null);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    if (!careerId) return;
    api.getWorldCompetitions(careerId).then(setData).finally(() => setLoading(false));
  }, [careerId]);

  if (resolving || loading) return <div className="p-6 text-muted-foreground">Loading competitions...</div>;

  const comps = data?.competitions || [];
  const winners = data?.winners || [];

  return (
    <div className="space-y-6">
      <ClubPageHero
        eyebrow="Tournaments & Cups"
        title="World Competitions"
        subtitle="Domestic leagues, knockout cups, and continental championships"
        leading={
          <div
            className="flex h-14 w-14 items-center justify-center rounded-2xl border border-white/15"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--club-primary) 18%, transparent)',
              color: 'var(--club-primary)',
            }}
          >
            <Award className="h-7 w-7" />
          </div>
        }
      />

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {comps.map((c: any) => (
          <Card key={c.id}>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="flex items-center gap-2 text-base">
                <Award className="h-4 w-4 text-primary" />
                {c.name}
              </CardTitle>
              <Badge variant="outline">{c.comp_type}</Badge>
            </CardHeader>
            <CardContent className="space-y-1 text-sm text-muted-foreground">
              <div>Region: <span className="font-medium text-foreground">{c.nation || 'International'}</span></div>
              <div>Reputation: <span className="font-medium text-foreground">{c.reputation}</span></div>
              <div>Prize Pool: <span className="font-medium text-foreground">{formatCurrency(c.prize_pool)}</span></div>
            </CardContent>
          </Card>
        ))}
      </div>

      {winners.length > 0 && (
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><Trophy className="h-5 w-5" /> Recent Winners</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {winners.map((w: any) => (
              <div key={w.id} className="flex items-center justify-between border-b pb-2 text-sm last:border-0">
                <span className="font-semibold">{w.holder_name}</span>
                <span className="text-muted-foreground">{w.season_id} · {w.display_value}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
