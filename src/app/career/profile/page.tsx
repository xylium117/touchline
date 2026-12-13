'use client';

import * as React from 'react';
import { Award, Shield, Trophy, User } from 'lucide-react';
import { api } from '@/lib/api';
import { useCareerSession } from '@/lib/useCareer';
import { formatCurrency } from '@/lib/formatters';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Progress } from '@/components/ui/Progress';
import { ClubPageHero, GlassMetricTile } from '@/components/ui/TouchlineShell';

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
    <div className="space-y-6">
      <ClubPageHero
        eyebrow={`Reputation ${mgr.reputation ?? 60}`}
        title={mgr.full_name || 'Manager Profile'}
        subtitle={`${mgr.nationality || ''} · ${mgr.coaching_license || ''} · ${mgr.tactical_style || ''} (${mgr.preferred_formation || '4-3-3'})`}
        leading={
          <div
            className="flex h-14 w-14 items-center justify-center rounded-2xl border border-white/15"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--club-primary) 18%, transparent)',
              color: 'var(--club-primary)',
            }}
          >
            <User className="h-7 w-7" />
          </div>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <GlassMetricTile label="Current Club" value={club.name || 'Unattached'} icon={<Shield className="h-5 w-5" />} delay={0.04} />
        <GlassMetricTile label="Matches Managed" value={matches} icon={<Trophy className="h-5 w-5" />} delay={0.08} />
        <GlassMetricTile label="Win Rate" value={`${winRate}%`} icon={<Award className="h-5 w-5" />} delay={0.12} />
        <GlassMetricTile label="Weekly Wage" value={formatCurrency(contract.weekly_wage || mgr.wage || 0)} icon={<User className="h-5 w-5" />} delay={0.16} />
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
