'use client';

import * as React from 'react';
import { Swords, Users, ArrowLeftRight, Check, Zap } from 'lucide-react';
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

interface LiveTacticsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  liveSession: any;
  userClubId?: string;
  busy?: boolean;
  onApplyTactics: (patch: Record<string, string>) => Promise<void>;
  onMakeSub: (playerOut: string, playerIn: string) => Promise<void>;
}

const FORMATIONS = ['4-3-3', '4-2-3-1', '3-5-2', '4-4-2', '5-3-2', '4-1-4-1'];
const MENTALITIES = [
  { id: 'low_block', label: 'Low Block' },
  { id: 'balanced', label: 'Balanced' },
  { id: 'high_press', label: 'High Press' },
  { id: 'attacking_overload', label: 'Attacking Overload' },
];
const PRESSING = [
  { id: 'low_block', label: 'Deep' },
  { id: 'mid_block', label: 'Mid-Block' },
  { id: 'high_press', label: 'High Trigger' },
];
const PASSING = [
  { id: 'short', label: 'Short' },
  { id: 'mixed', label: 'Mixed' },
  { id: 'direct', label: 'Direct' },
];

export function LiveTacticsModal({
  open,
  onOpenChange,
  liveSession,
  userClubId,
  busy = false,
  onApplyTactics,
  onMakeSub,
}: LiveTacticsModalProps) {
  const isHome = liveSession?.homeClub?.id === userClubId;
  const currentFormation = isHome ? liveSession?.homeClub?.formation : liveSession?.awayClub?.formation;
  const xi = (isHome ? liveSession?.homeXI : liveSession?.awayXI) || [];
  // Only matchday substitutes (max 7), never reserves
  const bench = ((isHome ? liveSession?.homeBench : liveSession?.awayBench) || []).slice(0, 7);

  const [formation, setFormation] = React.useState(currentFormation || '4-3-3');
  const [mentality, setMentality] = React.useState('balanced');
  const [pressingTrigger, setPressingTrigger] = React.useState('mid_block');
  const [passingDirectness, setPassingDirectness] = React.useState('mixed');
  const [subOut, setSubOut] = React.useState('');
  const [subIn, setSubIn] = React.useState('');

  React.useEffect(() => {
    if (currentFormation) setFormation(currentFormation);
  }, [currentFormation, open]);

  const handleApply = async () => {
    await onApplyTactics({ formation, mentality, pressingTrigger, passingDirectness });
  };

  const handleSub = async () => {
    if (!subOut || !subIn) return;
    await onMakeSub(subOut, subIn);
    setSubOut('');
    setSubIn('');
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh] flex flex-col p-0 overflow-hidden">
        <DialogHeader
          className="border-b border-white/10 px-6 py-5 pr-14 text-left"
          style={{
            backgroundImage:
              'radial-gradient(ellipse 80% 120% at 90% 0%, color-mix(in srgb, var(--club-primary) 22%, transparent), transparent 70%)',
          }}
        >
          <DialogTitle className="font-display text-xl font-bold flex items-center gap-2">
            <Swords className="h-5 w-5" style={{ color: 'var(--club-primary)' }} />
            Live Touchline Tactics &amp; Substitutions
          </DialogTitle>
          <DialogDescription className="mt-1 text-xs">
            Adjust formation, mentality, pressing, and make matchday substitutions (reserves excluded)
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto custom-scrollbar p-6 space-y-6">
          {/* Tactical Controls */}
          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 space-y-3">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Formation</p>
              <div className="grid grid-cols-3 gap-2">
                {FORMATIONS.map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setFormation(f)}
                    className={cn(
                      'rounded-xl border py-2 text-xs font-semibold font-num transition-all cursor-pointer',
                      formation === f
                        ? 'border-white/30 bg-white/15 text-foreground shadow-sm'
                        : 'border-white/10 bg-white/[0.03] text-muted-foreground hover:bg-white/[0.08]'
                    )}
                  >
                    {f}
                  </button>
                ))}
              </div>

              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground pt-2">Mentality</p>
              <div className="grid grid-cols-2 gap-2">
                {MENTALITIES.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setMentality(m.id)}
                    className={cn(
                      'rounded-xl border px-3 py-2 text-xs font-medium transition-all cursor-pointer',
                      mentality === m.id
                        ? 'border-white/30 bg-white/15 text-foreground'
                        : 'border-white/10 bg-white/[0.03] text-muted-foreground hover:bg-white/[0.08]'
                    )}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 space-y-3 flex flex-col justify-between">
              <div className="space-y-3">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Pressing Trigger</p>
                <div className="grid grid-cols-3 gap-2">
                  {PRESSING.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setPressingTrigger(p.id)}
                      className={cn(
                        'rounded-xl border py-2 text-xs font-medium transition-all cursor-pointer',
                        pressingTrigger === p.id
                          ? 'border-white/30 bg-white/15 text-foreground'
                          : 'border-white/10 bg-white/[0.03] text-muted-foreground hover:bg-white/[0.08]'
                      )}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>

                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground pt-2">Passing Style</p>
                <div className="grid grid-cols-3 gap-2">
                  {PASSING.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setPassingDirectness(p.id)}
                      className={cn(
                        'rounded-xl border py-2 text-xs font-medium transition-all cursor-pointer',
                        passingDirectness === p.id
                          ? 'border-white/30 bg-white/15 text-foreground'
                          : 'border-white/10 bg-white/[0.03] text-muted-foreground hover:bg-white/[0.08]'
                      )}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              <ClubButton className="w-full mt-3" disabled={busy || liveSession?.finished} onClick={handleApply}>
                <Zap className="h-4 w-4" /> Apply Tactical Changes
              </ClubButton>
            </div>
          </div>

          {/* Substitutions: Starting XI vs Matchday Bench */}
          <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4" style={{ color: 'var(--club-primary)' }} />
                <h4 className="font-display font-semibold text-sm">Matchday Substitutions</h4>
              </div>
              <ClubButton
                size="sm"
                disabled={busy || liveSession?.finished || !subOut || !subIn}
                onClick={handleSub}
              >
                <ArrowLeftRight className="h-3.5 w-3.5" />
                {subOut && subIn ? `Sub ${subIn} for ${subOut}` : 'Select Out & In'}
              </ClubButton>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-2">
                  On Pitch (Click to Sub Off)
                </p>
                <div className="space-y-1.5 max-h-60 overflow-y-auto custom-scrollbar pr-1">
                  {xi.map((p: any) => {
                    const selected = subOut === p.name;
                    return (
                      <button
                        key={p.name}
                        type="button"
                        onClick={() => setSubOut(selected ? '' : p.name)}
                        className={cn(
                          'w-full flex items-center justify-between rounded-xl border px-3 py-2 text-xs transition-all cursor-pointer',
                          selected
                            ? 'border-rose-500/50 bg-rose-500/15 text-rose-200'
                            : 'border-white/10 bg-white/[0.02] hover:bg-white/[0.06]'
                        )}
                      >
                        <span className="flex items-center gap-2 truncate">
                          <Badge variant="outline" className="text-[10px] border-white/15">{p.position}</Badge>
                          <span className="font-medium truncate">{p.shortName || p.name}</span>
                        </span>
                        <span className="font-num text-muted-foreground">{p.fitness ?? 100}%</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-2">
                  Substitutes Bench (Click to Sub On)
                </p>
                <div className="space-y-1.5 max-h-60 overflow-y-auto custom-scrollbar pr-1">
                  {bench.length === 0 ? (
                    <p className="text-xs text-muted-foreground py-4">No substitutes available.</p>
                  ) : (
                    bench.map((p: any) => {
                      const selected = subIn === p.name;
                      return (
                        <button
                          key={p.name}
                          type="button"
                          onClick={() => setSubIn(selected ? '' : p.name)}
                          className={cn(
                            'w-full flex items-center justify-between rounded-xl border px-3 py-2 text-xs transition-all cursor-pointer',
                            selected
                              ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-200'
                              : 'border-white/10 bg-white/[0.02] hover:bg-white/[0.06]'
                          )}
                        >
                          <span className="flex items-center gap-2 truncate">
                            <Badge variant="outline" className="text-[10px] border-white/15">{p.position}</Badge>
                            <span className="font-medium truncate">{p.shortName || p.name}</span>
                          </span>
                          {selected && <Check className="h-3.5 w-3.5 text-emerald-400" />}
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
