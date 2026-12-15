'use client';

import * as React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Users,
  Zap,
  Search,
  CheckCircle2,
  AlertCircle,
  Plus,
  ArrowLeftRight,
  User,
} from 'lucide-react';

import { cn } from '@/lib/utils';
import { getPlayerDisplayName } from '@/lib/formatters';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Input } from '@/components/ui/Input';

import {
  FormationDefinition,
  PlayerAssignment,
  POSITION_COLORS,
  getPositionGroup,
  PositionGroup,
  canPlayPosition,
} from '@/lib/tactics';
import { Player } from '@/store';

export interface SquadPanelProps {
  players: Player[];
  assignments: PlayerAssignment[];
  selectedSlotId: string | null;
  formation: FormationDefinition;
  onDragStart: (playerId: string) => void;
  onAssignToSlot: (playerId: string, slotId: string | null) => void;
  onAutoSelectXI: () => void;
  onSelectSlot?: (slotId: string) => void;
  onOpenProfile?: (player: Player) => void;
  onOpenSubstitutions?: () => void;
  subOrder?: string[];
  onSubOrderChange?: (order: string[]) => void;
  swapMode?: 'idle' | 'selecting_first' | 'selecting_second';
  swapSelection?: { type: 'slot'; id: string } | { type: 'player'; id: string } | null;
  onSwapSelect?: (selection: { type: 'slot'; id: string } | { type: 'player'; id: string }) => void;
}

const FILTER_GROUPS: Array<{ id: 'ALL' | PositionGroup; label: string }> = [
  { id: 'ALL', label: 'All' },
  { id: 'GK', label: 'GK' },
  { id: 'DEF', label: 'DEF' },
  { id: 'MID', label: 'MID' },
  { id: 'ATT', label: 'FWD' },
];

export default function SquadPanel({
  players,
  assignments,
  selectedSlotId,
  formation,
  onDragStart,
  onAssignToSlot,
  onAutoSelectXI,
  onSelectSlot,
  onOpenProfile,
  onOpenSubstitutions,
}: SquadPanelProps) {
  const [search, setSearch] = React.useState('');
  const [groupFilter, setGroupFilter] = React.useState<'ALL' | PositionGroup>('ALL');

  const assignedMap = React.useMemo(() => {
    const map = new Map<string, string>();
    assignments.forEach((a) => {
      if (a.playerId) map.set(a.playerId, a.slotId);
    });
    return map;
  }, [assignments]);

  const selectedSlot = React.useMemo(
    () => formation.slots.find((s) => s.id === selectedSlotId) || null,
    [formation.slots, selectedSlotId]
  );

  const filteredPlayers = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return players
      .filter((p) => {
        if (groupFilter !== 'ALL' && getPositionGroup(p.position) !== groupFilter) return false;
        if (!q) return true;
        const name = getPlayerDisplayName(p).toLowerCase();
        return name.includes(q) || (p.position || '').toLowerCase().includes(q);
      })
      .sort((a, b) => {
        const aAssigned = assignedMap.has(a.id) ? 0 : 1;
        const bAssigned = assignedMap.has(b.id) ? 0 : 1;
        if (aAssigned !== bAssigned) return aAssigned - bAssigned;
        return (b.overall || 0) - (a.overall || 0);
      });
  }, [players, search, groupFilter, assignedMap]);

  const assignedCount = assignments.filter((a) => a.playerId).length;

  return (
    <div className="space-y-3.5">
      {/* Header & Quick Actions */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div
            className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/15"
            style={{ background: 'color-mix(in srgb, var(--club-primary) 18%, transparent)' }}
          >
            <Users className="h-3.5 w-3.5" style={{ color: 'var(--club-primary)' }} />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-foreground leading-none">Squad Selection</h3>
            <p className="text-[11px] text-muted-foreground mt-0.5 font-num">
              {assignedCount}/11 Assigned · {players.length} Total
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          {onOpenSubstitutions && (
            <Button size="sm" variant="ghost" onClick={onOpenSubstitutions} className="h-7 px-2 text-xs gap-1">
              <ArrowLeftRight className="h-3 w-3" />
              Subs
            </Button>
          )}
          <Button
            size="sm"
            variant="outline"
            onClick={onAutoSelectXI}
            className="h-7 px-2.5 text-xs gap-1 border-white/15 bg-white/[0.04] hover:bg-white/[0.08]"
          >
            <Zap className="h-3 w-3" style={{ color: 'var(--club-primary)' }} />
            Auto XI
          </Button>
        </div>
      </div>

      {/* Selected Slot Banner */}
      {selectedSlot && (
        <div
          className="flex items-center justify-between rounded-xl border px-3 py-2 text-xs"
          style={{
            borderColor: 'color-mix(in srgb, var(--club-primary) 35%, transparent)',
            background: 'color-mix(in srgb, var(--club-primary) 10%, transparent)',
          }}
        >
          <span className="text-foreground/90">
            Assigning to <strong className="font-semibold">{selectedSlot.position}</strong> ({selectedSlot.id})
          </span>
          <span className="text-[10px] text-muted-foreground">Click any player below</span>
        </div>
      )}

      {/* Search & Filter */}
      <div className="space-y-2">
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search player or position..."
            className="h-8 pl-8 text-xs bg-white/[0.04] border-white/10"
          />
        </div>
        <div className="flex items-center gap-1">
          {FILTER_GROUPS.map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => setGroupFilter(g.id)}
              className={cn(
                'flex-1 rounded-lg py-1 text-[11px] font-medium transition-colors cursor-pointer',
                groupFilter === g.id
                  ? 'bg-white/15 text-foreground border border-white/20'
                  : 'bg-white/[0.03] text-muted-foreground hover:bg-white/[0.07] border border-transparent'
              )}
            >
              {g.label}
            </button>
          ))}
        </div>
      </div>

      {/* Player List */}
      <div className="space-y-1.5 max-h-[430px] overflow-y-auto pr-1 custom-scrollbar">
        <AnimatePresence initial={false}>
          {filteredPlayers.map((p) => {
            const assignedSlotId = assignedMap.get(p.id);
            const isAssigned = !!assignedSlotId;
            const posStyle = POSITION_COLORS[getPositionGroup(p.position)] || { bg: 'bg-slate-500/15', border: 'border-slate-500/30', text: 'text-slate-300' };
            const fit = selectedSlot ? canPlayPosition(p, selectedSlot.position) : null;
            const condition = Math.round(p.condition ?? 100);

            return (
              <motion.div
                key={p.id}
                layout
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                draggable
                onDragStartCapture={(e: React.DragEvent<HTMLDivElement>) => {
                  e.dataTransfer.setData('application/touchline-player', p.id);
                  e.dataTransfer.setData('text/plain', p.id);
                  e.dataTransfer.effectAllowed = 'move';
                  onDragStart(p.id);
                }}
                onClick={() => {
                  if (selectedSlotId) {
                    onAssignToSlot(p.id, selectedSlotId);
                  } else if (assignedSlotId && onSelectSlot) {
                    onSelectSlot(assignedSlotId);
                  }
                }}
                className={cn(
                  'group flex items-center justify-between gap-2 rounded-xl border px-2.5 py-2 text-xs transition-all cursor-pointer',
                  isAssigned
                    ? 'border-white/15 bg-white/[0.06] hover:bg-white/[0.09]'
                    : 'border-white/5 bg-white/[0.02] hover:bg-white/[0.06]'
                )}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={cn(
                      'inline-flex h-6 w-9 shrink-0 items-center justify-center rounded-md text-[10px] font-bold uppercase tracking-wide border',
                      posStyle.bg,
                      posStyle.border,
                      posStyle.text
                    )}
                  >
                    {p.position}
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-medium text-foreground truncate">
                        {getPlayerDisplayName(p)}
                      </span>
                      {isAssigned && (
                        <Badge
                          variant="outline"
                          className="h-4 px-1 text-[9px] font-num border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
                        >
                          {assignedSlotId}
                        </Badge>
                      )}
                    </div>
                    <div className="flex items-center gap-2 text-[10px] text-muted-foreground mt-0.5 font-num">
                      <span>Cond {condition}%</span>
                      {fit && (
                        <span className={cn('flex items-center gap-0.5', fit.canPlay ? 'text-emerald-400' : 'text-amber-400')}>
                          {fit.canPlay ? <CheckCircle2 className="h-2.5 w-2.5" /> : <AlertCircle className="h-2.5 w-2.5" />}
                          {fit.canPlay ? 'Natural' : 'Out of pos'}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="font-num font-bold text-xs px-1.5 py-0.5 rounded-md bg-white/[0.06] border border-white/10">
                    {p.overall}
                  </span>
                  {onOpenProfile && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenProfile(p);
                      }}
                      className="p-1 rounded-md text-muted-foreground hover:text-foreground hover:bg-white/10 opacity-0 group-hover:opacity-100 transition-opacity"
                      title="Player Profile"
                    >
                      <User className="h-3.5 w-3.5" />
                    </button>
                  )}
                  {selectedSlotId && !isAssigned && (
                    <Plus className="h-3.5 w-3.5 text-muted-foreground group-hover:text-foreground" />
                  )}
                </div>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </div>
  );
}
