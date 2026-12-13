'use client';

import * as React from 'react';
import { Trophy } from 'lucide-react';
import { api } from '@/lib/api';
import { useCareerSession } from '@/lib/useCareer';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/Select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/Tabs';
import { ClubPageHero } from '@/components/ui/TouchlineShell';

export default function WorldLeaguesPage() {
  const { careerId, resolving } = useCareerSession();
  const [leagues, setLeagues] = React.useState<any[]>([]);
  const [selectedLeague, setSelectedLeague] = React.useState<string>('');
  const [leagueData, setLeagueData] = React.useState<any>(null);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    if (!careerId) return;
    api.getWorldLeagues(careerId).then((r) => {
      const list = r.leagues || [];
      setLeagues(list);
      if (list.length > 0) setSelectedLeague(list[0].id);
    }).finally(() => setLoading(false));
  }, [careerId]);

  React.useEffect(() => {
    if (!careerId || !selectedLeague) return;
    api.getWorldLeagueStandings(careerId, selectedLeague).then(setLeagueData);
  }, [careerId, selectedLeague]);

  if (resolving || loading) return <div className="p-6 text-muted-foreground">Loading world leagues...</div>;

  const standings = leagueData?.standings || [];
  const fixtures = leagueData?.fixtures || [];
  const topPlayers = leagueData?.topPlayers || [];

  return (
    <div className="space-y-6">
      <ClubPageHero
        eyebrow="Global Football"
        title="World Leagues"
        subtitle="Live standings, match schedules, and top-rated performers across global divisions"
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
        actions={
          <Select value={selectedLeague} onValueChange={setSelectedLeague}>
            <SelectTrigger className="w-[260px] rounded-xl border-white/15 bg-white/5">
              <SelectValue placeholder="Select League" />
            </SelectTrigger>
            <SelectContent className="glass-popover border-white/15">
              {leagues.map((l) => (
                <SelectItem key={l.id} value={l.id}>{l.name} ({l.country})</SelectItem>
              ))}
            </SelectContent>
          </Select>
        }
      />

      <Tabs defaultValue="table" className="space-y-4">
        <TabsList>
          <TabsTrigger value="table">League Table</TabsTrigger>
          <TabsTrigger value="fixtures">Fixtures ({fixtures.length})</TabsTrigger>
          <TabsTrigger value="players">Top Rated Players</TabsTrigger>
        </TabsList>

        <TabsContent value="table">
          <Card>
            <CardContent className="overflow-x-auto p-0">
              <table className="w-full text-sm">
                <thead className="border-b bg-muted/40 text-left">
                  <tr>
                    <th className="p-3">#</th>
                    <th className="p-3">Club</th>
                    <th className="p-3">P</th>
                    <th className="p-3">W</th>
                    <th className="p-3">D</th>
                    <th className="p-3">L</th>
                    <th className="p-3">GF</th>
                    <th className="p-3">GA</th>
                    <th className="p-3">GD</th>
                    <th className="p-3 font-bold">Pts</th>
                  </tr>
                </thead>
                <tbody>
                  {standings.map((row: any) => (
                    <tr key={row.club_id} className="border-b last:border-0 hover:bg-muted/20">
                      <td className="p-3 font-medium">{row.position}</td>
                      <td className="p-3 font-semibold">{row.club_name}</td>
                      <td className="p-3">{row.played}</td>
                      <td className="p-3">{row.won}</td>
                      <td className="p-3">{row.drawn}</td>
                      <td className="p-3">{row.lost}</td>
                      <td className="p-3">{row.gf}</td>
                      <td className="p-3">{row.ga}</td>
                      <td className="p-3">{row.gd}</td>
                      <td className="p-3 font-bold">{row.points}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="fixtures" className="space-y-2">
          {fixtures.map((f: any) => (
            <Card key={f.id}>
              <CardContent className="flex items-center justify-between py-3 text-sm">
                <span className="text-xs text-muted-foreground">{f.date} · {f.round_name}</span>
                <div className="font-semibold">
                  {f.home_club_name} {f.status === 'finished' ? `${f.home_score} - ${f.away_score}` : 'vs'} {f.away_club_name}
                </div>
                <Badge variant={f.status === 'finished' ? 'default' : 'outline'}>{f.status}</Badge>
              </CardContent>
            </Card>
          ))}
        </TabsContent>

        <TabsContent value="players" className="grid gap-3 md:grid-cols-2">
          {topPlayers.map((p: any) => (
            <Card key={p.id}>
              <CardContent className="flex items-center justify-between py-3">
                <div>
                  <div className="font-semibold">{p.full_name}</div>
                  <div className="text-xs text-muted-foreground">{p.club_name} · {p.position}</div>
                </div>
                <Badge>{p.overall} OVR</Badge>
              </CardContent>
            </Card>
          ))}
        </TabsContent>
      </Tabs>
    </div>
  );
}
