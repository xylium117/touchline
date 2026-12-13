'use client';

import * as React from 'react';
import { motion } from 'framer-motion';
import { Target, TrendingUp, Users, Trophy, Calendar, ShoppingBag, AlertCircle, Shield, ArrowRight } from 'lucide-react';
import { useGameStore } from '@/store';
import { formatDate, formatCurrency } from '@/lib/formatters';
import { StatCard } from '@/components/dashboard/StatCard';
import { NextFixtureCard, LastResultCard, FormGuideCard } from '@/components/dashboard/MatchCards';
import { ClubOverviewCard, NotificationsCard, QuickActionsCard } from '@/components/dashboard/SidebarCards';
import { Button } from '@/components/ui/Button';
import { useRouter } from 'next/navigation';
import { ClubLogo } from '@/components/club/ClubLogo';
import { api } from '@/lib/api';

export default function DashboardPage() {
  const { club, careerId: activeCareerId, players, fixtures, results, notifications, currentDate, season, actions, _hasHydrated, isLoadingDatabase } = useGameStore();
  const [mounted, setMounted] = React.useState(false);
  const [backendOverview, setBackendOverview] = React.useState<any>(null);
  const [advancing, setAdvancing] = React.useState(false);
  const router = useRouter();

  const refreshFromBackend = React.useCallback(async () => {
    if (!activeCareerId) return;
    try {
      const ov = await api.getCareerOverview(activeCareerId);
      setBackendOverview(ov);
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

  // Redirect to onboarding if no career exists
  React.useEffect(() => {
    if (mounted && _hasHydrated && !isLoadingDatabase && !club) {
      router.push('/onboarding');
    }
  }, [mounted, _hasHydrated, isLoadingDatabase, club, router]);

  if (!mounted || !_hasHydrated || isLoadingDatabase) {
    return (
      <div className="flex h-[60vh] items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <motion.div
            className="h-12 w-12 rounded-full border-4 border-primary border-t-transparent"
            animate={{ rotate: 360 }}
            transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
          />
          <p className="text-muted-foreground">Loading dashboard...</p>
        </div>
      </div>
    );
  }

  // Show career start prompt if no club selected
  if (!club) {
    return (
      <div className="flex h-[60vh] items-center justify-center">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="text-center max-w-2xl px-6"
        >
          <motion.div
            initial={{ scale: 0, rotate: -180 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ delay: 0.2, duration: 0.6, type: 'spring' }}
            className="inline-flex h-20 w-20 items-center justify-center rounded-full bg-primary/20 text-primary mb-6"
          >
            <Shield className="h-10 w-10" />
            <div className="relative mt-4 pt-3 border-t border-white/10 flex flex-wrap items-center gap-2">
          {[
            { label: 'Squad', href: '/squad' },
            { label: 'Tactics', href: '/tactics' },
            { label: 'Live Match', href: '/matches' },
            { label: 'Transfers', href: '/transfers' },
            { label: 'AI Center', href: '/intelligence' },
          ].map((q) => (
            <button
              key={q.href}
              onClick={() => router.push(q.href)}
              className="rounded-full px-3 py-1 text-xs font-medium glass-subtle hover:bg-white/10 transition-colors border border-white/10"
            >
              {q.label}
            </button>
          ))}
        </div>
      </motion.div>
          <motion.h1
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            className="font-display text-4xl font-bold tracking-tight mb-4"
          >
            No Active Career
          </motion.h1>
          <motion.p
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4 }}
            className="text-muted-foreground text-lg mb-8 max-w-xl mx-auto"
          >
            You haven't started a career yet. Create your manager profile, choose a club, and begin your journey to football glory.
          </motion.p>
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.5 }}
            className="flex justify-center gap-4"
          >
            <Button size="lg" onClick={() => router.push('/career/setup')}>
              <ArrowRight className="h-4 w-4 mr-2" />
              Start New Career
            </Button>
            <div className="relative mt-4 pt-3 border-t border-white/10 flex flex-wrap items-center gap-2">
          {[
            { label: 'Squad', href: '/squad' },
            { label: 'Tactics', href: '/tactics' },
            { label: 'Live Match', href: '/matches' },
            { label: 'Transfers', href: '/transfers' },
            { label: 'AI Center', href: '/intelligence' },
          ].map((q) => (
            <button
              key={q.href}
              onClick={() => router.push(q.href)}
              className="rounded-full px-3 py-1 text-xs font-medium glass-subtle hover:bg-white/10 transition-colors border border-white/10"
            >
              {q.label}
            </button>
          ))}
        </div>
      </motion.div>
          <div className="relative mt-4 pt-3 border-t border-white/10 flex flex-wrap items-center gap-2">
          {[
            { label: 'Squad', href: '/squad' },
            { label: 'Tactics', href: '/tactics' },
            { label: 'Live Match', href: '/matches' },
            { label: 'Transfers', href: '/transfers' },
            { label: 'AI Center', href: '/intelligence' },
          ].map((q) => (
            <button
              key={q.href}
              onClick={() => router.push(q.href)}
              className="rounded-full px-3 py-1 text-xs font-medium glass-subtle hover:bg-white/10 transition-colors border border-white/10"
            >
              {q.label}
            </button>
          ))}
        </div>
      </motion.div>
      </div>
    );
  }

  const squadValue = players.reduce((sum, p) => sum + p.value, 0);
  const avgAge = players.length > 0 ? players.reduce((sum, p) => sum + (new Date().getFullYear() - new Date(p.dateOfBirth).getFullYear()), 0) / players.length : 0;
  const effectiveClub = backendOverview?.club ? {
    ...club,
    finances: {
      balance: backendOverview.club.balance ?? club.finances.balance,
      transferBudget: backendOverview.club.transfer_budget ?? club.finances.transferBudget,
      wageBudget: backendOverview.club.wage_budget ?? club.finances.wageBudget,
    },
    reputation: backendOverview.club.reputation ?? club.reputation,
  } : club;
  const effectiveDate = backendOverview?.meta?.current_date || currentDate;
  const effectiveSeason = backendOverview?.meta?.current_season || season;
  const nextFixture = backendOverview?.upcomingFixtures?.[0] || fixtures[0];
  const lastResult = backendOverview?.recentResults?.[0] || results[0];

  const handleAdvanceDays = async (days: number) => {
    if (activeCareerId) {
      setAdvancing(true);
      try {
        await api.advanceCareer(activeCareerId, days);
        await refreshFromBackend();
      } finally {
        setAdvancing(false);
      }
    } else {
      actions.advanceWeek();
    }
  };
  const unreadNotifications = notifications.filter(n => !n.isRead).length;
  const primaryColor = club?.colors?.primary || '#10b981';
  const secondaryColor = club?.colors?.secondary || primaryColor;

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Page Header with club color theming */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
        className="relative overflow-hidden rounded-2xl glass p-6 transition-all duration-300"
        style={{
          borderLeft: `4px solid ${primaryColor}`,
          background: `radial-gradient(ellipse at top right, ${primaryColor}22 0%, transparent 60%), radial-gradient(ellipse at bottom left, ${secondaryColor}18 0%, transparent 60%)`,
          boxShadow: `0 8px 32px 0 ${primaryColor}12`,
        }}
      >
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <motion.div
            className="absolute -top-20 -right-20 h-64 w-64 rounded-full blur-3xl opacity-20"
            style={{ backgroundColor: primaryColor }}
            animate={{ x: [0, 20, 0], y: [0, -20, 0] }}
            transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut' }}
          />
          <motion.div
            className="absolute -bottom-20 -left-20 h-64 w-64 rounded-full blur-3xl opacity-15"
            style={{ backgroundColor: secondaryColor }}
            animate={{ x: [0, -15, 0], y: [0, 15, 0] }}
            transition={{ duration: 10, repeat: Infinity, ease: 'easeInOut', delay: 2 }}
          />
        </div>
        <div className="relative flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-4">
            <ClubLogo
              uniqueId={club.uniqueId}
              shortName={club.shortName}
              name={club.name}
              colors={club.colors}
              className="h-16 w-16 rounded-2xl bg-white p-1.5 shadow-md shrink-0"
              textClassName="text-xl"
            />
            <div>
              <div className="flex items-center gap-2">
                <motion.span
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.2 }}
                  className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold border"
                  style={{
                    backgroundColor: `${primaryColor}20`,
                    color: primaryColor,
                    borderColor: `${primaryColor}40`,
                  }}
                >
                  <Target className="h-3 w-3" />
                  {effectiveSeason}
                </motion.span>
                {club.league && (
                  <span className="text-xs text-muted-foreground">• {club.league}</span>
                )}
              </div>
              <motion.h1
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3 }}
                className="mt-1 font-display text-2xl sm:text-3xl font-bold tracking-tight"
              >
                {club.name}
              </motion.h1>
              <motion.p
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.4 }}
                className="text-xs text-muted-foreground mt-0.5"
              >
                {club.city}, {club.nation} • {formatDate(effectiveDate)}
              </motion.p>
            </div>
          </div>
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.5 }}
            className="flex flex-wrap items-center gap-2.5"
          >
            <button
              onClick={() => handleAdvanceDays(1)}
              disabled={advancing}
              className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-medium transition-all duration-200 disabled:pointer-events-none disabled:opacity-50 active:scale-[0.98] border border-border/70 glass-subtle hover:bg-accent/60 h-10 px-3.5 py-2"
            >
              <Calendar className="h-4 w-4" />
              {advancing ? 'Simulating...' : '+1 Day'}
            </button>
            <button
              onClick={() => handleAdvanceDays(7)}
              disabled={advancing}
              className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-semibold transition-all duration-200 disabled:pointer-events-none disabled:opacity-50 active:scale-[0.98] text-white shadow-md h-10 px-4 py-2 border-0"
              style={{
                backgroundColor: primaryColor,
                boxShadow: `0 4px 16px ${primaryColor}45`,
              }}
            >
              <Calendar className="h-4 w-4" />
              {advancing ? 'Advancing...' : 'Advance Week'}
            </button>
            <button
              onClick={() => useGameStore.getState().actions.setGameSpeed(useGameStore.getState().gameSpeed + 1)}
              className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-semibold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 active:scale-[0.98] text-white shadow-md h-10 px-4 py-2 border-0"
              style={{
                backgroundColor: primaryColor,
                boxShadow: `0 4px 15px ${primaryColor}40`,
              }}
            >
              <span className="text-lg">⚡</span>
              <span>Speed {['⏸', '▶', '▶▶', '▶▶▶'][Math.min(3, useGameStore.getState().gameSpeed)]}</span>
            </button>
            <div className="relative mt-4 pt-3 border-t border-white/10 flex flex-wrap items-center gap-2">
          {[
            { label: 'Squad', href: '/squad' },
            { label: 'Tactics', href: '/tactics' },
            { label: 'Live Match', href: '/matches' },
            { label: 'Transfers', href: '/transfers' },
            { label: 'AI Center', href: '/intelligence' },
          ].map((q) => (
            <button
              key={q.href}
              onClick={() => router.push(q.href)}
              className="rounded-full px-3 py-1 text-xs font-medium glass-subtle hover:bg-white/10 transition-colors border border-white/10"
            >
              {q.label}
            </button>
          ))}
        </div>
      </motion.div>
        </div>
        <div className="relative mt-4 pt-3 border-t border-white/10 flex flex-wrap items-center gap-2">
          {[
            { label: 'Squad', href: '/squad' },
            { label: 'Tactics', href: '/tactics' },
            { label: 'Live Match', href: '/matches' },
            { label: 'Transfers', href: '/transfers' },
            { label: 'AI Center', href: '/intelligence' },
          ].map((q) => (
            <button
              key={q.href}
              onClick={() => router.push(q.href)}
              className="rounded-full px-3 py-1 text-xs font-medium glass-subtle hover:bg-white/10 transition-colors border border-white/10"
            >
              {q.label}
            </button>
          ))}
        </div>
      </motion.div>

      {/* Stat Cards Grid */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.2 }}
        className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        <StatCard
          title="Squad Value"
          value={formatCurrency(squadValue)}
          icon={TrendingUp}
          iconColor="text-green-400"
          bgColor="bg-green-400/10"
          trend={{ value: '+12%', positive: true }}
        />
        <StatCard
          title="Avg Age"
          value={`${avgAge.toFixed(1)}`}
          icon={Users}
          iconColor="text-blue-400"
          bgColor="bg-blue-400/10"
          trend={{ value: '25 players', positive: true }}
        />
        <StatCard
          title="Reputation"
          value={club.reputation.toString()}
          icon={Trophy}
          iconColor="text-yellow-400"
          bgColor="bg-yellow-400/10"
          trend={{ value: 'Top 5%', positive: true }}
        />
        <StatCard
          title="Balance"
          value={`€${formatCurrency(effectiveClub.finances.balance)}`}
          icon={Target}
          iconColor="text-purple-400"
          bgColor="bg-purple-400/10"
          trend={{ value: `Budget: €${formatCurrency(effectiveClub.finances.transferBudget)}`, positive: true }}
        />
        <div className="relative mt-4 pt-3 border-t border-white/10 flex flex-wrap items-center gap-2">
          {[
            { label: 'Squad', href: '/squad' },
            { label: 'Tactics', href: '/tactics' },
            { label: 'Live Match', href: '/matches' },
            { label: 'Transfers', href: '/transfers' },
            { label: 'AI Center', href: '/intelligence' },
          ].map((q) => (
            <button
              key={q.href}
              onClick={() => router.push(q.href)}
              className="rounded-full px-3 py-1 text-xs font-medium glass-subtle hover:bg-white/10 transition-colors border border-white/10"
            >
              {q.label}
            </button>
          ))}
        </div>
      </motion.div>

      {/* Main Content Grid */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left Column */}
        <motion.div
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.5, delay: 0.3 }}
          className="lg:col-span-2 space-y-6"
        >
          <NextFixtureCard club={club} fixture={nextFixture} />
          {lastResult && <LastResultCard club={club} result={lastResult} />}
          <FormGuideCard form={formIndicators} />
          <div className="relative mt-4 pt-3 border-t border-white/10 flex flex-wrap items-center gap-2">
          {[
            { label: 'Squad', href: '/squad' },
            { label: 'Tactics', href: '/tactics' },
            { label: 'Live Match', href: '/matches' },
            { label: 'Transfers', href: '/transfers' },
            { label: 'AI Center', href: '/intelligence' },
          ].map((q) => (
            <button
              key={q.href}
              onClick={() => router.push(q.href)}
              className="rounded-full px-3 py-1 text-xs font-medium glass-subtle hover:bg-white/10 transition-colors border border-white/10"
            >
              {q.label}
            </button>
          ))}
        </div>
      </motion.div>

        {/* Right Column */}
        <motion.div
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.5, delay: 0.4 }}
          className="space-y-6"
        >
          <ClubOverviewCard club={club} />
          <NotificationsCard notifications={notifications} unreadCount={unreadNotifications} />
          <QuickActionsCard />
          <div className="relative mt-4 pt-3 border-t border-white/10 flex flex-wrap items-center gap-2">
          {[
            { label: 'Squad', href: '/squad' },
            { label: 'Tactics', href: '/tactics' },
            { label: 'Live Match', href: '/matches' },
            { label: 'Transfers', href: '/transfers' },
            { label: 'AI Center', href: '/intelligence' },
          ].map((q) => (
            <button
              key={q.href}
              onClick={() => router.push(q.href)}
              className="rounded-full px-3 py-1 text-xs font-medium glass-subtle hover:bg-white/10 transition-colors border border-white/10"
            >
              {q.label}
            </button>
          ))}
        </div>
      </motion.div>
      </div>

      {/* Animated background orbs */}
      <div className="fixed inset-0 -z-10 pointer-events-none overflow-hidden">
        <motion.div
          className="absolute -top-40 -right-40 h-80 w-80 rounded-full bg-primary/5 blur-3xl"
          animate={{ x: [0, 30, 0], y: [0, -30, 0] }}
          transition={{ duration: 15, repeat: Infinity, ease: 'easeInOut' }}
        />
        <motion.div
          className="absolute -bottom-40 -left-40 h-80 w-80 rounded-full bg-blue-400/5 blur-3xl"
          animate={{ x: [0, -25, 0], y: [0, 25, 0] }}
          transition={{ duration: 18, repeat: Infinity, ease: 'easeInOut', delay: 3 }}
        />
      </div>
    </div>
  );
}