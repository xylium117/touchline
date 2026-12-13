'use client';

import * as React from 'react';
import { Award, Building2, Star, Trophy, User } from 'lucide-react';
import { api } from '@/lib/api';
import { useCareerSession } from '@/lib/useCareer';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';

export default function HallOfFamePage() {
  const { careerId, resolving } = useCareerSession();
  const [data, setData] = React.useState<any>(null);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    if (!careerId) return;
    api.getHallOfFame(careerId).then(setData).finally(() => setLoading(false));
  }, [careerId]);

  if (resolving || loading) return <div className="p-6 text-muted-foreground">Loading Hall of Fame...</div>;

  const managers = data?.managers || [];
  const players = data?.players || [];
  const clubs = data?.clubs || [];
  const records = data?.records || [];

  return (
    <div className="space-y-6 p-6">
      <div className="flex items-center gap-3">
        <Star className="h-8 w-8 text-yellow-500" />
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Hall of Fame</h1>
          <p className="text-muted-foreground">Legendary managers, elite players, historic clubs, and season records</p>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><User className="h-5 w-5" /> Top Managers</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm">
            {managers.map((m: any, i: number) => (
              <div key={m.id} className="flex items-center justify-between border-b pb-2 last:border-0">
                <span>#{i + 1} <strong>{m.full_name}</strong> ({m.nationality})</span>
                <Badge>Rep {m.reputation}</Badge>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><Building2 className="h-5 w-5" /> Legendary Clubs</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm">
            {clubs.map((c: any, i: number) => (
              <div key={c.id} className="flex items-center justify-between border-b pb-2 last:border-0">
                <span>#{i + 1} <strong>{c.name}</strong> ({c.nation})</span>
                <Badge variant="outline">Rep {c.reputation}</Badge>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><Award className="h-5 w-5" /> Elite Players</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm">
            {players.map((p: any, i: number) => (
              <div key={p.id} className="flex items-center justify-between border-b pb-2 last:border-0">
                <span>#{i + 1} <strong>{p.full_name}</strong> ({p.position})</span>
                <Badge>{p.overall} OVR</Badge>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><Trophy className="h-5 w-5" /> Season Champions & Records</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm">
            {records.length === 0 ? (
              <p className="text-muted-foreground">Complete a season to immortalize champions here.</p>
            ) : records.map((r: any) => (
              <div key={r.id} className="flex items-center justify-between border-b pb-2 last:border-0">
                <span><strong>{r.holder_name}</strong> ({r.season_id})</span>
                <span className="text-muted-foreground">{r.display_value}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
