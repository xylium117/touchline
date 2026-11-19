'use client';

import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  User,
  UserMinus,
  UserPlus,
  ChevronRight,
  Info,
  Star,
} from 'lucide-react';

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
} from '@/lib/tactics';
import { Player } from '@/store';

// ─── Types ───────────────────────────────────────────────────

interface PlayerConfigPanelProps {
  slot: FormationSlot | null;                 // from tactics.ts — the selected slot
  assignment: PlayerAssignment | null;        // from tactics.ts
  player: Player | null;                      // from store — the actual player object (may be null if slot empty)
  allPlayers: Player[];                       // for replacement selection
  phase: 'ip' | 'oop';                       // which phase is being edited
  onRoleChange: (slotId: string, roleId: string) => void;
  onDutyChange: (slotId: string, duty: Duty) => void;
  onToggleInstruction: (slotId: string, instructionId: string, phase: 'ip' | 'oop') => void;
  onAssignPlayer: (slotId: string, playerId: string) => void;
  onRemovePlayer: (slotId: string) => void;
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
  const primary = player.position;
  const all = player.allPositions ?? [];
  if (primary === position || all.includes(position)) return 'Good';
  const posGroup = (p: string) => {
    if (['GK'].includes(p)) return 'GK';
    if (['CB', 'RB', 'LB', 'RWB', 'LWB'].includes(p)) return 'DEF';
    if (['CDM', 'CM', 'CAM', 'RM', 'LM'].includes(p)) return 'MID';
    return 'ATT';
  };
  if (posGroup(primary) === posGroup(position)) return 'Okay';
  return 'Poor';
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

// ─── Sub-components ───────────────────────────────────────────

function AttributeBar({ label, value }: { label: string; value: number }) {
  const pct = Math.round(Math.min(100, Math.max(0, (value / 20) * 100)));
  const color =
    value >= 16 ? 'bg-emerald-500' : value >= 12 ? 'bg-yellow-400' : 'bg-red-500';
  return (
    <div className="flex items-center gap-2 text-xs">
      <span className="w-20 shrink-0 text-white/60">{label}</span>
      <div className="flex-1 h-1.5 rounded-full bg-white/10 overflow-hidden">
        <div className={cn('h-full rounded-full', color)} style={{ width: `${pct}%` }} />
      </div>
      <span className="w-6 text-right font-mono text-white/70">{value}</span>
    </div>
  );
}

function MiniBar({
  label,
  value,
  max = 100,
  colorClass,
}: {
  label: string;
  value: number;
  max?: number;
  colorClass: string;
}) {
  const pct = Math.round((value / max) * 100);
  return (
    <div className="flex items-center gap-2 text-xs">
      <span className="w-16 shrink-0 text-white/50">{label}</span>
      <div className="flex-1 h-1.5 rounded-full bg-white/10 overflow-hidden">
        <div className={cn('h-full rounded-full', colorClass)} style={{ width: `${pct}%` }} />
      </div>
      <span className="w-7 text-right font-mono text-white/60">{value}</span>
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
}: PlayerConfigPanelProps) {
  const [activeTab, setActiveTab] = useState<'role' | 'instructions' | 'player'>('role');
  const [showReplace, setShowReplace] = useState(false);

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

  const ipInstructions = PLAYER_INSTRUCTIONS_IP.filter(
    (i) => !i.positions || i.positions.includes(slot.position)
  );
  const oopInstructions = PLAYER_INSTRUCTIONS_OOP.filter(
    (i) => !i.positions || i.positions.includes(slot.position)
  );

  // Players eligible for replacement
  const sameGroup = allPlayers.filter(
    (p) =>
      p.id !== player?.id &&
      (p.position === slot.position || (p.allPositions ?? []).includes(slot.position))
  );

  const suitability = player ? getSuitability(player, slot.position) : null;
  const suitabilityColor =
    suitability === 'Good'
      ? 'text-emerald-400'
      : suitability === 'Okay'
      ? 'text-yellow-400'
      : 'text-red-400';

  const attrGroup = getAttrGroup(slot.group);

  return (
    <aside
      className="w-80 flex flex-col h-full bg-[hsl(222,47%,5%)] border-l border-white/10 overflow-hidden"
      style={{ minWidth: 320, maxWidth: 320 }}
    >
      {/* ── Header (always visible) ──────────────────── */}
      <div className="px-4 pt-4 pb-3 border-b border-white/10 space-y-3 shrink-0">
        <div className="flex items-center gap-2">
          <Badge
            variant="outline"
            className="text-[10px] font-bold tracking-widest border-emerald-500/40 text-emerald-400 uppercase"
          >
            {slot.position}
          </Badge>
          <span className="text-white/60 text-xs font-medium">{formatSlotLabel(slot.id)}</span>
        </div>

        {player ? (
          <div className="space-y-2">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm font-semibold text-white leading-tight">
                  {player.shortName ?? player.fullName ?? `${player.firstName} ${player.lastName}`}
                </p>
                <p className="text-xs text-white/50">
                  Age {player.age ?? '—'} &middot; OVR{' '}
                  <span className="text-white font-bold">{player.overall ?? '—'}</span>
                </p>
              </div>
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7 text-white/40 hover:text-red-400 hover:bg-red-900/20"
                onClick={() => onRemovePlayer(slot.id)}
                title="Remove player"
              >
                <UserMinus size={14} />
              </Button>
            </div>

            <MiniBar
              label="Condition"
              value={player.condition}
              max={100}
              colorClass={getConditionColor(player.condition)}
            />
            <MiniBar
              label="Morale"
              value={player.morale}
              max={100}
              colorClass={getMoraleColor(player.morale)}
            />
          </div>
        ) : (
          <div className="flex items-center justify-between py-1">
            <span className="text-white/40 text-sm italic">Empty Slot</span>
            <Button
              variant="outline"
              size="sm"
              className="h-7 text-xs border-emerald-500/40 text-emerald-400 hover:bg-emerald-500/10"
              onClick={() => {
                setActiveTab('player');
                setShowReplace(true);
              }}
            >
              <UserPlus size={12} className="mr-1" />
              Assign
            </Button>
          </div>
        )}
      </div>

      {/* ── Tabs Navigation ─────────────────────────── */}
      <div className="flex border-b border-white/10 px-4 pt-2 shrink-0 bg-white/[0.02]">
        {(['role', 'instructions', 'player'] as const).map((tab) => {
          const isActive = activeTab === tab;
          return (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={cn(
                'flex-1 pb-2 text-xs font-medium capitalize border-b-2 transition-colors relative',
                isActive
                  ? 'border-emerald-500 text-emerald-400'
                  : 'border-transparent text-white/40 hover:text-white/70'
              )}
            >
              {tab}
            </button>
          );
        })}
      </div>

      {/* ── Tabs Content with AnimatePresence ─────────── */}
      <div className="flex-1 overflow-hidden relative">
        <AnimatePresence mode="wait">
          {activeTab === 'role' && (
            <motion.div
              key="role"
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 10 }}
              transition={{ duration: 0.15 }}
              className="h-full"
            >
              <ScrollArea className="h-full px-4 py-3">
                {/* Role selector */}
                <p className="text-[10px] uppercase tracking-widest text-white/40 mb-2 font-semibold">
                  Select Role
                </p>
                <div className="grid grid-cols-1 gap-1.5 mb-4">
                  {validRoles.map((rid) => {
                    const rd = getRoleDef(rid);
                    if (!rd) return null;
                    const isActive = rid === roleId;
                    return (
                      <button
                        key={rid}
                        onClick={() => onRoleChange(slot.id, rid)}
                        className={cn(
                          'text-left px-3 py-2 rounded-md border transition-all duration-150',
                          isActive
                            ? 'border-emerald-500/80 bg-emerald-500/15 text-emerald-400 shadow-sm'
                            : 'border-white/10 bg-white/5 text-white/70 hover:border-white/20 hover:bg-white/10'
                        )}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-xs font-semibold">{rd.name}</span>
                          {isActive && <ChevronRight size={13} className="text-emerald-400" />}
                        </div>
                        <p className="text-[10px] text-white/50 leading-snug line-clamp-2 mb-1.5">
                          {rd.description}
                        </p>
                        <div className="flex flex-wrap gap-1">
                          {rd.keyAttributes.slice(0, 4).map((attr) => (
                            <span
                              key={attr}
                              className={cn(
                                'text-[9px] px-1.5 py-0.5 rounded-sm font-medium border',
                                isActive
                                  ? 'border-emerald-500/40 text-emerald-300 bg-emerald-500/10'
                                  : 'border-white/10 text-white/40 bg-white/5'
                              )}
                            >
                              {attr}
                            </span>
                          ))}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Duty selector */}
                <Separator className="bg-white/10 mb-3" />
                <p className="text-[10px] uppercase tracking-widest text-white/40 mb-2 font-semibold">
                  Duty
                </p>
                <div className="flex gap-1.5 mb-4">
                  {(['defend', 'support', 'attack'] as Duty[]).map((d) => {
                    const isValid = validDuties.includes(d);
                    const isActive = d === duty;
                    return (
                      <button
                        key={d}
                        disabled={!isValid}
                        onClick={() => isValid && onDutyChange(slot.id, d)}
                        className={cn(
                          'flex-1 py-1.5 text-[11px] font-semibold capitalize rounded-md border transition-all duration-150',
                          isActive && isValid
                            ? 'border-emerald-500 bg-emerald-500/20 text-emerald-400'
                            : isValid
                            ? 'border-white/10 bg-white/5 text-white/70 hover:border-white/20 hover:bg-white/10'
                            : 'border-white/5 bg-white/2 text-white/20 cursor-not-allowed'
                        )}
                      >
                        {d}
                      </button>
                    );
                  })}
                </div>

                {/* Role description */}
                {roleDef && (
                  <>
                    <Separator className="bg-white/10 mb-3" />
                    <p className="text-[10px] uppercase tracking-widest text-white/40 mb-2 font-semibold">
                      Role Responsibilities
                    </p>
                    <div className="space-y-3 pb-4">
                      <div>
                        <p className="text-[10px] font-semibold text-white/60 mb-1">
                          Movement Tendencies
                        </p>
                        <ul className="space-y-0.5">
                          {roleDef.movementTendencies.map((t, i) => (
                            <li key={i} className="text-[11px] text-white/60 flex gap-1.5">
                              <span className="text-emerald-400/80 mt-0.5">•</span> {t}
                            </li>
                          ))}
                        </ul>
                      </div>
                      <div>
                        <p className="text-[10px] font-semibold text-emerald-400/80 mb-1">
                          Attacking Responsibilities
                        </p>
                        <ul className="space-y-0.5">
                          {roleDef.attackingResponsibilities.map((t, i) => (
                            <li key={i} className="text-[11px] text-white/60 flex gap-1.5">
                              <span className="text-emerald-400/60 mt-0.5">↑</span> {t}
                            </li>
                          ))}
                        </ul>
                      </div>
                      <div>
                        <p className="text-[10px] font-semibold text-sky-400/80 mb-1">
                          Defensive Responsibilities
                        </p>
                        <ul className="space-y-0.5">
                          {roleDef.defensiveResponsibilities.map((t, i) => (
                            <li key={i} className="text-[11px] text-white/60 flex gap-1.5">
                              <span className="text-sky-400/60 mt-0.5">↓</span> {t}
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </>
                )}
              </ScrollArea>
            </motion.div>
          )}

          {activeTab === 'instructions' && (
            <motion.div
              key="instructions"
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 10 }}
              transition={{ duration: 0.15 }}
              className="h-full"
            >
              <ScrollArea className="h-full px-4 py-3">
                <div className="space-y-4 pb-4">
                  {/* In Possession */}
                  <div>
                    <div className="flex items-center gap-2 mb-2">
                      <p className="text-[10px] uppercase tracking-widest text-white/40 font-semibold">
                        In Possession
                      </p>
                      {phase === 'ip' && (
                        <Badge className="text-[9px] px-1.5 py-0 bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                          current phase
                        </Badge>
                      )}
                    </div>
                    <div className="space-y-1">
                      {ipInstructions.map((instr) => {
                        const isOn = activeIPInstructions.has(instr.id);
                        return (
                          <Tip key={instr.id} tip={instr.tooltip}>
                            <button
                              onClick={() => onToggleInstruction(slot.id, instr.id, 'ip')}
                              className={cn(
                                'w-full flex items-center justify-between px-3 py-2 rounded-md border text-xs transition-all duration-150',
                                isOn
                                  ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-400'
                                  : 'border-white/10 bg-white/5 text-white/60 hover:border-white/20 hover:text-white/80'
                              )}
                            >
                              <div className="flex items-center gap-2">
                                <div
                                  className={cn(
                                    'w-2 h-2 rounded-full border transition-all',
                                    isOn
                                      ? 'bg-emerald-400 border-emerald-400'
                                      : 'bg-transparent border-white/30'
                                  )}
                                />
                                {instr.label}
                              </div>
                              <Info size={11} className="text-white/25 shrink-0" />
                            </button>
                          </Tip>
                        );
                      })}
                    </div>
                  </div>

                  <Separator className="bg-white/10" />

                  {/* Out of Possession */}
                  <div>
                    <div className="flex items-center gap-2 mb-2">
                      <p className="text-[10px] uppercase tracking-widest text-white/40 font-semibold">
                        Out of Possession
                      </p>
                      {phase === 'oop' && (
                        <Badge className="text-[9px] px-1.5 py-0 bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                          current phase
                        </Badge>
                      )}
                    </div>
                    <div className="space-y-1">
                      {oopInstructions.map((instr) => {
                        const isOn = activeOOPInstructions.has(instr.id);
                        return (
                          <Tip key={instr.id} tip={instr.tooltip}>
                            <button
                              onClick={() => onToggleInstruction(slot.id, instr.id, 'oop')}
                              className={cn(
                                'w-full flex items-center justify-between px-3 py-2 rounded-md border text-xs transition-all duration-150',
                                isOn
                                  ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-400'
                                  : 'border-white/10 bg-white/5 text-white/60 hover:border-white/20 hover:text-white/80'
                              )}
                            >
                              <div className="flex items-center gap-2">
                                <div
                                  className={cn(
                                    'w-2 h-2 rounded-full border transition-all',
                                    isOn
                                      ? 'bg-emerald-400 border-emerald-400'
                                      : 'bg-transparent border-white/30'
                                  )}
                                />
                                {instr.label}
                              </div>
                              <Info size={11} className="text-white/25 shrink-0" />
                            </button>
                          </Tip>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </ScrollArea>
            </motion.div>
          )}

          {activeTab === 'player' && (
            <motion.div
              key="player"
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 10 }}
              transition={{ duration: 0.15 }}
              className="h-full"
            >
              <ScrollArea className="h-full px-4 py-3">
                {player ? (
                  <div className="space-y-4 pb-4">
                    {/* Key Attributes */}
                    <div>
                      <p className="text-[10px] uppercase tracking-widest text-white/40 mb-2 font-semibold">
                        Key Attributes ({slot.group})
                      </p>
                      <div className="space-y-2">
                        {attrGroup.map(({ label, key }) => {
                          const val = player.attributes[key] ?? 0;
                          return <AttributeBar key={label} label={label} value={val} />;
                        })}
                      </div>
                    </div>

                    {/* Face stats overview */}
                    {player.faceStats && (
                      <>
                        <Separator className="bg-white/10" />
                        <div>
                          <p className="text-[10px] uppercase tracking-widest text-white/40 mb-2 font-semibold">
                            Overview
                          </p>
                          <div className="grid grid-cols-3 gap-2">
                            {Object.entries(player.faceStats).map(([k, v]) => (
                              <div
                                key={k}
                                className="flex flex-col items-center bg-white/5 rounded-md py-1.5 border border-white/10"
                              >
                                <span className="text-xs font-bold text-white">{String(v)}</span>
                                <span className="text-[9px] text-white/40 capitalize">{k}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      </>
                    )}

                    {/* Preferred positions & Suitability */}
                    <Separator className="bg-white/10" />
                    <div>
                      <p className="text-[10px] uppercase tracking-widest text-white/40 mb-2 font-semibold">
                        Positions & Suitability
                      </p>
                      <div className="flex flex-wrap gap-1.5 mb-2">
                        {[player.position, ...(player.allPositions ?? [])].map((pos) => (
                          <Badge
                            key={pos}
                            variant="outline"
                            className={cn(
                              'text-[10px] font-bold border',
                              pos === player.position
                                ? 'border-emerald-500/50 text-emerald-400'
                                : 'border-white/15 text-white/50'
                            )}
                          >
                            {pos}
                          </Badge>
                        ))}
                      </div>
                      <div className="flex items-center gap-2 mt-2">
                        <span className="text-[11px] text-white/50">Suitability for</span>
                        <Badge
                          variant="outline"
                          className="text-[10px] border-emerald-500/40 text-emerald-400 font-bold"
                        >
                          {slot.position}
                        </Badge>
                        <span className={cn('text-[11px] font-bold', suitabilityColor)}>
                          {suitability}
                        </span>
                      </div>
                    </div>

                    {/* Player Playstyles */}
                    {((player.playstylesPlus?.length ?? 0) > 0 ||
                      (player.playstylesBase?.length ?? 0) > 0) && (
                      <>
                        <Separator className="bg-white/10" />
                        <div>
                          <p className="text-[10px] uppercase tracking-widest text-white/40 mb-2 font-semibold">
                            PlayStyles
                          </p>
                          <div className="flex flex-wrap gap-1">
                            {(player.playstylesPlus ?? []).map((s: string) => (
                              <Badge
                                key={s}
                                className="text-[9px] bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 font-semibold"
                              >
                                <Star size={8} className="mr-0.5" />
                                {s}
                              </Badge>
                            ))}
                            {(player.playstylesBase ?? []).map((s: string) => (
                              <Badge
                                key={s}
                                variant="outline"
                                className="text-[9px] border-white/15 text-white/50"
                              >
                                {s}
                              </Badge>
                            ))}
                          </div>
                        </div>
                      </>
                    )}

                    <Separator className="bg-white/10" />

                    {/* Replace player */}
                    <div>
                      <Button
                        variant="outline"
                        size="sm"
                        className="w-full text-xs border-white/15 text-white/70 hover:border-white/30 hover:text-white"
                        onClick={() => setShowReplace(!showReplace)}
                      >
                        <UserPlus size={12} className="mr-1.5" />
                        {showReplace ? 'Cancel Replacement' : 'Replace Player'}
                      </Button>

                      {showReplace && (
                        <div className="mt-2 space-y-1">
                          {sameGroup.length === 0 ? (
                            <p className="text-[11px] text-white/30 text-center py-2">
                              No suitable replacement players available
                            </p>
                          ) : (
                            sameGroup.slice(0, 8).map((p) => (
                              <button
                                key={p.id}
                                onClick={() => {
                                  onAssignPlayer(slot.id, p.id);
                                  setShowReplace(false);
                                }}
                                className="w-full flex items-center justify-between px-3 py-2 rounded-md border border-white/10 bg-white/5 hover:border-white/20 hover:bg-white/10 transition-all"
                              >
                                <div className="text-left">
                                  <p className="text-xs font-medium text-white/90">
                                    {p.shortName ?? `${p.firstName} ${p.lastName}`}
                                  </p>
                                  <p className="text-[10px] text-white/40">
                                    {p.position} · Age {p.age ?? '—'}
                                  </p>
                                </div>
                                <span className="text-sm font-bold text-white/70">
                                  {p.overall ?? '—'}
                                </span>
                              </button>
                            ))
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center py-8 gap-3">
                    <User size={32} strokeWidth={1} className="text-white/20" />
                    <p className="text-[11px] text-white/40">No player assigned to this slot</p>
                    <Button
                      variant="outline"
                      size="sm"
                      className="text-xs border-emerald-500/40 text-emerald-400 hover:bg-emerald-500/10"
                      onClick={() => setShowReplace(!showReplace)}
                    >
                      <UserPlus size={12} className="mr-1.5" />
                      {showReplace ? 'Cancel' : 'Assign Player'}
                    </Button>
                    {showReplace && (
                      <div className="w-full mt-2 space-y-1">
                        {allPlayers.slice(0, 8).map((p) => (
                          <button
                            key={p.id}
                            onClick={() => {
                              onAssignPlayer(slot.id, p.id);
                              setShowReplace(false);
                            }}
                            className="w-full flex items-center justify-between px-3 py-2 rounded-md border border-white/10 bg-white/5 hover:border-white/20 hover:bg-white/10 transition-all"
                          >
                            <div className="text-left">
                              <p className="text-xs font-medium text-white/90">
                                {p.shortName ?? `${p.firstName} ${p.lastName}`}
                              </p>
                              <p className="text-[10px] text-white/40">
                                {p.position} · Age {p.age ?? '—'}
                              </p>
                            </div>
                            <span className="text-sm font-bold text-white/70">
                              {p.overall ?? '—'}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </ScrollArea>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </aside>
  );
}
