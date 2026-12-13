'use client';

import * as React from 'react';
import { Calendar, ChevronLeft, ChevronRight, Globe, ShoppingBag, Sparkles } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/Dialog';
import { Badge } from '@/components/ui/Badge';
import { ClubButton } from '@/components/ui/TouchlineShell';
import { cn } from '@/lib/utils';

interface MatchCalendarModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentDate: string;
  club: any;
  matches: any[];
  getClub: (clubId: string) => any;
  onSelectMatch: (match: any) => void;
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const INTL_BREAKS: Array<[number, number, number]> = [
  [9, 2, 11],
  [10, 7, 16],
  [11, 11, 20],
  [3, 17, 26],
];

function isTransferWindowMonth(month1Based: number) {
  return month1Based === 1 || month1Based === 7 || month1Based === 8;
}

function isIntlBreakDate(month1Based: number, day: number) {
  return INTL_BREAKS.some(([m, d1, d2]) => month1Based === m && day >= d1 && day <= d2);
}

export function MatchCalendarModal({
  open,
  onOpenChange,
  currentDate,
  club,
  matches,
  getClub,
  onSelectMatch,
}: MatchCalendarModalProps) {
  const initial = React.useMemo(() => {
    const parsed = currentDate ? new Date(currentDate) : new Date();
    return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
  }, [currentDate]);

  const [viewYear, setViewYear] = React.useState(initial.getFullYear());
  const [viewMonth, setViewMonth] = React.useState(initial.getMonth()); // 0-based

  React.useEffect(() => {
    if (open) {
      setViewYear(initial.getFullYear());
      setViewMonth(initial.getMonth());
    }
  }, [open, initial]);

  const matchesByDay = React.useMemo(() => {
    const map = new Map<string, any[]>();
    for (const m of matches) {
      if (!m?.date) continue;
      const key = String(m.date).slice(0, 10);
      const list = map.get(key) || [];
      list.push(m);
      map.set(key, list);
    }
    return map;
  }, [matches]);

  const firstOfMonth = new Date(viewYear, viewMonth, 1);
  // Convert Sunday=0..Saturday=6 into Monday=0..Sunday=6
  const startOffset = (firstOfMonth.getDay() + 6) % 7;
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const totalCells = Math.ceil((startOffset + daysInMonth) / 7) * 7;

  const todayKey = currentDate ? String(currentDate).slice(0, 10) : '';
  const month1Based = viewMonth + 1;
  const transferWindowOpen = isTransferWindowMonth(month1Based);

  const shiftMonth = (delta: number) => {
    const d = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(d.getFullYear());
    setViewMonth(d.getMonth());
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-5xl max-h-[90vh] flex flex-col p-0 overflow-hidden">
        <DialogHeader
          className="border-b border-white/10 px-6 py-5 pr-14 text-left"
          style={{
            backgroundImage:
              'radial-gradient(ellipse 80% 120% at 90% 0%, color-mix(in srgb, var(--club-primary) 22%, transparent), transparent 70%)',
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <DialogTitle className="font-display text-xl font-bold flex items-center gap-2">
                <Calendar className="h-5 w-5" style={{ color: 'var(--club-primary)' }} />
                Season Calendar — {MONTH_NAMES[viewMonth]} {viewYear}
              </DialogTitle>
              <DialogDescription className="mt-1 text-xs">
                Fixtures, results, transfer windows, and international breaks for {club?.name}
              </DialogDescription>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {transferWindowOpen && (
                <Badge
                  variant="outline"
                  className="text-[11px] border-emerald-500/40 bg-emerald-500/15 text-emerald-300 gap-1"
                >
                  <ShoppingBag className="h-3 w-3" /> Transfer Window Open
                </Badge>
              )}
              {month1Based === 7 && (
                <Badge variant="outline" className="text-[11px] border-amber-500/40 bg-amber-500/15 text-amber-300 gap-1">
                  <Sparkles className="h-3 w-3" /> Preseason
                </Badge>
              )}
              <div className="flex items-center gap-1 rounded-xl border border-white/10 bg-white/5 p-1">
                <button
                  type="button"
                  onClick={() => shiftMonth(-1)}
                  className="flex h-7 w-7 items-center justify-center rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
                  aria-label="Previous month"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <ClubButton
                  variant="ghost"
                  size="sm"
                  className="h-7 px-2.5 text-xs"
                  onClick={() => {
                    setViewYear(initial.getFullYear());
                    setViewMonth(initial.getMonth());
                  }}
                >
                  Today
                </ClubButton>
                <button
                  type="button"
                  onClick={() => shiftMonth(1)}
                  className="flex h-7 w-7 items-center justify-center rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
                  aria-label="Next month"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto custom-scrollbar p-5">
          {/* Weekday headers */}
          <div className="grid grid-cols-7 gap-2 mb-2">
            {WEEKDAYS.map((d) => (
              <div
                key={d}
                className="text-center text-[11px] font-semibold uppercase tracking-wider text-muted-foreground py-1"
              >
                {d}
              </div>
            ))}
          </div>

          {/* Days grid */}
          <div className="grid grid-cols-7 gap-2">
            {Array.from({ length: totalCells }).map((_, idx) => {
              const dayNum = idx - startOffset + 1;
              const inMonth = dayNum >= 1 && dayNum <= daysInMonth;
              if (!inMonth) {
                return (
                  <div
                    key={idx}
                    className="min-h-[86px] rounded-xl border border-white/[0.04] bg-white/[0.01] opacity-40"
                  />
                );
              }
              const dateKey = `${viewYear}-${String(month1Based).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
              const dayMatches = matchesByDay.get(dateKey) || [];
              const isToday = dateKey === todayKey;
              const isIntl = isIntlBreakDate(month1Based, dayNum);

              return (
                <div
                  key={dateKey}
                  className={cn(
                    'min-h-[86px] rounded-xl border p-2 flex flex-col gap-1.5 transition-colors',
                    isToday
                      ? 'border-white/35 bg-white/[0.08] shadow-md'
                      : isIntl
                        ? 'border-sky-500/20 bg-sky-500/[0.05]'
                        : 'border-white/10 bg-white/[0.025] hover:bg-white/[0.05]'
                  )}
                  style={
                    isToday
                      ? { boxShadow: '0 0 0 1px color-mix(in srgb, var(--club-primary) 70%, transparent) inset' }
                      : undefined
                  }
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={cn(
                        'text-xs font-num font-semibold',
                        isToday ? 'text-white' : 'text-muted-foreground'
                      )}
                      style={isToday ? { color: 'var(--club-primary)' } : undefined}
                    >
                      {dayNum}
                    </span>
                    {isToday && (
                      <span
                        className="rounded-full px-1.5 py-0.2 text-[9px] font-bold uppercase text-white"
                        style={{ backgroundColor: 'var(--club-primary)' }}
                      >
                        Today
                      </span>
                    )}
                    {!isToday && isIntl && dayMatches.length === 0 && (
                      <span title="International Break">
                        <Globe className="h-3 w-3 text-sky-400/70" />
                      </span>
                    )}
                  </div>

                  {dayMatches.map((m) => {
                    const isHome = m.homeTeamId === club?.id;
                    const opp = getClub(isHome ? m.awayTeamId : m.homeTeamId);
                    const finished = m.status === 'finished';
                    const ourScore = isHome ? (m.homeScore ?? 0) : (m.awayScore ?? 0);
                    const theirScore = isHome ? (m.awayScore ?? 0) : (m.homeScore ?? 0);
                    const resBadge = !finished
                      ? 'border-white/15 bg-white/10 text-foreground'
                      : ourScore > theirScore
                        ? 'border-emerald-500/40 bg-emerald-500/20 text-emerald-300'
                        : ourScore === theirScore
                          ? 'border-amber-500/40 bg-amber-500/20 text-amber-300'
                          : 'border-rose-500/40 bg-rose-500/20 text-rose-300';

                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          onSelectMatch(m);
                          onOpenChange(false);
                        }}
                        className={cn(
                          'w-full text-left rounded-lg border px-1.5 py-1 text-[10px] leading-tight transition-all hover:brightness-125 cursor-pointer',
                          resBadge
                        )}
                      >
                        <div className="flex items-center justify-between gap-1 font-semibold">
                          <span className="truncate">{opp?.shortName || opp?.name?.slice(0, 8) || 'OPP'}</span>
                          <span className="opacity-75">{isHome ? 'H' : 'A'}</span>
                        </div>
                        <div className="font-num opacity-90 mt-0.5">
                          {finished ? `${m.homeScore ?? 0}-${m.awayScore ?? 0}` : (m.competitionId || 'Match').toUpperCase().slice(0, 6)}
                        </div>
                      </button>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
