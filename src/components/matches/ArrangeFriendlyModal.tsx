'use client';

import * as React from 'react';
import { Calendar, Search, Sparkles, Home, Plane, Check } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/Dialog';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { ClubLogo } from '@/components/club/ClubLogo';
import { ClubButton } from '@/components/ui/TouchlineShell';
import { cn } from '@/lib/utils';

interface ArrangeFriendlyModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentDate: string;
  club: any;
  clubs: any[];
  busy?: boolean;
  onSchedule: (opts: { opponentClub: any; matchDate: string; venue: 'home' | 'away' }) => Promise<void>;
}

export function ArrangeFriendlyModal({
  open,
  onOpenChange,
  currentDate,
  club,
  clubs,
  busy = false,
  onSchedule,
}: ArrangeFriendlyModalProps) {
  const defaultDate = React.useMemo(() => {
    const base = currentDate ? new Date(currentDate) : new Date('2024-07-01');
    const next = new Date(base.getTime() + 4 * 24 * 60 * 60 * 1000);
    return next.toISOString().slice(0, 10);
  }, [currentDate]);

  const [query, setQuery] = React.useState('');
  const [selectedClub, setSelectedClub] = React.useState<any>(null);
  const [matchDate, setMatchDate] = React.useState(defaultDate);
  const [venue, setVenue] = React.useState<'home' | 'away'>('home');
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (open) {
      setMatchDate(defaultDate);
      setError(null);
    }
  }, [open, defaultDate]);

  const filteredClubs = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return clubs
      .filter((c) => c.id !== club?.id)
      .filter((c) => !q || c.name.toLowerCase().includes(q) || (c.nation || '').toLowerCase().includes(q) || (c.league || '').toLowerCase().includes(q))
      .sort((a, b) => (b.reputation || 0) - (a.reputation || 0))
      .slice(0, 40);
  }, [clubs, club?.id, query]);

  const handleConfirm = async () => {
    if (!selectedClub) {
      setError('Select an opponent club first.');
      return;
    }
    if (!matchDate) {
      setError('Select a match date.');
      return;
    }
    setError(null);
    await onSchedule({ opponentClub: selectedClub, matchDate, venue });
    setSelectedClub(null);
    setQuery('');
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[88vh] flex flex-col p-0 overflow-hidden">
        <DialogHeader
          className="border-b border-white/10 px-6 py-5 pr-14 text-left"
          style={{
            backgroundImage:
              'radial-gradient(ellipse 80% 120% at 90% 0%, color-mix(in srgb, var(--club-primary) 22%, transparent), transparent 70%)',
          }}
        >
          <DialogTitle className="font-display text-xl font-bold flex items-center gap-2">
            <Sparkles className="h-5 w-5" style={{ color: 'var(--club-primary)' }} />
            Arrange Preseason Friendly
          </DialogTitle>
          <DialogDescription className="mt-1 text-xs">
            Build match sharpness and test tactics before the domestic league kicks off
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto custom-scrollbar p-6 space-y-5">
          {error && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300">
              {error}
            </div>
          )}

          {/* Date & Venue Row */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5" /> Match Date
              </label>
              <Input
                type="date"
                value={matchDate}
                min={currentDate ? String(currentDate).slice(0, 10) : '2024-07-01'}
                onChange={(e) => setMatchDate(e.target.value)}
                className="font-num"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Venue
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setVenue('home')}
                  className={cn(
                    'flex items-center justify-center gap-2 h-10 rounded-xl border text-xs font-semibold transition-all cursor-pointer',
                    venue === 'home'
                      ? 'border-white/30 bg-white/15 text-foreground shadow-sm'
                      : 'border-white/10 bg-white/[0.03] text-muted-foreground hover:bg-white/[0.07]'
                  )}
                >
                  <Home className="h-3.5 w-3.5" /> Home
                </button>
                <button
                  type="button"
                  onClick={() => setVenue('away')}
                  className={cn(
                    'flex items-center justify-center gap-2 h-10 rounded-xl border text-xs font-semibold transition-all cursor-pointer',
                    venue === 'away'
                      ? 'border-white/30 bg-white/15 text-foreground shadow-sm'
                      : 'border-white/10 bg-white/[0.03] text-muted-foreground hover:bg-white/[0.07]'
                  )}
                >
                  <Plane className="h-3.5 w-3.5" /> Away
                </button>
              </div>
            </div>
          </div>

          {/* Opponent Search */}
          <div className="space-y-2.5">
            <div className="relative">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search opponent by club, league, or country..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="pl-10"
              />
            </div>

            <div className="max-h-64 overflow-y-auto custom-scrollbar space-y-1.5 pr-1">
              {filteredClubs.map((c) => {
                const isSelected = selectedClub?.id === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setSelectedClub(c)}
                    className={cn(
                      'w-full flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-all cursor-pointer',
                      isSelected
                        ? 'border-white/35 bg-white/10 shadow-md'
                        : 'border-white/10 bg-white/[0.025] hover:bg-white/[0.06]'
                    )}
                    style={
                      isSelected
                        ? { boxShadow: '0 0 0 1px color-mix(in srgb, var(--club-primary) 65%, transparent) inset' }
                        : undefined
                    }
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <ClubLogo
                        uniqueId={c.uniqueId}
                        shortName={c.shortName}
                        name={c.name}
                        colors={c.colors}
                        className="h-9 w-9 rounded-xl bg-white p-1 shrink-0"
                        textClassName="text-xs"
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold truncate">{c.name}</p>
                        <p className="text-[11px] text-muted-foreground truncate">
                          {c.league || 'Club'} · {c.nation}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Badge variant="outline" className="text-[10px] font-num border-white/15">
                        Rep {c.reputation || 70}
                      </Badge>
                      {isSelected && (
                        <span
                          className="flex h-5 w-5 items-center justify-center rounded-full text-white"
                          style={{ backgroundColor: 'var(--club-primary)' }}
                        >
                          <Check className="h-3 w-3" />
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <DialogFooter className="border-t border-white/10 bg-white/[0.02] px-6 py-4 flex items-center justify-between gap-3">
          <div className="text-xs text-muted-foreground truncate">
            {selectedClub ? (
              <>
                <span className="font-semibold text-foreground">{venue === 'home' ? club?.name : selectedClub.name}</span>
                {' vs '}
                <span className="font-semibold text-foreground">{venue === 'home' ? selectedClub.name : club?.name}</span>
                {' · '}
                <span className="font-num">{matchDate}</span>
              </>
            ) : (
              'Select an opponent to schedule a friendly'
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <ClubButton variant="ghost" onClick={() => onOpenChange(false)}>
              Cancel
            </ClubButton>
            <ClubButton disabled={!selectedClub || busy} onClick={handleConfirm}>
              {busy ? 'Scheduling...' : 'Confirm Friendly'}
            </ClubButton>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
