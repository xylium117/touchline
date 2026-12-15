'use client';

import * as React from 'react';
import { motion } from 'framer-motion';
import {
  Target,
  TrendingUp,
  Users,
  Trophy,
  Calendar,
  Shield,
  ArrowRight,
  Zap,
  Sparkles,
  Brain,
  Swords,
  ArrowLeftRight,
  BarChart3,
  Play,
} from 'lucide-react';
import { useGameStore } from '@/store';
import { formatDate, formatCurrency } from '@/lib/formatters';
import { NextFixtureCard, LastResultCard, FormGuideCard } from '@/components/dashboard/MatchCards';
import { ClubOverviewCard, NotificationsCard, QuickActionsCard } from '@/components/dashboard/SidebarCards';
import { AiSuggestionsCard } from '@/components/intelligence/AiSuggestionsCard';
import { useRouter } from 'next/navigation';
import { ClubLogo } from '@/components/club/ClubLogo';
import { ClubPageHero, GlassMetricTile, GlassPanel, ClubButton } from '@/components/ui/TouchlineShell';
import { api } from '@/lib/api';

const QUICK_ROUTES = [
  { label: 'Squad', href: '/squad', icon: Users },
  { label: 'Tactics', href: '/tactics', icon: Swords },
  { label: 'Live Match', href: '/matches', icon: Play },
  { label: 'Transfers', href: '/transfers', icon: ArrowLeftRight },
  { label: 'Analytics', href: '/analytics', icon: BarChart3 },
];

export default function DashboardPage() {
  const {
    club,
    careerId: activeCareerId,
    players,
    fixtures,
    results,
    notifications,
    currentDate,
    season,
    gameSpeed,
    actions,
    _hasHydrated,
    isLoadingDatabase,
  } = useGameStore();
  const [mounted, setMounted] = React.useState(false);
  const [backendOverview, setBackendOverview] = React.useState<any>(null);
  const [advancing, setAdvancing] = React.useState(false);
  const router = useRouter();

  const refreshFromBackend = React.useCallback(async () => {
    if (!activeCareerId) return;
    try {
      const ov = await api.getCareerOverview(activeCareerId);
      setBackendOverview(ov);
      if (ov?.meta?.current_date) {
        actions.setCurrentDate(ov.meta.current_date);
      }
    } catch {
      // Backend optional fallback
    }
  }, [activeCareerId]);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  React.useEffect(() => {
    refreshFromBackend();
  }, [refreshFromBackend]);

  const formIndicators: Array<'W' | 'D' | 'L'> = React.useMemo(() => {
    if (!club) return [];
    const source = backendOverview?.recentResults || results || [];
    return source.slice(0, 5).map((m: any) => {
      const isHome = (m.home_club_id || m.homeTeamId) === club.id;
      const gf = isHome ? (m.home_score ?? m.homeScore ?? 0) : (m.away_score ?? m.awayScore ?? 0);
      const ga = isHome ? (m.away_score ?? m.awayScore ?? 0) : (m.home_score ?? m.homeScore ?? 0);
      return gf > ga ? 'W' : gf === ga ? 'D' : 'L';
    });
  }, [backendOverview, results, club]);

  React.useEffect(() => {
    if (mounted && _hasHydrated && !isLoadingDatabase && !club) {
      router.push('/onboarding');
    }
  }, [mounted, _hasHydrated, isLoadingDatabase, club, router]);

  // Guarantee SQLite backend career is ALWAYS initialized whenever on the home page
  const ensuringSqliteRef = React.useRef(false);
  React.useEffect(() => {
    if (!mounted || !_hasHydrated || isLoadingDatabase || !club || activeCareerId || ensuringSqliteRef.current) {
      return;
    }
    ensuringSqliteRef.current = true;
    (async () => {
      try {
        const list = await api.listCareers();
        const careers = list.careers || [];
        const matched =
          careers.find((c: any) => String(c.name || '').toLowerCase().includes(club.name.toLowerCase())) ||
          careers[0];
        if (matched?.id) {
          actions.setCareerId(matched.id);
          return;
        }
        const mgr = useGameStore.getState().managerProfile;
        const created = await api.createCareer({
          name: `${club.name} Career`,
          clubName: club.name,
          managerFirstName: mgr?.firstName || 'Manager',
          managerLastName: mgr?.lastName || 'One',
          managerNationality: mgr?.nationality || 'England',
          preferredFormation: mgr?.preferredFormation || '4-3-3',
          tacticalStyle: (mgr as any)?.tacticalStyle || 'Balanced',
          coachingLicense: mgr?.coachingLicense || 'Continental Pro',
        });
        if (created?.career_id) {
          actions.setCareerId(created.career_id);
        }
      } catch {
        // Backend optional fallback
      } finally {
        ensuringSqliteRef.current = false;
      }
    })();
  }, [mounted, _hasHydrated, isLoadingDatabase, club, activeCareerId, actions]);

  if (!mounted || !_hasHydrated || isLoadingDatabase) {
    return (
      <div className="flex h-[65vh] items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <motion.div
            className="h-12 w-12 rounded-full border-4 border-t-transparent"
            style={{ borderColor: 'var(--club-primary)', borderTopColor: 'transparent' }}
            animate={{ rotate: 360 }}
            transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
          />
          <p className="text-sm text-muted-foreground font-medium">Loading Command Hub...</p>
        </div>
      </div>
    );
  }

  if (!club) {
    return (
      <div className="flex h-[65vh] items-center justify-center">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center max-w-lg rounded-3xl border border-white/10 bg-card/60 backdrop-blur-2xl p-8 shadow-2xl"
        >
          <div
            className="inline-flex h-16 w-16 items-center justify-center rounded-2xl border border-white/15 mb-5"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--club-primary) 18%, transparent)',
              color: 'var(--club-primary)',
            }}
          >
            <Shield className="h-8 w-8" />
          </div>
          <h1 className="font-display text-3xl font-bold tracking-tight mb-2">No Active Career</h1>
          <p className="text-sm text-muted-foreground mb-6">
            Choose a club, configure your philosophy, and enter the live Touchline football world.
          </p>
          <ClubButton size="lg" onClick={() => router.push('/onboarding')}>
            <ArrowRight className="h-4 w-4" />
            Start New Career
          </ClubButton>
        </motion.div>
      </div>
    );
  }

  const squadValue = players.reduce((sum, p) => sum + (p.value || 0), 0);
  const avgAge =
    players.length > 0
      ? players.reduce(
          (sum, p) => sum + (new Date().getFullYear() - new Date(p.dateOfBirth).getFullYear()),
          0
        ) / players.length
      : 0;

  const effectiveClub = backendOverview?.club
    ? {
        ...club,
        finances: {
          balance: backendOverview.club.balance ?? club.finances.balance,
          transferBudget: backendOverview.club.transfer_budget ?? club.finances.transferBudget,
          wageBudget: backendOverview.club.wage_budget ?? club.finances.wageBudget,
        },
        reputation: backendOverview.club.reputation ?? club.reputation,
      }
    : club;

  const effectiveDate = backendOverview?.meta?.current_date || currentDate;
  const effectiveSeason = backendOverview?.meta?.current_season || season;
  const nextFixture = backendOverview?.upcomingFixtures?.[0] || fixtures[0];
  const lastResult = backendOverview?.recentResults?.[0] || results[0];
  const unreadNotifications = notifications.filter((n) => !n.isRead).length;
  const todayIso = String(effectiveDate || '').slice(0, 10);
  const isMatchdayToday = Boolean(
    nextFixture?.date && todayIso && String(nextFixture.date).slice(0, 10) <= todayIso
  );

  const handleAdvanceDays = async (days: number) => {
    if (days === 1 && isMatchdayToday) {
      router.push('/matches');
      return;
    }
    if (activeCareerId) {
      setAdvancing(true);
      try {
        const res = await api.advanceCareer(activeCareerId, days);
        const newDate = res?.currentDate || res?.current_date;
        const newDateIso = String(newDate || '').slice(0, 10);
        if (newDate) {
          actions.setCurrentDate(newDate);
        }
        await refreshFromBackend();
        // FM/FC behavior: advancing +1 Day onto a matchday opens the Matches page automatically
        if (days === 1 && newDateIso && nextFixture?.date && String(nextFixture.date).slice(0, 10) <= newDateIso) {
          router.push('/matches');
        }
      } finally {
        setAdvancing(false);
      }
    } else {
      if (days === 1) {
        const d = new Date(currentDate);
        d.setDate(d.getDate() + 1);
        const newIso = d.toISOString();
        actions.setCurrentDate(newIso);
        if (nextFixture?.date && String(nextFixture.date).slice(0, 10) <= newIso.slice(0, 10)) {
          router.push('/matches');
        }
      } else {
        actions.advanceWeek();
      }
    }
  };

  return (
    <div className="space-y-6">
      {/* Bespoke Club-Themed Glass Hero */}
      <ClubPageHero
        eyebrow={`${effectiveSeason}${club.league ? ` • ${club.league}` : ''}`}
        title={club.name}
        subtitle={`${club.city}, ${club.nation} • ${formatDate(effectiveDate)}`}
        leading={
          <div className="relative">
            <div
              className="absolute -inset-2 rounded-3xl blur-xl opacity-45 pointer-events-none"
              style={{ backgroundColor: 'var(--club-primary)' }}
            />
            <ClubLogo
              uniqueId={club.uniqueId}
              shortName={club.shortName}
              name={club.name}
              colors={club.colors}
              className="relative h-16 w-16 sm:h-20 sm:w-20 rounded-2xl bg-white p-2 shadow-xl ring-1 ring-white/25"
              textClassName="text-xl"
            />
          </div>
        }
        actions={
          <>
            <ClubButton
              variant={isMatchdayToday ? 'primary' : 'glass'}
              onClick={() => handleAdvanceDays(1)}
              disabled={advancing}
            >
              {isMatchdayToday ? <Play className="h-4 w-4" /> : <Calendar className="h-4 w-4" />}
              {advancing ? 'Simulating...' : isMatchdayToday ? 'Play Matchday (Live)' : '+1 Day'}
            </ClubButton>
            <ClubButton
              variant={isMatchdayToday ? 'glass' : 'primary'}
              onClick={() => handleAdvanceDays(7)}
              disabled={advancing}
            >
              <Sparkles className="h-4 w-4" />
              {advancing ? 'Advancing...' : 'Advance Week'}
            </ClubButton>
            <ClubButton
              variant="glass"
              onClick={() => actions.setGameSpeed((gameSpeed + 1) % 4)}
              title="Simulation Speed"
            >
              <Zap className="h-4 w-4" style={{ color: 'var(--club-primary)' }} />
              <span className="font-num">
                {['Paused', '1x', '2x', '3x'][Math.min(3, gameSpeed)]}
              </span>
            </ClubButton>
          </>
        }
        footer={
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {QUICK_ROUTES.map((q) => {
                const Icon = q.icon;
                return (
                  <button
                    key={q.href}
                    type="button"
                    onClick={() => router.push(q.href)}
                    className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium border border-white/10 bg-white/5 hover:bg-white/10 transition-all hover:-translate-y-0.5 cursor-pointer"
                  >
                    <Icon className="h-3.5 w-3.5" style={{ color: 'var(--club-primary)' }} />
                    {q.label}
                  </button>
                );
              })}
            </div>
            {formIndicators.length > 0 && (
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mr-1">
                  Form
                </span>
                {formIndicators.map((res, idx) => (
                  <span
                    key={idx}
                    className={`flex h-6 w-6 items-center justify-center rounded-lg text-[11px] font-bold font-num ${
                      res === 'W'
                        ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                        : res === 'D'
                          ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                          : 'bg-rose-500/20 text-rose-400 border border-rose-500/30'
                    }`}
                  >
                    {res}
                  </span>
                ))}
              </div>
            )}
          </div>
        }
      />

      {/* Animated Glass KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <GlassMetricTile
          label="Squad Valuation"
          value={formatCurrency(squadValue)}
          subtext={`${players.length} registered players`}
          icon={<TrendingUp className="h-5 w-5" />}
          delay={0.04}
        />
        <GlassMetricTile
          label="Average Age"
          value={`${avgAge.toFixed(1)} yrs`}
          subtext="First-team squad profile"
          icon={<Users className="h-5 w-5" />}
          delay={0.08}
        />
        <GlassMetricTile
          label="Club Reputation"
          value={effectiveClub.reputation.toLocaleString()}
          subtext={club.league || 'Domestic Division'}
          icon={<Trophy className="h-5 w-5" />}
          delay={0.12}
        />
        <GlassMetricTile
          label="Club Balance"
          value={formatCurrency(effectiveClub.finances.balance)}
          subtext={`Transfer Budget: ${formatCurrency(effectiveClub.finances.transferBudget)}`}
          icon={<Target className="h-5 w-5" />}
          delay={0.16}
        />
      </div>

      {/* Main Command Workspace */}
      <div className="grid gap-6 lg:grid-cols-12">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.12 }}
          className="lg:col-span-8 space-y-6"
        >
          <NextFixtureCard club={effectiveClub} fixture={nextFixture} />
          {lastResult && <LastResultCard club={effectiveClub} result={lastResult} />}
          <FormGuideCard form={formIndicators} />
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.18 }}
          className="lg:col-span-4 space-y-6"
        >
          <ClubOverviewCard club={effectiveClub} />
          <AiSuggestionsCard context="overview" />
          <NotificationsCard notifications={notifications} unreadCount={unreadNotifications} />
          <QuickActionsCard />
        </motion.div>
      </div>
    </div>
  );
}
