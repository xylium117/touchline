'use client';

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { FormationDefinition, PlayerAssignment, POSITION_COLORS, PositionGroup, getRoleDef } from '@/lib/tactics';
import { cn } from '@/lib/utils';

export type VisualizationMode = 'formation' | 'passing_lanes' | 'pressing_zones' | 'coverage' | 'movement';

export interface Player {
  id: string;
  firstName: string;
  lastName: string;
  shortName?: string;
  position: string;
  allPositions?: string[];
  overall?: number;
  attributes?: Record<string, number>;
  condition?: number;
  morale?: number;
  shirtNumber?: number;
}

export interface TacticalPitchProps {
  phase: 'ip' | 'oop';
  formation: FormationDefinition;
  assignments: PlayerAssignment[];
  players: Player[];
  selectedSlotId: string | null;
  onSelectSlot: (slotId: string) => void;
  onMovePlayer: (fromSlotId: string, toSlotId: string) => void;
  onDropPlayerToSlot: (playerId: string, slotId: string) => void;
  visualMode: VisualizationMode;
  showOverlays?: string[];
  clubColors?: { primary: string; secondary: string };
}

const VB_W = 680;
const VB_H = 1050;
const R = 28;

const toSvg = (xPct: number, yPct: number) => ({ x: (xPct / 100) * VB_W, y: (yPct / 100) * VB_H });

function groupFromPosition(pos: string): PositionGroup {
  if (pos === 'GK') return 'GK';
  if (['CB', 'RB', 'LB', 'RWB', 'LWB'].includes(pos)) return 'DEF';
  if (['CDM', 'CM', 'CAM', 'RM', 'LM'].includes(pos)) return 'MID';
  return 'ATT';
}

function PitchBackground() {
  const stripeH = VB_H / 10;
  const lp = { stroke: 'rgba(255,255,255,0.35)', strokeWidth: 1.5, fill: 'none' };
  const hW = VB_W / 2;

  return (
    <g>
      {Array.from({ length: 10 }, (_, i) => (
        <rect key={i} x={40} y={i * stripeH} width={VB_W - 80} height={stripeH} fill={i % 2 === 0 ? '#1a5c2e' : '#1e6b33'} />
      ))}
      <rect x={40} y={30} width={VB_W - 80} height={VB_H - 60} {...lp} />
      <line x1={40} y1={VB_H / 2} x2={VB_W - 40} y2={VB_H / 2} {...lp} />
      <circle cx={hW} cy={VB_H / 2} r={91} {...lp} />
      <circle cx={hW} cy={VB_H / 2} r={4} fill="rgba(255,255,255,0.35)" />
      {/* Top goal & penalty area */}
      <rect x={165} y={30} width={350} height={130} {...lp} />
      <rect x={255} y={30} width={170} height={50} {...lp} />
      <circle cx={hW} cy={130} r={4} fill="rgba(255,255,255,0.35)" />
      <path d={`M ${hW - 60} 160 A 70 70 0 0 0 ${hW + 60} 160`} {...lp} />
      <rect x={272} y={16} width={136} height={14} fill="rgba(255,255,255,0.12)" stroke="rgba(255,255,255,0.6)" strokeWidth={1.5} />
      {/* Bottom goal & penalty area */}
      <rect x={165} y={VB_H - 160} width={350} height={130} {...lp} />
      <rect x={255} y={VB_H - 80} width={170} height={50} {...lp} />
      <circle cx={hW} cy={VB_H - 130} r={4} fill="rgba(255,255,255,0.35)" />
      <path d={`M ${hW - 60} ${VB_H - 160} A 70 70 0 1 ${hW + 60} ${VB_H - 160}`} {...lp} />
      <rect x={272} y={VB_H - 30} width={136} height={14} fill="rgba(255,255,255,0.12)" stroke="rgba(255,255,255,0.6)" strokeWidth={1.5} />
      {/* Corner arcs */}
      <path d="M 40 50 A 20 20 0 0 0 60 30 M 620 30 A 20 20 0 0 0 640 50 M 40 1000 A 20 20 0 0 0 60 1020 M 620 1020 A 20 20 0 0 0 640 1000" {...lp} />
    </g>
  );
}

function PitchOverlays({
  slots,
  visualMode,
  showOverlays = [],
}: {
  slots: Array<{ x: number; y: number; group: PositionGroup; position: string }>;
  visualMode: VisualizationMode;
  showOverlays?: string[];
}) {
  const showLanes = visualMode === 'passing_lanes' || showOverlays.includes('passing') || showOverlays.includes('passing_lanes');
  const showZones = visualMode === 'pressing_zones' || showOverlays.includes('zones') || showOverlays.includes('pressing_zones');
  const showCoverage = visualMode === 'coverage' || showOverlays.includes('coverage');
  const showMovement = visualMode === 'movement' || showOverlays.includes('arrows') || showOverlays.includes('movement');

  return (
    <g>
      {showLanes && slots.map((a, i) =>
        slots.slice(i + 1).map((b, j) => {
          const dist = Math.hypot(a.x - b.x, a.y - b.y);
          return dist < VB_H * 0.3 ? (
            <line key={`lane-${i}-${j}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="rgba(255,255,255,0.2)" strokeWidth={1.5} strokeDasharray="6 4" />
          ) : null;
        })
      )}
      {showZones && slots.filter(s => s.group === 'DEF' || s.group === 'MID').map((s, i) => (
        <circle
          key={`zone-${i}`}
          cx={s.x} cy={s.y} r={72}
          fill={s.group === 'DEF' ? 'rgba(74,144,226,0.1)' : 'rgba(74,222,128,0.1)'}
          stroke={s.group === 'DEF' ? 'rgba(74,144,226,0.3)' : 'rgba(74,222,128,0.3)'}
          strokeWidth={1}
        />
      ))}
      {showCoverage && slots.map((s, i) => (
        <rect key={`cov-${i}`} x={s.x - 60} y={s.y - 40} width={120} height={80} rx={8} fill="rgba(255,255,255,0.05)" stroke="rgba(255,255,255,0.16)" strokeWidth={1} />
      ))}
      {showMovement && slots.filter(s => s.group !== 'GK').map((s, i) => {
        const isAtt = s.group === 'ATT';
        const isDef = s.group === 'DEF';
        const dy = isAtt ? -55 : isDef ? 42 : -32;
        const dx = i % 2 === 0 ? 16 : -16;
        const x1 = s.x;
        const y1 = s.y + (isAtt ? R : -R);
        const x2 = s.x + dx;
        const y2 = s.y + dy;
        const mx = (x1 + x2) / 2 + (isDef ? -18 : 18);
        const my = (y1 + y2) / 2;
        return (
          <path key={`mov-${i}`} d={`M ${x1} ${y1} Q ${mx} ${my} ${x2} ${y2}`} fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth={2} markerEnd="url(#arrowhead)" />
        );
      })}
    </g>
  );
}

function PlayerMarker({
  slot,
  assignment,
  player,
  selected,
  onSelect,
  onDragStart,
  onDrop,
  x,
  y,
}: {
  slot: FormationDefinition['slots'][0];
  assignment?: PlayerAssignment;
  player?: Player;
  selected: boolean;
  onSelect: () => void;
  onDragStart: () => void;
  onDrop: (draggedSlotId: string | null, draggedPlayerId: string | null) => void;
  x: number;
  y: number;
}) {
  const [dragOver, setDragOver] = useState(false);
  const group = groupFromPosition(slot.position);
  const colors = POSITION_COLORS[group];
  const hasPlayer = Boolean(player);
  const isOop = hasPlayer && player!.position !== slot.position && !player!.allPositions?.includes(slot.position);

  const roleName = assignment?.roleId ? getRoleDef(assignment.roleId)?.name : null;
  const roleDisplay = roleName ? roleName.slice(0, 14) : slot.label;
  const displayName = player?.shortName || (player ? `${player.firstName[0]}. ${player.lastName}` : '');
  const shirtNum = player?.shirtNumber ?? null;

  return (
    <motion.g
      layoutId={`slot-${slot.id}`}
      animate={{ x, y, scale: selected ? 1.08 : 1 }}
      transition={{ type: 'spring', stiffness: 320, damping: 28 }}
      className="cursor-pointer select-none"
      onClick={onSelect}
    >
      <g
        {...({
          draggable: true,
          onDragStart: (e: React.DragEvent) => {
            e.dataTransfer.setData('slotId', slot.id);
            e.dataTransfer.setData('text/plain', slot.id);
            e.dataTransfer.effectAllowed = 'move';
            onDragStart();
          },
          onDragOver: (e: React.DragEvent) => {
            e.preventDefault();
            setDragOver(true);
          },
          onDragLeave: () => setDragOver(false),
          onDrop: (e: React.DragEvent) => {
            e.preventDefault();
            setDragOver(false);
            const sId = e.dataTransfer.getData('slotId');
            const pId = e.dataTransfer.getData('playerId') || (!sId ? e.dataTransfer.getData('text/plain') : null);
            onDrop(sId || null, pId || null);
          },
        } as any)}
      >
      {/* Selected glow ring */}
      {selected && (
        <circle cx={0} cy={0} r={R + 7} fill="none" stroke={colors.border} strokeWidth={2.5} opacity={0.85} style={{ filter: `drop-shadow(0 0 8px ${colors.border})` }} />
      )}

      {/* Drag-over indicator */}
      {dragOver && (
        <circle cx={0} cy={0} r={R + 10} fill={`${colors.bg}40`} stroke="#fff" strokeWidth={2} strokeDasharray="4 3" />
      )}

      {/* Main player circle */}
      <circle
        cx={0} cy={0} r={R}
        fill={hasPlayer ? colors.bg : 'rgba(15,23,42,0.7)'}
        stroke={isOop ? '#f97316' : hasPlayer ? colors.border : 'rgba(255,255,255,0.35)'}
        strokeWidth={selected ? 2.5 : isOop ? 2.5 : 1.5}
        strokeDasharray={hasPlayer ? undefined : '5 3'}
        opacity={hasPlayer ? 1 : 0.65}
        style={selected ? { filter: `drop-shadow(0 0 6px ${colors.border}80)` } : undefined}
      />

      {/* Out of position subtle warning halo */}
      {isOop && <circle cx={0} cy={0} r={R + 3} fill="none" stroke="#f97316" strokeWidth={1.5} strokeDasharray="3 2" />}

      {/* Shirt number or position code */}
      <text
        x={0} y={5} textAnchor="middle"
        fontSize={shirtNum !== null ? 15 : 12} fontWeight="700"
        fill={hasPlayer ? colors.text : 'rgba(255,255,255,0.6)'}
        style={{ fontFamily: 'var(--font-display, sans-serif)' }}
      >
        {shirtNum !== null ? shirtNum : slot.position}
      </text>

      {/* Role / position indicator above circle */}
      <text x={0} y={-R - 6} textAnchor="middle" fontSize={9} fontWeight="600" fill={isOop ? '#fb923c' : 'rgba(255,255,255,0.7)'}>
        {roleDisplay}
      </text>

      {/* Player name below circle */}
      {displayName && (
        <text
          x={0} y={R + 14} textAnchor="middle" fontSize={10} fontWeight="600"
          fill="rgba(255,255,255,0.92)" style={{ textShadow: '0 1px 3px rgba(0,0,0,0.8)' }}
        >
          {displayName.length > 12 ? `${displayName.slice(0, 11)}…` : displayName}
        </text>
      )}
      </g>
    </motion.g>
  );
}

export default function TacticalPitch({
  formation,
  assignments,
  players,
  selectedSlotId,
  onSelectSlot,
  onMovePlayer,
  onDropPlayerToSlot,
  visualMode,
  showOverlays = [],
}: TacticalPitchProps) {
  const [, setDraggingSlotId] = useState<string | null>(null);

  const assignmentMap = Object.fromEntries(assignments.map(a => [a.slotId, a]));
  const playerMap = Object.fromEntries(players.map(p => [p.id, p]));

  const slotCoords = formation.slots.map(s => {
    const { x, y } = toSvg(s.x, s.y);
    return { ...s, svgX: x, svgY: y };
  });

  const overlaySlots = slotCoords.map(s => ({
    x: s.svgX,
    y: s.svgY,
    group: groupFromPosition(s.position),
    position: s.position,
  }));

  return (
    <div className={cn('relative w-full h-full min-h-[480px] flex items-center justify-center select-none')}>
      <svg viewBox={`0 0 ${VB_W} ${VB_H}`} preserveAspectRatio="xMidYMid meet" className="w-full h-full max-h-[85vh] drop-shadow-2xl">
        <defs>
          <marker id="arrowhead" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
            <path d="M 0 0 L 6 3 L 0 6 Z" fill="rgba(255,255,255,0.5)" />
          </marker>
        </defs>

        <PitchBackground />

        <AnimatePresence>
          <PitchOverlays key={visualMode} visualMode={visualMode} showOverlays={showOverlays} slots={overlaySlots} />
        </AnimatePresence>

        {slotCoords.map(slot => {
          const assignment = assignmentMap[slot.id];
          const player = assignment?.playerId ? playerMap[assignment.playerId] : undefined;
          return (
            <PlayerMarker
              key={slot.id}
              slot={slot}
              assignment={assignment}
              player={player}
              selected={selectedSlotId === slot.id}
              x={slot.svgX}
              y={slot.svgY}
              onSelect={() => onSelectSlot(slot.id)}
              onDragStart={() => setDraggingSlotId(slot.id)}
              onDrop={(draggedSlotId, draggedPlayerId) => {
                if (draggedSlotId && draggedSlotId !== slot.id) {
                  onMovePlayer(draggedSlotId, slot.id);
                } else if (draggedPlayerId) {
                  onDropPlayerToSlot(draggedPlayerId, slot.id);
                }
                setDraggingSlotId(null);
              }}
            />
          );
        })}
      </svg>
    </div>
  );
}
