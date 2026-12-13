'use client';

import * as React from 'react';
import { Award, Shield, Trophy, User } from 'lucide-react';
import { api } from '@/lib/api';
import { useCareerSession } from '@/lib/useCareer';
import { formatCurrency } from '@/lib/formatters';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Progress } from '@/components/ui/Progress';

export default function ManagerProfilePage() {
  const { careerId, resolving } = useCareerSession();
  const [data, setData] = React.useState<any>(null);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    if (!careerId) return;
    api.getCareerProfile(careerId).then(setData).finally(() => setLoading(false));
  }, [careerId]);

  if (resolving || loading) return <div className="p-6 text-muted-foreground">Loading manager profile...</div>;

  const mgr = data?.manager || {};
  const club = data?.club || {};
  const contract = data?.contract || {};
  const stats = mgr.stats_json ? JSON.parse(mgr.stats_json) : {};
  const attrs = mgr.attributes_json ? JSON.parse(mgr.attributes_json) : {};
  const matches = stats.matches || 0;
  const winRate = matches > 0 ? Math.round(((stats.wins || 0) / matches) * 100) : 0;

  return (
    <div className="space-y-6 p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-primary/15 text-primary">
            <User className="h-8 w-8" />
          </div>
          <div>
            <h1 className="text-3xl font-bold tracking-tight">{mgr.full_name}</h1>
            <p className="text-muted-foreground">
              {mgr.nationality} · {mgr.coaching_license} · {mgr.tactical_style} ({mgr.preferred_formation})
            </p>
          </div>
        </div>
        <Badge className="text-sm">Reputation: {mgr.reputation}</Badge>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <Card><CardHeader className="pb-2"><CardTitle className="text-sm text-muted-foreground">Current Club</CardTitle></CardHeader><CardContent className="text-xl font-bold">{club.name || 'Unattached'}</CardContent></Card>
        <Card><CardHeader className="pb-2"><CardTitle className="text-sm text-muted-foreground">Matches Managed</CardTitle></CardHeader><CardContent className="text-xl font-bold">{matches}</CardContent></Card>
        <Card><CardHeader className="pb-2"><CardTitle className="text-sm text-muted-foreground">Win Percentage</CardTitle></CardHeader><CardContent className="text-xl font-bold">{winRate}%</CardContent></Card>
        <Card><CardHeader className="pb-2"><CardTitle className="text-sm text-muted-foreground">Weekly Wage</CardTitle></CardHeader><CardContent className="text-xl font-bold">{formatCurrency(contract.weekly_wage || mgr.wage || 0)}</CardContent></Card>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><Award className="h-5 w-5" /> Managerial Attributes</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {Object.entries(attrs).map(([k, v]) => (
              <div key={k} className="space-y-1">
                <div className="flex justify-between text-sm capitalize">
                  <span>{k.replace(/([A-Z])/g, ' $1')}</span>
                  <span className="font-semibold">{String(v)} / 20</span>
                </div>
                <Progress value={(Number(v) / 20) * 100} />
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><Trophy className="h-5 w-5" /> Career Record</CardTitle></CardHeader>
          <CardContent className="grid grid-cols-2 gap-4 text-sm">
            <div><span className="text-muted-foreground">Wins:</span> <span className="font-bold">{stats.wins || 0}</span></div>
            <div><span className="text-muted-foreground">Draws:</span> <span className="font-bold">{stats.draws || 0}</span></div>
            <div><span className="text-muted-foreground">Losses:</span> <span className="font-bold">{stats.losses || 0}</span></div>
            <div><span className="text-muted-foreground">Trophies:</span> <span className="font-bold">{stats.trophies || 0}</span></div>
            <div><span className="text-muted-foreground">Goals For:</span> <span className="font-bold">{stats.goalsFor || 0}</span></div>
            <div><span className="text-muted-foreground">Goals Against:</span> <span className="font-bold">{stats.goalsAgainst || 0}</span></div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
