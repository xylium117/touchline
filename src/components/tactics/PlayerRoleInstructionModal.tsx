'use client';

import * as React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, ChevronRight, Info, AlertCircle, Lock, Shield, Layout, Move, AlertTriangle, Target, CornerDownRight, Zap, MapPin, Settings, HelpCircle, Star, TrendingUp, TrendingDown, Brain, Flag, Activity } from 'lucide-react';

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
  GK_INSTRUCTIONS_IP,
  GK_INSTRUCTIONS_OOP,
  getRoleDef,
  canPlayPosition,
  calculateRoleSuitability,
  FC_IQ_TO_TACTICAL_ROLE,
  POSITION_COLORS,
  getPositionGroup,
  MUTUALLY_EXCLUSIVE_GROUPS,
  getConflictsForInstruction,
} from '@/lib/tactics';
import { Player } from '@/store';

function getConflictingInstructions(activeInstructions: Set<string>, instructionId: string): string[] {
  const allConflicts = getConflictsForInstruction(instructionId);
  return allConflicts.filter(id => activeInstructions.has(id));
}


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


function RoleCard({
  role,
  isActive,
  onClick,
  suitability,
  accentColor,
  isRecommended,
  player,
}: {
  role: RoleDefinition;
  isActive: boolean;
  onClick: () => void;
  suitability: { label: string; colorClass: string; score: number };
  accentColor: string;
  isRecommended: boolean;
  player: Player | null;
}) {
  return (
    <motion.button
      key={role.id}
      onClick={onClick}
      className={cn(
        'relative text-left p-4 rounded-xl border transition-all duration-200 overflow-hidden',
        isActive
          ? 'border-emerald-500/60 bg-gradient-to-r from-emerald-500/15 via-emerald-500/5 to-transparent text-white shadow-[0_0_0_1px_rgba(16,185,129,0.4)] shadow-lg hover:border-emerald-500/80 hover:shadow-[0_0_0_1px_rgba(16,185,129,0.6)]_0_8px_24px_rgba(16,185,129,0.3)'
          : 'border-white/10 bg-white/5 text-white/70 hover:border-emerald-500/40 hover:bg-emerald-500/10 hover:shadow-[0_0_8px_rgba(16,185,129,0.15)]'
      )}
      whileHover={{ y: -1, boxShadow: isActive ? '0 12px 32px -4px rgba(16,185,129,0.3)' : '0 4px 16px -4px' }}
      whileTap={{ scale: 0.98 }}
      style={{
        boxShadow: isActive ? '0 4px 16px -4px rgba(16,185,129,0.2)' : undefined
      }}
    >
      <div className="absolute inset-0" aria-hidden="true">
        {isActive && (
          <div
            className="absolute inset-0"
            style={{
              background: 'linear-gradient(135deg, rgba(16,185,129,0.08) 0%, transparent 50%)'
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
                className="flex-shrink-0 text-emerald-400"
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
          <p className="text-[11px] text-white/50 leading-snug line-clamp-2 mb-2 min-h-[2.75rem]" style={{ minHeight: '2.75rem' }}>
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
            {player && suitability.score > 0 && (
              <span className="text-[10px] text-white/40">
                {player.fcIqRoles?.some(r => FC_IQ_TO_TACTICAL_ROLE[r.toLowerCase().replace(/\s+/g, '_')]?.includes(role.id)) ? '🎯 FC IQ Match' : ''}
              </span>
            )}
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
                    ? 'border-emerald-500/40 text-emerald-300 bg-emerald-500/15'
                    : 'border-white/10 text-white/40 bg-white/5 hover:border-emerald-500/40 hover:text-emerald-300'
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
          ? 'border-emerald-500 bg-gradient-to-r from-emerald-500/25 via-emerald-500/10 to-emerald-500/25 text-white shadow-[0_0_0_2px_rgba(16,185,129,0.5)] shadow-lg ring-1 ring-emerald-500/30 hover:border-emerald-400 hover:shadow-[0_0_0_2px_rgba(16,185,129,0.7),0_8px_24px_rgba(16,185,129,0.3)]'
          : isDefault && !isActive
          ? 'border-emerald-500/30 bg-emerald-500/5 text-emerald-300/80 hover:bg-emerald-500/10 hover:border-emerald-500/50'
          : isValid
            ? 'border-white/10 bg-white/5 text-white/70 hover:border-emerald-500/40 hover:bg-emerald-500/10 hover:shadow-[0_0_8px_rgba(16,185,129,0.15)]'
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
            ? 'linear-gradient(135deg, rgba(16,185,129,0.15) 0%, transparent 60%)'
            : isDefault && !isActive
            ? 'linear-gradient(135deg, rgba(16,185,129,0.05) 0%, transparent 60%)'
            : undefined
        }}
      />
      <div className="relative z-10 flex flex-col items-center gap-0.5">
        <span>{duty}</span>
        {isDefault && !isActive && (
          <span className="text-[9px] font-medium text-emerald-400/70">Default</span>
        )}
        {isActive && isDefault && (
          <span className="text-[9px] font-medium text-white/90 bg-emerald-500/30 px-1.5 py-0.5 rounded">Active</span>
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

  const getCategoryIcon = (id: string): string => {
    const widthInstructions = ['stay_wider', 'sit_narrower'];
    const movementInstructions = ['get_further_fwd', 'hold_position', 'roam', 'fwd_runs', 'move_to_channels', 'cut_inside', 'run_wide'];
    const riskInstructions = ['take_risks', 'fewer_risks'];
    const shootingInstructions = ['shoot_more', 'shoot_less'];
    const crossingInstructions = ['cross_more', 'cross_byline', 'cross_early', 'cross_less'];
    const dribblingInstructions = ['dribble_more', 'dribble_less'];
    const pressingInstructions = ['press_more', 'press_less'];
    const markingInstructions = ['tight_mark', 'tackle_harder', 'track_runners'];
    const positioningInstructions = ['hold_def', 'cover_wide', 'protect_centre'];
    // GK IP
    const gkDistInstructions = ['gk_play_short', 'gk_long_kicks', 'gk_targeted_distribution'];
    const gkBuildupInstructions = ['gk_sweeper_keeper'];
    const gkLateGameInstructions = ['gk_attack_corners'];
    // GK OOP
    const gkStyleInstructions = ['gk_rush_out', 'gk_stay_on_line'];
    const gkCrossInstructions = ['gk_claim_crosses', 'gk_punch_clear'];
    const gkPsychInstructions = ['gk_mind_games'];

    if (widthInstructions.includes(id)) return 'layout';
    if (movementInstructions.includes(id)) return 'move';
    if (riskInstructions.includes(id)) return 'alert';
    if (shootingInstructions.includes(id)) return 'target';
    if (crossingInstructions.includes(id)) return 'corner';
    if (dribblingInstructions.includes(id)) return 'zap';
    if (pressingInstructions.includes(id)) return 'zap';
    if (markingInstructions.includes(id)) return 'shield';
    if (positioningInstructions.includes(id)) return 'map-pin';
    // GK subcategories with distinct icons
    if (gkDistInstructions.includes(id)) return 'corner-down-right'; // distribution
    if (gkBuildupInstructions.includes(id)) return 'move'; // build-up
    if (gkLateGameInstructions.includes(id)) return 'flag'; // late game
    if (gkStyleInstructions.includes(id)) return 'activity'; // style - activity/monitor
    if (gkCrossInstructions.includes(id)) return 'shield'; // crosses
    if (gkPsychInstructions.includes(id)) return 'brain'; // psychological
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
          ? 'border-emerald-500/60 bg-gradient-to-r from-emerald-500/15 via-emerald-500/5 to-transparent text-emerald-50 shadow-sm shadow-emerald-500/20'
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
          {CategoryIcon === 'corner-down-right' && <CornerDownRight className="h-3 w-3 text-white/60" />}
          {CategoryIcon === 'zap' && <Zap className="h-3 w-3 text-white/60" />}
          {CategoryIcon === 'shield' && <Shield className="h-3 w-3 text-white/60" />}
          {CategoryIcon === 'map-pin' && <MapPin className="h-3 w-3 text-white/60" />}
          {CategoryIcon === 'settings' && <Settings className="h-3 w-3 text-white/60" />}
          {CategoryIcon === 'help-circle' && <HelpCircle className="h-3 w-3 text-white/60" />}
          {CategoryIcon === 'brain' && <Brain className="h-3 w-3 text-white/60" />}
          {CategoryIcon === 'flag' && <Flag className="h-3 w-3 text-white/60" />}
          {CategoryIcon === 'activity' && <Activity className="h-3 w-3 text-white/60" />}
          {CategoryIcon === 'help-circle' && <HelpCircle className="h-3 w-3 text-white/60" />}
        </div>

        {/* Checkbox/Radio */}
        <div
          className={cn(
            'w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 transition-all',
            isDefault
              ? 'bg-emerald-500/20 border-emerald-500'
              : isOn
              ? 'bg-emerald-500 border-emerald-500'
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
              className="w-2 h-2 rounded-full bg-emerald-50"
            />
          )}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5">
            <p className={cn(
              'text-sm font-medium truncate',
              isDefault ? 'text-emerald-400' : isOn ? 'text-emerald-50' : hasConflict ? 'text-amber-300' : 'text-white/90'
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

        <div
          title={instruction.tooltip}
          className={cn(
            'h-4 w-4 shrink-0 cursor-help flex items-center justify-center rounded-full hover:bg-white/10 transition-colors',
            isDefault ? 'text-emerald-500/50' : isOn ? 'text-emerald-500/50' : 'text-white/20'
          )}
          aria-label={instruction.tooltip}
        >
          <Info className="h-3.5 w-3.5" />
        </div>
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
  onToggle: (instr: any, phase: 'ip' | 'oop') => void;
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
    // GK subcategories
    gk_distribution: 'Distribution',
    gk_buildup: 'Build-up',
    gk_lategame: 'Late Game',
    gk_style: 'Style',
    gk_crosses: 'Crosses',
    gk_psych: 'Psychological',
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
              onToggle={() => onToggle(instr, activeTab)}
              isDisabled={isDisabled}
              accentColor=""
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

  // GK IP subcategories
  const gkDistInstructions = ['gk_play_short', 'gk_long_kicks', 'gk_targeted_distribution'];
  const gkBuildupInstructions = ['gk_sweeper_keeper'];
  const gkLateGameInstructions = ['gk_attack_corners'];

  // GK OOP subcategories
  const gkStyleInstructions = ['gk_rush_out', 'gk_stay_on_line'];
  const gkCrossInstructions = ['gk_claim_crosses', 'gk_punch_clear'];
  const gkPsychInstructions = ['gk_mind_games'];

  if (widthInstructions.includes(instructionId)) return 'width';
  if (movementInstructions.includes(instructionId)) return 'movement';
  if (riskInstructions.includes(instructionId)) return 'risk';
  if (shootingInstructions.includes(instructionId)) return 'shooting';
  if (crossingInstructions.includes(instructionId)) return 'crossing';
  if (dribblingInstructions.includes(instructionId)) return 'dribbling';
  if (pressingInstructions.includes(instructionId)) return 'pressing';
  if (markingInstructions.includes(instructionId)) return 'marking';
  if (positioningInstructions.includes(instructionId)) return 'positioning';
  // GK subcategories
  if (gkDistInstructions.includes(instructionId)) return 'gk_distribution';
  if (gkBuildupInstructions.includes(instructionId)) return 'gk_buildup';
  if (gkLateGameInstructions.includes(instructionId)) return 'gk_lategame';
  if (gkStyleInstructions.includes(instructionId)) return 'gk_style';
  if (gkCrossInstructions.includes(instructionId)) return 'gk_crosses';
  if (gkPsychInstructions.includes(instructionId)) return 'gk_psych';
  return 'other';
}


function RoleResponsibilities({ roleDef, accentColor }: { roleDef: RoleDefinition; accentColor: string }) {
  const accentHex = accentColor.replace('bg-', '');

  const renderResponsibilityCard = (
    title: string,
    icon: React.ReactNode,
    items: string[],
    iconBgColor: string,
    iconColor: string,
    bulletColor: string,
    bulletChar: string,
    accentHex: string
  ) => (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="group relative overflow-hidden rounded-xl border border-white/10 bg-white/5 hover:border-primary/30 hover:bg-white/10 transition-all duration-300"
    >
      {/* Accent border top */}
      <div className="absolute top-0 left-0 right-0 h-0.5 bg-gradient-to-r from-transparent via-primary/50 to-transparent" />

      <div className="p-4">
        {/* Header with icon */}
        <div className="flex items-center gap-2.5 mb-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg shrink-0" style={{ backgroundColor: iconBgColor }}>
            <div style={{ color: iconColor }}>{icon}</div>
          </div>
          <p className="text-[10px] uppercase tracking-widest text-white/50 font-semibold">{title}</p>
        </div>

        <ul className="space-y-2">
          {items.map((t, i) => (
            <li key={i} className="relative pl-5 text-sm text-white/70 leading-snug group-hover:text-white/90 transition-colors">
              <span className="absolute left-0 top-0.5 flex-shrink-0 font-medium" style={{ color: bulletColor }}>
                {bulletChar}
              </span>
              <span className="block">{t}</span>
            </li>
          ))}
        </ul>

        {/* Hover glow effect */}
        <div className="absolute inset-0 bg-gradient-to-br from-primary/5 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none rounded-xl" />
      </div>
    </motion.div>
  );

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-4"
    >
      <div className="flex items-center gap-2">
        <div className="w-1.5 h-5 rounded-full bg-primary-500" />
        <p className="text-[10px] uppercase tracking-widest text-white/40 font-semibold">Role Responsibilities</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {renderResponsibilityCard(
          'Movement Tendencies',
          <Target className="h-4 w-4" />,
          roleDef.movementTendencies,
          'rgba(99,102,241,0.15)',
          'rgb(99,102,241)',
          'rgb(99,102,241)',
          '▸',
          accentHex
        )}
        {renderResponsibilityCard(
          'Attacking Responsibilities',
          <TrendingUp className="h-4 w-4" />,
          roleDef.attackingResponsibilities,
          'rgba(16,185,129,0.15)',
          'rgb(16,185,129)',
          'rgb(16,185,129)',
          '▸',
          accentHex
        )}
        {renderResponsibilityCard(
          'Defensive Responsibilities',
          <Shield className="h-4 w-4" />,
          roleDef.defensiveResponsibilities,
          'rgba(56,189,248,0.15)',
          'rgb(56,189,248)',
          'rgb(56,189,248)',
          '▸',
          accentHex
        )}
      </div>
    </motion.div>
  );
}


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

  const isGK = slot.position === 'GK';

  // Use GK-specific instruction lists for goalkeepers, otherwise filter universal lists
  const ipInstructions = isGK
    ? GK_INSTRUCTIONS_IP
    : PLAYER_INSTRUCTIONS_IP.filter((i) => !i.positions || i.positions.includes(slot.position));
  const oopInstructions = isGK
    ? GK_INSTRUCTIONS_OOP
    : PLAYER_INSTRUCTIONS_OOP.filter((i) => !i.positions || i.positions.includes(slot.position));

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

  const categoryOrder = ['width', 'movement', 'risk', 'shooting', 'crossing', 'dribbling', 'pressing', 'marking', 'positioning', 'gk_distribution', 'gk_buildup', 'gk_lategame', 'gk_style', 'gk_crosses', 'gk_psych'];

  const toggleInstruction = (instr: any, instrPhase: 'ip' | 'oop') => {
    const data = getInstructionsForPhase(instrPhase);
    const { activeInstructions, isDefaultInstruction } = data;

    // Don't allow toggling off default instructions
    if (isDefaultInstruction(instr.id) && activeInstructions.has(instr.id)) {
      return;
    }

    // If trying to enable an instruction that conflicts with a role DEFAULT instruction, block it
    if (!activeInstructions.has(instr.id)) {
      const conflicts = getConflictingInstructions(activeInstructions, instr.id);
      const defaultConflicts = conflicts.filter(id => isDefaultInstruction(id));

      if (defaultConflicts.length > 0) {
        // Cannot enable - conflicts with a role default instruction
        return;
      }
    }

    // Call onToggleInstruction directly; the parent atomically removes conflicts and sets state
    onToggleInstruction(slot.id, instr.id, instrPhase);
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
                    {activeTab === 'roles' ? (
                      <span className="text-amber-400 font-medium">Roles</span>
                    ) : (
                      <span className="text-primary-foreground font-medium">Instructions</span>
                    )}
                  </span>
                  <span className="text-white/20">·</span>
                  <span>{instructionData.instructions.length} available</span>
                  {instructionData.defaultInstructions.length > 0 && activeTab === 'instructions' && (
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

            {/* Tab Navigation - ROLES | INSTRUCTIONS only */}
            <div className="flex items-center gap-1 p-1 rounded-lg bg-white/5 border border-white/10">
              {(['roles', 'instructions'] as const).map(tab => (
                <motion.button
                  key={tab}
                  onClick={() => setActiveTab(tab)}
                  whileTap={{ scale: 0.95 }}
                  className={cn(
                    'px-4 py-2 text-xs font-semibold rounded-md transition-all relative overflow-hidden flex items-center gap-1.5',
                    activeTab === tab
                      ? 'bg-gradient-to-r from-primary/30 via-primary/10 to-transparent text-primary-foreground shadow-[0_0_0_1px_rgba(99,102,241,0.4)] shadow-lg'
                      : 'text-white/50 hover:text-white hover:bg-white/10'
                  )}
                >
                  <span className="relative z-10">{tab.toUpperCase()}</span>
                  {activeTab === tab && (
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: '100%' }}
                      className="absolute inset-0 bg-gradient-to-r from-primary/20 to-primary/5 rounded-md"
                    />
                  )}
                </motion.button>
              ))}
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
                          player={player}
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
                {/* IP/OOP Sub-tabs - Center aligned with better UI + bar beneath like Team Instructions */}
                <div className="flex justify-center gap-3 mb-6">
                  {([
                    { key: 'ip' as const, label: 'In Possession', icon: <TrendingUp className="h-3.5 w-3.5" />, color: 'from-emerald-500/30 via-emerald-500/10 to-transparent', border: 'border-emerald-500/40', text: 'text-emerald-300', hover: 'hover:text-emerald-400', shadow: 'shadow-emerald-500/20', barColor: 'rgb(16,185,129)' },
                    { key: 'oop' as const, label: 'Out of Possession', icon: <Shield className="h-3.5 w-3.5" />, color: 'from-sky-500/30 via-sky-500/10 to-transparent', border: 'border-sky-500/40', text: 'text-sky-300', hover: 'hover:text-sky-400', shadow: 'shadow-sky-500/20', barColor: 'rgb(56,189,248)' },
                  ]).map(tab => (
                    <motion.button
                      key={tab.key}
                      onClick={() => setInstructionSubTab(tab.key)}
                      whileTap={{ scale: 0.95 }}
                      className={cn(
                        'flex flex-col items-center gap-2 px-6 py-3 text-xs font-semibold rounded-xl transition-all relative overflow-hidden border',
                        instructionSubTab === tab.key
                          ? `bg-gradient-to-r ${tab.color} ${tab.text} ${tab.border} shadow-lg ${tab.shadow}`
                          : `text-white/50 ${tab.hover} hover:bg-white/10 border-white/10`
                      )}
                    >
                      <span className="relative z-10 flex items-center gap-2">{tab.icon}{tab.label}</span>
                      {/* Active indicator bar beneath like Team Instructions modal */}
                      <motion.div
                        initial={{ width: 0, opacity: 0 }}
                        animate={{ width: instructionSubTab === tab.key ? '24px' : 0, opacity: instructionSubTab === tab.key ? 1 : 0 }}
                        transition={{ duration: 0.2, ease: 'easeOut' }}
                        className="h-1 rounded-full mt-1"
                        style={{ backgroundColor: tab.barColor }}
                      />
                    </motion.button>
                  ))}
                </div>

                {/* Role Default Instructions Badges (without the text) */}
                {instructionData.defaultInstructions.length > 0 && (
                  <motion.div
                    initial={{ opacity: 0, y: -10, height: 0 }}
                    animate={{ opacity: 1, y: 0, height: 'auto' }}
                    className="mb-4 flex flex-wrap gap-1.5 justify-center"
                  >
                    {instructionData.defaultInstructions.map(instrId => {
                      const instr = [...PLAYER_INSTRUCTIONS_IP, ...PLAYER_INSTRUCTIONS_OOP, ...GK_INSTRUCTIONS_IP, ...GK_INSTRUCTIONS_OOP].find(i => i.id === instrId);
                      return instr ? (
                        <Badge
                          key={instrId}
                          variant="outline"
                          className="h-5 text-[10px] border-emerald-500/40 bg-emerald-500/10 text-emerald-300 font-medium"
                        >
                          <Shield className="h-3 w-3 mr-1" />
                          {instr.label}
                        </Badge>
                      ) : null;
                    })}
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