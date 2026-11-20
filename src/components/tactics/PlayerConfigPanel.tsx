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

// ─── Types ───────────────────────────────────────────────────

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

// ─── Helpers ─────────────────────────────────────────────────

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

function getSuitability(player: Player, position: string): 'Good' | 'Okay' | 'Poor' {
  const compat = canPlayPosition(player, position);
  const roleSuit = calculateRoleSuitability(player, position, position);

  if (compat.suitability === 'natural' || compat.suitability === 'accomplished') return 'Good';
  if (compat.suitability === 'competent' && roleSuit.score > 40) return 'Good';
  if (compat.suitability === 'competent') return 'Okay';
  if (compat.suitability === 'awkward') return 'Okay';
  return 'Poor';
}

function getBestTacticalRoleFromFcIq(player: Player, validRoles: string[]): string | null {
  const fcIqRoles = (player.fcIqRoles || []).map(r => r.toLowerCase().replace(/\s+/g, '_'));

  for (const fcRole of fcIqRoles) {
    const tacticalRoles = FC_IQ_TO_TACTICAL_ROLE[fcRole] || [];
    for (const tacticalRole of tacticalRoles) {
      if (validRoles.includes(tacticalRole)) {
        return tacticalRole;
      }
    }
  }
  return null;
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

// ─── Sub-components ───────────────────────────────────────────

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

function RoleCard({
  role,
  isActive,
  onClick,
  accentColor
}: {
  role: RoleDefinition;
  isActive: boolean;
  onClick: () => void;
  accentColor: string;
}) {
  return (
    <motion.button
      key={role.id}
      onClick={onClick}
      className={cn(
        'relative text-left p-3.5 rounded-xl border transition-all duration-200 overflow-hidden',
        isActive
          ? `border-${accentColor.replace('bg-', '')}/60 bg-[${accentColor}/0.12] shadow-[0_0_0_1px_${accentColor.replace('bg-', '')}/0.3]_0_4px_12px_${accentColor.replace('bg-', '')}/0.15`
          : 'border-white/10 bg-white/5 text-white/70 hover:border-white/20 hover:bg-white/10'
      )}
      whileHover={{ y: -1, boxShadow: isActive ? '0 8px 24px -4px' : '0 4px 16px -4px' }}
      whileTap={{ scale: 0.98 }}
      style={{
        boxShadow: isActive ? `0 4px 16px -4px ${accentColor.replace('bg-', '')}/0.2` : undefined
      }}
    >
      <div className="absolute inset-0" aria-hidden="true">
        {isActive && (
          <div
            className="absolute inset-0"
            style={{
              background: `linear-gradient(135deg, ${accentColor.replace('bg-', '')}/0.08 0%, transparent 50%)`
            }}
          />
        )}
      </div>

      <div className="relative flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1.5">
            <span className="text-sm font-semibold text-white truncate">{role.name}</span>
            {isActive && (
              <motion.div
                initial={{ scale: 0, rotate: -180 }}
                animate={{ scale: 1, rotate: 0 }}
                className={cn('flex-shrink-0', `text-${accentColor.replace('bg-', '')}-400`)}
              >
                <ChevronRight className="h-4 w-4" />
              </motion.div>
            )}
          </div>
          <p className="text-[11px] text-white/50 leading-snug line-clamp-2 mb-2">
            {role.description}
          </p>
          <div className="flex flex-wrap gap-1">
            {role.keyAttributes.slice(0, 4).map((attr) => (
              <motion.span
                key={attr}
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.05 }}
                className={cn(
                  'text-[10px] px-2 py-0.5 rounded-full font-medium border transition-all',
                  isActive
                    ? `border-${accentColor.replace('bg-', '')}/40 text-${accentColor.replace('bg-', '')}-300 bg-[${accentColor}/0.15]`
                    : 'border-white/10 text-white/40 bg-white/5 hover:border-white/20 hover:text-white/60'
                )}
              >
                {attr}
              </motion.span>
            ))}
          </div>
        </div>
      </div>
    </motion.button>
  );
}

function DutyButton({
  duty,
  isActive,
  isValid,
  isDefault,
  onClick,
  accentColor
}: {
  duty: Duty;
  isActive: boolean;
  isValid: boolean;
  isDefault: boolean;
  onClick: () => void;
  accentColor: string;
}) {
  return (
    <motion.button
      key={duty}
      disabled={!isValid}
      onClick={onClick}
      className={cn(
        'flex-1 py-2.5 text-[11px] font-semibold capitalize rounded-lg border transition-all duration-200 relative overflow-hidden',
        isActive && isValid
          ? `border-${accentColor.replace('bg-', '')}/60 bg-[${accentColor}/0.15] text-${accentColor.replace('bg-', '')}-400 shadow-[0_0_0_1px_${accentColor.replace('bg-', '')}/0.2]_0_2px_8px_${accentColor.replace('bg-', '')}/0.1`
          : isDefault
          ? 'border-primary/40 bg-primary/5 text-primary-foreground/80 hover:bg-primary/10'  // Default/recommended duty
          : isValid
            ? 'border-white/10 bg-white/5 text-white/70 hover:border-white/20 hover:bg-white/10'
            : 'border-white/5 bg-white/2 text-white/20 cursor-not-allowed'
      )}
      whileHover={isValid ? { y: -1 } : {}}
      whileTap={isValid ? { scale: 0.97 } : {}}
    >
      <div
        className="absolute inset-0"
        aria-hidden="true"
        style={{
          background: isActive && isValid
            ? `linear-gradient(135deg, ${accentColor.replace('bg-', '')}/0.1 0%, transparent 60%)`
            : isDefault
            ? 'linear-gradient(135deg, hsl(var(--primary))/0.05 0%, transparent 60%)'
            : undefined
        }}
      />
      <div className="relative z-10 flex flex-col items-center gap-0.5">
        <span>{duty}</span>
        {isDefault && !isActive && (
          <span className="text-[9px] font-medium text-primary-foreground/70 flex items-center gap-0.5">
            <Star className="h-2.5 w-2.5" /> Default
          </span>
        )}
        {isActive && isDefault && (
          <span className="text-[9px] font-medium flex items-center gap-0.5" style={{ color: `${accentColor.replace('bg-', '')}-400` }}>
            <Star className="h-2.5 w-2.5" fill="currentColor" /> Active
          </span>
        )}
      </div>
    </motion.button>
  );
}

function InstructionItem({
  instruction,
  isOn,
  isDefault,
  onToggle,
  accentColor,
  phase
}: {
  instruction: any;
  isOn: boolean;
  isDefault: boolean;
  onToggle: () => void;
  accentColor: string;
  phase: 'ip' | 'oop';
}) {
  return (
    <Tip key={instruction.id} tip={instruction.tooltip}>
      <motion.button
        onClick={onToggle}
        disabled={isDefault}
        className={cn(
          'w-full flex items-center justify-between px-3 py-2.5 rounded-lg border text-xs transition-all duration-200 relative overflow-hidden',
          isDefault
            ? `border-${accentColor.replace('bg-', '')}/40 bg-[${accentColor}/0.08] text-${accentColor.replace('bg-', '')}-400 cursor-default`
            : isOn
              ? `border-${accentColor.replace('bg-', '')}/50 bg-[${accentColor}/0.12] text-${accentColor.replace('bg-', '')}-400`
              : 'border-white/10 bg-white/5 text-white/60 hover:border-white/20 hover:bg-white/10 hover:text-white/80'
        )}
        whileHover={!isDefault ? { x: 2 } : {}}
        whileTap={!isDefault ? { scale: 0.98 } : {}}
      >
        <div className="absolute inset-0" aria-hidden="true">
          {isOn && !isDefault && (
            <div
              style={{
                background: `linear-gradient(90deg, ${accentColor.replace('bg-', '')}/0.15 0%, transparent 100%)`
              }}
            />
          )}
        </div>

        <div className="relative flex items-center gap-2.5">
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            className={cn(
              'flex-shrink-0 w-4 h-4 rounded-full border-2 flex items-center justify-center transition-all duration-200',
              isDefault
                ? `border-${accentColor.replace('bg-', '')} bg-[${accentColor}/0.2]`
                : isOn
                  ? `bg-${accentColor.replace('bg-', '')}-400 border-${accentColor.replace('bg-', '')}-400`
                  : 'bg-transparent border-white/30 hover:border-white/50'
            )}
          >
            {isDefault && (
              <Lock className={cn('h-2.5 w-2.5 mx-auto', `text-${accentColor.replace('bg-', '')}-400`)} />
            )}
            {isOn && !isDefault && (
              <motion.span
                initial={{ scale: 0, rotate: -45 }}
                animate={{ scale: 1, rotate: 0 }}
                className="text-white mx-auto my-[-0.5px]"
              >✓</motion.span>
            )}
          </motion.div>
          <span className="relative truncate font-medium">{instruction.label}</span>
        </div>

        <div className="flex items-center gap-1.5 relative">
          {isDefault && (
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              className="flex items-center justify-center"
              style={{ width: 20 }}
            >
              <Shield className={cn('h-3.5 w-3.5', `text-${accentColor.replace('bg-', '')}-500/80`)} aria-label="Role default instruction" />
            </motion.div>
          )}
          <Info className="h-3.5 w-3.5 text-white/25 shrink-0" />
        </div>
      </motion.button>
    </Tip>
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

// ─── Main Component ───────────────────────────────────────────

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
  const validRoles = POSITION_ROLES[slot.position] ?? [];
  const validDuties: Duty[] = roleDef?.duties ?? ['support'];

  const activeIPInstructions = new Set(assignment?.instructionsIP ?? []);
  const activeOOPInstructions = new Set(assignment?.instructionsOOP ?? []);

  // Get default instructions from role
  const defaultIPInstructions = roleDef?.defaultInstructionsIP ?? [];
  const defaultOOPInstructions = roleDef?.defaultInstructionsOOP ?? [];

  const ipInstructions = PLAYER_INSTRUCTIONS_IP.filter(
    (i) => !i.positions || i.positions.includes(slot.position)
  );
  const oopInstructions = PLAYER_INSTRUCTIONS_OOP.filter(
    (i) => !i.positions || i.positions.includes(slot.position)
  );

  const isDefaultIP = (id: string) => defaultIPInstructions.includes(id);
  const isDefaultOOP = (id: string) => defaultOOPInstructions.includes(id);

  // Players eligible for replacement - respect position restrictions
  const sameGroup = allPlayers.filter(
    (p) =>
      p.id !== player?.id &&
      canPlayPosition(p, slot.position).canPlay
  );

  const suitability = player ? getSuitability(player, slot.position) : null;
  const suitabilityColor =
    suitability === 'Good'
      ? 'text-emerald-400'
      : suitability === 'Okay'
      ? 'text-yellow-400'
      : 'text-red-400';

  const attrGroup = getAttrGroup(slot.group);
  const accentColor = getPositionGroupColor(slot.group);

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
              <div className="flex-1 min-w-0 flex items-center gap-2.5" onClick={onOpenProfile ?? (() => {})}>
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
                  <p className="text-sm font-semibold text-white leading-tight truncate hover:text-primary transition-colors cursor-pointer">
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

      {player && (
        <div className="flex-1 overflow-hidden">
          <ScrollArea className="h-full px-4 py-3">
            <div className="space-y-6 pb-4">
              {/* Role Selector */}
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <div
                    className="w-1.5 h-5 rounded-full"
                    style={{ backgroundColor: accentColor.replace('bg-', '') }}
                  />
                  <p className="text-[10px] uppercase tracking-widest text-white/40 font-semibold">Select Role</p>
                </div>
                <div className="grid grid-cols-1 gap-1.5">
                  {validRoles.map((rid) => {
                    const rd = getRoleDef(rid);
                    if (!rd) return null;
                    const isActive = rid === roleId;
                    return (
                      <RoleCard
                        key={rid}
                        role={rd}
                        isActive={isActive}
                        onClick={() => onRoleChange(slot.id, rid)}
                        accentColor={accentColor}
                      />
                    );
                  })}
                </div>
              </div>

              {/* Duty Selector */}
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <div
                    className="w-1.5 h-5 rounded-full"
                    style={{ backgroundColor: accentColor.replace('bg-', '') }}
                  />
                  <p className="text-[10px] uppercase tracking-widest text-white/40 font-semibold">Duty</p>
                </div>
                <div className="flex gap-1.5">
                  {(['defend', 'support', 'attack'] as Duty[]).map((d) => {
                    const isValid = validDuties.includes(d);
                    const isActive = d === duty;
                    const isDefault = roleDef?.duties?.[0] === d;
                    return (
                      <DutyButton
                        key={d}
                        duty={d}
                        isActive={isActive}
                        isValid={isValid}
                        isDefault={isDefault}
                        onClick={() => isValid && onDutyChange(slot.id, d)}
                        accentColor={accentColor}
                      />
                    );
                  })}
                </div>
              </div>

              {/* Role Responsibilities Summary */}
              {roleDef && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="space-y-3"
                >
                  <div className="flex items-center gap-2">
                    <div
                      className="w-1.5 h-5 rounded-full"
                      style={{ backgroundColor: accentColor.replace('bg-', '') }}
                    />
                    <p className="text-[10px] uppercase tracking-widest text-white/40 font-semibold">Role Responsibilities</p>
                  </div>
                  <div className="space-y-2">
                    <div className="p-2.5 rounded-lg bg-white/3 border border-white/5">
                      <p className="text-[10px] font-semibold text-white/60 mb-1.5 flex items-center gap-1.5">
                        <Target className="h-3.5 w-3.5" style={{ color: accentColor.replace('bg-', '') }} />
                        Movement Tendencies
                      </p>
                      <ul className="space-y-1">
                        {roleDef.movementTendencies.slice(0, 3).map((t, i) => (
                          <li key={i} className="text-[10px] text-white/50 flex gap-1.5">
                            <span className={cn('flex-shrink-0 mt-0.5', `text-[${accentColor.replace('bg-', '')}-400]/80`)}>•</span>
                            <span className="leading-snug truncate">{t}</span>
                          </li>
                        ))}
                        {roleDef.movementTendencies.length > 3 && (
                          <li className="text-[10px] text-white/40 flex gap-1.5">
                            <span className="flex-shrink-0 mt-0.5">•</span>
                            <span className="leading-snug">+{roleDef.movementTendencies.length - 3} more...</span>
                          </li>
                        )}
                      </ul>
                    </div>
                    <div className="p-2.5 rounded-lg bg-white/3 border border-white/5">
                      <p className="text-[10px] font-semibold mb-1.5 flex items-center gap-1.5" style={{ color: `${accentColor.replace('bg-', '')}-400` }}>
                        <TrendingUp className="h-3.5 w-3.5" />
                        Attacking Responsibilities
                      </p>
                      <ul className="space-y-1">
                        {roleDef.attackingResponsibilities.slice(0, 3).map((t, i) => (
                          <li key={i} className="text-[10px] text-white/50 flex gap-1.5">
                            <span className={cn('flex-shrink-0 mt-0.5', `text-[${accentColor.replace('bg-', '')}-400]/60`)}>↑</span>
                            <span className="leading-snug truncate">{t}</span>
                          </li>
                        ))}
                        {roleDef.attackingResponsibilities.length > 3 && (
                          <li className="text-[10px] text-white/40 flex gap-1.5">
                            <span className="flex-shrink-0 mt-0.5">•</span>
                            <span className="leading-snug">+{roleDef.attackingResponsibilities.length - 3} more...</span>
                          </li>
                        )}
                      </ul>
                    </div>
                    <div className="p-2.5 rounded-lg bg-white/3 border border-white/5">
                      <p className="text-[10px] font-semibold mb-1.5 flex items-center gap-1.5" style={{ color: 'rgb(56,189,248)' }}>
                        <Shield className="h-3.5 w-3.5" />
                        Defensive Responsibilities
                      </p>
                      <ul className="space-y-1">
                        {roleDef.defensiveResponsibilities.slice(0, 3).map((t, i) => (
                          <li key={i} className="text-[10px] text-white/50 flex gap-1.5">
                            <span className="flex-shrink-0 mt-0.5 text-sky-400/60">↓</span>
                            <span className="leading-snug truncate">{t}</span>
                          </li>
                        ))}
                        {roleDef.defensiveResponsibilities.length > 3 && (
                          <li className="text-[10px] text-white/40 flex gap-1.5">
                            <span className="flex-shrink-0 mt-0.5">•</span>
                            <span className="leading-snug">+{roleDef.defensiveResponsibilities.length - 3} more...</span>
                          </li>
                        )}
                      </ul>
                    </div>
                  </div>
                </motion.div>
              )}

              {/* Configure Role & Instructions Button */}
              {player && onOpenRoleInstructionModal && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="pt-4 border-t border-white/10"
                >
                  <div className="space-y-3">
                    {/* Current Role Summary */}
                    <div className="p-3 rounded-xl bg-white/3 border border-white/5">
                      <div className="flex items-center justify-between gap-3 mb-2">
                        <div className="flex items-center gap-2">
                          <div className="w-1.5 h-5 rounded-full" style={{ backgroundColor: accentColor.replace('bg-', '') }} />
                          <div>
                            <p className="text-[10px] uppercase tracking-widest text-white/40 font-semibold">Current Role</p>
                            <p className="text-sm font-semibold text-white truncate">{roleDef?.name ?? '—'}</p>
                          </div>
                        </div>
                        <Badge
                          variant="outline"
                          className={cn('text-[10px] h-5 px-2.5', `border-${accentColor.replace('bg-', '')}/40 text-[${accentColor.replace('bg-', '')}-400] bg-[${accentColor}/0.1]`)}
                        >
                          {duty} {roleDef?.duties?.[0] === duty && <Star className="h-2.5 w-2.5 fill-current ml-1" />}
                        </Badge>
                      </div>

                      {/* Active Instructions Count */}
                      <div className="flex items-center gap-4 text-[11px] text-white/60">
                        <div className="flex items-center gap-1.5" style={{ color: '#4ade80' }}>
                          <ChevronRight className="h-3 w-3" />
                          <span>IP: {Array.from(activeIPInstructions).filter(id => !defaultIPInstructions.includes(id)).length} custom</span>
                        </div>
                        <div className="flex items-center gap-1.5" style={{ color: '#60a5fa' }}>
                          <ChevronRight className="h-3 w-3" />
                          <span>OOP: {Array.from(activeOOPInstructions).filter(id => !defaultOOPInstructions.includes(id)).length} custom</span>
                        </div>
                        <div className="flex items-center gap-1.5" style={{ color: '#4ade80' }}>
                          <Shield className="h-3 w-3" />
                          <span>{defaultIPInstructions.length + defaultOOPInstructions.length} locked</span>
                        </div>
                      </div>
                    </div>

                    {/* Open Full Modal Button */}
                    <motion.button
                      whileHover={{ scale: 1.01 }}
                      whileTap={{ scale: 0.99 }}
                      onClick={onOpenRoleInstructionModal}
                      className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl font-medium text-sm transition-all border"
                      style={{
                        background: `linear-gradient(135deg, ${accentColor.replace('bg-', '')}/0.2 0%, ${accentColor.replace('bg-', '')}/0.05 100%)`,
                        borderColor: `${accentColor.replace('bg-', '')}/40`,
                        color: `${accentColor.replace('bg-', '')}-400`
                      }}
                      title="Open full role & instruction editor"
                    >
                      <Settings className="h-4 w-4" />
                      <span>Configure Role & Instructions</span>
                      <ListFilter className="h-3.5 w-3.5 opacity-70" />
                    </motion.button>
                  </div>
                </motion.div>
              )}
            </div>
          </ScrollArea>
        </div>
      )}
      </aside>
  );
}