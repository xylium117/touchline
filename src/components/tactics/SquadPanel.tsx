'use client';

import * as React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Users,
  Zap,
  Search,
  GripVertical,
  Shield,
  Heart,
  Smile,
  CheckCircle2,
  AlertCircle,
  Plus,
  UserCheck,
  ArrowLeftRight,
} from 'lucide-react';

import { cn } from '@/lib/utils';
import { getPlayerDisplayName } from '@/lib/formatters';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Input } from '@/components/ui/Input';
import { ScrollArea } from '@/components/ui/ScrollArea';
import { Separator } from '@/components/ui/Separator';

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
  subOrder?: string[]; // manual sub priority (max 5)
  onSubOrderChange?: (order: string[]) => void;
  swapMode?: 'idle' | 'selecting_first' | 'selecting_second';
  swapSelection?: { type: 'slot'; id: string } | { type: 'player'; id: string } | null;
  onSwapSelect?: (selection: { type: 'slot'; id: string } | { type: 'player'; id: string }) => void;
}

function computePlayerOverall(player: Player): number {
  if (player.overall && player.overall > 0) return player.overall;
  const attrs = player.attributes;
  if (!attrs) return 60;
  return Math.round(((attrs.technical || 10) + (attrs.mental || 10) + (attrs.physical || 10)) / 3);
}

function getPlayerAge(dob?: string): number {
  if (!dob) return 24;
  const birth = new Date(dob);
  const now = new Date();
  let age = now.getFullYear() - birth.getFullYear();
  if (now < new Date(now.getFullYear(), birth.getMonth(), birth.getDate())) age--;
  return isNaN(age) ? 24 : age;
}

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
  subOrder,
  onSubOrderChange,
  swapMode,
  swapSelection,
  onSwapSelect,
}: SquadPanelProps) {
  const [filterGroup, setFilterGroup] = React.useState<'ALL' | PositionGroup>('ALL');
  const [searchQuery, setSearchQuery] = React.useState('');

  const assignmentBySlot = React.useMemo(() => {
    return new Map(assignments.map(a => [a.slotId, a]));
  }, [assignments]);

  const assignedPlayerIds = React.useMemo(() => {
    const set = new Set<string>();
    assignments.forEach(a => {
      if (a.playerId) set.add(a.playerId);
    });
    return set;
  }, [assignments]);

  const slotByPlayerId = React.useMemo(() => {
    const map = new Map<string, string>();
    assignments.forEach(a => {
      if (a.playerId) map.set(a.playerId, a.slotId);
    });
    return map;
  }, [assignments]);

  // Filtered player lists
  const filteredPlayers = React.useMemo(() => {
    return players.filter(p => {
      const group = getPositionGroup(p.position || 'CM');
      const matchesGroup = filterGroup === 'ALL' || group === filterGroup;
      if (!matchesGroup) return false;

      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      const name = getPlayerDisplayName(p).toLowerCase();
      const pos = (p.position || '').toLowerCase();
      return name.includes(q) || pos.includes(q);
    });
  }, [players, filterGroup, searchQuery]);

  // Starting XI slots with player details
  const startingXI = React.useMemo(() => {
    return formation.slots.map(slot => {
      const assignment = assignmentBySlot.get(slot.id);
      const player = assignment?.playerId
        ? players.find(p => p.id === assignment.playerId) || null
        : null;
      return { slot, assignment, player };
    });
  }, [formation, assignmentBySlot, players]);

  // Bench (unassigned) players
  const unassignedPlayers = React.useMemo(() => {
    return filteredPlayers.filter(p => !assignedPlayerIds.has(p.id));
  }, [filteredPlayers, assignedPlayerIds]);

  // Substitutes: Manual priority (subOrder) + best eligible players (max 5)
  const substitutes = React.useMemo(() => {
    const priorityOrder = subOrder || [];
    const prioritySet = new Set(priorityOrder);

    // First, players in manual priority order (if they're unassigned and eligible)
    const prioritySubs: Player[] = [];
    for (const id of priorityOrder) {
      const player = unassignedPlayers.find(p => p.id === id);
      if (player && formation.slots.some(slot => canPlayPosition(player, slot.position).canPlay)) {
        prioritySubs.push(player);
      }
    }

    // Then other unassigned eligible players by overall
    const otherSubs = unassignedPlayers
      .filter(p => !prioritySet.has(p.id))
      .filter(p => formation.slots.some(slot => canPlayPosition(p, slot.position).canPlay))
      .sort((a, b) => computePlayerOverall(b) - computePlayerOverall(a));

    return [...prioritySubs, ...otherSubs].slice(0, 5);
  }, [unassignedPlayers, formation, subOrder]);

  // Reserves: Remaining unassigned players
  const reserves = React.useMemo(() => {
    const subIds = new Set(substitutes.map(p => p.id));
    return unassignedPlayers
      .filter(p => !subIds.has(p.id))
      .sort((a, b) => computePlayerOverall(b) - computePlayerOverall(a));
  }, [unassignedPlayers, substitutes]);

  return (
    <div className="flex flex-col h-full space-y-3">
      {/* ── Header: Title & Auto XI ── */}
      <div className="flex items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-primary" />
            <span className="text-sm font-bold text-white">Squad Selection</span>
          </div>
          <span className="text-[11px] text-white/40">
            {assignedPlayerIds.size}/11 Selected • {formation.name}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <Button
            size="sm"
            variant="outline"
            onClick={onAutoSelectXI}
            className="h-7 text-xs border-primary/30 text-primary bg-primary/10 hover:bg-primary/20 hover:text-primary-foreground gap-1 px-2.5"
          >
            <Zap className="h-3 w-3" />
            Auto Best XI
          </Button>
        </div>
      </div>

      {/* ── Search & Group Filters ── */}
      <div className="space-y-2">
        <div className="relative">
          <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-white/30" />
          <Input
            placeholder="Search squad..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className="pl-8 h-8 text-xs bg-white/[0.03] border-white/10 text-white placeholder:text-white/30 focus-visible:ring-primary/40"
          />
        </div>

        {/* Group tabs */}
        <div className="grid grid-cols-5 gap-1 p-1 rounded-2xl bg-white/[0.04] backdrop-blur-md border border-white/10">
          {(['ALL', 'GK', 'DEF', 'MID', 'ATT'] as const).map(grp => {
            const isSelected = filterGroup === grp;
            return (
              <button
                key={grp}
                type="button"
                onClick={() => setFilterGroup(grp)}
                className={cn(
                  'h-6 text-[10px] font-semibold rounded-md transition-all flex items-center justify-center',
                  isSelected
                    ? 'bg-primary/20 text-primary border border-primary/40 font-bold'
                    : 'text-white/40 hover:text-white/70 hover:bg-white/5'
                )}
              >
                {grp}
              </button>
            );
          })}
        </div>
      </div>

      {/* ── Scrollable Lists ── */}
      <ScrollArea className="flex-1 pr-1">
        <div className="space-y-4">
          {/* Starting XI Section */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between px-1">
              <span className="text-[10px] font-bold text-white/40 uppercase tracking-wider flex items-center gap-1.5">
                <UserCheck className="h-3 w-3 text-green-400" /> Starting XI ({assignedPlayerIds.size}/11)
              </span>
            </div>

            <div className="space-y-1">
              {startingXI.map(({ slot, player }) => {
                const group = getPositionGroup(slot.position);
                const colors = POSITION_COLORS[group];
                const isSlotSelected = selectedSlotId === slot.id;
                const ovr = player ? computePlayerOverall(player) : 0;

                const isSwapMode = swapMode !== 'idle';
                const isSelectedForSwap = swapSelection?.type === 'slot' && swapSelection.id === slot.id;

                return (
                  <div
                    key={slot.id}
                    onClick={() => {
                      if (isSwapMode && onSwapSelect) {
                        onSwapSelect({ type: 'slot', id: slot.id });
                      } else {
                        onSelectSlot?.(slot.id);
                      }
                    }}
                    draggable={!!player && !isSwapMode}
                    onDragStart={e => {
                      if (player && !isSwapMode) {
                        e.dataTransfer.setData('playerId', player.id);
                        e.dataTransfer.setData('slotId', slot.id);
                        onDragStart(player.id);
                      }
                    }}
                    className={cn(
                      'group flex items-center gap-2 p-2 rounded-lg border transition-all cursor-pointer',
                      isSwapMode && (isSelectedForSwap
                        ? 'bg-emerald-500/15 border-emerald-500/50 text-white shadow-sm ring-1 ring-emerald-500/30'
                        : isSlotSelected
                        ? 'bg-primary/15 border-primary/50 text-white shadow-sm ring-1 ring-primary/30'
                        : player
                        ? 'bg-white/[0.03] border-white/8 text-white/90 hover:bg-white/[0.06] hover:border-white/15'
                        : 'bg-white/[0.01] border-dashed border-white/10 text-white/30 hover:border-white/20'
                      ),
                      !isSwapMode && isSlotSelected
                        ? 'bg-primary/15 border-primary/50 text-white shadow-sm ring-1 ring-primary/30'
                        : player
                        ? 'bg-white/[0.03] border-white/8 text-white/90 hover:bg-white/[0.06] hover:border-white/15'
                        : 'bg-white/[0.01] border-dashed border-white/10 text-white/30 hover:border-white/20'
                    )}
                  >
                    <GripVertical className="h-3.5 w-3.5 text-white/20 group-hover:text-white/40 shrink-0" />

                    {/* Position Code Badge */}
                    <div
                      className="w-8 h-6 rounded flex items-center justify-center text-[10px] font-bold shrink-0"
                      style={{
                        backgroundColor: `${colors.bg}40`,
                        color: colors.border,
                        border: `1px solid ${colors.border}50`,
                      }}
                    >
                      {slot.position}
                    </div>

                    {/* Player Info or Empty State */}
                    {player ? (
                      <div className="flex-1 min-w-0 pr-1">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-semibold truncate text-white">
                            {getPlayerDisplayName(player)}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 text-[10px] text-white/40">
                          <span>{player.position}</span>
                          <span>•</span>
                          <span>{getPlayerAge(player.dateOfBirth)}y</span>
                          <span>•</span>
                          <span className="text-emerald-400 font-medium">{player.condition || 90}% fit</span>
                        </div>
                      </div>
                    ) : (
                      <div className="flex-1 min-w-0">
                        <span className="text-xs text-white/30 italic">Unassigned slot</span>
                      </div>
                    )}

                    {/* Overall or Assign Action */}
                    {player ? (
                      <div className="flex items-center gap-1.5 shrink-0">
                        <Badge
                          variant="secondary"
                          className="text-[11px] font-mono font-bold bg-white/10 text-white border-white/10 px-1.5"
                        >
                          {ovr}
                        </Badge>
                      </div>
                    ) : (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={e => {
                          e.stopPropagation();
                          onSelectSlot?.(slot.id);
                        }}
                        className="h-6 text-[10px] text-white/50 hover:text-white"
                      >
                        <Plus className="h-3 w-3 mr-0.5" /> Assign
                      </Button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <Separator className="bg-white/8" />

          {/* Substitutes Section */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between px-1">
              <span className="text-[10px] font-bold text-white/40 uppercase tracking-wider flex items-center gap-1.5">
                <Shield className="h-3 w-3 text-green-400" /> Substitutes ({substitutes.length})
              </span>

              <Button
                size="sm"
                variant="outline"
                onClick={onOpenSubstitutions}
                className="h-6 text-[10px] border-emerald-500/30 text-emerald-400 bg-emerald-500/10 hover:bg-emerald-500/20 hover:text-emerald-300 gap-1 px-2 font-semibold shadow-sm"
                title="Manage Substitutions"
              >
                <ArrowLeftRight className="h-2.5 w-2.5" />
                Substitutions
              </Button>
            </div>

            {substitutes.length === 0 ? (
              <div className="text-center py-4 text-white/30 text-xs italic">
                No substitutes available.
              </div>
            ) : (
              <div className="space-y-1">
                {substitutes.map((player, idx) => {
                  const group = getPositionGroup(player.position || 'CM');
                  const colors = POSITION_COLORS[group];
                  const ovr = computePlayerOverall(player);
                  const isSwapMode = swapMode !== 'idle';
                  const isSelectedForSwap = swapSelection?.type === 'player' && swapSelection.id === player.id;

                  return (
                    <div
                      key={player.id}
                      draggable={!isSwapMode}
                      onDragStart={e => {
                        if (!isSwapMode) {
                          e.dataTransfer.setData('playerId', player.id);
                          onDragStart(player.id);
                        }
                      }}
                      onClick={() => {
                        if (isSwapMode && onSwapSelect) {
                          onSwapSelect({ type: 'player', id: player.id });
                        } else if (onOpenProfile) {
                          // Clicking bench/reserve player always opens profile modal
                          onOpenProfile(player);
                        } else if (selectedSlotId) {
                          // Only assign to empty slots; for occupied slots, just select the slot
                          const selectedAssignment = assignments.find(a => a.slotId === selectedSlotId);
                          if (!selectedAssignment?.playerId) {
                            onAssignToSlot(player.id, selectedSlotId);
                          } else {
                            onSelectSlot?.(selectedSlotId);
                          }
                        }
                      }}
                      className={cn(
                        'group flex items-center gap-2 p-2 rounded-lg border transition-all',
                        isSwapMode
                          ? isSelectedForSwap
                            ? 'bg-emerald-500/15 border-emerald-500/50 text-white shadow-sm ring-1 ring-emerald-500/30 cursor-pointer'
                            : 'border-white/5 bg-white/[0.02] hover:bg-emerald-500/5 hover:border-emerald-500/30 cursor-pointer'
                          : 'border-white/5 bg-white/[0.02] hover:bg-white/[0.05] hover:border-white/15 cursor-grab active:cursor-grabbing'
                      )}
                    >
                      <GripVertical className="h-3.5 w-3.5 text-white/20 group-hover:text-white/40 shrink-0" />

                      {/* Position Code Badge */}
                      <div
                        className="w-8 h-6 rounded flex items-center justify-center text-[10px] font-bold shrink-0"
                        style={{
                          backgroundColor: `${colors.bg}25`,
                          color: colors.border,
                          border: `1px solid ${colors.border}30`,
                        }}
                      >
                        {player.position}
                      </div>

                      {/* Player Info */}
                      <div className="flex-1 min-w-0 pr-1">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-semibold truncate text-white/80 group-hover:text-white">
                            {getPlayerDisplayName(player)}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 text-[10px] text-white/40">
                          <span>{getPlayerAge(player.dateOfBirth)}y</span>
                          <span>•</span>
                          <span>{player.condition || 90}% fit</span>
                          <span>•</span>
                          <span
                            className={cn(
                              (player.morale || 75) >= 70
                                ? 'text-green-400'
                                : (player.morale || 75) >= 50
                                ? 'text-amber-400'
                                : 'text-red-400'
                            )}
                          >
                            Morale {player.morale || 75}%
                          </span>
                        </div>
                      </div>

                      {/* Overall & Quick Assign */}
                      <div className="flex items-center gap-1.5 shrink-0">
                        <Badge
                          variant="secondary"
                          className="text-[11px] font-mono font-bold px-1.5 bg-white/5 text-white/70 group-hover:text-white border-white/5"
                        >
                          {ovr}
                        </Badge>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <Separator className="bg-white/5" />

          {/* Reserves Section */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between px-1">
              <span className="text-[10px] font-bold text-white/40 uppercase tracking-wider flex items-center gap-1.5">
                <Users className="h-3 w-3 text-slate-400" /> Reserves ({reserves.length})
              </span>
            </div>

            {reserves.length === 0 ? (
              <div className="text-center py-4 text-white/30 text-xs italic">
                No reserves.
              </div>
            ) : (
              <div className="space-y-1">
                {reserves.map(player => {
                  const group = getPositionGroup(player.position || 'CM');
                  const colors = POSITION_COLORS[group];
                  const ovr = computePlayerOverall(player);
                  const isSwapMode = swapMode !== 'idle';
                  const isSelectedForSwap = swapSelection?.type === 'player' && swapSelection.id === player.id;

                  return (
                    <div
                      key={player.id}
                      draggable={!isSwapMode}
                      onDragStart={e => {
                        if (!isSwapMode) {
                          e.dataTransfer.setData('playerId', player.id);
                          onDragStart(player.id);
                        }
                      }}
                      onClick={() => {
                        if (isSwapMode && onSwapSelect) {
                          onSwapSelect({ type: 'player', id: player.id });
                        } else if (onOpenProfile) {
                          // Clicking bench/reserve player always opens profile modal
                          onOpenProfile(player);
                        } else if (selectedSlotId) {
                          // Only assign to empty slots; for occupied slots, just select the slot
                          const selectedAssignment = assignments.find(a => a.slotId === selectedSlotId);
                          if (!selectedAssignment?.playerId) {
                            onAssignToSlot(player.id, selectedSlotId);
                          } else {
                            onSelectSlot?.(selectedSlotId);
                          }
                        }
                      }}
                      className={cn(
                        'group flex items-center gap-2 p-2 rounded-lg border transition-all',
                        isSwapMode
                          ? isSelectedForSwap
                            ? 'bg-emerald-500/15 border-emerald-500/50 text-white shadow-sm ring-1 ring-emerald-500/30 cursor-pointer'
                            : 'border-white/5 bg-white/[0.01] hover:bg-emerald-500/5 hover:border-emerald-500/30 cursor-pointer'
                          : 'border-white/5 bg-white/[0.01] hover:bg-white/[0.03] hover:border-white/10 cursor-grab active:cursor-grabbing'
                      )}
                    >
                      <GripVertical className="h-3.5 w-3.5 text-white/20 group-hover:text-white/40 shrink-0" />

                      {/* Position Code Badge */}
                      <div
                        className="w-8 h-6 rounded flex items-center justify-center text-[10px] font-bold shrink-0"
                        style={{
                          backgroundColor: `${colors.bg}15`,
                          color: colors.border,
                          border: `1px solid ${colors.border}20`,
                        }}
                      >
                        {player.position}
                      </div>

                      {/* Player Info */}
                      <div className="flex-1 min-w-0 pr-1">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-semibold truncate text-white/60 group-hover:text-white/80">
                            {getPlayerDisplayName(player)}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 text-[10px] text-white/40">
                          <span>{getPlayerAge(player.dateOfBirth)}y</span>
                          <span>•</span>
                          <span>{player.condition || 90}% fit</span>
                          <span>•</span>
                          <span
                            className={cn(
                              (player.morale || 75) >= 70
                                ? 'text-green-400'
                                : (player.morale || 75) >= 50
                                ? 'text-amber-400'
                                : 'text-red-400'
                            )}
                          >
                            Morale {player.morale || 75}%
                          </span>
                        </div>
                      </div>

                      {/* Overall */}
                      <div className="flex items-center gap-1.5 shrink-0">
                        <Badge
                          variant="secondary"
                          className="text-[11px] font-mono font-bold px-1.5 bg-white/3 text-white/50 border-white/3"
                        >
                          {ovr}
                        </Badge>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </ScrollArea>
    </div>
  );
}
