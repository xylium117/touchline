'use client';

import * as React from 'react';
import { motion } from 'framer-motion';
import { Calendar, Trophy, Target, Shield, AlertCircle, ChevronRight, Play, Pause, Zap, Eye, Download } from 'lucide-react';
import { useGameStore } from '@/store';
import { formatDate, formatTime } from '@/lib/formatters';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/Tabs';
import { ScrollArea } from '@/components/ui/ScrollArea';
import { Separator } from '@/components/ui/Separator';
import { Divider } from '@/components/ui/Divider';
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuLabel } from '@/components/ui/DropdownMenu';
import { Dialog, DialogTrigger, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/Dialog';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';

const COMPETITIONS = [
  { id: 'league', name: 'Premier League', shortName: 'PL', color: 'bg-purple-500' },
  { id: 'cup', name: 'FA Cup', shortName: 'FAC', color: 'bg-red-500' },
  { id: 'europe', name: 'Champions League', shortName: 'UCL', color: 'bg-blue-500' },
];

export const dynamic = 'force-dynamic';

export default function MatchesPage() {
  const { fixtures, results, club, clubs, careerId: activeCareerId, _hasHydrated, isLoadingDatabase } = useGameStore();
  const [mounted, setMounted] = React.useState(false);
  const [activeTab, setActiveTab] = React.useState('fixtures');
  const [selectedMatch, setSelectedMatch] = React.useState<any>(null);
  const [liveSession, setLiveSession] = React.useState<any>(null);
  const [liveCommentary, setLiveCommentary] = React.useState<any[]>([]);
  const [liveBusy, setLiveBusy] = React.useState(false);
  const [liveError, setLiveError] = React.useState<string | null>(null);
  const [subOut, setSubOut] = React.useState('');
  const [subIn, setSubIn] = React.useState('');

  React.useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted || !_hasHydrated || isLoadingDatabase || !club) {
    return (
      <div className="flex h-[60vh] items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <motion.div className="h-12 w-12 rounded-full border-4 border-primary border-t-transparent" animate={{ rotate: 360 }} transition={{ duration: 1, repeat: Infinity, ease: 'linear' }} />
          <p className="text-muted-foreground">Loading matches...</p>
        </div>
      </div>
    );
  }

  const upcomingFixtures = fixtures.filter(f => f.status === 'scheduled');
  const pastResults = results.filter(f => f.status === 'finished');

  const getCompetition = (compId: string) => COMPETITIONS.find(c => c.id === compId) || COMPETITIONS[0];

  const getClub = (clubId: string) => clubs.find(c => c.id === clubId) || { name: 'Unknown', shortName: 'UNK' };

  const simulateMatch = async (fixture: any) => {
    const { actions } = useGameStore.getState();
    await actions.simulateMatch(fixture.id);
  };

  const handleStartLive = async (fixtureId?: string) => {
    if (!activeCareerId) {
      setLiveError('Create or load a backend career to play a live Hattrk match.');
      setActiveTab('live');
      return;
    }
    setLiveBusy(true);
    setLiveError(null);
    try {
      const snap = await api.startLiveMatch(activeCareerId, fixtureId);
      setLiveSession(snap);
      setLiveCommentary(snap.commentary || []);
      setActiveTab('live');
    } catch (e: any) {
      setLiveError(e?.message || 'Failed to start live match');
      setActiveTab('live');
    } finally {
      setLiveBusy(false);
    }
  };

  const handleStepLive = async (mins: number) => {
    if (!activeCareerId || !liveSession) return;
    setLiveBusy(true);
    setLiveError(null);
    try {
      const snap = await api.stepLiveMatch(activeCareerId, liveSession.sessionId, mins);
      setLiveSession(snap);
      if (snap.commentary?.length) {
        setLiveCommentary(prev => [...snap.commentary.slice().reverse(), ...prev]);
      }
    } catch (e: any) {
      setLiveError(e?.message || 'Step failed');
    } finally {
      setLiveBusy(false);
    }
  };

  const handleLiveTactic = async (patch: Record<string, string>) => {
    if (!activeCareerId || !liveSession) return;
    const userSide = liveSession.homeClub?.id === club?.id ? 'home' : 'away';
    setLiveBusy(true);
    try {
      const snap = await api.changeLiveTactics(activeCareerId, liveSession.sessionId, { side: userSide, ...patch });
      setLiveSession(snap);
      if (snap.commentary?.length) {
        setLiveCommentary(prev => [...snap.commentary.slice().reverse(), ...prev]);
      }
    } catch (e: any) {
      setLiveError(e?.message || 'Tactical change failed');
    } finally {
      setLiveBusy(false);
    }
  };

  const handleLiveSub = async () => {
    if (!activeCareerId || !liveSession || !subOut || !subIn) return;
    const userSide = liveSession.homeClub?.id === club?.id ? 'home' : 'away';
    setLiveBusy(true);
    setLiveError(null);
    try {
      const snap = await api.makeLiveSubstitution(activeCareerId, liveSession.sessionId, { side: userSide, playerOut: subOut, playerIn: subIn });
      setLiveSession(snap);
      setSubOut('');
      setSubIn('');
      if (snap.commentary?.length) {
        setLiveCommentary(prev => [...snap.commentary.slice().reverse(), ...prev]);
      }
    } catch (e: any) {
      setLiveError(e?.message || 'Substitution failed');
    } finally {
      setLiveBusy(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Page Header */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
      >
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight">Matches</h1>
          <p className="text-muted-foreground mt-1">{club.name} - Fixtures & Results</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm">
            <Download className="h-4 w-4 mr-2" />
            Export Calendar
          </Button>
          <Button variant="outline" size="sm" onClick={() => handleStartLive()} disabled={liveBusy}>
            <Zap className="h-4 w-4 mr-2 text-amber-400" />
            Play Live
          </Button>
          <Button variant="default" size="sm" onClick={() => setActiveTab('fixtures')}>
            <Play className="h-4 w-4 mr-2" />
            Simulate Next
          </Button>
        </div>
      </motion.div>

      <div className="grid grid-cols-3 gap-3">
        <div className="glass-elevated rounded-xl p-3.5 border border-border/50">
          <p className="text-[11px] uppercase tracking-wider text-muted-foreground">Upcoming Fixtures</p>
          <p className="text-2xl font-display font-bold font-num mt-0.5">{upcomingFixtures.length}</p>
        </div>
        <div className="glass-elevated rounded-xl p-3.5 border border-border/50">
          <p className="text-[11px] uppercase tracking-wider text-muted-foreground">Completed Matches</p>
          <p className="text-2xl font-display font-bold font-num mt-0.5">{pastResults.length}</p>
        </div>
        <div className="glass-elevated rounded-xl p-3.5 border border-border/50">
          <p className="text-[11px] uppercase tracking-wider text-muted-foreground">Live Engine</p>
          <p className="text-sm font-semibold mt-1.5">{liveSession ? `${liveSession.minute}' Live` : 'Hattrk Ready'}</p>
        </div>
      </div>

      {/* Tabs */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.1 }}
        className="glass-card"
      >
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-3 p-1">
            <TabsTrigger value="fixtures">
              <Calendar className="h-4 w-4 mr-2" />
              Upcoming ({upcomingFixtures.length})
            </TabsTrigger>
            <TabsTrigger value="results">
              <Trophy className="h-4 w-4 mr-2" />
              Results ({pastResults.length})
            </TabsTrigger>
            <TabsTrigger value="live">
              <Zap className="h-4 w-4 mr-2" />
              Live Match
            </TabsTrigger>
          </TabsList>

          {/* Upcoming Fixtures */}
          <TabsContent value="fixtures" className="pt-4">
            {upcomingFixtures.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                <Calendar className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <p>No upcoming fixtures scheduled</p>
              </div>
            ) : (
              <div className="space-y-3">
                {upcomingFixtures.map((fixture, index) => {
                  const comp = getCompetition(fixture.competitionId);
                  const isHome = fixture.homeTeamId === club.id;
                  const opponentId = isHome ? fixture.awayTeamId : fixture.homeTeamId;
                  const opponentClub = getClub(opponentId);

                  return (
                    <motion.div
                      key={fixture.id}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ duration: 0.3, delay: index * 0.05 }}
                      className="glass p-4 flex items-center justify-between gap-4 hover:bg-accent/30 transition-colors"
                    >
                      <div className="flex items-center gap-4 flex-1 min-w-0">
                        <div className="flex flex-col items-center gap-1 w-16">
                          <Badge variant="outline" className={cn('text-xs font-medium', comp.color.replace('bg-', 'text-'))}>
                            {comp.shortName}
                          </Badge>
                          <span className="text-sm font-medium">{formatDate(fixture.date)}</span>
                          <span className="text-xs text-muted-foreground">{formatTime(fixture.date)}</span>
                        </div>
                        <div className="flex items-center gap-4 flex-1 min-w-0">
                          <div className={cn('text-right flex-1 min-w-0', isHome ? 'font-medium' : '')}>
                            <p className="truncate">{isHome ? club.name : opponentClub.name}</p>
                            <p className="text-xs text-muted-foreground">{isHome ? 'Home' : 'Away'}</p>
                          </div>
                          <div className="flex items-center gap-3 px-4 py-2 bg-card/50 rounded-lg">
                            <span className="text-xl font-bold tabular-nums">vs</span>
                          </div>
                          <div className={cn('flex-1 min-w-0', !isHome ? 'font-medium' : '')}>
                            <p className="truncate text-right">{!isHome ? club.name : opponentClub.name}</p>
                            <p className="text-xs text-muted-foreground text-right">{!isHome ? 'Home' : 'Away'}</p>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className="text-xs">
                          {isHome ? 'Home' : 'Away'}
                        </Badge>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon">
                              <ChevronRight className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuLabel>Match Options</DropdownMenuLabel>
                            <DropdownMenuItem onClick={() => { setSelectedMatch(fixture); }}>View Details</DropdownMenuItem>
                            <DropdownMenuItem onClick={() => simulateMatch(fixture)}>
                              <Play className="h-4 w-4 mr-2" />
                              Simulate Match
                            </DropdownMenuItem>
                            <DropdownMenuItem>
                              <Eye className="h-4 w-4 mr-2" />
                              Match Preview
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem>
                              <Target className="h-4 w-4 mr-2" />
                              Set Tactics
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            )}
          </TabsContent>

          {/* Past Results */}
          <TabsContent value="results" className="pt-4">
            {pastResults.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                <Trophy className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <p>No results yet</p>
              </div>
            ) : (
              <div className="space-y-3">
                {pastResults.slice(0, 20).map((result, index) => {
                  const comp = getCompetition(result.competitionId);
                  const isHome = result.homeTeamId === club.id;
                  const ourScore = isHome ? (result.homeScore ?? 0) : (result.awayScore ?? 0);
                  const theirScore = isHome ? (result.awayScore ?? 0) : (result.homeScore ?? 0);
                  const opponentId = isHome ? result.awayTeamId : result.homeTeamId;
                  const opponentClub = getClub(opponentId);
                  const resultType = ourScore > theirScore ? 'won' : ourScore === theirScore ? 'drew' : 'lost';
                  const resultColor = ourScore > theirScore ? 'text-green-400' : ourScore === theirScore ? 'text-yellow-400' : 'text-red-400';

                  return (
                    <motion.div
                      key={result.id}
                      initial={{ opacity: 0, x: 20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ duration: 0.3, delay: index * 0.05 }}
                      className="glass p-4 flex items-center justify-between gap-4 hover:bg-accent/30 transition-colors"
                    >
                      <div className="flex items-center gap-4 flex-1 min-w-0">
                        <div className="flex flex-col items-center gap-1 w-16">
                          <Badge variant="outline" className={cn('text-xs font-medium', comp.color.replace('bg-', 'text-'))}>
                            {comp.shortName}
                          </Badge>
                          <span className="text-sm font-medium">{formatDate(result.date)}</span>
                        </div>
                        <div className="flex items-center gap-4 flex-1 min-w-0">
                          <div className={cn('text-right flex-1 min-w-0', isHome ? 'font-medium' : '')}>
                            <p className="truncate">{isHome ? club.name : opponentClub.name}</p>
                            <p className="text-xs text-muted-foreground">{isHome ? 'Home' : 'Away'}</p>
                          </div>
                          <div className="flex items-center gap-3 px-4 py-2 bg-card/50 rounded-lg">
                            <span className={cn('text-xl font-bold tabular-nums', resultColor)}>
                              {ourScore} - {theirScore}
                            </span>
                          </div>
                          <div className={cn('flex-1 min-w-0', !isHome ? 'font-medium' : '')}>
                            <p className="truncate text-right">{!isHome ? club.name : opponentClub.name}</p>
                            <p className="text-xs text-muted-foreground text-right">{!isHome ? 'Home' : 'Away'}</p>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className={cn('text-xs', resultColor)}>
                          {resultType.toUpperCase()}
                        </Badge>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon">
                              <ChevronRight className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuLabel>Match Details</DropdownMenuLabel>
                            <DropdownMenuItem onClick={() => { setSelectedMatch(result); }}>View Report</DropdownMenuItem>
                            <DropdownMenuItem>
                              <Eye className="h-4 w-4 mr-2" />
                              Highlights
                            </DropdownMenuItem>
                            <DropdownMenuItem>
                              <Download className="h-4 w-4 mr-2" />
                              Download Scorecard
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            )}
          </TabsContent>

          {/* Live Match */}
          <TabsContent value="live" className="pt-4">
            {liveError && (
              <div className="mb-4 rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
                {liveError}
              </div>
            )}
            {!liveSession ? (
              <div className="text-center py-12 text-muted-foreground">
                <Zap className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <p className="text-lg font-medium">Live Hattrk Matchday</p>
                <p className="text-sm mt-1">Take control of your next scheduled fixture minute-by-minute with live tactics & substitutions.</p>
                <div className="mt-4 flex items-center justify-center gap-3">
                  <Button variant="default" disabled={liveBusy} onClick={() => handleStartLive()}>
                    <Play className="h-4 w-4 mr-2" />
                    {liveBusy ? 'Starting...' : 'Start Next Live Match'}
                  </Button>
                  <Button variant="outline" onClick={() => setActiveTab('fixtures')}>
                    View Fixtures
                  </Button>
                </div>
              </div>
            ) : (
              <div className="space-y-6">
                {/* Scoreboard */}
                <div className="glass p-6 rounded-2xl flex flex-col md:flex-row items-center justify-between gap-6">
                  <div className="text-center md:text-left flex-1">
                    <p className="text-xs uppercase tracking-wider text-muted-foreground">{liveSession.homeClub?.formation}</p>
                    <p className="text-xl font-bold">{liveSession.homeClub?.name}</p>
                  </div>
                  <div className="flex flex-col items-center gap-1">
                    <Badge variant={liveSession.finished ? 'secondary' : 'default'} className="font-num text-xs">
                      {liveSession.finished ? 'FULL TIME' : `${liveSession.minute}'`}
                    </Badge>
                    <div className="text-4xl font-display font-bold font-num tracking-tight">
                      {liveSession.homeScore} - {liveSession.awayScore}
                    </div>
                    <div className="text-xs text-muted-foreground font-num">
                      xG {liveSession.homeXG?.toFixed(2)} - {liveSession.awayXG?.toFixed(2)} • Poss {liveSession.possession?.home}% / {liveSession.possession?.away}%
                    </div>
                  </div>
                  <div className="text-center md:text-right flex-1">
                    <p className="text-xs uppercase tracking-wider text-muted-foreground">{liveSession.awayClub?.formation}</p>
                    <p className="text-xl font-bold">{liveSession.awayClub?.name}</p>
                  </div>
                </div>

                {/* Controls */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <Card className="glass-subtle">
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm">Match Clock & Live Tactics</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="flex flex-wrap gap-2">
                        <Button size="sm" disabled={liveBusy || liveSession.finished} onClick={() => handleStepLive(1)}>+1 Min</Button>
                        <Button size="sm" disabled={liveBusy || liveSession.finished} onClick={() => handleStepLive(5)}>+5 Min</Button>
                        <Button size="sm" disabled={liveBusy || liveSession.finished} onClick={() => handleStepLive(15)}>+15 Min</Button>
                        <Button size="sm" variant="secondary" disabled={liveBusy || liveSession.finished} onClick={() => handleStepLive(45)}>To Half/Full Time</Button>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {['low_block', 'balanced', 'high_press', 'attacking_overload'].map(m => (
                          <Button key={m} size="sm" variant="outline" disabled={liveBusy || liveSession.finished} onClick={() => handleLiveTactic({ mentality: m })}>
                            {m.replace(/_/g, ' ')}
                          </Button>
                        ))}
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {['4-3-3', '4-2-3-1', '3-5-2', '4-4-2', '5-3-2'].map(f => (
                          <Button key={f} size="sm" variant="ghost" disabled={liveBusy || liveSession.finished} onClick={() => handleLiveTactic({ formation: f })}>
                            {f}
                          </Button>
                        ))}
                      </div>
                    </CardContent>
                  </Card>

                  <Card className="glass-subtle">
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm">Substitutions</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <div className="grid grid-cols-2 gap-2">
                        <select className="rounded-md border bg-background px-2 py-1.5 text-sm" value={subOut} onChange={e => setSubOut(e.target.value)}>
                          <option value="">Player Off...</option>
                          {(liveSession.homeClub?.id === club?.id ? liveSession.homeXI : liveSession.awayXI)?.map((p: any) => (
                            <option key={p.name} value={p.name}>{p.position} {p.shortName} ({p.fitness}%)</option>
                          ))}
                        </select>
                        <select className="rounded-md border bg-background px-2 py-1.5 text-sm" value={subIn} onChange={e => setSubIn(e.target.value)}>
                          <option value="">Player On...</option>
                          {(liveSession.homeClub?.id === club?.id ? liveSession.homeBench : liveSession.awayBench)?.map((p: any) => (
                            <option key={p.name} value={p.name}>{p.position} {p.shortName}</option>
                          ))}
                        </select>
                      </div>
                      <Button size="sm" disabled={liveBusy || liveSession.finished || !subOut || !subIn} onClick={handleLiveSub}>
                        Confirm Substitution
                      </Button>
                    </CardContent>
                  </Card>
                </div>

                {/* Event-Grounded Commentary */}
                <Card className="glass-subtle">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm">Live Match Commentary</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ScrollArea className="h-56">
                      <div className="space-y-2 pr-3">
                        {liveCommentary.length === 0 ? (
                          <p className="text-sm text-muted-foreground">Kick-off ready. Step the match clock to begin.</p>
                        ) : (
                          liveCommentary.map((c, idx) => (
                            <div key={idx} className="flex items-start gap-3 text-sm border-b border-border/40 pb-2">
                              <span className="font-num font-bold text-primary w-10 shrink-0">{c.minute}&apos;</span>
                              <span className="flex-1">{c.text}</span>
                            </div>
                          ))
                        )}
                      </div>
                    </ScrollArea>
                  </CardContent>
                </Card>
              </div>
            )}
          </TabsContent>
        </Tabs>
      </motion.div>

      {/* Match Detail Dialog */}
      <Dialog open={!!selectedMatch} onOpenChange={open => !open && setSelectedMatch(null)}>
        <DialogContent className="max-w-4xl max-h-[90vh]">
          <DialogHeader>
            <DialogTitle>{selectedMatch ? (selectedMatch.status === 'scheduled' ? 'Match Preview' : 'Match Report') : 'Match Details'}</DialogTitle>
            <DialogDescription>
              {selectedMatch && (
                <>
                  {getCompetition(selectedMatch.competition).name} • {formatDate(selectedMatch.date)}
                </>
              )}
            </DialogDescription>
          </DialogHeader>
          <Divider />
          <ScrollArea className="h-[60vh] p-4">
            {selectedMatch ? (
              <div className="space-y-6">
                {/* Score/Status */}
                <div className="flex items-center justify-center gap-8">
                  <div className="text-center">
                    <p className="font-medium">{selectedMatch.homeTeam?.name || 'Home'}</p>
                    <p className="text-4xl font-bold tabular-nums">{selectedMatch.homeScore ?? '?'}</p>
                  </div>
                  <div className="flex flex-col items-center gap-1">
                    <span className="text-lg font-bold">{selectedMatch.status === 'finished' ? 'FT' : 'vs'}</span>
                    <Badge variant="outline" className={selectedMatch.competition === 'league' ? 'bg-purple-500/20 text-purple-400' : selectedMatch.competition === 'cup' ? 'bg-red-500/20 text-red-400' : 'bg-blue-500/20 text-blue-400'}>
                      {getCompetition(selectedMatch.competition).shortName}
                    </Badge>
                  </div>
                  <div className="text-center">
                    <p className="font-medium">{selectedMatch.awayTeam?.name || 'Away'}</p>
                    <p className="text-4xl font-bold tabular-nums">{selectedMatch.awayScore ?? '?'}</p>
                  </div>
                </div>

                {/* Match Stats */}
                <div className="grid grid-cols-3 gap-4">
                  {selectedMatch.status === 'finished' && [
                    { label: 'Possession', home: selectedMatch.homePossession || 50, away: selectedMatch.awayPossession || 50, unit: '%' },
                    { label: 'Shots', home: selectedMatch.homeShots || 0, away: selectedMatch.awayShots || 0, unit: '' },
                    { label: 'On Target', home: selectedMatch.homeShotsTarget || 0, away: selectedMatch.awayShotsTarget || 0, unit: '' },
                    { label: 'xG', home: (selectedMatch.homeXG || 0).toFixed(2), away: (selectedMatch.awayXG || 0).toFixed(2), unit: '' },
                    { label: 'Corners', home: selectedMatch.homeCorners || 0, away: selectedMatch.awayCorners || 0, unit: '' },
                    { label: 'Fouls', home: selectedMatch.homeFouls || 0, away: selectedMatch.awayFouls || 0, unit: '' },
                  ].map((stat, i) => (
                    <div key={i} className="text-center p-3 bg-card/50 rounded-lg">
                      <p className="text-sm text-muted-foreground">{stat.label}</p>
                      <div className="flex items-center justify-center gap-2 mt-1">
                        <span className="font-bold">{stat.home}</span>
                        <span className="text-muted-foreground">{stat.unit}</span>
                        <span className="font-bold">{stat.away}</span>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Events Timeline */}
                <div>
                  <h3 className="font-medium mb-3">Match Events</h3>
                  <div className="space-y-3">
                    {selectedMatch.events?.slice(0, 20).map((event: any, i: number) => (
                      <div key={i} className="flex items-center gap-3 p-3 bg-card/50 rounded-lg">
                        <div className="w-12 text-right text-sm text-muted-foreground">{event.minute}'</div>
                        <div className="h-2 w-2 rounded-full bg-primary" />
                        <div className="flex-1">
                          <p className="font-medium">{event.player} - {event.type}</p>
                          <p className="text-sm text-muted-foreground">{event.detail}</p>
                        </div>
                        <Badge variant="outline" className={event.team === 'home' ? 'text-blue-400' : 'text-red-400'}>
                          {event.team === 'home' ? 'Home' : 'Away'}
                        </Badge>
                      </div>
                    ))}
                    {(!selectedMatch.events || selectedMatch.events.length === 0) && (
                      <p className="text-center text-muted-foreground py-8">No events recorded</p>
                    )}
                  </div>
                </div>

                {/* Player Ratings */}
                {selectedMatch.playerRatings && (
                  <div>
                    <h3 className="font-medium mb-3">Player Ratings</h3>
                    <div className="grid grid-cols-2 gap-4">
                      {['home', 'away'].map(team => (
                        <div key={team} className="bg-card/50 rounded-lg p-3">
                          <h4 className="font-medium mb-2">{team === 'home' ? selectedMatch.homeTeam?.name : selectedMatch.awayTeam?.name}</h4>
                          <div className="space-y-1">
                            {selectedMatch.playerRatings[team]?.slice(0, 11).map((p: any, i: number) => (
                              <div key={i} className="flex justify-between text-sm py-1 border-b border-border/50 last:border-0">
                                <span>{p.name}</span>
                                <span className="font-bold" style={{ color: getRatingColor(p.rating) }}>{p.rating.toFixed(1)}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <p className="text-center text-muted-foreground py-8">Select a match to view details</p>
            )}
          </ScrollArea>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function getRatingColor(rating: number): string {
  if (rating >= 7.5) return '#22c55e';
  if (rating >= 7) return '#84cc16';
  if (rating >= 6.5) return '#eab308';
  if (rating >= 6) return '#f97316';
  return '#ef4444';
}