'use client';

import * as React from 'react';
import { Activity, BarChart3, BookOpen, Network, Target, Trophy, Users } from 'lucide-react';
import { api } from '@/lib/api';
import { useCareerSession } from '@/lib/useCareer';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/Tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/Select';
import { PitchMap } from '@/components/analytics/PitchMap';
import { PercentileBar, RadarChart, TrendLineChart } from '@/components/analytics/AnalyticsCharts';
import { ClubPageHero, GlassMetricTile } from '@/components/ui/TouchlineShell';

export default function AnalyticsHubPage() {
  const { careerId, resolving } = useCareerSession();
  const [teamData, setTeamData] = React.useState<any>(null);
  const [teamAdvanced, setTeamAdvanced] = React.useState<any>(null);
  const [venue, setVenue] = React.useState<'all' | 'home' | 'away'>('all');
  const [metrics, setMetrics] = React.useState<any[]>([]);
  const [metricCategories, setMetricCategories] = React.useState<string[]>([]);
  const [metricCategory, setMetricCategory] = React.useState<string>('all');
  const [fullStats, setFullStats] = React.useState<any>(null);
  const [clubOps, setClubOps] = React.useState<any>(null);
  const [allTimeRecs, setAllTimeRecs] = React.useState<any>(null);
  const [selectedMatchId, setSelectedMatchId] = React.useState<string>('');
  const [matchData, setMatchData] = React.useState<any>(null);
  const [tacticalFeedback, setTacticalFeedback] = React.useState<any>(null);
  const [pitchMode, setPitchMode] = React.useState<'shots' | 'network' | 'defensive' | 'heatmap'>('shots');

  const [players, setPlayers] = React.useState<any[]>([]);
  const [playerA, setPlayerA] = React.useState<string>('');
  const [playerB, setPlayerB] = React.useState<string>('');
  const [compareData, setCompareData] = React.useState<any[]>([]);

  const [leagues, setLeagues] = React.useState<any[]>([]);
  const [selectedLeague, setSelectedLeague] = React.useState<string>('');
  const [compData, setCompData] = React.useState<any>(null);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    if (!careerId) return;
    setLoading(true);
    Promise.all([
      api.getTeamAnalytics(careerId, 'user', venue),
      api.getTeamAdvancedAnalytics(careerId, 'user', venue),
      api.searchMarketPlayers(careerId, { pageSize: '30' }),
      api.getWorldLeagues(careerId),
      api.getAnalyticsMetrics(careerId, 'all'),
      api.getFullTeamStats(careerId, 'user', venue),
      api.getFullClubOperationsStats(careerId, 'user'),
      api.getFullAllTimeRecords(careerId),
    ])
      .then(([team, adv, market, lgs, met, fullS, ops, recs]) => {
        setTeamData(team);
        setTeamAdvanced(adv);
        setFullStats(fullS);
        setClubOps(ops);
        setAllTimeRecs(recs);
        const recents = team?.recentMatches || [];
        if (recents.length > 0 && !selectedMatchId) setSelectedMatchId(recents[0].id);
        const plist = market?.items || [];
        setPlayers(plist);
        if (plist.length >= 2 && !playerA) {
          setPlayerA(plist[0].id);
          setPlayerB(plist[1].id);
        }
        const llist = lgs?.leagues || [];
        setLeagues(llist);
        if (llist.length > 0 && !selectedLeague) setSelectedLeague(llist[0].id);
        setMetrics(met?.metrics || []);
        setMetricCategories(met?.categories || []);
      })
      .finally(() => setLoading(false));
  }, [careerId, venue]);

  React.useEffect(() => {
    if (!careerId || !selectedMatchId) return;
    Promise.all([
      api.getMatchAnalytics(careerId, selectedMatchId),
      api.getTacticalFeedback(careerId, selectedMatchId),
    ]).then(([m, fb]) => {
      setMatchData(m);
      setTacticalFeedback(fb);
    });
  }, [careerId, selectedMatchId]);

  React.useEffect(() => {
    if (!careerId || !playerA) return;
    const ids = [playerA, playerB].filter(Boolean);
    api.comparePlayersAnalytics(careerId, ids).then((r) => setCompareData(r.players || []));
  }, [careerId, playerA, playerB]);

  React.useEffect(() => {
    if (!careerId || !selectedLeague) return;
    api.getCompetitionAnalytics(careerId, selectedLeague).then(setCompData);
  }, [careerId, selectedLeague]);

  if (resolving || loading) return <div className="p-6 text-muted-foreground">Loading football analytics...</div>;

  const core = teamData?.core || {};
  const exp = teamData?.expected || {};
  const poss = teamData?.possession || {};
  const def = teamData?.defensive || {};
  const phys = teamData?.physical || {};

  const pA = compareData[0];
  const pB = compareData[1];
  const radarAxes = pA
    ? [
        { label: 'xG/90', valueA: pA.percentiles?.xgPer90 ?? 50, valueB: pB?.percentiles?.xgPer90 ?? 50 },
        { label: 'xA/90', valueA: pA.percentiles?.xaPer90 ?? 50, valueB: pB?.percentiles?.xaPer90 ?? 50 },
        { label: 'Shots/90', valueA: pA.percentiles?.shotsPer90 ?? 50, valueB: pB?.percentiles?.shotsPer90 ?? 50 },
        { label: 'Prog Pass', valueA: pA.percentiles?.progPassesPer90 ?? 50, valueB: pB?.percentiles?.progPassesPer90 ?? 50 },
        { label: 'Tackles', valueA: pA.percentiles?.tacklesPer90 ?? 50, valueB: pB?.percentiles?.tacklesPer90 ?? 50 },
        { label: 'Interc.', valueA: pA.percentiles?.interceptionsPer90 ?? 50, valueB: pB?.percentiles?.interceptionsPer90 ?? 50 },
      ]
    : [];

  const homeNet = matchData?.match ? matchData.passingNetworks?.[matchData.match.home_club_id] : undefined;
  const homeStruct = matchData?.match ? matchData.structure?.[matchData.match.home_club_id] : undefined;

  return (
    <div className="space-y-6">
      <ClubPageHero
        eyebrow="Statistical Intelligence"
        title="Football Analytics & Telemetry"
        subtitle="Spatial match events, calibrated xG/xA, passing networks, PPDA pressing, and 16-domain statistics"
        leading={
          <div
            className="flex h-14 w-14 items-center justify-center rounded-2xl border border-white/15"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--club-primary) 18%, transparent)',
              color: 'var(--club-primary)',
            }}
          >
            <BarChart3 className="h-7 w-7" />
          </div>
        }
      />

      <Tabs defaultValue="team" className="space-y-4">
        <TabsList className="rounded-2xl border border-white/10 bg-card/55 backdrop-blur-xl p-1 h-auto flex-wrap">
          <TabsTrigger value="team"><BarChart3 className="mr-1.5 h-4 w-4" /> Team Analytics</TabsTrigger>
          <TabsTrigger value="match"><Network className="mr-1.5 h-4 w-4" /> Match Centre & Pitch</TabsTrigger>
          <TabsTrigger value="players"><Users className="mr-1.5 h-4 w-4" /> Player Comparison</TabsTrigger>
          <TabsTrigger value="league"><Trophy className="mr-1.5 h-4 w-4" /> League xG & Leaders</TabsTrigger>
          <TabsTrigger value="domains"><Activity className="mr-1.5 h-4 w-4" /> 16-Domain Deep Stats</TabsTrigger>
          <TabsTrigger value="catalogue"><BookOpen className="mr-1.5 h-4 w-4" /> Metric Catalogue</TabsTrigger>
        </TabsList>

        {/* TAB 1: TEAM ANALYTICS */}
        <TabsContent value="team" className="space-y-4">
          <div className="flex items-center gap-2">
            {(['all', 'home', 'away'] as const).map((v) => (
              <Badge
                key={v}
                variant={venue === v ? 'default' : 'outline'}
                className="cursor-pointer capitalize px-3 py-1 rounded-full"
                onClick={() => setVenue(v)}
              >
                {v === 'all' ? 'All Venues' : v}
              </Badge>
            ))}
          </div>

          <div className="grid gap-4 md:grid-cols-4">
            <GlassMetricTile label="Matches & Win %" value={`${core.played || 0} (${core.winPct || 0}%)`} icon={<Trophy className="h-5 w-5" />} delay={0.04} />
            <GlassMetricTile label="xG / xGA" value={`${exp.xg || 0} / ${exp.xga || 0}`} icon={<Target className="h-5 w-5" />} delay={0.08} />
            <GlassMetricTile label="Pass Accuracy" value={`${poss.passAccuracy || 0}%`} icon={<Network className="h-5 w-5" />} delay={0.12} />
            <GlassMetricTile label="Avg Distance" value={`${phys.avgDistancePerMatchKm || 0} km`} icon={<Activity className="h-5 w-5" />} delay={0.16} />
          </div>

          {teamAdvanced && (
            <div className="grid gap-4 md:grid-cols-5">
              <Card><CardHeader className="pb-1"><CardTitle className="text-xs text-muted-foreground">Expected Points (xPTS)</CardTitle></CardHeader><CardContent className="metric-value text-lg">{teamAdvanced.xpts}</CardContent></Card>
              <Card><CardHeader className="pb-1"><CardTitle className="text-xs text-muted-foreground">PPDA (Pressing)</CardTitle></CardHeader><CardContent className="metric-value text-lg">{teamAdvanced.ppda}</CardContent></Card>
              <Card><CardHeader className="pb-1"><CardTitle className="text-xs text-muted-foreground">Field Tilt</CardTitle></CardHeader><CardContent className="metric-value text-lg">{teamAdvanced.fieldTilt}%</CardContent></Card>
              <Card><CardHeader className="pb-1"><CardTitle className="text-xs text-muted-foreground">xT Added (Passes)</CardTitle></CardHeader><CardContent className="metric-value text-lg">{teamAdvanced.xtAdded}</CardContent></Card>
              <Card><CardHeader className="pb-1"><CardTitle className="text-xs text-muted-foreground">Goals Prevented (PSxG)</CardTitle></CardHeader><CardContent className="metric-value text-lg">{teamAdvanced.goalsPrevented}</CardContent></Card>
            </div>
          )}

          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader><CardTitle className="section-title">xG vs Actual Goals Trend</CardTitle></CardHeader>
              <CardContent><TrendLineChart data={teamData?.trend || []} /></CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle className="section-title">Possession & Defensive Breakdown</CardTitle></CardHeader>
              <CardContent className="grid grid-cols-2 gap-4 text-sm font-num">
                <div>Avg Possession: <strong>{core.avgPossession || 0}%</strong></div>
                <div>Clean Sheets: <strong>{core.cleanSheets || 0}</strong></div>
                <div>Progressive Passes: <strong>{poss.progressivePasses || 0}</strong></div>
                <div>Key Passes: <strong>{poss.keyPasses || 0}</strong></div>
                <div>Tackles: <strong>{def.tackles || 0}</strong></div>
                <div>Interceptions: <strong>{def.interceptions || 0}</strong></div>
                <div>Pressures: <strong>{def.pressures || 0}</strong></div>
                <div>Goals - xG: <strong>{exp.goalsMinusXG || 0}</strong></div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* TAB 2: MATCH CENTRE & SPATIAL PITCH */}
        <TabsContent value="match" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <Select value={selectedMatchId} onValueChange={setSelectedMatchId}>
              <SelectTrigger className="w-[320px]"><SelectValue placeholder="Select a simulated match" /></SelectTrigger>
              <SelectContent>
                {(teamData?.recentMatches || []).map((m: any) => (
                  <SelectItem key={m.id} value={m.id}>
                    {m.date} · {m.home_score}-{m.away_score} (xG {Number(m.home_xg).toFixed(2)}-{Number(m.away_xg).toFixed(2)})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <div className="flex gap-2">
              {(['shots', 'network', 'defensive', 'heatmap'] as const).map((m) => (
                <Badge
                  key={m}
                  variant={pitchMode === m ? 'default' : 'outline'}
                  className="cursor-pointer capitalize px-3 py-1"
                  onClick={() => setPitchMode(m)}
                >
                  {m === 'network' ? 'Passing Network' : m}
                </Badge>
              ))}
            </div>
          </div>

          {!matchData ? (
            <Card><CardContent className="py-10 text-center text-muted-foreground">Simulate a match to inspect spatial xG shot maps and passing networks.</CardContent></Card>
          ) : (
            <div className="grid gap-6 lg:grid-cols-12">
              <Card className="lg:col-span-8">
                <CardHeader className="pb-2">
                  <CardTitle className="flex items-center justify-between text-base">
                    <span>{matchData.match.home_name} {matchData.match.home_score} - {matchData.match.away_score} {matchData.match.away_name}</span>
                    <span className="font-num text-xs text-muted-foreground">
                      xG {Number(matchData.match.home_xg).toFixed(2)} - {Number(matchData.match.away_xg).toFixed(2)}
                    </span>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <PitchMap
                    mode={pitchMode}
                    shots={matchData.shots || []}
                    network={homeNet}
                    defensiveActions={matchData.defensiveActions || []}
                  />
                </CardContent>
              </Card>

              <div className="space-y-4 lg:col-span-4">
                <Card>
                  <CardHeader className="pb-2"><CardTitle className="text-base">Structural Compactness</CardTitle></CardHeader>
                  <CardContent className="space-y-2 text-sm font-num">
                    <div className="flex justify-between"><span>Team Length</span><strong>{homeStruct?.teamLength || 0} m</strong></div>
                    <div className="flex justify-between"><span>Team Width</span><strong>{homeStruct?.teamWidth || 0} m</strong></div>
                    <div className="flex justify-between"><span>Avg Line Height</span><strong>{homeStruct?.avgHeight || 52.5} m</strong></div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="flex items-center justify-between text-base">
                      <span className="flex items-center gap-1.5"><Target className="h-4 w-4 text-primary" /> Tactical Feedback</span>
                      {tacticalFeedback && <Badge className="font-num">{tacticalFeedback.effectiveness}%</Badge>}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2 text-xs text-muted-foreground">
                    {(tacticalFeedback?.observations || []).length === 0 ? (
                      <p>No tactical observations recorded.</p>
                    ) : (
                      tacticalFeedback.observations.map((obs: string, i: number) => <p key={i}>• {obs}</p>)
                    )}
                  </CardContent>
                </Card>
              </div>
            </div>
          )}
        </TabsContent>

        {/* TAB 3: PLAYER COMPARISON & PERCENTILES */}
        <TabsContent value="players" className="space-y-4">
          <div className="flex flex-wrap gap-4">
            <Select value={playerA} onValueChange={setPlayerA}>
              <SelectTrigger className="w-[240px]"><SelectValue placeholder="Player A" /></SelectTrigger>
              <SelectContent>{players.map((p) => <SelectItem key={p.id} value={p.id}>{p.full_name} ({p.position})</SelectItem>)}</SelectContent>
            </Select>
            <Select value={playerB} onValueChange={setPlayerB}>
              <SelectTrigger className="w-[240px]"><SelectValue placeholder="Player B" /></SelectTrigger>
              <SelectContent>{players.map((p) => <SelectItem key={p.id} value={p.id}>{p.full_name} ({p.position})</SelectItem>)}</SelectContent>
            </Select>
          </div>

          {pA && (
            <div className="grid gap-6 md:grid-cols-2">
              <Card>
                <CardHeader><CardTitle className="section-title">Per-90 Percentile Radar</CardTitle></CardHeader>
                <CardContent>
                  <RadarChart axes={radarAxes} labelA={pA.player.full_name} labelB={pB?.player?.full_name} />
                </CardContent>
              </Card>
              <Card>
                <CardHeader><CardTitle className="section-title">{pA.player.full_name} — Competition Percentiles</CardTitle></CardHeader>
                <CardContent className="space-y-3">
                  <PercentileBar label="xG per 90" percentile={pA.percentiles?.xgPer90} rawValue={pA.per90?.xgPer90 || 0} />
                  <PercentileBar label="xA per 90" percentile={pA.percentiles?.xaPer90} rawValue={pA.per90?.xaPer90 || 0} />
                  <PercentileBar label="Progressive Passes / 90" percentile={pA.percentiles?.progPassesPer90} rawValue={pA.per90?.progPassesPer90 || 0} />
                  <PercentileBar label="Tackles / 90" percentile={pA.percentiles?.tacklesPer90} rawValue={pA.per90?.tacklesPer90 || 0} />
                  <PercentileBar label="Interceptions / 90" percentile={pA.percentiles?.interceptionsPer90} rawValue={pA.per90?.interceptionsPer90 || 0} />
                </CardContent>
              </Card>
            </div>
          )}
        </TabsContent>

        {/* TAB 4: LEAGUE XG & LEADERS */}
        <TabsContent value="league" className="space-y-4">
          <Select value={selectedLeague} onValueChange={setSelectedLeague}>
            <SelectTrigger className="w-[260px]"><SelectValue placeholder="Select League" /></SelectTrigger>
            <SelectContent>{leagues.map((l) => <SelectItem key={l.id} value={l.id}>{l.name}</SelectItem>)}</SelectContent>
          </Select>

          <Card>
            <CardHeader><CardTitle className="section-title">Expected Goals (xG) League Table</CardTitle></CardHeader>
            <CardContent className="overflow-x-auto p-0">
              <table className="w-full text-sm font-num">
                <thead className="border-b bg-muted/40 text-left">
                  <tr>
                    <th className="p-3">Club</th>
                    <th className="p-3">P</th>
                    <th className="p-3">GF</th>
                    <th className="p-3">GA</th>
                    <th className="p-3">xG</th>
                    <th className="p-3">xGA</th>
                    <th className="p-3">xGD</th>
                    <th className="p-3 font-bold">Pts</th>
                  </tr>
                </thead>
                <tbody>
                  {(compData?.xgTable || []).map((r: any) => (
                    <tr key={r.club_id} className="border-b last:border-0">
                      <td className="p-3 font-sans font-semibold">{r.club_name}</td>
                      <td className="p-3">{r.played}</td>
                      <td className="p-3">{r.gf}</td>
                      <td className="p-3">{r.ga}</td>
                      <td className="p-3">{r.xg}</td>
                      <td className="p-3">{r.xga}</td>
                      <td className="p-3">{r.xgd}</td>
                      <td className="p-3 font-bold">{r.points}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 5: 16-DOMAIN DEEP STATS */}
        <TabsContent value="domains" className="space-y-4">
          {fullStats ? (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {[
                { title: 'Shooting & xG', data: fullStats.shooting },
                { title: 'Chance Creation', data: fullStats.chanceCreation },
                { title: 'Dribbling & Carrying', data: fullStats.dribbling },
                { title: 'Passing & xT/EPV', data: fullStats.passing },
                { title: 'Possession & Field Tilt', data: fullStats.possession },
                { title: 'Defensive & Duels', data: fullStats.defensive },
                { title: 'Pressing & PPDA', data: fullStats.pressing },
                { title: 'Goalkeeping & PSxG', data: fullStats.goalkeeping },
                { title: 'Physical & Distance', data: fullStats.physical },
                { title: 'Squad Composition', data: clubOps?.squadComposition },
                { title: 'Transfer Performance', data: clubOps?.transferPerformance },
              ].map((section) => (
                <Card key={section.title}>
                  <CardHeader className="pb-2"><CardTitle className="text-sm font-semibold">{section.title}</CardTitle></CardHeader>
                  <CardContent className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs font-num">
                    {section.data && Object.entries(section.data).slice(0, 12).map(([k, v]) => (
                      <div key={k} className="flex justify-between border-b border-border/30 py-0.5">
                        <span className="font-sans text-muted-foreground capitalize">{k.replace(/([A-Z])/g, ' $1')}</span>
                        <strong>{String(v)}</strong>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              ))}
              {allTimeRecs?.highestScoringMatch && (
                <Card>
                  <CardHeader className="pb-2"><CardTitle className="text-sm font-semibold">All-Time Career Records</CardTitle></CardHeader>
                  <CardContent className="space-y-1 text-xs">
                    <div>Highest Scoring Match: <strong>{allTimeRecs.highestScoringMatch.home_name} {allTimeRecs.highestScoringMatch.home_score}-{allTimeRecs.highestScoringMatch.away_score} {allTimeRecs.highestScoringMatch.away_name}</strong></div>
                    <div>Top Career Scorers Tracked: <strong>{allTimeRecs.allTimePlayers?.length || 0}</strong></div>
                  </CardContent>
                </Card>
              )}
            </div>
          ) : (
            <Card><CardContent className="py-8 text-center text-muted-foreground">Simulate matches to populate 16-domain statistics.</CardContent></Card>
          )}
        </TabsContent>

        {/* TAB 6: CENTRALIZED METRIC CATALOGUE */}
        <TabsContent value="catalogue" className="space-y-4">
          <Select value={metricCategory} onValueChange={setMetricCategory}>
            <SelectTrigger className="w-[240px]"><SelectValue placeholder="Filter by category" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Categories</SelectItem>
              {metricCategories.map((c) => (
                <SelectItem key={c} value={c} className="capitalize">{c.replace('_', ' ')}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          <div className="grid gap-3 md:grid-cols-2">
            {metrics
              .filter((m) => metricCategory === 'all' || m.category === metricCategory)
              .map((m) => (
                <Card key={m.id}>
                  <CardHeader className="flex flex-row items-center justify-between pb-1">
                    <CardTitle className="text-sm font-semibold">{m.name}</CardTitle>
                    <Badge variant={m.status === 'implemented' ? 'default' : 'secondary'}>
                      {m.status === 'implemented' ? 'Implemented' : 'Unsupported'}
                    </Badge>
                  </CardHeader>
                  <CardContent className="space-y-1 text-xs text-muted-foreground">
                    <p>{m.description}</p>
                    <div>Formula: <code className="text-foreground">{m.formula}</code></div>
                    <div>Category: <span className="capitalize">{m.category}</span> · Unit: {m.unit} · Version: {m.version}</div>
                    {m.limitations && <div className="text-warning">{m.limitations}</div>}
                  </CardContent>
                </Card>
              ))}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
