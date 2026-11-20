'use client';

import * as React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, ChevronRight, Info, AlertCircle, Lock, Shield, Layout, Move, AlertTriangle, Target, CornerDownRight, Zap, MapPin, Settings, HelpCircle, Star, TrendingUp, TrendingDown } from 'lucide-react';

import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { ScrollArea } from '@/components/ui/ScrollArea';
import { Separator } from '@/components/ui/Separator';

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
  getPositionGroup,
} from '@/lib/tactics';
import { Player } from '@/store';

// ─── Mutually Exclusive Instruction Groups ─────────────────────────

const MUTUALLY_EXCLUSIVE_GROUPS: string[][] = [
  ['stay_wider', 'sit_narrower'],
  ['get_further_fwd', 'hold_position'],
  ['cut_inside', 'run_wide'],
  ['take_risks', 'fewer_risks'],
  ['shoot_more', 'shoot_less'],
  ['dribble_more', 'dribble_less'],
  ['cross_more', 'cross_less'],
  ['cross_byline', 'cross_early'],
  ['press_more', 'press_less'],
  // GK-specific
  ['gk_distribute_throws', 'gk_distribute_feet'],
  ['gk_rush_out', 'gk_punch_clear'],
];

function getConflictingInstructions(activeInstructions: Set<string>, instructionId: string): string[] {
  const conflicts: string[] = [];
  for (const group of MUTUALLY_EXCLUSIVE_GROUPS) {
    if (group.includes(instructionId)) {
      for (const otherId of group) {
        if (otherId !== instructionId && activeInstructions.has(otherId)) {
          conflicts.push(otherId);
        }
      }
    }
  }
  return conflicts;
}

// ─── Helpers ───────────────────────────────────────────────────────

function getPositionGroupColor(group: string) {
  if (group === 'GK') return 'bg-yellow-500';
  if (group === 'DEF') return 'bg-sky-500';
  if (group === 'MID') return 'bg-emerald-500';
  return 'bg-red-500';
}

function getSuitabilityLabel(score: number): 'Excellent' | 'Good' | 'Okay' | 'Poor' {
  if (score >= 80) return 'Excellent';
  if (score >= 60) return 'Good';
  if (score >= 40) return 'Okay';
  return 'Poor';
}

function getSuitabilityColor(suitability: string) {
  switch (suitability) {
    case 'Excellent': return 'text-emerald-400 bg-emerald-500/10 border-emerald-500/30';
    case 'Good': return 'text-green-400 bg-green-500/10 border-green-500/30';
    case 'Okay': return 'text-yellow-400 bg-yellow-500/10 border-yellow-500/30';
    default: return 'text-red-400 bg-red-500/10 border-red-500/30';
  }
}

// ─── Sub-components ────────────────────────────────────────────────

function RoleCard({
  role,
  isActive,
  onClick,
  suitability,
  accentColor,
  isRecommended,
}: {
  role: RoleDefinition;
  isActive: boolean;
  onClick: () => void;
  suitability: { label: string; colorClass: string; score: number };
  accentColor: string;
  isRecommended: boolean;
}) {
  return (
    <motion.button
      key={role.id}
      onClick={onClick}
      className={cn(
        'relative text-left p-4 rounded-xl border transition-all duration-200 overflow-hidden',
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
          <div className="flex items-center gap-2 mb-1.5 flex-wrap">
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
            {isRecommended && !isActive && (
              <motion.span
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                className="flex-shrink-0 flex items-center gap-1 text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded-full text-[10px] font-medium"
              >
                <Star className="h-3 w-3 fill-current" />
                Recommended
              </motion.span>
            )}
          </div>
          <p className="text-[11px] text-white/50 leading-snug line-clamp-2 mb-2">
            {role.description}
          </p>

          {/* Suitability badge */}
          <div className="flex items-center gap-2 mb-2">
            <Badge
              variant="outline"
              className={cn('text-[10px] h-4 px-2', suitability.colorClass)}
            >
              {suitability.label} ({suitability.score}%)
            </Badge>
          </div>

          <div className="flex flex-wrap gap-1">
            {role.keyAttributes.slice(0, 5).map((attr) => (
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
          ? 'border-primary/40 bg-primary/5 text-primary-foreground/80 hover:bg-primary/10'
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
        {!isValid && (
          <span className="text-[9px] font-medium text-white/20">N/A</span>
        )}
      </div>
    </motion.button>
  );
}

function InstructionItem({
  instruction,
  isOn,
  isDefault,
  hasConflict,
  conflictIds,
  onToggle,
  isDisabled,
  accentColor,
}: {
  instruction: any;
  isOn: boolean;
  isDefault: boolean;
  hasConflict: boolean;
  conflictIds: string[];
  onToggle: (instr: any) => void;
  isDisabled: boolean;
  accentColor: string;
}) {
  const conflictLabels = conflictIds.map(id => {
    const instr = [...PLAYER_INSTRUCTIONS_IP, ...PLAYER_INSTRUCTIONS_OOP].find(i => i.id === id);
    return instr?.label || id;
  });

  const getCategoryIcon = (id: string) => {
    const widthInstructions = ['stay_wider', 'sit_narrower'];
    const movementInstructions = ['get_further_fwd', 'hold_position', 'roam', 'fwd_runs', 'move_to_channels', 'cut_inside', 'run_wide'];
    const riskInstructions = ['take_risks', 'fewer_risks'];
    const shootingInstructions = ['shoot_more', 'shoot_less'];
    const crossingInstructions = ['cross_more', 'cross_byline', 'cross_early', 'cross_less'];
    const dribblingInstructions = ['dribble_more', 'dribble_less'];
    const pressingInstructions = ['press_more', 'press_less'];
    const markingInstructions = ['tight_mark', 'tackle_harder', 'track_runners'];
    const positioningInstructions = ['hold_def', 'cover_wide', 'protect_centre'];
    const gkInstructions = ['gk_distribute_throws', 'gk_distribute_feet', 'gk_come_crosses', 'gk_rush_out', 'gk_claim_crosses', 'gk_punch_clear'];

    if (widthInstructions.includes(id)) return 'layout';
    if (movementInstructions.includes(id)) return 'move';
    if (riskInstructions.includes(id)) return 'alert';
    if (shootingInstructions.includes(id)) return 'target';
    if (crossingInstructions.includes(id)) return 'corner';
    if (dribblingInstructions.includes(id)) return 'zap';
    if (pressingInstructions.includes(id)) return 'zap';
    if (markingInstructions.includes(id)) return 'shield';
    if (positioningInstructions.includes(id)) return 'map-pin';
    if (gkInstructions.includes(id)) return 'help-circle';
    return 'settings';
  };

  const CategoryIcon = getCategoryIcon(instruction.id);

  return (
    <motion.button
      onClick={() => onToggle(instruction)}
      disabled={isDefault || isDisabled}
      whileTap={{ scale: (isDefault || isDisabled) ? 1 : 0.97 }}
      whileHover={{ x: (isDefault || isDisabled) ? 0 : 2 }}
      className={cn(
        'relative w-full flex items-center justify-between px-3 py-2.5 rounded-lg border transition-all duration-200 group',
        isDefault
          ? 'border-emerald-500/40 bg-gradient-to-r from-emerald-500/5 via-emerald-500/2 to-transparent text-emerald-400 cursor-default'
          : isDisabled
          ? 'border-white/10 bg-white/3 text-white/30 cursor-not-allowed opacity-50'
          : isOn
          ? 'border-primary/60 bg-gradient-to-r from-primary/15 via-primary/5 to-transparent text-primary-foreground shadow-sm shadow-primary/10'
          : hasConflict
          ? 'border-amber-500/40 bg-gradient-to-r from-amber-500/5 via-amber-500/2 to-transparent text-white/70 hover:border-amber-500/60 hover:bg-amber-500/10'
          : 'border-white/10 bg-white/5 text-white/60 hover:border-white/20 hover:text-white/80 hover:bg-white/10 hover:shadow-md hover:shadow-black/20'
      )}
    >
      <div className="flex items-center gap-3 flex-1 min-w-0 pr-3">
        {/* Category Icon */}
        <div className="flex h-6 w-6 items-center justify-center rounded-lg bg-white/5 shrink-0 opacity-50 group-hover:opacity-100 transition-opacity">
          {CategoryIcon === 'layout' && <Layout className="h-3 w-3 text-white/60" />}
          {CategoryIcon === 'move' && <Move className="h-3 w-3 text-white/60" />}
          {CategoryIcon === 'alert' && <AlertTriangle className="h-3 w-3 text-white/60" />}
          {CategoryIcon === 'target' && <Target className="h-3 w-3 text-white/60" />}
          {CategoryIcon === 'corner' && <CornerDownRight className="h-3 w-3 text-white/60" />}
          {CategoryIcon === 'zap' && <Zap className="h-3 w-3 text-white/60" />}
          {CategoryIcon === 'shield' && <Shield className="h-3 w-3 text-white/60" />}
          {CategoryIcon === 'map-pin' && <MapPin className="h-3 w-3 text-white/60" />}
          {CategoryIcon === 'settings' && <Settings className="h-3 w-3 text-white/60" />}
          {CategoryIcon === 'help-circle' && <HelpCircle className="h-3 w-3 text-white/60" />}
        </div>

        {/* Checkbox/Radio */}
        <div
          className={cn(
            'w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 transition-all',
            isDefault
              ? 'bg-emerald-500/20 border-emerald-500'
              : isOn
              ? 'bg-primary border-primary'
              : hasConflict
              ? 'border-amber-500/60'
              : 'bg-transparent border-white/30'
          )}
        >
          {isDefault ? (
            <Lock className="h-2 w-2 text-emerald-400" />
          ) : isOn && (
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ type: 'spring', stiffness: 400, damping: 20 }}
              className="w-2 h-2 rounded-full bg-primary-foreground"
            />
          )}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5">
            <p className={cn(
              'text-sm font-medium truncate',
              isDefault ? 'text-emerald-400' : isOn ? 'text-primary-foreground' : hasConflict ? 'text-amber-300' : 'text-white/90'
            )}>
              {instruction.label}
            </p>
            {isDefault && (
              <Shield className="h-3 w-3 text-emerald-500/70" aria-label="Role default instruction - cannot be removed" />
            )}
          </div>

          {hasConflict && !isDefault && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              className="mt-1.5 flex items-center gap-1 text-[10px] text-amber-400/80"
            >
              <AlertCircle className="h-3 w-3" />
              <span>Conflicts with: {conflictLabels.join(', ')}</span>
            </motion.div>
          )}
        </div>

        <button
          type="button"
          title={instruction.tooltip}
          className={cn(
            'h-4 w-4 shrink-0 cursor-help flex items-center justify-center rounded-full hover:bg-white/10 transition-colors',
            isDefault ? 'text-emerald-500/50' : isOn ? 'text-primary-foreground/50' : 'text-white/20'
          )}
          aria-label={instruction.tooltip}
        >
          <Info className="h-3.5 w-3.5" />
        </button>
      </div>
    </motion.button>
  );
}

function InstructionCategory({
  category,
  instructions,
  activeInstructions,
  onToggle,
  slotId,
  activeTab,
  isDefaultInstruction,
}: {
  category: string;
  instructions: any[];
  activeInstructions: Set<string>;
  onToggle: (instr: any) => void;
  slotId: string;
  activeTab: 'ip' | 'oop';
  isDefaultInstruction: (id: string) => boolean;
}) {
  const categoryLabels: Record<string, string> = {
    width: 'Width',
    movement: 'Movement',
    risk: 'Risk',
    shooting: 'Shooting',
    crossing: 'Crossing',
    dribbling: 'Dribbling',
    pressing: 'Pressing',
    marking: 'Marking',
    positioning: 'Positioning',
  };

  return (
    <div className="space-y-2">
      <p className="text-[10px] uppercase tracking-widest text-white/40 font-semibold mb-2">
        {categoryLabels[category] || category}
      </p>
      <div className="space-y-1.5">
        {instructions.map(instr => {
          const isOn = activeInstructions.has(instr.id);
          const isDefault = isDefaultInstruction(instr.id);
          const conflicts = getConflictingInstructions(activeInstructions, instr.id);
          const hasConflict = conflicts.length > 0 && !isOn;
          const isDisabled = !isOn && !isDefault && conflicts.some(id => isDefaultInstruction(id));

          return (
            <InstructionItem
              key={instr.id}
              instruction={instr}
              isOn={isOn}
              isDefault={isDefault}
              hasConflict={hasConflict}
              conflictIds={conflicts}
              onToggle={onToggle}
              isDisabled={isDisabled}
              accentColor="" // Not used in InstructionItem anymore, but kept for compatibility
            />
          );
        })}
      </div>
    </div>
  );
}

function getInstructionCategory(instructionId: string): string {
  const widthInstructions = ['stay_wider', 'sit_narrower'];
  const movementInstructions = ['get_further_fwd', 'hold_position', 'roam', 'fwd_runs', 'move_to_channels', 'cut_inside', 'run_wide'];
  const riskInstructions = ['take_risks', 'fewer_risks'];
  const shootingInstructions = ['shoot_more', 'shoot_less'];
  const crossingInstructions = ['cross_more', 'cross_byline', 'cross_early', 'cross_less'];
  const dribblingInstructions = ['dribble_more', 'dribble_less'];
  const pressingInstructions = ['press_more', 'press_less'];
  const markingInstructions = ['tight_mark', 'tackle_harder', 'track_runners'];
  const positioningInstructions = ['hold_def', 'cover_wide', 'protect_centre'];

  if (widthInstructions.includes(instructionId)) return 'width';
  if (movementInstructions.includes(instructionId)) return 'movement';
  if (riskInstructions.includes(instructionId)) return 'risk';
  if (shootingInstructions.includes(instructionId)) return 'shooting';
  if (crossingInstructions.includes(instructionId)) return 'crossing';
  if (dribblingInstructions.includes(instructionId)) return 'dribbling';
  if (pressingInstructions.includes(instructionId)) return 'pressing';
  if (markingInstructions.includes(instructionId)) return 'marking';
  if (positioningInstructions.includes(instructionId)) return 'positioning';
  return 'other';
}

// ─── Role Responsibilities Display ────────────────────────────────

function RoleResponsibilities({ roleDef, accentColor }: { roleDef: RoleDefinition; accentColor: string }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-4"
    >
      <div className="flex items-center gap-2">
        <div
          className="w-1.5 h-5 rounded-full"
          style={{ backgroundColor: accentColor.replace('bg-', '') }}
        />
        <p className="text-[10px] uppercase tracking-widest text-white/40 font-semibold">Role Responsibilities</p>
      </div>
      <div className="space-y-3">
        <div className="p-3 rounded-xl bg-white/3 border border-white/5">
          <p className="text-[10px] font-semibold text-white/60 mb-2 flex items-center gap-1.5">
            <Target className="h-3.5 w-3.5" style={{ color: accentColor.replace('bg-', '') }} />
            Movement Tendencies
          </p>
          <ul className="space-y-1.5">
            {roleDef.movementTendencies.map((t, i) => (
              <li key={i} className="text-[11px] text-white/60 flex gap-2">
                <span className={cn('flex-shrink-0 mt-0.5', `text-[${accentColor.replace('bg-', '')}-400]/80`)}>•</span>
                <span className="leading-snug">{t}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="p-3 rounded-xl bg-white/3 border border-white/5">
          <p className="text-[10px] font-semibold mb-2 flex items-center gap-1.5" style={{ color: `${accentColor.replace('bg-', '')}-400` }}>
            <TrendingUp className="h-3.5 w-3.5" />
            Attacking Responsibilities
          </p>
          <ul className="space-y-1.5">
            {roleDef.attackingResponsibilities.map((t, i) => (
              <li key={i} className="text-[11px] text-white/60 flex gap-2">
                <span className={cn('flex-shrink-0 mt-0.5', `text-[${accentColor.replace('bg-', '')}-400]/60`)}>↑</span>
                <span className="leading-snug">{t}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="p-3 rounded-xl bg-white/3 border border-white/5">
          <p className="text-[10px] font-semibold mb-2 flex items-center gap-1.5" style={{ color: 'rgb(56,189,248)' }}>
            <Shield className="h-3.5 w-3.5" />
            Defensive Responsibilities
          </p>
          <ul className="space-y-1.5">
            {roleDef.defensiveResponsibilities.map((t, i) => (
              <li key={i} className="text-[11px] text-white/60 flex gap-2">
                <span className="flex-shrink-0 mt-0.5 text-sky-400/60">↓</span>
                <span className="leading-snug">{t}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </motion.div>
  );
}

// ─── Main Component ────────────────────────────────────────────────

interface PlayerRoleInstructionModalProps {
  isOpen: boolean;
  onClose: () => void;
  slot: FormationSlot;
  assignment: PlayerAssignment | null;
  player: Player | null;
  allPlayers: Player[];
  phase: 'ip' | 'oop';
  onRoleChange: (slotId: string, roleId: string) => void;
  onDutyChange: (slotId: string, duty: Duty) => void;
  onToggleInstruction: (slotId: string, instructionId: string, phase: 'ip' | 'oop') => void;
}

export default function PlayerRoleInstructionModal({
  isOpen,
  onClose,
  slot,
  assignment,
  player,
  allPlayers,
  phase,
  onRoleChange,
  onDutyChange,
  onToggleInstruction,
}: PlayerRoleInstructionModalProps) {
  const [activeTab, setActiveTab] = React.useState<'roles' | 'instructions'>('roles');
  const [instructionSubTab, setInstructionSubTab] = React.useState<'ip' | 'oop'>(phase);

  // Derive the display phase for header
  const displayPhase = activeTab === 'roles' ? 'roles' : instructionSubTab;

  if (!isOpen) return null;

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
    (i) => !i.positions || i.positions.includes(slot.position))
  ;

  const isDefaultIP = (id: string) => defaultIPInstructions.includes(id);
  const isDefaultOOP = (id: string) => defaultOOPInstructions.includes(id);

  // Calculate suitability for each role based on player attributes
  const roleSuitabilities = validRoles.map(rid => {
    const rd = getRoleDef(rid);
    if (!rd) return { roleId: rid, score: 0, label: 'Poor', colorClass: 'text-red-400 bg-red-500/10 border-red-500/30' };

    let suitability = { score: 0, label: 'Poor', colorClass: 'text-red-400 bg-red-500/10 border-red-500/30' };
    if (player) {
      const suit = calculateRoleSuitability(player, rid, slot.position);
      suitability = {
        score: suit.score,
        label: getSuitabilityLabel(suit.score),
        colorClass: getSuitabilityColor(getSuitabilityLabel(suit.score))
      };
    }
    return { roleId: rid, ...suitability };
  });

  // Find recommended role (highest suitability or FC IQ match)
  let recommendedRoleId: string | null = null;
  if (player) {
    // Check FC IQ roles first
    const fcIqRoles = (player.fcIqRoles || []).map(r => r.toLowerCase().replace(/\s+/g, '_'));
    for (const fcRole of fcIqRoles) {
      const tacticalRoles = FC_IQ_TO_TACTICAL_ROLE[fcRole] || [];
      for (const tacticalRole of tacticalRoles) {
        if (validRoles.includes(tacticalRole)) {
          recommendedRoleId = tacticalRole;
          break;
        }
      }
      if (recommendedRoleId) break;
    }

    // Fallback to highest suitability
    if (!recommendedRoleId && roleSuitabilities.length > 0) {
      const best = roleSuitabilities.reduce((a, b) => a.score > b.score ? a : b);
      if (best.score > 50) recommendedRoleId = best.roleId;
    }
  }

  const accentColor = getPositionGroupColor(slot.group);
  const positionGroup = getPositionGroup(slot.position);
  const positionColor = POSITION_COLORS[positionGroup];

  const getInstructionsForPhase = (p: 'ip' | 'oop') => {
    const instructions = p === 'ip' ? ipInstructions : oopInstructions;
    const userInstructions = p === 'ip' ? assignment?.instructionsIP ?? [] : assignment?.instructionsOOP ?? [];
    const defaultInstructions = p === 'ip' ? defaultIPInstructions : defaultOOPInstructions;
    const isDefaultInstruction = p === 'ip' ? isDefaultIP : isDefaultOOP;

    const activeInstructions = new Set([...userInstructions, ...defaultInstructions]);

    const groupedInstructions = instructions.reduce((acc, instr) => {
      const category = getInstructionCategory(instr.id);
      if (!acc[category]) acc[category] = [];
      acc[category].push(instr);
      return acc;
    }, {} as Record<string, any[]>);

    return { instructions, userInstructions, defaultInstructions, activeInstructions, isDefaultInstruction, groupedInstructions };
  };

  const instructionData = getInstructionsForPhase(instructionSubTab);

  const categoryOrder = ['width', 'movement', 'risk', 'shooting', 'crossing', 'dribbling', 'pressing', 'marking', 'positioning'];

  const toggleInstruction = (instr: any, instrPhase: 'ip' | 'oop') => {
    const data = getInstructionsForPhase(instrPhase);
    const { activeInstructions, isDefaultInstruction } = data;

    // Don't allow toggling off default instructions
    if (isDefaultInstruction(instr.id) && activeInstructions.has(instr.id)) {
      return;
    }

    // If trying to enable an instruction that conflicts with a DEFAULT instruction, block it
    if (!activeInstructions.has(instr.id)) {
      const conflicts = getConflictingInstructions(activeInstructions, instr.id);
      const defaultConflicts = conflicts.filter(id => isDefaultInstruction(id));

      if (defaultConflicts.length > 0) {
        // Cannot enable - conflicts with a role default instruction
        return;
      }
    }

    const conflicts = getConflictingInstructions(activeInstructions, instr.id);

    if (activeInstructions.has(instr.id)) {
      // Simply remove if already active (user instruction)
      onToggleInstruction(slot.id, instr.id, instrPhase);
    } else if (conflicts.length > 0) {
      // Turn off conflicting USER instructions first, then turn on this one
      conflicts.forEach(conflictId => {
        if (!isDefaultInstruction(conflictId)) {
          onToggleInstruction(slot.id, conflictId, instrPhase);
        }
      });
      // Small delay to let state update, then toggle
      setTimeout(() => {
        onToggleInstruction(slot.id, instr.id, instrPhase);
      }, 50);
    } else {
      onToggleInstruction(slot.id, instr.id, instrPhase);
    }
  };

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
        onClick={onClose}
        aria-hidden="true"
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          transition={{ type: 'spring', damping: 25, stiffness: 300 }}
          className="w-full max-w-4xl max-h-[90vh] glass-card border border-white/15 bg-black/40 backdrop-blur-xl shadow-2xl rounded-2xl overflow-hidden flex flex-col"
          onClick={e => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex items-center justify-between px-5 py-4 border-b border-white/10 bg-gradient-to-r from-white/[0.02] via-white/[0.01] to-white/[0.02] shrink-0">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-primary/30 to-primary/10 border border-primary/30 text-primary">
                <ChevronRight className="h-5 w-5" />
              </div>
              <div>
                <p className="font-display text-lg font-bold text-white flex items-center gap-2">
                  {slot.position} Role & Instructions
                  {roleDef && (
                    <Badge variant="outline" className="text-[10px] h-4 px-2 border-primary/30 bg-primary/10 text-primary font-mono">
                      {roleDef.name}
                    </Badge>
                  )}
                </p>
                <p className="text-[11px] text-white/50 flex items-center gap-1.5">
                  <span className="relative">
                    {displayPhase === 'ip' ? (
                      <span className="text-green-400 font-medium">In Possession</span>
                    ) : displayPhase === 'oop' ? (
                      <span className="text-blue-400 font-medium">Out of Possession</span>
                    ) : (
                      <span className="text-amber-400 font-medium">Roles</span>
                    )}
                  </span>
                  <span className="text-white/20">·</span>
                  <span>{instructionData.instructions.length} available</span>
                  {instructionData.defaultInstructions.length > 0 && activeTab !== 'roles' && (
                    <>
                      <span className="text-white/20">·</span>
                      <span className="flex items-center gap-1 text-emerald-400">
                        <Shield className="h-3 w-3" />
                        {instructionData.defaultInstructions.length} role defaults
                      </span>
                    </>
                  )}
                </p>
              </div>
            </div>

            {/* Tab Navigation */}
            <div className="flex items-center gap-1 p-1 rounded-lg bg-white/5 border border-white/10">
              {(['roles', 'instructions'] as const).map(tab => (
                <button
                  key={tab}
                  onClick={() => setActiveTab(tab)}
                  className={cn(
                    'px-3 py-1.5 text-xs font-semibold rounded-md transition-all relative overflow-hidden',
                    activeTab === tab
                      ? 'bg-gradient-to-r from-primary/30 to-primary/10 text-primary-foreground shadow-sm shadow-primary/10'
                      : 'text-white/50 hover:text-white hover:bg-white/5'
                  )}
                >
                  {tab.toUpperCase()}
                </button>
              ))}
              {activeTab === 'instructions' && (
                <div className="flex items-center gap-1 ml-2 p-0.5 rounded-md bg-white/5 border border-white/10">
                  {(['ip', 'oop'] as const).map(tab => (
                    <button
                      key={tab}
                      onClick={() => setInstructionSubTab(tab)}
                      className={cn(
                        'px-2.5 py-1 text-xs font-semibold rounded transition-all',
                        instructionSubTab === tab
                          ? 'bg-primary/20 text-primary-foreground'
                          : 'text-white/50 hover:text-white hover:bg-white/5'
                      )}
                    >
                      {tab.toUpperCase()}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button
              onClick={onClose}
              className="p-2 rounded-lg text-white/40 hover:text-white hover:bg-white/10 transition-colors"
              aria-label="Close modal"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Content */}
          <div className="flex-1 h-full min-h-0 overflow-y-auto custom-scrollbar p-5 space-y-6">
            {/* Roles Tab */}
            {activeTab === 'roles' && roleDef && (
              <div className="space-y-6">
                {/* Role Selector */}
                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    <div
                      className="w-1.5 h-5 rounded-full"
                      style={{ backgroundColor: accentColor.replace('bg-', '') }}
                    />
                    <p className="text-[10px] uppercase tracking-widest text-white/40 font-semibold">Select Role</p>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                    {validRoles.map((rid) => {
                      const rd = getRoleDef(rid);
                      if (!rd) return null;
                      const isActive = rid === roleId;
                      const suitability = roleSuitabilities.find(s => s.roleId === rid) || { score: 0, label: 'Poor', colorClass: '' };
                      const isRecommended = recommendedRoleId === rid && !isActive;
                      return (
                        <RoleCard
                          key={rid}
                          role={rd}
                          isActive={isActive}
                          onClick={() => onRoleChange(slot.id, rid)}
                          suitability={suitability}
                          accentColor={accentColor}
                          isRecommended={isRecommended}
                        />
                      );
                    })}
                  </div>
                </div>

                {/* Duty Selector */}
                <div className="space-y-3">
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

                {/* Role Responsibilities */}
                <RoleResponsibilities roleDef={roleDef} accentColor={accentColor} />
              </div>
            )}

            {/* Instructions Tab (with IP/OOP subtabs) */}
            {activeTab === 'instructions' && (
              <>
                {/* Role Default Instructions Banner */}
                {instructionData.defaultInstructions.length > 0 && (
                  <motion.div
                    initial={{ opacity: 0, y: -10, height: 0 }}
                    animate={{ opacity: 1, y: 0, height: 'auto' }}
                    className="p-3 rounded-xl bg-emerald-500/5 border border-emerald-500/20"
                  >
                    <div className="flex items-center gap-2 text-emerald-300 text-xs font-medium mb-2">
                      <Shield className="h-3.5 w-3.5" />
                      <span>Role Default Instructions (cannot be removed)</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {instructionData.defaultInstructions.map(instrId => {
                        const instr = [...PLAYER_INSTRUCTIONS_IP, ...PLAYER_INSTRUCTIONS_OOP].find(i => i.id === instrId);
                        return instr ? (
                          <Badge
                            key={instrId}
                            variant="outline"
                            className="h-5 text-[10px] border-emerald-500/40 bg-emerald-500/10 text-emerald-300 font-medium"
                          >
                            {instr.label}
                          </Badge>
                        ) : null;
                      })}
                    </div>
                  </motion.div>
                )}

                {categoryOrder
                  .filter(cat => instructionData.groupedInstructions[cat]?.length)
                  .map(category => (
                    <InstructionCategory
                      key={category}
                      category={category}
                      instructions={instructionData.groupedInstructions[category]}
                      activeInstructions={instructionData.activeInstructions}
                      onToggle={toggleInstruction}
                      slotId={slot.id}
                      activeTab={instructionSubTab}
                      isDefaultInstruction={instructionData.isDefaultInstruction}
                    />
                  ))}

                {/* Warning for conflicting active instructions */}
                {(() => {
                  const conflicts: string[] = [];
                  instructionData.activeInstructions.forEach(id => {
                    const conflictIds = getConflictingInstructions(instructionData.activeInstructions, id);
                    conflicts.push(...conflictIds);
                  });
                  if (conflicts.length > 0) {
                    return (
                      <motion.div
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/30"
                      >
                        <div className="flex items-start gap-2">
                          <AlertCircle className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
                          <div className="text-[11px] text-amber-300">
                            <p className="font-medium mb-1">Conflicting Instructions Active</p>
                            <p>
                              Some active instructions conflict with each other.
                              Toggle one to automatically resolve the conflict.
                            </p>
                          </div>
                        </div>
                      </motion.div>
                    );
                  }
                  return null;
                })()}
              </>
            )}
          </div>

          {/* Footer */}
          <div className="flex items-center justify-end gap-3 px-5 py-4 border-t border-white/10 bg-white/[0.02] shrink-0">
            <Button variant="ghost" size="sm" onClick={onClose} className="text-white/60 hover:text-white">
              Done
            </Button>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}