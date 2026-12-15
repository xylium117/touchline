'use client';

import React from 'react';
import { motion } from 'framer-motion';
import {
  User,
  UserMinus,
  UserPlus,
  Settings,
  Sliders,
  Check,
  Target,
} from 'lucide-react';

import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';

import {
  FormationSlot,
  PlayerAssignment,
  Duty,
  POSITION_ROLES,
  PLAYER_INSTRUCTIONS_IP,
  PLAYER_INSTRUCTIONS_OOP,
  getRoleDef,
  calculateRoleSuitability,
  POSITION_COLORS,
  getPositionGroup,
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

const DUTIES: Array<{ id: Duty; label: string }> = [
  { id: 'defend', label: 'Defend' },
  { id: 'support', label: 'Support' },
  { id: 'attack', label: 'Attack' },
];

export default function PlayerConfigPanel({
  slot,
  assignment,
  player,
  phase,
  onRoleChange,
  onDutyChange,
  onToggleInstruction,
  onRemovePlayer,
  onOpenProfile,
  onOpenAssignModal,
  onOpenRoleInstructionModal,
}: PlayerConfigPanelProps) {
  if (!slot) {
    return (
      <div className="flex flex-col items-center justify-center py-14 text-center space-y-2">
        <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.04]">
          <Target className="h-5 w-5 text-muted-foreground" />
        </div>
        <p className="text-sm font-medium text-foreground">No Pitch Slot Selected</p>
        <p className="text-xs text-muted-foreground max-w-[240px]">
          Click any player node on the tactical pitch to configure their role, duty, and instructions.
        </p>
      </div>
    );
  }

  const posStyle = POSITION_COLORS[getPositionGroup(slot.position)] || { bg: 'bg-slate-500/15', border: 'border-slate-500/30', text: 'text-slate-300' };
  const availableRoleIds = POSITION_ROLES[slot.position] || POSITION_ROLES['CM'] || [];
  const currentRoleId = assignment?.roleId || availableRoleIds[0] || 'cm';
  const currentDuty: Duty = assignment?.duty || 'support';
  const suitability = player ? calculateRoleSuitability(player, currentRoleId, currentDuty) : null;

  const instructionsList = phase === 'oop' ? PLAYER_INSTRUCTIONS_OOP : PLAYER_INSTRUCTIONS_IP;
  const activeInstructions =
    phase === 'oop' ? assignment?.instructionsOOP || [] : assignment?.instructionsIP || [];

  return (
    <motion.div
      key={slot.id}
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-4"
    >
      {/* Slot & Player Header */}
      <div className="rounded-xl border border-white/10 bg-white/[0.04] p-3.5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className={cn(
                'inline-flex h-8 w-11 shrink-0 items-center justify-center rounded-lg text-xs font-bold uppercase border',
                posStyle.bg,
                posStyle.border,
                posStyle.text
              )}
            >
              {slot.position}
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-foreground truncate">
                {player ? player.shortName || `${player.firstName} ${player.lastName}` : 'Unassigned Slot'}
              </p>
              <p className="text-[11px] text-muted-foreground font-num">
                {player ? `${player.overall} OVR · Cond ${Math.round(player.condition ?? 100)}%` : `Slot ${slot.id}`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {player && onOpenProfile && (
              <Button size="icon" variant="ghost" onClick={onOpenProfile} className="h-7 w-7" title="Player Profile">
                <User className="h-3.5 w-3.5" />
              </Button>
            )}
            {onOpenAssignModal && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => onOpenAssignModal(slot.id, slot.position)}
                className="h-7 px-2 text-xs gap-1 border-white/15 bg-white/[0.04]"
              >
                <UserPlus className="h-3 w-3" />
                {player ? 'Swap' : 'Assign'}
              </Button>
            )}
            {player && (
              <Button
                size="icon"
                variant="ghost"
                onClick={() => onRemovePlayer(slot.id)}
                className="h-7 w-7 text-rose-400 hover:text-rose-300 hover:bg-rose-500/10"
                title="Remove from slot"
              >
                <UserMinus className="h-3.5 w-3.5" />
              </Button>
            )}
          </div>
        </div>

        {suitability !== null && (
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-muted-foreground">Role Suitability</span>
              <span className="font-num font-semibold text-foreground">{Math.round(suitability.score)}%</span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full rounded-full transition-all"
                style={{
                  width: `${Math.min(100, Math.max(0, suitability.score))}%`,
                  background: 'var(--club-primary)',
                }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Role & Duty */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Tactical Role
          </span>
          {onOpenRoleInstructionModal && (
            <Button
              size="sm"
              variant="ghost"
              onClick={onOpenRoleInstructionModal}
              className="h-6 px-2 text-[11px] gap-1 text-cyan-400 hover:text-cyan-300"
            >
              <Settings className="h-3 w-3" />
              Role Modal
            </Button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          {availableRoleIds.slice(0, 6).map((roleId) => {
            const role = getRoleDef(roleId);
            const active = roleId === currentRoleId;
            return (
              <button
                key={roleId}
                type="button"
                onClick={() => onRoleChange(slot.id, roleId)}
                className={cn(
                  'rounded-lg border px-2.5 py-2 text-left text-xs transition-all cursor-pointer',
                  active
                    ? 'border-white/25 bg-white/12 text-foreground font-semibold'
                    : 'border-white/10 bg-white/[0.03] text-muted-foreground hover:bg-white/[0.07]'
                )}
              >
                <div className="truncate">{role?.name || roleId}</div>
              </button>
            );
          })}
        </div>

        {/* Duty */}
        <div className="flex items-center gap-1 pt-1">
          {DUTIES.map((d) => {
            const active = currentDuty === d.id;
            return (
              <button
                key={d.id}
                type="button"
                onClick={() => onDutyChange(slot.id, d.id)}
                className={cn(
                  'flex-1 rounded-lg py-1.5 text-[11px] font-medium border transition-all cursor-pointer',
                  active
                    ? 'border-white/25 bg-white/15 text-foreground'
                    : 'border-white/10 bg-white/[0.03] text-muted-foreground hover:bg-white/[0.07]'
                )}
              >
                {d.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Phase Player Instructions */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
            <Sliders className="h-3.5 w-3.5" />
            {phase === 'oop' ? 'Out of Possession' : 'In Possession'} Instructions
          </span>
          <Badge variant="outline" className="text-[10px] font-num border-white/15">
            {activeInstructions.length} active
          </Badge>
        </div>

        <div className="grid grid-cols-2 gap-1.5 max-h-[180px] overflow-y-auto pr-1 custom-scrollbar">
          {instructionsList.map((inst) => {
            const isActive = activeInstructions.includes(inst.id);
            return (
              <button
                key={inst.id}
                type="button"
                onClick={() => onToggleInstruction(slot.id, inst.id, phase)}
                className={cn(
                  'flex items-center justify-between gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] text-left transition-all cursor-pointer',
                  isActive
                    ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300 font-medium'
                    : 'border-white/10 bg-white/[0.03] text-muted-foreground hover:bg-white/[0.07]'
                )}
              >
                <span className="truncate">{inst.label}</span>
                {isActive && <Check className="h-3 w-3 shrink-0 text-emerald-400" />}
              </button>
            );
          })}
        </div>
      </div>
    </motion.div>
  );
}
