'use client';

import * as React from 'react';
import { motion } from 'framer-motion';
import {
  Calendar,
  Trophy,
  Target,
  ChevronRight,
  Play,
  Zap,
  Eye,
  Download,
  Radio,
  Users,
} from 'lucide-react';
import { useGameStore } from '@/store';
import { formatDate, formatTime } from '@/lib/formatters';
import { Badge } from '@/components/ui/Badge';
import { ScrollArea } from '@/components/ui/ScrollArea';
import { Divider } from '@/components/ui/Divider';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuLabel,
} from '@/components/ui/DropdownMenu';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/Dialog';
import { ClubLogo } from '@/components/club/ClubLogo';
import { MatchCalendarModal } from '@/components/matches/MatchCalendarModal';
import { ArrangeFriendlyModal } from '@/components/matches/ArrangeFriendlyModal';
import {
  ClubPageHero,
  GlassMetricTile,
  GlassPanel,
  GlassTabBar,
  ClubButton,
  GlassEmptyState,
} from '@/components/ui/TouchlineShell';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';

const COMPETITIONS = [
  { id: 'league', name: 'Premier League', shortName: 'PL', color: 'text-purple-400 border-purple-500/30 bg-purple-500/10' },
  { id: 'cup', name: 'FA Cup', shortName: 'FAC', color: 'text-rose-400 border-rose-500/30 bg-rose-500/10' },
  { id: 'europe', name: 'Champions League', shortName: 'UCL', color: 'text-blue-400 border-blue-500/30 bg-blue-500/10' },
  { id: 'friendly', name: 'Club Friendly', shortName: 'FRD', color: 'text-emerald-400 border-emerald-500/30 bg-emerald-500/10' },
];

export const dynamic = 'force-dynamic';

export default function MatchesPage() {
  const { fixtures, results, club, clubs, currentDate, careerId: activeCareerId, _hasHydrated, isLoadingDatabase } = useGameStore();
  const [mounted, setMounted] = React.useState(false);
  const [activeTab, setActiveTab] = React.useState<'all' | 'fixtures' | 'results' | 'live'>('all');
  const [calendarOpen, setCalendarOpen] = React.useState(false);
  const [friendlyModalOpen, setFriendlyModalOpen] = React.useState(false);
  const [friendlyMsg, setFriendlyMsg] = React.useState<string | null>(null);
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
          <motion.div
            className="h-12 w-12 rounded-full border-4 border-t-transparent"
            style={{ borderColor: 'var(--club-primary)', borderTopColor: 'transparent' }}
            animate={{ rotate: 360 }}
            transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
          />
          <p className="text-sm text-muted-foreground">Loading Matchday Studio...</p>
        </div>
      </div>
    );
  }

  const upcomingFixtures = fixtures.filter((f) => f.status === 'scheduled');
  const pastResults = results.filter((f) => f.status === 'finished');
  const todayKey = currentDate ? String(currentDate).slice(0, 10) : '';
  const isFixturePlayableToday = (f?: any) => Boolean(f?.date && todayKey && String(f.date).slice(0, 10) <= todayKey);
  const todaysFixture = upcomingFixtures.find((f) => isFixturePlayableToday(f)) || null;
  const allMatches = [...upcomingFixtures, ...pastResults].sort(
    (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
  );
  const getCompetition = (compId: string) => COMPETITIONS.find((c) => c.id === compId) || COMPETITIONS[0];
  const getClub = (clubId: string) => clubs.find((c) => c.id === clubId) || { name: 'Unknown', shortName: 'UNK' };

  const simulateMatch = async (fixture?: any) => {
    if (!fixture || !isFixturePlayableToday(fixture)) {
      setLiveError(
        fixture
          ? `Match is scheduled for ${formatDate(fixture.date)}. Advance the calendar to matchday first.`
          : 'No match scheduled for today. Advance the calendar to matchday.'
      );
      return;
    }
    if (activeCareerId) {
      setLiveBusy(true);
      setLiveError(null);
      try {
        const snap = await api.simulateNextMatch(activeCareerId, fixture?.id);
        setLiveSession(snap);
        setLiveCommentary(snap.commentary || []);
        setActiveTab('live');
        if (fixture?.id) {
          await useGameStore.getState().actions.simulateMatch(fixture.id, snap).catch(() => {});
        }
        return;
      } catch (e: any) {
        setLiveError(e?.message || 'Backend simulation failed, falling back');
      } finally {
        setLiveBusy(false);
      }
    }
    if (fixture?.id) {
      const { actions } = useGameStore.getState();
      await actions.simulateMatch(fixture.id);
    }
  };

  const handleScheduleFriendly = async ({
    opponentClub,
    matchDate,
    venue,
  }: {
    opponentClub: any;
    matchDate: string;
    venue: 'home' | 'away';
  }) => {
    setLiveBusy(true);
    try {
      let fixtureId = `fix_friendly_${Date.now()}`;
      if (activeCareerId) {
        const res = await api.arrangeFriendly(activeCareerId, opponentClub.id, matchDate);
        if (res?.fixtureId) fixtureId = res.fixtureId;
      }
      useGameStore.getState().actions.addFixture({
        id: fixtureId,
        homeTeamId: venue === 'home' ? club.id : opponentClub.id,
        awayTeamId: venue === 'home' ? opponentClub.id : club.id,
        date: `${matchDate}T15:00:00.000Z`,
        competitionId: 'friendly',
        status: 'scheduled',
      });
      setFriendlyMsg(`Scheduled Club Friendly vs ${opponentClub.name} (${venue === 'home' ? 'Home' : 'Away'}) on ${matchDate}.`);
    } catch (e: any) {
      setFriendlyMsg(e?.message || 'Could not arrange friendly');
    } finally {
      setLiveBusy(false);
    }
  };

  const handleStartLive = async (fixtureId?: string) => {
    const targetFix = fixtureId ? upcomingFixtures.find((f) => f.id === fixtureId) : todaysFixture;
    if (!targetFix || !isFixturePlayableToday(targetFix)) {
      setLiveError(
        targetFix
          ? `Match is scheduled for ${formatDate(targetFix.date)}. Advance the calendar to matchday first.`
          : 'No match scheduled for today. Advance the calendar to matchday.'
      );
      setActiveTab('live');
      return;
    }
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

  const handleStepLive = async (mins: number, until?: 'ht' | 'ft') => {
    if (!activeCareerId || !liveSession) return;
    setLiveBusy(true);
    setLiveError(null);
    try {
      const snap = await api.stepLiveMatch(activeCareerId, liveSession.sessionId, mins, until);
      setLiveSession(snap);
      if (snap.commentary?.length) {
        setLiveCommentary((prev) => [...snap.commentary.slice().reverse(), ...prev]);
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
        setLiveCommentary((prev) => [...snap.commentary.slice().reverse(), ...prev]);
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
      const snap = await api.makeLiveSubstitution(activeCareerId, liveSession.sessionId, {
        side: userSide,
        playerOut: subOut,
        playerIn: subIn,
      });
      setLiveSession(snap);
      setSubOut('');
      setSubIn('');
      if (snap.commentary?.length) {
        setLiveCommentary((prev) => [...snap.commentary.slice().reverse(), ...prev]);
      }
    } catch (e: any) {
      setLiveError(e?.message || 'Substitution failed');
    } finally {
      setLiveBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <ClubPageHero
        eyebrow="Matchday Broadcast Studio"
        title="Matches & Live Hattrk"
        subtitle={`${club.name} — Schedule, results, and minute-by-minute live touchline control`}
        leading={
          <ClubLogo
            uniqueId={club.uniqueId}
            shortName={club.shortName}
            name={club.name}
            colors={club.colors}
            className="h-14 w-14 rounded-2xl bg-white p-1.5 shadow-lg"
            textClassName="text-lg"
          />
        }
        actions={
          <>
            <ClubButton variant="glass" onClick={() => setCalendarOpen(true)}>
              <Calendar className="h-4 w-4" style={{ color: 'var(--club-primary)' }} />
              Calendar
            </ClubButton>
            <ClubButton variant="glass" onClick={() => setFriendlyModalOpen(true)}>
              <Target className="h-4 w-4 text-emerald-400" />
              Arrange Friendly
            </ClubButton>
            <ClubButton
              variant="glass"
              onClick={() => handleStartLive(todaysFixture?.id)}
              disabled={liveBusy || !todaysFixture}
              title={todaysFixture ? 'Kick off today’s match live' : 'No match scheduled today — advance to matchday'}
            >
              <Radio className="h-4 w-4 text-amber-400" />
              {liveBusy ? 'Starting...' : todaysFixture ? 'Play Matchday Live' : 'No Match Today'}
            </ClubButton>
            <ClubButton
              disabled={liveBusy || !todaysFixture}
              onClick={() => simulateMatch(todaysFixture)}
              title={todaysFixture ? 'Simulate today’s match' : 'No match scheduled today'}
            >
              <Play className="h-4 w-4" />
              {liveBusy ? 'Simulating...' : 'Simulate Matchday'}
            </ClubButton>
          </>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <GlassMetricTile
          label="Upcoming Fixtures"
          value={upcomingFixtures.length}
          subtext="Scheduled matches"
          icon={<Calendar className="h-5 w-5" />}
          delay={0.04}
        />
        <GlassMetricTile
          label="Completed Matches"
          value={pastResults.length}
          subtext="Season results logged"
          icon={<Trophy className="h-5 w-5" />}
          delay={0.08}
        />
        <GlassMetricTile
          label="Hattrk Live Engine"
          value={liveSession ? `${liveSession.minute}'` : 'Ready'}
          subtext={liveSession ? (liveSession.finished ? 'Full Time' : 'Live on Pitch') : 'Spatial tick engine idle'}
          icon={<Zap className="h-5 w-5" />}
          delay={0.12}
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <GlassTabBar
          layoutId="matches-tab-pill"
          active={activeTab}
          onChange={setActiveTab}
          tabs={[
            { id: 'all', label: 'All', icon: <Calendar className="h-3.5 w-3.5" />, badge: allMatches.length },
            { id: 'fixtures', label: 'Upcoming', icon: <Calendar className="h-3.5 w-3.5" />, badge: upcomingFixtures.length },
            { id: 'results', label: 'Results', icon: <Trophy className="h-3.5 w-3.5" />, badge: pastResults.length },
            { id: 'live', label: 'Live Broadcast', icon: <Radio className="h-3.5 w-3.5" /> },
          ]}
        />
      </div>

      {friendlyMsg && (
        <div
          className="rounded-2xl border px-4 py-2.5 text-xs backdrop-blur-xl"
          style={{
            backgroundColor: 'color-mix(in srgb, var(--club-primary) 12%, transparent)',
            borderColor: 'color-mix(in srgb, var(--club-primary) 35%, transparent)',
          }}
        >
          {friendlyMsg}
        </div>
      )}

      {/* All Matches */}
      {activeTab === 'all' && (
        <GlassPanel title="All Matches (Season Calendar)" icon={<Calendar className="h-4 w-4" />}>
          {allMatches.length === 0 ? (
            <GlassEmptyState icon={<Calendar className="h-6 w-6" />} title="No matches on calendar yet" />
          ) : (
            <div className="space-y-2.5">
              {allMatches.slice(0, 40).map((m) => {
                const isHome = m.homeTeamId === club.id;
                const opp = getClub(isHome ? m.awayTeamId : m.homeTeamId);
                const finished = m.status === 'finished';
                return (
                  <div
                    key={m.id}
                    onClick={() => setSelectedMatch(m)}
                    className="rounded-2xl border border-white/10 bg-white/[0.03] hover:bg-white/[0.06] p-3.5 flex flex-wrap items-center justify-between gap-3 cursor-pointer transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <Badge variant="outline" className="text-[10px] border-white/15">
                        {getCompetition(m.competitionId).shortName}
                      </Badge>
                      <span className="text-xs font-num text-muted-foreground w-24">{formatDate(m.date)}</span>
                      <span className="text-sm font-medium">
                        {isHome ? club.name : opp.name} <span className="text-muted-foreground mx-1">{finished ? `${m.homeScore ?? 0} - ${m.awayScore ?? 0}` : 'vs'}</span> {!isHome ? club.name : opp.name}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      {!finished ? (
                        isFixturePlayableToday(m) ? (
                          <>
                            <ClubButton size="sm" variant="glass" onClick={(e) => { e.stopPropagation(); handleStartLive(m.id); }}>
                              Live
                            </ClubButton>
                            <ClubButton size="sm" onClick={(e) => { e.stopPropagation(); simulateMatch(m); }}>
                              Sim
                            </ClubButton>
                          </>
                        ) : (
                          <Badge variant="outline" className="text-[10px] border-white/10 text-muted-foreground">
                            Scheduled {formatDate(m.date)}
                          </Badge>
                        )
                      ) : (
                        <Badge variant="outline" className="text-[10px] border-white/15">FT</Badge>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </GlassPanel>
      )}

      {/* Upcoming Fixtures */}
      {activeTab === 'fixtures' && (
        <GlassPanel title="Upcoming Schedule" icon={<Calendar className="h-4 w-4" />}>
          {upcomingFixtures.length === 0 ? (
            <GlassEmptyState
              icon={<Calendar className="h-6 w-6" />}
              title="No upcoming fixtures scheduled"
              description="Advance the calendar from the Overview hub to generate the next matchday."
            />
          ) : (
            <div className="space-y-2.5">
              {upcomingFixtures.map((fixture, index) => {
                const comp = getCompetition(fixture.competitionId);
                const isHome = fixture.homeTeamId === club.id;
                const opponentClub = getClub(isHome ? fixture.awayTeamId : fixture.homeTeamId);

                return (
                  <motion.div
                    key={fixture.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.25, delay: Math.min(index * 0.03, 0.25) }}
                    className="rounded-2xl border border-white/10 bg-white/[0.03] hover:bg-white/[0.06] p-4 flex flex-wrap items-center justify-between gap-4 transition-colors"
                  >
                    <div className="flex items-center gap-4 flex-1 min-w-0">
                      <div className="flex flex-col items-center gap-1 w-20 shrink-0">
                        <Badge variant="outline" className={cn('text-[10px] font-semibold', comp.color)}>
                          {comp.shortName}
                        </Badge>
                        <span className="text-xs font-medium font-num">{formatDate(fixture.date)}</span>
                        <span className="text-[11px] text-muted-foreground font-num">{formatTime(fixture.date)}</span>
                      </div>
                      <div className="flex items-center gap-4 flex-1 min-w-0">
                        <div className={cn('text-right flex-1 min-w-0', isHome && 'font-semibold')}>
                          <p className="truncate text-sm">{isHome ? club.name : opponentClub.name}</p>
                          <p className="text-[11px] text-muted-foreground">Home</p>
                        </div>
                        <div className="px-3.5 py-1.5 rounded-xl bg-white/5 border border-white/10 font-display text-sm font-bold">
                          VS
                        </div>
                        <div className={cn('flex-1 min-w-0', !isHome && 'font-semibold')}>
                          <p className="truncate text-sm">{!isHome ? club.name : opponentClub.name}</p>
                          <p className="text-[11px] text-muted-foreground">Away</p>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {isFixturePlayableToday(fixture) ? (
                        <>
                          <ClubButton size="sm" variant="glass" onClick={() => handleStartLive(fixture.id)}>
                            <Radio className="h-3.5 w-3.5 text-amber-400" /> Live
                          </ClubButton>
                          <ClubButton size="sm" onClick={() => simulateMatch(fixture)}>
                            <Play className="h-3.5 w-3.5" /> Sim
                          </ClubButton>
                        </>
                      ) : (
                        <Badge variant="outline" className="text-[10px] border-white/10 text-muted-foreground">
                          Matchday {formatDate(fixture.date)}
                        </Badge>
                      )}
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <ClubButton variant="ghost" size="sm" className="px-2">
                            <ChevronRight className="h-4 w-4" />
                          </ClubButton>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="glass-popover border-white/15">
                          <DropdownMenuLabel>Match Options</DropdownMenuLabel>
                          <DropdownMenuItem onClick={() => setSelectedMatch(fixture)}>
                            <Eye className="h-4 w-4 mr-2" /> View Preview
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => simulateMatch(fixture)}>
                            <Play className="h-4 w-4 mr-2" /> Quick Simulate
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem onClick={() => handleStartLive(fixture.id)}>
                            <Target className="h-4 w-4 mr-2" /> Launch Live Hattrk
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}
        </GlassPanel>
      )}

      {/* Results */}
      {activeTab === 'results' && (
        <GlassPanel title="Completed Results" icon={<Trophy className="h-4 w-4" />}>
          {pastResults.length === 0 ? (
            <GlassEmptyState
              icon={<Trophy className="h-6 w-6" />}
              title="No results recorded yet"
              description="Play or simulate your upcoming fixtures to build your match history."
            />
          ) : (
            <div className="space-y-2.5">
              {pastResults.slice(0, 20).map((result, index) => {
                const comp = getCompetition(result.competitionId);
                const isHome = result.homeTeamId === club.id;
                const ourScore = isHome ? (result.homeScore ?? 0) : (result.awayScore ?? 0);
                const theirScore = isHome ? (result.awayScore ?? 0) : (result.homeScore ?? 0);
                const opponentClub = getClub(isHome ? result.awayTeamId : result.homeTeamId);
                const resultType = ourScore > theirScore ? 'WIN' : ourScore === theirScore ? 'DRAW' : 'LOSS';
                const resultBadge =
                  ourScore > theirScore
                    ? 'text-emerald-400 border-emerald-500/30 bg-emerald-500/10'
                    : ourScore === theirScore
                      ? 'text-amber-400 border-amber-500/30 bg-amber-500/10'
                      : 'text-rose-400 border-rose-500/30 bg-rose-500/10';

                return (
                  <motion.div
                    key={result.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.25, delay: Math.min(index * 0.03, 0.25) }}
                    onClick={() => setSelectedMatch(result)}
                    className="rounded-2xl border border-white/10 bg-white/[0.03] hover:bg-white/[0.06] p-4 flex flex-wrap items-center justify-between gap-4 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-4 flex-1 min-w-0">
                      <div className="flex flex-col items-center gap-1 w-20 shrink-0">
                        <Badge variant="outline" className={cn('text-[10px] font-semibold', comp.color)}>
                          {comp.shortName}
                        </Badge>
                        <span className="text-xs text-muted-foreground font-num">{formatDate(result.date)}</span>
                      </div>
                      <div className="flex items-center gap-4 flex-1 min-w-0">
                        <div className={cn('text-right flex-1 min-w-0', isHome && 'font-semibold')}>
                          <p className="truncate text-sm">{isHome ? club.name : opponentClub.name}</p>
                        </div>
                        <div className="px-4 py-1.5 rounded-xl bg-white/5 border border-white/10 font-display text-lg font-bold font-num">
                          {result.homeScore ?? 0} - {result.awayScore ?? 0}
                        </div>
                        <div className={cn('flex-1 min-w-0', !isHome && 'font-semibold')}>
                          <p className="truncate text-sm">{!isHome ? club.name : opponentClub.name}</p>
                        </div>
                      </div>
                    </div>
                    <Badge variant="outline" className={cn('text-[11px] font-bold', resultBadge)}>
                      {resultType}
                    </Badge>
                  </motion.div>
                );
              })}
            </div>
          )}
        </GlassPanel>
      )}

      {/* Live Match Broadcast */}
      {activeTab === 'live' && (
        <div className="space-y-5">
          {liveError && (
            <div className="rounded-2xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
              {liveError}
            </div>
          )}

          {!liveSession ? (
            <GlassEmptyState
              icon={<Radio className="h-6 w-6" />}
              title="Live Hattrk Broadcast Ready"
              description="Take command of your next fixture minute-by-minute with live tactical mentality switches, formation changes, and substitutions."
              action={
                <div className="flex items-center gap-2.5">
                  <ClubButton disabled={liveBusy} onClick={() => handleStartLive()}>
                    <Play className="h-4 w-4" />
                    {liveBusy ? 'Starting...' : 'Kick Off Next Live Match'}
                  </ClubButton>
                  <ClubButton variant="glass" onClick={() => setActiveTab('fixtures')}>
                    View Fixtures
                  </ClubButton>
                </div>
              }
            />
          ) : (
            <div className="space-y-5">
              {/* Broadcast Scoreboard */}
              <div
                className="relative overflow-hidden rounded-3xl border border-white/15 bg-card/70 backdrop-blur-2xl p-6 sm:p-8 shadow-2xl"
                style={{
                  backgroundImage:
                    'radial-gradient(ellipse 70% 100% at 50% 0%, color-mix(in srgb, var(--club-primary) 26%, transparent), transparent 70%)',
                }}
              >
                <div className="flex flex-col md:flex-row items-center justify-between gap-6">
                  <div className="text-center md:text-left flex-1">
                    <p className="text-[11px] uppercase tracking-wider text-muted-foreground font-semibold">
                      {liveSession.homeClub?.formation}
                    </p>
                    <p className="font-display text-2xl font-bold mt-0.5">{liveSession.homeClub?.name}</p>
                  </div>
                  <div className="flex flex-col items-center gap-1.5">
                    <Badge
                      className="font-num text-xs px-3 py-0.5 border"
                      style={{
                        backgroundColor: 'color-mix(in srgb, var(--club-primary) 22%, transparent)',
                        borderColor: 'color-mix(in srgb, var(--club-primary) 50%, transparent)',
                        color: 'var(--club-primary)',
                      }}
                    >
                      {liveSession.finished ? 'FULL TIME' : `LIVE • ${liveSession.minute}'`}
                    </Badge>
                    <div className="font-display text-5xl font-bold font-num tracking-tight">
                      {liveSession.homeScore} — {liveSession.awayScore}
                    </div>
                    <div className="text-xs text-muted-foreground font-num">
                      xG {liveSession.homeXG?.toFixed(2)} - {liveSession.awayXG?.toFixed(2)} • Poss{' '}
                      {liveSession.possession?.home}% / {liveSession.possession?.away}%
                    </div>
                  </div>
                  <div className="text-center md:text-right flex-1">
                    <p className="text-[11px] uppercase tracking-wider text-muted-foreground font-semibold">
                      {liveSession.awayClub?.formation}
                    </p>
                    <p className="font-display text-2xl font-bold mt-0.5">{liveSession.awayClub?.name}</p>
                  </div>
                </div>
              </div>

              {/* Touchline Controls */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <GlassPanel title="Match Clock & Touchline Shouts" icon={<Zap className="h-4 w-4" />}>
                  <div className="space-y-4">
                    <div className="flex flex-wrap gap-2">
                      {[1, 5, 15].map((mins) => (
                        <ClubButton
                          key={mins}
                          size="sm"
                          variant="glass"
                          disabled={liveBusy || liveSession.finished}
                          onClick={() => handleStepLive(mins)}
                        >
                          {`+${mins} Min`}
                        </ClubButton>
                      ))}
                      <ClubButton
                        size="sm"
                        variant="primary"
                        disabled={liveBusy || liveSession.finished || liveSession.minute >= 45}
                        onClick={() => handleStepLive(0, 'ht')}
                      >
                        Play to Half-Time
                      </ClubButton>
                      <ClubButton
                        size="sm"
                        variant="primary"
                        disabled={liveBusy || liveSession.finished}
                        onClick={() => handleStepLive(0, 'ft')}
                      >
                        Play to Full-Time
                      </ClubButton>
                    </div>
                    <div>
                      <p className="text-[11px] uppercase tracking-wider text-muted-foreground mb-2">
                        Live Mentality
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {['low_block', 'balanced', 'high_press', 'attacking_overload'].map((m) => (
                          <ClubButton
                            key={m}
                            size="sm"
                            variant="glass"
                            disabled={liveBusy || liveSession.finished}
                            onClick={() => handleLiveTactic({ mentality: m })}
                            className="capitalize"
                          >
                            {m.replace(/_/g, ' ')}
                          </ClubButton>
                        ))}
                      </div>
                    </div>
                    <div>
                      <p className="text-[11px] uppercase tracking-wider text-muted-foreground mb-2">
                        Shape Switch
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {['4-3-3', '4-2-3-1', '3-5-2', '4-4-2', '5-3-2'].map((f) => (
                          <ClubButton
                            key={f}
                            size="sm"
                            variant="ghost"
                            disabled={liveBusy || liveSession.finished}
                            onClick={() => handleLiveTactic({ formation: f })}
                          >
                            {f}
                          </ClubButton>
                        ))}
                      </div>
                    </div>
                  </div>
                </GlassPanel>

                <GlassPanel title="Live Substitutions" icon={<Users className="h-4 w-4" />}>
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <select
                        className="rounded-xl border border-white/15 bg-background/80 px-3 py-2 text-sm"
                        value={subOut}
                        onChange={(e) => setSubOut(e.target.value)}
                      >
                        <option value="">Player Off...</option>
                        {(liveSession.homeClub?.id === club?.id ? liveSession.homeXI : liveSession.awayXI)?.map(
                          (p: any) => (
                            <option key={p.name} value={p.name}>
                              {p.position} {p.shortName} ({p.fitness}%)
                            </option>
                          )
                        )}
                      </select>
                      <select
                        className="rounded-xl border border-white/15 bg-background/80 px-3 py-2 text-sm"
                        value={subIn}
                        onChange={(e) => setSubIn(e.target.value)}
                      >
                        <option value="">Player On...</option>
                        {(liveSession.homeClub?.id === club?.id ? liveSession.homeBench : liveSession.awayBench)?.map(
                          (p: any) => (
                            <option key={p.name} value={p.name}>
                              {p.position} {p.shortName}
                            </option>
                          )
                        )}
                      </select>
                    </div>
                    <ClubButton
                      size="sm"
                      disabled={liveBusy || liveSession.finished || !subOut || !subIn}
                      onClick={handleLiveSub}
                    >
                      Confirm Substitution
                    </ClubButton>
                  </div>
                </GlassPanel>
              </div>

              {/* Full-time match summary */}
              {liveSession.finished && liveSession.summary && (
                <GlassPanel title="Full-Time Match Summary" icon={<Trophy className="h-4 w-4" />}>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-sm">
                    {[
                      ['Possession', `${liveSession.possession?.home ?? 50}% - ${liveSession.possession?.away ?? 50}%`],
                      ['xG', `${Number(liveSession.homeXG ?? 0).toFixed(2)} - ${Number(liveSession.awayXG ?? 0).toFixed(2)}`],
                      ['Shots', `${liveSession.summary?.stats?.shots?.home ?? liveSession.summary?.stats?.home?.shots ?? 0} - ${liveSession.summary?.stats?.shots?.away ?? liveSession.summary?.stats?.away?.shots ?? 0}`],
                      ['On Target', `${liveSession.summary?.stats?.shotsOnTarget?.home ?? liveSession.summary?.stats?.home?.shotsOnTarget ?? 0} - ${liveSession.summary?.stats?.shotsOnTarget?.away ?? liveSession.summary?.stats?.away?.shotsOnTarget ?? 0}`],
                      ['Corners', `${liveSession.summary?.stats?.corners?.home ?? liveSession.summary?.stats?.home?.corners ?? 0} - ${liveSession.summary?.stats?.corners?.away ?? liveSession.summary?.stats?.away?.corners ?? 0}`],
                      ['Fouls', `${liveSession.summary?.stats?.fouls?.home ?? liveSession.summary?.stats?.home?.fouls ?? 0} - ${liveSession.summary?.stats?.fouls?.away ?? liveSession.summary?.stats?.away?.fouls ?? 0}`],
                    ].map(([k, v]) => (
                      <div key={k} className="rounded-xl border border-white/10 bg-white/5 p-3 text-center">
                        <p className="text-[11px] uppercase tracking-wider text-muted-foreground">{k}</p>
                        <p className="font-num font-bold mt-1">{v}</p>
                      </div>
                    ))}
                  </div>
                  {liveSession.summary?.playerRatings && (
                    <div className="mt-4 grid md:grid-cols-2 gap-4">
                      {(['home', 'away'] as const).map((side) => (
                        <div key={side} className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
                          <p className="font-display font-semibold text-sm mb-2">
                            {side === 'home' ? liveSession.homeClub?.name : liveSession.awayClub?.name} ratings
                          </p>
                          {(liveSession.summary.playerRatings[side] || []).slice(0, 11).map((p: any, i: number) => (
                            <div key={i} className="flex justify-between text-xs py-0.5">
                              <span>{p.name}</span>
                              <span className="font-num font-bold">{Number(p.rating).toFixed(1)}</span>
                            </div>
                          ))}
                        </div>
                      ))}
                    </div>
                  )}
                </GlassPanel>
              )}

              {/* Commentary Feed */}
              <GlassPanel title="Live Match Commentary" icon={<Radio className="h-4 w-4" />}>
                <ScrollArea className="h-60">
                  <div className="space-y-2 pr-3">
                    {liveCommentary.length === 0 ? (
                      <p className="text-sm text-muted-foreground">
                        Kick-off ready. Step the match clock to begin live Hattrk simulation.
                      </p>
                    ) : (
                      liveCommentary.map((c, idx) => (
                        <div
                          key={idx}
                          className="flex items-start gap-3 text-sm border-b border-white/10 pb-2 last:border-0"
                        >
                          <span
                            className="font-num font-bold w-10 shrink-0"
                            style={{ color: 'var(--club-primary)' }}
                          >
                            {c.minute}&apos;
                          </span>
                          <span className="flex-1">{c.text}</span>
                        </div>
                      ))
                    )}
                  </div>
                </ScrollArea>
              </GlassPanel>
            </div>
          )}
        </div>
      )}

      {/* Arrange Preseason Friendly Modal */}
      <ArrangeFriendlyModal
        open={friendlyModalOpen}
        onOpenChange={setFriendlyModalOpen}
        currentDate={currentDate}
        club={club}
        clubs={clubs}
        busy={liveBusy}
        onSchedule={handleScheduleFriendly}
      />

      {/* Season Calendar Modal */}
      <MatchCalendarModal
        open={calendarOpen}
        onOpenChange={setCalendarOpen}
        currentDate={currentDate}
        club={club}
        matches={allMatches}
        getClub={getClub}
        onSelectMatch={(m) => setSelectedMatch(m)}
      />

      {/* Match Detail Dialog */}
      <Dialog open={!!selectedMatch} onOpenChange={(open) => !open && setSelectedMatch(null)}>
        <DialogContent className="max-w-4xl max-h-[90vh] glass-modal border-white/15">
          <DialogHeader>
            <DialogTitle className="font-display text-xl">
              {selectedMatch
                ? selectedMatch.status === 'scheduled'
                  ? 'Match Preview'
                  : 'Match Report'
                : 'Match Details'}
            </DialogTitle>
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
                <div className="flex items-center justify-center gap-8">
                  <div className="text-center">
                    <p className="font-medium">{selectedMatch.homeTeam?.name || 'Home'}</p>
                    <p className="text-4xl font-display font-bold font-num">{selectedMatch.homeScore ?? '?'}</p>
                  </div>
                  <div className="flex flex-col items-center gap-1">
                    <span className="text-lg font-bold">{selectedMatch.status === 'finished' ? 'FT' : 'vs'}</span>
                    <Badge variant="outline">{getCompetition(selectedMatch.competition).shortName}</Badge>
                  </div>
                  <div className="text-center">
                    <p className="font-medium">{selectedMatch.awayTeam?.name || 'Away'}</p>
                    <p className="text-4xl font-display font-bold font-num">{selectedMatch.awayScore ?? '?'}</p>
                  </div>
                </div>

                {selectedMatch.status === 'finished' && (
                  <div className="grid grid-cols-3 gap-3">
                    {[
                      { label: 'Possession', home: selectedMatch.homePossession || 50, away: selectedMatch.awayPossession || 50, unit: '%' },
                      { label: 'Shots', home: selectedMatch.homeShots || 0, away: selectedMatch.awayShots || 0, unit: '' },
                      { label: 'On Target', home: selectedMatch.homeShotsTarget || 0, away: selectedMatch.awayShotsTarget || 0, unit: '' },
                      { label: 'xG', home: (selectedMatch.homeXG || 0).toFixed(2), away: (selectedMatch.awayXG || 0).toFixed(2), unit: '' },
                      { label: 'Corners', home: selectedMatch.homeCorners || 0, away: selectedMatch.awayCorners || 0, unit: '' },
                      { label: 'Fouls', home: selectedMatch.homeFouls || 0, away: selectedMatch.awayFouls || 0, unit: '' },
                    ].map((stat, i) => (
                      <div key={i} className="text-center p-3 rounded-xl border border-white/10 bg-white/5">
                        <p className="text-xs text-muted-foreground">{stat.label}</p>
                        <div className="flex items-center justify-center gap-2 mt-1 font-num font-bold">
                          <span>{stat.home}</span>
                          <span className="text-muted-foreground text-xs">{stat.unit}</span>
                          <span>{stat.away}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <div>
                  <h3 className="font-display font-semibold mb-3">Match Events</h3>
                  <div className="space-y-2">
                    {selectedMatch.events?.slice(0, 20).map((event: any, i: number) => (
                      <div key={i} className="flex items-center gap-3 p-3 rounded-xl border border-white/10 bg-white/5">
                        <div className="w-10 text-right text-xs font-num text-muted-foreground">{event.minute}&apos;</div>
                        <div className="h-2 w-2 rounded-full" style={{ backgroundColor: 'var(--club-primary)' }} />
                        <div className="flex-1">
                          <p className="text-sm font-medium">{event.player} - {event.type}</p>
                          <p className="text-xs text-muted-foreground">{event.detail}</p>
                        </div>
                        <Badge variant="outline">{event.team === 'home' ? 'Home' : 'Away'}</Badge>
                      </div>
                    ))}
                    {(!selectedMatch.events || selectedMatch.events.length === 0) && (
                      <p className="text-center text-muted-foreground py-6 text-sm">No events recorded</p>
                    )}
                  </div>
                </div>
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
