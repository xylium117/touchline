'use client';

import React from 'react';
import { motion } from 'framer-motion';
import {
  User,
  UserMinus,
  UserPlus,
  ChevronRight,
  Info,
  ListFilter,
  Lock,
  Shield,
  TrendingUp,
  TrendingDown,
  Star,
  Target,
  Settings,
} from 'lucide-react';

import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { ScrollArea } from '@/components/ui/ScrollArea';
import { Separator } from '@/components/ui/Separator';

import { useGameStore } from '@/store';
import {
  FormationSlot,
  PlayerAssignment,
  Duty,
  RoleDefinition,
  POSITION_ROLES,
  PLAYER_INSTRUCTIONS_IP,
  PLAYER_INSTRUCTIONS_OOP,
  getRoleDef,
  canPlayPosition,
  calculateRoleSuitability,
  FC_IQ_TO_TACTICAL_ROLE,
  POSITION_COLORS,
} from '@/lib/tactics';
import { Player } from '@/store';

interface PlayerConfigPanelProps {
  slot: FormationSlot | null;
  assignment: PlayerAssignment | null;
  player: Player | null;
  allPlayers: Player[];
  phase: 'ip' | 'oop';
  onRoleChange: (slotId: string, roleId: string) => void;
  onDutyChange: (slotId: string, duty: Duty) => void;
  onToggleInstruction: (slotId: string, instructionId: string, phase: 'ip' | 'oop') => void;
  onAssignPlayer: (slotId: string, playerId: string) => void;
  onRemovePlayer: (slotId: string) => void;
  onOpenProfile?: () => void;
  onOpenAssignModal?: (slotId: string, position: string) => void;
  onOpenRoleInstructionModal?: () => void;
}

function formatSlotLabel(id: string): string {
  const map: Record<string, string> = {
    GK: 'Goalkeeper',
    RB: 'Right Back',
    LB: 'Left Back',
    CB: 'Centre Back',
    CB_R: 'Centre Back (R)',
    CB_L: 'Centre Back (L)',
    CB_C: 'Centre Back (C)',
    RWB: 'Right Wing-Back',
    LWB: 'Left Wing-Back',
    CDM: 'Defensive Mid',
    CDM_R: 'Defensive Mid (R)',
    CDM_L: 'Defensive Mid (L)',
    CM: 'Central Mid',
    CM_R: 'Central Mid (R)',
    CM_L: 'Central Mid (L)',
    CM_C: 'Central Mid (C)',
    CAM: 'Attacking Mid',
    CAM_R: 'Attacking Mid (R)',
    CAM_L: 'Attacking Mid (L)',
    RM: 'Right Mid',
    LM: 'Left Mid',
    RW: 'Right Wing',
    LW: 'Left Wing',
    ST: 'Striker',
    ST_R: 'Striker (R)',
    ST_L: 'Striker (L)',
    CF: 'Centre Forward',
  };
  return map[id] ?? id.replace(/_/g, ' ');
}

function getMoraleColor(morale: number) {
  if (morale >= 80) return 'bg-emerald-500';
  if (morale >= 60) return 'bg-yellow-400';
  if (morale >= 40) return 'bg-orange-400';
  return 'bg-red-500';
}

function getConditionColor(condition: number) {
  if (condition >= 80) return 'bg-emerald-500';
  if (condition >= 60) return 'bg-yellow-400';
  if (condition >= 40) return 'bg-orange-400';
  return 'bg-red-500';
}

const POSITION_ATTRIBUTES: Record<string, { label: string; key: keyof Player['attributes'] }[]> = {
  GK: [
    { label: 'Reflexes', key: 'gkReflexes' },
    { label: 'Handling', key: 'gkHandling' },
    { label: 'Positioning', key: 'gkPositioning' },
    { label: 'Distribution', key: 'longPassing' },
  ],
  DEF: [
    { label: 'Tackling', key: 'standingTackle' },
    { label: 'Marking', key: 'defAwareness' },
    { label: 'Heading', key: 'headingAccuracy' },
    { label: 'Pace', key: 'pace' },
  ],
  MID: [
    { label: 'Passing', key: 'shortPassing' },
    { label: 'Vision', key: 'vision' },
    { label: 'Stamina', key: 'stamina' },
    { label: 'Composure', key: 'composure' },
  ],
  ATT: [
    { label: 'Finishing', key: 'finishing' },
    { label: 'Pace', key: 'pace' },
    { label: 'Dribbling', key: 'dribbling' },
    { label: 'Composure', key: 'composure' },
  ],
};

function getAttrGroup(group: string) {
  if (group === 'GK') return POSITION_ATTRIBUTES.GK;
  if (group === 'DEF') return POSITION_ATTRIBUTES.DEF;
  if (group === 'MID') return POSITION_ATTRIBUTES.MID;
  return POSITION_ATTRIBUTES.ATT;
}

function getPositionGroupColor(group: string) {
  if (group === 'GK') return 'bg-yellow-500';
  if (group === 'DEF') return 'bg-sky-500';
  if (group === 'MID') return 'bg-emerald-500';
  return 'bg-red-500';
}

function AttributeBar({ label, value, accentColor }: { label: string; value: number; accentColor?: string }) {
  // Player attributes in store are 0-99 scale (EA FC/FIFA style)
  const displayValue = Math.round(Math.min(99, Math.max(0, value)));
  const pct = displayValue;
  const color =
    displayValue >= 80 ? 'bg-emerald-500' : displayValue >= 65 ? 'bg-yellow-400' : 'bg-red-500';
  return (
    <div className="flex items-center gap-2.5 text-xs">
      <span className="w-24 shrink-0 text-white/60 font-medium">{label}</span>
      <div className="flex-1 h-2 rounded-full bg-white/10 overflow-hidden relative">
        <div
          className={cn('h-full rounded-full transition-all duration-300', color)}
          style={{ width: `${pct}%` }}
        />
        {accentColor && (
          <div
            className="absolute top-0 bottom-0 w-0.5 bg-white/30"
            style={{ left: `${pct}%` }}
          />
        )}
      </div>
      <span className="w-7 text-right font-mono text-white/80">{displayValue}</span>
    </div>
  );
}

function MiniBar({
  label,
  value,
  max = 100,
  colorClass,
  showIcon,
}: {
  label: string;
  value: number;
  max?: number;
  colorClass: string;
  showIcon?: boolean;
}) {
  const pct = Math.round((value / max) * 100);
  const Icon = value >= 70 ? TrendingUp : value >= 40 ? TrendingDown : null;
  return (
    <div className="flex items-center gap-2 text-xs">
      <span className="w-18 shrink-0 text-white/50 font-medium">{label}</span>
      <div className="flex-1 h-2 rounded-full bg-white/10 overflow-hidden relative">
        <div className={cn('h-full rounded-full transition-all duration-300', colorClass)} style={{ width: `${pct}%` }} />
      </div>
      <span className="w-7 text-right font-mono text-white/70">{value}</span>
      {showIcon && Icon && <Icon className="h-3.5 w-3.5 text-white/40" />}
    </div>
  );
}

function Tip({ tip, children }: { tip: string; children: React.ReactNode }) {
  return (
    <span title={tip} className="cursor-help w-full">
      {children}
    </span>
  );
}

function EmptyState({ onAssign, slot, allPlayers, accentColor }: {
  onAssign: (slotId: string, position: string) => void;
  slot: FormationSlot;
  allPlayers: Player[];
  accentColor: string;
}) {
  const eligible = allPlayers.find(p => canPlayPosition(p, slot.position).canPlay);

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex flex-col items-center justify-center py-10 px-4 text-center"
    >
      <div className="relative mb-4">
        <div
          className="w-16 h-16 rounded-2xl flex items-center justify-center mx-auto"
          style={{
            background: `linear-gradient(135deg, ${accentColor.replace('bg-', '')}/0.2 0%, ${accentColor.replace('bg-', '')}/0.05 100%)`,
            border: `1px solid ${accentColor.replace('bg-', '')}/30`
          }}
        >
          <UserPlus className="h-7 w-7" style={{ color: accentColor.replace('bg-', '') }} />
        </div>
        <motion.div
          animate={{ scale: [1, 1.05, 1], opacity: [0.3, 0.6, 0.3] }}
          transition={{ duration: 2, repeat: Infinity }}
          className="absolute -inset-1 rounded-2xl"
          style={{
            border: `1px solid ${accentColor.replace('bg-', '')}/20`,
            background: `radial-gradient(circle at center, ${accentColor.replace('bg-', '')}/0.05 0%, transparent 70%)`
          }}
        />
      </div>

      <p className="text-sm font-medium text-white mb-1">Empty Slot</p>
      <p className="text-xs text-white/40 mb-4 max-w-xs">
        Click a player from the squad panel or drag one here to assign
      </p>

      {eligible && (
        <motion.button
          onClick={() => onAssign(slot.id, slot.position)}
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          className={cn(
            'flex items-center gap-2 px-4 py-2 rounded-lg font-medium text-sm transition-all',
            `bg-[${accentColor}/0.15] border border-[${accentColor}/0.4] text-[${accentColor.replace('bg-', '')}-400] hover:bg-[${accentColor}/0.25]`
          )}
        >
          <UserPlus className="h-4 w-4" />
          <span>Assign Player</span>
        </motion.button>
      )}
    </motion.div>
  );
}

export default function PlayerConfigPanel({
  slot,
  assignment,
  player,
  allPlayers,
  phase,
  onRoleChange,
  onDutyChange,
  onToggleInstruction,
  onAssignPlayer,
  onRemovePlayer,
  onOpenProfile,
  onOpenAssignModal,
  onOpenRoleInstructionModal,
}: PlayerConfigPanelProps) {
  const { club } = useGameStore();

  // Empty state
  if (!slot) {
    return (
      <aside className="w-80 flex flex-col items-center justify-center h-full gap-3 text-white/30 select-none bg-[hsl(222,47%,5%)] border-l border-white/10">
        <User size={40} strokeWidth={1} />
        <p className="text-sm">Select a player on the pitch</p>
      </aside>
    );
  }

  const roleId = assignment?.roleId ?? (POSITION_ROLES[slot.position]?.[0] ?? '');
  const duty = assignment?.duty ?? 'support';
  const roleDef: RoleDefinition | undefined = getRoleDef(roleId);

  const activeIPInstructions = new Set(assignment?.instructionsIP ?? []);
  const activeOOPInstructions = new Set(assignment?.instructionsOOP ?? []);

  // Get default instructions from role
  const defaultIPInstructions = roleDef?.defaultInstructionsIP ?? [];
  const defaultOOPInstructions = roleDef?.defaultInstructionsOOP ?? [];

  // Calculate role suitability
  const suitability = player ? calculateRoleSuitability(player, roleId, slot.position) : null;

  const attrGroup = getAttrGroup(slot.group);
  const accentColor = getPositionGroupColor(slot.group);

  // Helper functions for suitability display
  function getSuitabilityColor(suit: string): string {
    switch (suit) {
      case 'ideal': return '#4ade80'; // emerald
      case 'good': return '#22d3ee'; // cyan
      case 'adequate': return '#fbbf24'; // amber
      default: return '#f87171'; // red
    }
  }
  function getAttrImportanceColor(imp: string): string {
    switch (imp) {
      case 'critical': return '#f87171'; // red
      case 'important': return '#fbbf24'; // amber
      default: return '#4ade80'; // emerald
    }
  }

  return (
    <aside
      className="w-80 flex flex-col h-full bg-[hsl(222,47%,5%)] border-l border-white/10 overflow-hidden relative"
      style={{ minWidth: 320, maxWidth: 320 }}
    >
      {/* Subtle accent gradient at top */}
      <div
        className="absolute top-0 left-0 right-0 h-1 pointer-events-none"
        aria-hidden="true"
        style={{
          background: `linear-gradient(90deg, transparent, ${accentColor.replace('bg-', '')}/0.4, transparent)`
        }}
      />

      {/* ── Header (always visible) ──────────────────── */}
      <div className="px-4 pt-4 pb-3 border-b border-white/10 space-y-4 shrink-0 relative">
        {/* Position badge with accent color */}
        <div className="flex items-center gap-2.5">
          <div
            className="w-2 h-2 rounded-full flex-shrink-0"
            style={{ backgroundColor: accentColor.replace('bg-', '') }}
          />
          <Badge
            variant="outline"
            className={cn(
              'text-[10px] font-bold tracking-widest uppercase px-2.5 py-0.5',
              `border-[${accentColor.replace('bg-', '')}]/40 text-[${accentColor.replace('bg-', '')}-400]`
            )}
          >
            {slot.position}
          </Badge>
          <span className="text-white/50 text-xs font-medium">{formatSlotLabel(slot.id)}</span>
        </div>

        {player ? (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-3"
          >
            {/* Player name row with profile & remove buttons on same line */}
            <div className="flex items-center justify-between gap-3">
              <div
                className="flex-1 min-w-0 flex items-center gap-2.5 cursor-pointer group"
                onClick={onOpenProfile}
                title="Click to view player profile"
              >
                <div
                  className="w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0"
                  style={{
                    background: `linear-gradient(135deg, ${accentColor.replace('bg-', '')}/0.3 0%, ${accentColor.replace('bg-', '')}/0.1 100%)`,
                    border: `1px solid ${accentColor.replace('bg-', '')}/30`
                  }}
                >
                  <Star className="h-4 w-4" style={{ color: accentColor.replace('bg-', '') }} />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-white leading-tight truncate group-hover:text-primary transition-colors">
                    {player.shortName ?? player.fullName ?? `${player.firstName} ${player.lastName}`}
                  </p>
                  <p className="text-[11px] text-white/40">
                    Age {player.age ?? '—'} &middot; OVR <span className="text-white font-bold">{player.overall ?? '—'}</span>
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5 flex-shrink-0">
                {onOpenProfile && (
                  <motion.button
                    whileHover={{ scale: 1.1 }}
                    whileTap={{ scale: 0.9 }}
                    onClick={onOpenProfile}
                    className="p-1.5 rounded-lg text-white/40 hover:text-primary hover:bg-primary/10 transition-colors"
                    title="Open Player Profile"
                    aria-label="Open Player Profile"
                  >
                    <User className="h-4 w-4" />
                  </motion.button>
                )}
                <motion.button
                  whileHover={{ scale: 1.1, rotate: 180 }}
                  whileTap={{ scale: 0.9 }}
                  onClick={() => onRemovePlayer(slot.id)}
                  className="p-1.5 rounded-lg text-white/40 hover:text-red-400 hover:bg-red-900/20 transition-colors"
                  title="Remove player"
                >
                  <UserMinus className="h-4 w-4" />
                </motion.button>
              </div>
            </div>

            {/* Condition & Morale bars */}
            <div className="grid grid-cols-2 gap-2">
              <div className="p-2.5 rounded-lg bg-white/5 border border-white/5">
                <MiniBar
                  label="Condition"
                  value={player.condition}
                  max={100}
                  colorClass={getConditionColor(player.condition)}
                  showIcon
                />
              </div>
              <div className="p-2.5 rounded-lg bg-white/5 border border-white/5">
                <MiniBar
                  label="Morale"
                  value={player.morale}
                  max={100}
                  colorClass={getMoraleColor(player.morale)}
                  showIcon
                />
              </div>
            </div>

            {/* Key attributes preview */}
            <div className="pt-1">
              <p className="text-[10px] uppercase tracking-widest text-white/40 mb-2 font-semibold">Key Attributes</p>
              <div className="space-y-1.5">
                {attrGroup.map((attr) => (
                  <AttributeBar
                    key={attr.key}
                    label={attr.label}
                    value={player.attributes?.[attr.key] ?? 0}
                    accentColor={accentColor}
                  />
                ))}
              </div>
            </div>

            {/* Configure Role & Instructions Button */}
            {onOpenRoleInstructionModal && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="pt-3 border-t border-white/10"
              >
                <div className="space-y-2.5">
                  {/* Current Role Card - Compact & Polished */}
                  <div
        className="relative rounded-2xl border backdrop-blur-xl overflow-hidden"
        style={{
          borderColor: 'color-mix(in srgb, var(--club-primary) 30%, transparent)',
          backgroundColor: 'color-mix(in srgb, var(--club-primary) 8%, transparent)',
        }}
      >
                    <div className="relative p-3 space-y-2">
                      {/* Role header line */}
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0 flex-1">
                          <div className={cn("w-1.5 h-5 rounded-full flex-shrink-0", accentColor)} />
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-white truncate pr-2">{roleDef?.name ?? '—'}</p>
                            <p className="text-[10px] uppercase tracking-widest text-white/40 font-medium">
                              {duty.charAt(0).toUpperCase() + duty.slice(1)}
                            </p>
                          </div>
                        </div>
                        {suitability && (
                          <div
                            className="flex items-center gap-1.5 px-2 py-1 rounded-full border text-[10px] font-medium flex-shrink-0"
                            style={{
                              backgroundColor: `${getSuitabilityColor(suitability.suitability)}22`,
                              borderColor: `${getSuitabilityColor(suitability.suitability)}55`,
                              color: getSuitabilityColor(suitability.suitability),
                            }}
                          >
                            <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: getSuitabilityColor(suitability.suitability) }} />
                            <span className="font-mono">{suitability.score}%</span>
                          </div>
                        )}
                      </div>

                      {/* Instructions count - numbered badges (total counts) */}
                      <div className="flex items-start gap-4 pt-1">
                        <div className="flex flex-col items-center gap-1 flex-1">
                          <span className="w-7 h-7 rounded-full flex items-center justify-center text-[12px] font-bold text-emerald-300 bg-emerald-500/20 border border-emerald-500/40">
                            {activeIPInstructions.size}
                          </span>
                          <span className="text-[10px] font-medium text-white/60 text-center whitespace-nowrap">In Possession</span>
                        </div>
                        <div className="flex flex-col items-center gap-1 flex-1">
                          <span className="w-7 h-7 rounded-full flex items-center justify-center text-[12px] font-bold text-sky-300 bg-sky-500/20 border border-sky-500/40">
                            {activeOOPInstructions.size}
                          </span>
                          <span className="text-[10px] font-medium text-white/60 text-center whitespace-nowrap">Out of Possession</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Open Full Modal Button */}
                  <motion.button
                    type="button"
                    whileHover={{ scale: 1.01 }}
                    whileTap={{ scale: 0.99 }}
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenRoleInstructionModal?.();
                    }}
                    className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl font-semibold text-sm text-white transition-all hover:brightness-110 cursor-pointer shadow-lg"
        style={{
          background: 'linear-gradient(135deg, var(--club-primary), color-mix(in srgb, var(--club-secondary) 65%, var(--club-primary)))',
        }}
                    title="Open full role & instruction editor"
                  >
                    <Settings className="h-3.5 w-3.5" />
                    <span>Configure Role & Instructions</span>
                    <ListFilter className="h-3 w-3 opacity-70" />
                  </motion.button>
                </div>
              </motion.div>
            )}
          </motion.div>
        ) : (
          <EmptyState
            onAssign={(slotId, position) => onOpenAssignModal?.(slotId, position)}
            slot={slot}
            allPlayers={allPlayers}
            accentColor={accentColor}
          />
        )}
      </div>
    </aside>
  );
}