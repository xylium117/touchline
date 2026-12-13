'use client';

import * as React from 'react';
import { motion } from 'framer-motion';
import { Calendar, Trophy, Target } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { GlassPanel } from '@/components/ui/TouchlineShell';
import { formatDate } from '@/lib/formatters';

interface NextFixtureCardProps {
  club: any;
  fixture: any;
}

export function NextFixtureCard({ club, fixture }: NextFixtureCardProps) {
  return (
    <GlassPanel
      title="Next Fixture"
      subtitle="Upcoming matchday schedule"
      icon={<Calendar className="h-4 w-4" />}
      action={
        fixture ? (
          <Badge
            variant="outline"
            className="border"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--club-primary) 16%, transparent)',
              borderColor: 'color-mix(in srgb, var(--club-primary) 38%, transparent)',
              color: 'var(--club-primary)',
            }}
          >
            {fixture.competitionId || 'League'}
          </Badge>
        ) : undefined
      }
    >
      {fixture ? (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center justify-between gap-4 py-2"
        >
          <div className="flex flex-col items-end flex-1 text-right min-w-0">
            <p className="font-display text-base sm:text-lg font-bold truncate">
              {fixture.homeTeamId === club.id ? club.name : fixture.home_club_name || 'Opponent'}
            </p>
            <p className="text-[11px] uppercase tracking-wider text-muted-foreground">Home</p>
          </div>
          <div className="flex flex-col items-center gap-1.5 px-4 shrink-0">
            <div
              className="flex h-11 w-11 items-center justify-center rounded-2xl border border-white/15 font-display font-bold text-sm"
              style={{
                backgroundColor: 'color-mix(in srgb, var(--club-primary) 18%, transparent)',
                color: 'var(--club-primary)',
              }}
            >
              VS
            </div>
            <div className="text-center font-num">
              <p className="text-xs font-semibold">{formatDate(fixture.date)}</p>
              <p className="text-[11px] text-muted-foreground">
                {new Date(fixture.date).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
              </p>
            </div>
          </div>
          <div className="flex flex-col items-start flex-1 text-left min-w-0">
            <p className="font-display text-base sm:text-lg font-bold truncate">
              {fixture.awayTeamId === club.id ? club.name : fixture.away_club_name || 'Opponent'}
            </p>
            <p className="text-[11px] uppercase tracking-wider text-muted-foreground">Away</p>
          </div>
        </motion.div>
      ) : (
        <div className="flex flex-col items-center justify-center py-8 text-center">
          <Calendar className="h-9 w-9 text-muted-foreground/40 mb-2.5" />
          <p className="font-display font-semibold text-sm">No upcoming fixtures</p>
          <p className="text-xs text-muted-foreground mt-0.5">Advance the calendar to schedule the next matchday</p>
        </div>
      )}
    </GlassPanel>
  );
}

interface LastResultCardProps {
  club: any;
  result: any;
}

export function LastResultCard({ club, result }: LastResultCardProps) {
  const isHome = (result.homeTeamId || result.home_club_id) === club.id;
  const homeScore = result.homeScore ?? result.home_score ?? 0;
  const awayScore = result.awayScore ?? result.away_score ?? 0;
  const ourScore = isHome ? homeScore : awayScore;
  const theirScore = isHome ? awayScore : homeScore;
  const resultChar = ourScore > theirScore ? 'W' : ourScore === theirScore ? 'D' : 'L';
  const badgeClass =
    resultChar === 'W'
      ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/35'
      : resultChar === 'D'
        ? 'bg-amber-500/20 text-amber-400 border-amber-500/35'
        : 'bg-rose-500/20 text-rose-400 border-rose-500/35';

  return (
    <GlassPanel
      title="Last Result"
      subtitle={formatDate(result.date)}
      icon={<Trophy className="h-4 w-4" />}
      action={
        <Badge variant="outline" className={`font-bold border ${badgeClass}`}>
          {resultChar === 'W' ? 'VICTORY' : resultChar === 'D' ? 'DRAW' : 'DEFEAT'}
        </Badge>
      }
    >
      <div className="flex items-center justify-between gap-4 py-2">
        <div className="flex flex-col items-end flex-1 text-right min-w-0">
          <p className="font-display text-base font-bold truncate">
            {isHome ? club.name : result.home_club_name || 'Opponent'}
          </p>
          <p className="text-[11px] uppercase tracking-wider text-muted-foreground">Home</p>
        </div>
        <div className="px-4 py-2 rounded-2xl border border-white/10 bg-white/5 font-display text-2xl font-bold font-num shrink-0">
          {homeScore} — {awayScore}
        </div>
        <div className="flex flex-col items-start flex-1 text-left min-w-0">
          <p className="font-display text-base font-bold truncate">
            {!isHome ? club.name : result.away_club_name || 'Opponent'}
          </p>
          <p className="text-[11px] uppercase tracking-wider text-muted-foreground">Away</p>
        </div>
      </div>
    </GlassPanel>
  );
}

interface FormGuideCardProps {
  form: Array<'W' | 'D' | 'L'>;
}

export function FormGuideCard({ form }: FormGuideCardProps) {
  return (
    <GlassPanel title="Recent Form Guide" subtitle="Last 5 competitive fixtures" icon={<Target className="h-4 w-4" />}>
      {form.length === 0 ? (
        <p className="text-xs text-muted-foreground py-3">Play matches to build your form guide.</p>
      ) : (
        <div className="flex items-center gap-2.5">
          {form.map((res, idx) => (
            <motion.div
              key={idx}
              initial={{ opacity: 0, scale: 0.85 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: idx * 0.05 }}
              className={`flex h-10 w-10 items-center justify-center rounded-xl font-display font-bold text-sm border ${
                res === 'W'
                  ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/35'
                  : res === 'D'
                    ? 'bg-amber-500/20 text-amber-400 border-amber-500/35'
                    : 'bg-rose-500/20 text-rose-400 border-rose-500/35'
              }`}
            >
              {res}
            </motion.div>
          ))}
        </div>
      )}
    </GlassPanel>
  );
}
