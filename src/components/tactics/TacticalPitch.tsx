'use client';

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { FormationDefinition, PlayerAssignment, POSITION_COLORS, PositionGroup, getRoleDef } from '@/lib/tactics';
import { cn } from '@/lib/utils';

export type VisualizationMode = 'formation' | 'passing_lanes' | 'pressing_zones' | 'coverage' | 'movement' | 'transition';
export type SwapModeState = 'idle' | 'selecting_first' | 'selecting_second';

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
  phase: 'ip' | 'oop' | 'transition';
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
  // For transition view
  ipFormation?: FormationDefinition;
  ipAssignments?: PlayerAssignment[];
  oopFormation?: FormationDefinition;
  oopAssignments?: PlayerAssignment[];
  transitionProgress?: number; // 0-1 animation progress
  // Swap mode
  swapMode?: SwapModeState;
  swapSelection?: string | null;
  onSwapSelect?: (slotId: string) => void;
  onSwapConfirm?: (firstSlotId: string, secondSlotId: string) => void;
  onSwapCancel?: () => void;
  // Pool players for drag-to-assign
  poolPlayers?: Player[];
  onAssignPoolPlayer?: (playerId: string, slotId: string) => void;
}

const VB_W = 1050;
const VB_H = 680;
const R = 28;

// Pitch margins (from PitchBackground)
const PITCH_LEFT = 30;
const PITCH_RIGHT = VB_W - 30;
const PITCH_TOP = 40;
const PITCH_BOTTOM = VB_H - 40;
const PITCH_WIDTH = PITCH_RIGHT - PITCH_LEFT;    // 990
const PITCH_HEIGHT = PITCH_BOTTOM - PITCH_TOP;   // 600

// Formation coords: x=10-90 (left-right), y=5-95 (opp goal-own goal)
// Landscape: team attacks LEFT (x decreasing)
// portrait y (vertical) → landscape x (horizontal, left=opponent goal)
// portrait x (horizontal) → landscape y (vertical, inverted)
const toSvg = (xPct: number, yPct: number) => ({
  x: PITCH_LEFT + (yPct / 100) * PITCH_WIDTH,
  y: PITCH_TOP + ((100 - xPct) / 100) * PITCH_HEIGHT,
});

function groupFromPosition(pos: string): PositionGroup {
  if (pos === 'GK') return 'GK';
  if (['CB', 'RB', 'LB', 'RWB', 'LWB'].includes(pos)) return 'DEF';
  if (['CDM', 'CM', 'CAM', 'RM', 'LM'].includes(pos)) return 'MID';
  return 'ATT';
}

function PitchBackground() {
  const pitchTop = 40;
  const pitchBottom = VB_H - 40;
  const pitchLeft = 40;
  const pitchRight = VB_W - 40;
  const pitchWidth = pitchRight - pitchLeft; // 970
  const pitchHeight = pitchBottom - pitchTop; // 600
  const stripeW = pitchWidth / 16; // ~60 - vertical bands parallel to goal lines in landscape
  const lp = { stroke: 'rgba(255,255,255,0.35)', strokeWidth: 1.5, fill: 'none' };
  const hW = VB_W / 2;
  const hH = VB_H / 2;

  return (
    <g>
      {/* Grass stripes - VERTICAL bands (parallel to goal lines in landscape), clipped to pitch bounds */}
      {Array.from({ length: 16 }, (_, i) => (
        <rect key={i} x={pitchLeft + i * stripeW} y={pitchTop} width={stripeW} height={pitchHeight} fill={i % 2 === 0 ? '#1a5c2e' : '#1e6b33'} />
      ))}
      {/* Pitch outline */}
      <rect x={pitchLeft} y={pitchTop} width={pitchRight - pitchLeft} height={pitchHeight} {...lp} />
      {/* Halfway line (vertical in landscape) */}
      <line x1={hW} y1={pitchTop} x2={hW} y2={pitchBottom} {...lp} />
      {/* Center circle */}
      <circle cx={hW} cy={hH} r={91} {...lp} />
      <circle cx={hW} cy={hH} r={4} fill="rgba(255,255,255,0.35)" />
      {/* Left goal & penalty area */}
      <rect x={pitchLeft} y={165} width={130} height={350} {...lp} />
      <rect x={pitchLeft} y={255} width={50} height={170} {...lp} />
      <circle cx={170} cy={hH} r={4} fill="rgba(255,255,255,0.35)" />
      <path d={`M 170 ${hH - 60} A 70 70 0 0 0 170 ${hH + 60}`} {...lp} />
      <rect x={26} y={hH - 68} width={14} height={136} fill="rgba(255,255,255,0.12)" stroke="rgba(255,255,255,0.6)" strokeWidth={1.5} />
      {/* Right goal & penalty area */}
      <rect x={pitchRight - 130} y={165} width={130} height={350} {...lp} />
      <rect x={pitchRight - 50} y={255} width={50} height={170} {...lp} />
      <circle cx={VB_W - 170} cy={hH} r={4} fill="rgba(255,255,255,0.35)" />
      <path d={`M ${VB_W - 170} ${hH - 60} A 70 70 0 1 ${VB_W - 170} ${hH + 60}`} {...lp} />
      <rect x={pitchRight - 14} y={hH - 68} width={14} height={136} fill="rgba(255,255,255,0.12)" stroke="rgba(255,255,255,0.6)" strokeWidth={1.5} />
      {/* Corner arcs - all four corners, properly oriented */}
      {/* Top-left: clockwise (sweep=1) from right to down */}
      {/* Bottom-left: clockwise (sweep=1) from up to right */}
      {/* Top-right: counter-clockwise (sweep=0) from left to down */}
      {/* Bottom-right: counter-clockwise (sweep=0) from up to left */}
      <path d={`M ${pitchLeft + 20} ${pitchTop} A 20 20 0 0 1 ${pitchLeft} ${pitchTop + 20}
              M ${pitchLeft} ${pitchBottom - 20} A 20 20 0 0 1 ${pitchLeft + 20} ${pitchBottom}
              M ${pitchRight - 20} ${pitchTop} A 20 20 0 0 0 ${pitchRight} ${pitchTop + 20}
              M ${pitchRight} ${pitchBottom - 20} A 20 20 0 0 0 ${pitchRight - 20} ${pitchBottom}`} {...lp} />
    </g>
  );
}

// ─── Helper: Enhanced Slot with Role/Duty Info ──────────────────
interface EnhancedSlot {
  x: number;
  y: number;
  group: PositionGroup;
  position: string;
  roleId?: string;
  duty?: Duty;
  roleDef?: RoleDefinition;
  isPlaymaker: boolean;
  isAttacker: boolean;
  isDefender: boolean;
  pressingIntensity: number;    // 0-1 scale
  coverageRadius: number;       // in SVG pixels
  runPattern: 'none' | 'overlap' | 'underlap' | 'cut_inside' | 'half_space' | 'late_box' | 'hold_line' | 'drop_deep' | 'sweep' | 'cover';
  passingWeight: number;        // how many connections this player makes
  passingStyle: 'progressive' | 'recycle' | 'direct' | 'wide';
}

// Type imports from tactics
type RoleDefinition = import('@/lib/tactics').RoleDefinition;
type Duty = import('@/lib/tactics').Duty;

// ─── Role-based configuration for overlays ──────────────────────
const ROLE_OVERLAY_CONFIG: Record<string, {
  pressingRadius: number;
  coverageRadius: number;
  pressingIntensity: number;
  runPattern: EnhancedSlot['runPattern'];
  passingWeight: number;
  passingStyle: EnhancedSlot['passingStyle'];
  isPlaymaker: boolean;
}> = {
  // GK
  goalkeeper: { pressingRadius: 0, coverageRadius: 0, pressingIntensity: 0.1, runPattern: 'none', passingWeight: 1, passingStyle: 'recycle', isPlaymaker: false },
  sweeper_keeper: { pressingRadius: 180, coverageRadius: 160, pressingIntensity: 0.6, runPattern: 'sweep', passingWeight: 2, passingStyle: 'direct', isPlaymaker: false },
  bpd: { pressingRadius: 140, coverageRadius: 120, pressingIntensity: 0.3, runPattern: 'none', passingWeight: 3, passingStyle: 'progressive', isPlaymaker: true },
  // CB
  central_defender: { pressingRadius: 100, coverageRadius: 110, pressingIntensity: 0.3, runPattern: 'none', passingWeight: 1, passingStyle: 'recycle', isPlaymaker: false },
  bpd_cb: { pressingRadius: 110, coverageRadius: 120, pressingIntensity: 0.4, runPattern: 'none', passingWeight: 3, passingStyle: 'progressive', isPlaymaker: true },
  stopper: { pressingRadius: 150, coverageRadius: 90, pressingIntensity: 0.7, runPattern: 'none', passingWeight: 1, passingStyle: 'direct', isPlaymaker: false },
  libero: { pressingRadius: 130, coverageRadius: 140, pressingIntensity: 0.5, runPattern: 'cover', passingWeight: 4, passingStyle: 'progressive', isPlaymaker: true },
  cover: { pressingRadius: 80, coverageRadius: 130, pressingIntensity: 0.2, runPattern: 'cover', passingWeight: 1, passingStyle: 'recycle', isPlaymaker: false },
  // FB/WB
  fullback: { pressingRadius: 110, coverageRadius: 130, pressingIntensity: 0.4, runPattern: 'overlap', passingWeight: 2, passingStyle: 'wide', isPlaymaker: false },
  wingback: { pressingRadius: 130, coverageRadius: 150, pressingIntensity: 0.6, runPattern: 'overlap', passingWeight: 3, passingStyle: 'wide', isPlaymaker: false },
  complete_wingback: { pressingRadius: 140, coverageRadius: 160, pressingIntensity: 0.7, runPattern: 'overlap', passingWeight: 4, passingStyle: 'wide', isPlaymaker: false },
  inverted_fullback: { pressingRadius: 120, coverageRadius: 120, pressingIntensity: 0.5, runPattern: 'underlap', passingWeight: 3, passingStyle: 'progressive', isPlaymaker: false },
  inverted_wingback: { pressingRadius: 130, coverageRadius: 130, pressingIntensity: 0.6, runPattern: 'underlap', passingWeight: 3, passingStyle: 'progressive', isPlaymaker: false },
  // CDM
  defensive_mid: { pressingRadius: 140, coverageRadius: 150, pressingIntensity: 0.5, runPattern: 'none', passingWeight: 2, passingStyle: 'recycle', isPlaymaker: false },
  anchor: { pressingRadius: 120, coverageRadius: 160, pressingIntensity: 0.3, runPattern: 'none', passingWeight: 1, passingStyle: 'recycle', isPlaymaker: false },
  half_back: { pressingRadius: 130, coverageRadius: 150, pressingIntensity: 0.4, runPattern: 'none', passingWeight: 2, passingStyle: 'progressive', isPlaymaker: false },
  dlp_deep: { pressingRadius: 110, coverageRadius: 130, pressingIntensity: 0.3, runPattern: 'none', passingWeight: 5, passingStyle: 'progressive', isPlaymaker: true },
  regista: { pressingRadius: 100, coverageRadius: 120, pressingIntensity: 0.2, runPattern: 'none', passingWeight: 6, passingStyle: 'direct', isPlaymaker: true },
  bwm: { pressingRadius: 160, coverageRadius: 140, pressingIntensity: 0.8, runPattern: 'none', passingWeight: 2, passingStyle: 'direct', isPlaymaker: false },
  // CM
  cm_central: { pressingRadius: 130, coverageRadius: 130, pressingIntensity: 0.5, runPattern: 'none', passingWeight: 3, passingStyle: 'recycle', isPlaymaker: false },
  box_to_box: { pressingRadius: 150, coverageRadius: 140, pressingIntensity: 0.7, runPattern: 'late_box', passingWeight: 4, passingStyle: 'progressive', isPlaymaker: false },
  mezzala: { pressingRadius: 130, coverageRadius: 120, pressingIntensity: 0.6, runPattern: 'half_space', passingWeight: 4, passingStyle: 'progressive', isPlaymaker: false },
  carrilero: { pressingRadius: 130, coverageRadius: 150, pressingIntensity: 0.6, runPattern: 'cover', passingWeight: 2, passingStyle: 'wide', isPlaymaker: false },
  adv_playmaker: { pressingRadius: 110, coverageRadius: 100, pressingIntensity: 0.4, runPattern: 'half_space', passingWeight: 6, passingStyle: 'progressive', isPlaymaker: true },
  // CAM
  shadow_striker: { pressingRadius: 130, coverageRadius: 80, pressingIntensity: 0.7, runPattern: 'late_box', passingWeight: 3, passingStyle: 'direct', isPlaymaker: false },
  trequartista: { pressingRadius: 90, coverageRadius: 70, pressingIntensity: 0.3, runPattern: 'none', passingWeight: 5, passingStyle: 'direct', isPlaymaker: true },
  enganche: { pressingRadius: 80, coverageRadius: 70, pressingIntensity: 0.2, runPattern: 'none', passingWeight: 4, passingStyle: 'progressive', isPlaymaker: true },
  // Wingers
  winger: { pressingRadius: 120, coverageRadius: 100, pressingIntensity: 0.5, runPattern: 'overlap', passingWeight: 3, passingStyle: 'wide', isPlaymaker: false },
  inside_forward: { pressingRadius: 120, coverageRadius: 90, pressingIntensity: 0.6, runPattern: 'cut_inside', passingWeight: 3, passingStyle: 'direct', isPlaymaker: false },
  inverted_winger: { pressingRadius: 110, coverageRadius: 80, pressingIntensity: 0.5, runPattern: 'cut_inside', passingWeight: 3, passingStyle: 'direct', isPlaymaker: false },
  wide_playmaker: { pressingRadius: 100, coverageRadius: 110, pressingIntensity: 0.4, runPattern: 'underlap', passingWeight: 4, passingStyle: 'progressive', isPlaymaker: true },
  // ST
  advanced_forward: { pressingRadius: 150, coverageRadius: 60, pressingIntensity: 0.8, runPattern: 'hold_line', passingWeight: 2, passingStyle: 'direct', isPlaymaker: false },
  complete_forward: { pressingRadius: 140, coverageRadius: 80, pressingIntensity: 0.7, runPattern: 'late_box', passingWeight: 3, passingStyle: 'direct', isPlaymaker: false },
  deep_lying_forward: { pressingRadius: 130, coverageRadius: 100, pressingIntensity: 0.6, runPattern: 'drop_deep', passingWeight: 4, passingStyle: 'progressive', isPlaymaker: false },
  pressing_forward: { pressingRadius: 180, coverageRadius: 70, pressingIntensity: 1.0, runPattern: 'hold_line', passingWeight: 2, passingStyle: 'direct', isPlaymaker: false },
  target_forward: { pressingRadius: 100, coverageRadius: 80, pressingIntensity: 0.5, runPattern: 'hold_line', passingWeight: 2, passingStyle: 'direct', isPlaymaker: false },
  poacher: { pressingRadius: 100, coverageRadius: 50, pressingIntensity: 0.3, runPattern: 'hold_line', passingWeight: 1, passingStyle: 'direct', isPlaymaker: false },
  false_nine: { pressingRadius: 130, coverageRadius: 100, pressingIntensity: 0.6, runPattern: 'drop_deep', passingWeight: 5, passingStyle: 'progressive', isPlaymaker: true },
};

function getEnhancedSlots(
  slots: Array<{ x: number; y: number; group: PositionGroup; position: string; roleId?: string; duty?: Duty }>
): EnhancedSlot[] {
  return slots.map(s => {
    const roleId = s.roleId || 'cm_central';
    const config = ROLE_OVERLAY_CONFIG[roleId] || ROLE_OVERLAY_CONFIG.cm_central;
    const roleDef = getRoleDef(roleId);
    const isAtt = s.group === 'ATT';
    const isDef = s.group === 'DEF';
    const isMid = s.group === 'MID';

    // Adjust by duty
    let pressingMult = 1.0;
    let coverageMult = 1.0;
    if (s.duty === 'attack') { pressingMult = 1.2; coverageMult = 0.8; }
    else if (s.duty === 'defend') { pressingMult = 0.8; coverageMult = 1.2; }
    else if (s.duty === 'support') { pressingMult = 1.0; coverageMult = 1.0; }

    // Adjust by horizontal position (more forward/left = more pressing)
    // In landscape: attacking direction is negative x (left-to-right)
    const horizontalFactor = Math.max(0.5, 1.5 - (s.x / VB_W)); // 1 at left, 0.5 at right

    return {
      ...s,
      roleId,
      roleDef,
      isPlaymaker: config.isPlaymaker,
      isAttacker: isAtt || (isMid && config.runPattern !== 'none' && config.runPattern !== 'cover'),
      isDefender: isDef || config.runPattern === 'cover',
      pressingIntensity: Math.min(1, config.pressingIntensity * pressingMult * horizontalFactor),
      coverageRadius: config.coverageRadius * coverageMult,
      runPattern: config.runPattern,
      passingWeight: config.passingWeight,
      passingStyle: config.passingStyle,
    };
  });
}

// ─── Bezier curve helpers ───────────────────────────────────────
function cubicBezier(x1: number, y1: number, cx1: number, cy1: number, cx2: number, cy2: number, x2: number, y2: number): string {
  return `M ${x1} ${y1} C ${cx1} ${cy1} ${cx2} ${cy2} ${x2} ${y2}`;
}

function quadraticBezier(x1: number, y1: number, mx: number, my: number, x2: number, y2: number): string {
  return `M ${x1} ${y1} Q ${mx} ${my} ${x2} ${y2}`;
}

// ─── Passing Lanes Computation ─────────────────────────────────
interface PassingLane {
  from: EnhancedSlot;
  to: EnhancedSlot;
  weight: number;       // 0-1 strength
  style: 'progressive' | 'recycle' | 'direct' | 'wide';
  isBackward: boolean;
  isSideways: boolean;
}

function computePassingLanes(slots: EnhancedSlot[]): PassingLane[] {
  const lanes: PassingLane[] = [];

  for (let i = 0; i < slots.length; i++) {
    for (let j = i + 1; j < slots.length; j++) {
      const a = slots[i];
      const b = slots[j];

      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const maxDist = VB_W * 0.35; // Max connection distance (pitch width)

      if (dist > maxDist) continue;

      // Determine if this is a likely passing option
      // In landscape: attacking direction is negative x (left-to-right)
      const forwardDiff = a.x - b.x; // positive = forward (towards opponent goal)
      const lateralDiff = Math.abs(dy);

      // Weight by playmaker status
      const playmakerBonus = (a.isPlaymaker ? 1.5 : 1) * (b.isPlaymaker ? 1.2 : 1);

      // Weight by passing style compatibility
      let styleCompat = 1;
      if (a.passingStyle === 'progressive' && forwardDiff > 30) styleCompat = 1.5;
      if (a.passingStyle === 'wide' && lateralDiff > 80) styleCompat = 1.5;
      if (a.passingStyle === 'recycle' && forwardDiff < -20) styleCompat = 1.3;
      if (a.passingStyle === 'direct' && forwardDiff > 80) styleCompat = 1.5;

      // Position-based affinity
      let posAffinity = 1;
      // Midfielders connect to everyone
      if (a.group === 'MID' && b.group !== 'GK') posAffinity = 1.3;
      // Defenders to midfield
      if (a.group === 'DEF' && b.group === 'MID') posAffinity = 1.4;
      // Midfield to attack
      if (a.group === 'MID' && b.group === 'ATT') posAffinity = 1.4;
      // Attackers don't pass backward much
      if (a.group === 'ATT' && b.group !== 'ATT') posAffinity = 0.4;
      // GK distribution
      if (a.group === 'GK' && (b.group === 'DEF' || b.group === 'MID')) posAffinity = 1.5;

      const baseWeight = (1 - dist / maxDist) * playmakerBonus * styleCompat * posAffinity *
                        (a.passingWeight / 4) * (b.passingWeight / 4);

      if (baseWeight < 0.15) continue; // Filter weak connections

      const isBackward = forwardDiff < -20;
      const isSideways = Math.abs(forwardDiff) < 30 && lateralDiff > 50;

      let style: PassingLane['style'] = 'progressive';
      if (isBackward) style = 'recycle';
      else if (isSideways) style = 'wide';
      else if (forwardDiff > 60) style = 'direct';

      lanes.push({
        from: a,
        to: b,
        weight: Math.min(1, baseWeight),
        style,
        isBackward,
        isSideways,
      });
    }
  }

  return lanes;
}

// ─── Pressing Zones Computation ────────────────────────────────
interface PressingZone {
  slot: EnhancedSlot;
  radius: number;
  intensity: number;
  color: string;
}

// ─── Coverage Zones (Voronoi-like) ──────────────────────────────
interface CoverageZone {
  slot: EnhancedSlot;
  polygon: { x: number; y: number }[];
  color: string;
}

function computeCoverageZones(slots: EnhancedSlot[]): CoverageZone[] {
  // Simplified rectangular/zonal coverage based on role
  const zones: CoverageZone[] = [];

  const defenders = slots.filter(s => s.group === 'DEF' || s.runPattern === 'cover' || s.isDefender);
  const midfielders = slots.filter(s => s.group === 'MID' && !s.isDefender);

  // Defender zones - central and wide channels (landscape: vertical channels)
  defenders.forEach(s => {
    const isWide = s.y < VB_H * 0.3 || s.y > VB_H * 0.7;
    const isCentral = !isWide;

    let poly: { x: number; y: number }[];

    if (isWide) {
      // Fullback/wingback wide coverage (top/bottom touchlines)
      const top = s.y < VB_H / 2;
      const edgeY = top ? 40 : VB_H - 40;
      const centerY = s.y;
      poly = [
        { x: s.x + 60, y: edgeY },
        { x: s.x, y: centerY + (top ? 60 : -60) },
        { x: s.x - 100, y: centerY + (top ? 80 : -80) },
        { x: s.x - 80, y: edgeY },
      ];
    } else if (s.position === 'CB') {
      // CB central channel (vertical strip)
      poly = [
        { x: s.x + 50, y: s.y - 70 },
        { x: s.x + 50, y: s.y + 70 },
        { x: s.x - 120, y: s.y + 50 },
        { x: s.x - 120, y: s.y - 50 },
      ];
    } else {
      // Generic defensive coverage
      poly = [
        { x: s.x + 40, y: s.y - 50 },
        { x: s.x + 40, y: s.y + 50 },
        { x: s.x - 80, y: s.y + 40 },
        { x: s.x - 80, y: s.y - 40 },
      ];
    }

    zones.push({
      slot: s,
      polygon: poly,
      color: 'rgba(74,144,226,0.12)',
    });
  });

  // Midfielder zones - vertical bands (landscape)
  midfielders.forEach(s => {
    const half = s.x < VB_W / 2 ? 'attacking' : 'defensive';
    const bandLeft = half === 'attacking' ? s.x - 100 : s.x - 60;
    const bandRight = half === 'attacking' ? s.x + 20 : s.x + 80;

    const poly = [
      { x: bandLeft, y: Math.max(80, s.y - 120) },
      { x: bandRight, y: Math.max(80, s.y - 120) },
      { x: bandRight, y: Math.min(VB_H - 80, s.y + 100) },
      { x: bandLeft, y: Math.min(VB_H - 80, s.y + 100) },
    ];

    zones.push({
      slot: s,
      polygon: poly,
      color: 'rgba(74,222,128,0.1)',
    });
  });

  return zones;
}

// ─── Movement Runs Computation ──────────────────────────────────
interface MovementRun {
  slot: EnhancedSlot;
  path: string;
  color: string;
  strokeWidth: number;
  dashArray?: string;
  label?: string;
}

function computeMovementRuns(slots: EnhancedSlot[]): MovementRun[] {
  const runs: MovementRun[] = [];

  slots.filter(s => s.runPattern !== 'none' && s.group !== 'GK').forEach(s => {
    // In landscape: attacking direction is negative x (left-to-right)
    const isAttackingHalf = s.x < VB_W / 2;
    const isTop = s.y < VB_H / 2;
    const sign = isTop ? -1 : 1; // direction along y-axis

    let path = '';
    let color = 'rgba(255,255,255,0.6)';
    let strokeWidth = 2;
    let dashArray: string | undefined;
    let label: string | undefined;

    switch (s.runPattern) {
      case 'overlap': {
        // Wide player runs forward along touchline (top/bottom)
        const startX = s.x;
        const startY = s.y;
        const endX = Math.max(50, s.x - 280); // Move forward (left)
        const endY = isTop ? 55 : VB_H - 55; // Move to touchline
        const ctrlX = (startX + endX) / 2;
        const ctrlY = startY + sign * 30;
        path = quadraticBezier(startX, startY, ctrlX, ctrlY, endX, endY);
        color = 'rgba(251,191,36,0.8)'; // amber
        label = 'Overlap';
        break;
      }
      case 'underlap': {
        // Inverted FB/WB cuts inside (toward center)
        const startX = s.x;
        const startY = s.y;
        const endX = s.x - 180; // Move forward
        const endY = s.y + sign * (-100); // Move toward center
        const ctrlX = s.x - 80;
        const ctrlY = s.y + sign * (-40);
        path = quadraticBezier(startX, startY, ctrlX, ctrlY, endX, endY);
        color = 'rgba(168,85,247,0.8)'; // purple
        label = 'Underlap';
        break;
      }
      case 'cut_inside': {
        // Winger/IF cuts inside
        const startX = s.x;
        const startY = s.y;
        const endX = s.x - 200; // Move forward
        const endY = s.y + sign * (-120); // Move toward center
        const ctrlX = s.x - 60;
        const ctrlY = s.y + sign * (-60);
        path = quadraticBezier(startX, startY, ctrlX, ctrlY, endX, endY);
        color = 'rgba(239,68,68,0.85)'; // red
        strokeWidth = 2.5;
        label = 'Cut Inside';
        break;
      }
      case 'half_space': {
        // Mezzala/AP runs into half-space
        const startX = s.x;
        const startY = s.y;
        const halfSpaceY = isTop ? VB_H * 0.35 : VB_H * 0.65;
        const endX = Math.max(80, s.x - 220); // Move forward
        const endY = halfSpaceY;
        const ctrlX = s.x - 100;
        const ctrlY = (startY + endY) / 2 + sign * 20;
        path = quadraticBezier(startX, startY, ctrlX, ctrlY, endX, endY);
        color = 'rgba(34,197,94,0.85)'; // green
        strokeWidth = 2.5;
        label = 'Half-Space Run';
        dashArray = '8 4';
        break;
      }
      case 'late_box': {
        // Box-to-box, mezzala, shadow striker late run
        const startX = s.x;
        const startY = s.y;
        const endX = Math.max(60, s.x - 200);
        const endY = s.y + (Math.random() - 0.5) * 60;
        const ctrlX = s.x - 80;
        const ctrlY = startY + sign * 30;
        path = quadraticBezier(startX, startY, ctrlX, ctrlY, endX, endY);
        color = 'rgba(59,130,246,0.8)'; // blue
        label = 'Late Run';
        break;
      }
      case 'hold_line': {
        // Striker stays on shoulder - small checking run
        const startX = s.x;
        const startY = s.y;
        const endX = Math.max(40, s.x - 30);
        const endY = s.y + (isTop ? -15 : 15);
        const ctrlX = s.x - 15;
        const ctrlY = startY;
        path = quadraticBezier(startX, startY, ctrlX, ctrlY, endX, endY);
        color = 'rgba(249,115,22,0.7)'; // orange
        dashArray = '4 3';
        label = 'Shoulder Check';
        break;
      }
      case 'drop_deep': {
        // False 9, DLF drops deep
        const startX = s.x;
        const startY = s.y;
        const endX = Math.min(VB_W / 2, s.x + 100); // Drop back (right)
        const endY = s.y;
        const ctrlX = (startX + endX) / 2;
        const ctrlY = s.y + sign * 20;
        path = quadraticBezier(startX, startY, ctrlX, ctrlY, endX, endY);
        color = 'rgba(236,72,153,0.75)'; // pink
        strokeWidth = 2;
        dashArray = '6 3';
        label = 'Drop Deep';
        break;
      }
      case 'cover': {
        // Carrilero, libero, cover defender - lateral shift
        const startX = s.x;
        const startY = s.y;
        const endX = s.x + (isAttackingHalf ? 40 : -40);
        const endY = s.y + sign * 80;
        const ctrlX = startX + (isAttackingHalf ? -20 : 20);
        const ctrlY = (startY + endY) / 2;
        path = quadraticBezier(startX, startY, ctrlX, ctrlY, endX, endY);
        color = 'rgba(100,116,139,0.6)'; // slate
        dashArray = '5 4';
        label = 'Cover Shift';
        break;
      }
      case 'sweep': {
        // Sweeper keeper
        const startX = s.x;
        const startY = s.y;
        const endX = s.x - 60;
        const endY = s.y + (Math.random() - 0.5) * 100;
        path = quadraticBezier(startX, startY, s.x - 30, (startY + endY) / 2, endX, endY);
        color = 'rgba(251,191,36,0.6)';
        dashArray = '8 6';
        label = 'Sweep';
        break;
      }
    }

    if (path) {
      runs.push({ slot: s, path, color, strokeWidth, dashArray, label });
    }
  });

  return runs;
}

function PitchOverlays({
  slots,
  visualMode,
  showOverlays = [],
  ipSlots,
  oopSlots,
  transitionProgress = 0,
}: {
  slots: Array<{ x: number; y: number; group: PositionGroup; position: string; roleId?: string; duty?: Duty }>;
  visualMode: VisualizationMode;
  showOverlays?: string[];
  ipSlots?: Array<{ x: number; y: number; group: PositionGroup; position: string; roleId?: string; duty?: Duty; slotId?: string }>;
  oopSlots?: Array<{ x: number; y: number; group: PositionGroup; position: string; roleId?: string; duty?: Duty; slotId?: string }>;
  transitionProgress?: number;
}) {
  const showLanes = visualMode === 'passing_lanes' || showOverlays.includes('passing') || showOverlays.includes('passing_lanes');
  const showZones = visualMode === 'pressing_zones' || showOverlays.includes('zones') || showOverlays.includes('pressing_zones');
  const showCoverage = visualMode === 'coverage' || showOverlays.includes('coverage');
  const showMovement = visualMode === 'movement' || showOverlays.includes('arrows') || showOverlays.includes('movement');
  const isTransition = visualMode === 'transition';

  // Enhance slots with role/duty data
  const enhancedSlots = getEnhancedSlots(slots);
  const passingLanes = computePassingLanes(enhancedSlots);
  const movementRuns = computeMovementRuns(enhancedSlots);
  const coverageZones = computeCoverageZones(enhancedSlots);

  // ─── TRANSITION MORPH COMPUTATION ───
  interface TransitionMorph {
    fromX: number;
    fromY: number;
    toX: number;
    toY: number;
    fromSlotId: string;
    toSlotId: string;
    position: string;
    playerName?: string;
  }

  const transitionMorphs = React.useMemo((): TransitionMorph[] => {
    if (!ipSlots || !oopSlots) return [];

    const morphs: TransitionMorph[] = [];

    // Match IP slots to OOP slots by position
    ipSlots.forEach(ipSlot => {
      const oopMatch = oopSlots.find(o => o.position === ipSlot.position);
      if (oopMatch) {
        morphs.push({
          fromX: ipSlot.x,
          fromY: ipSlot.y,
          toX: oopMatch.x,
          toY: oopMatch.y,
          fromSlotId: ipSlot.slotId || '',
          toSlotId: oopMatch.slotId || '',
          position: ipSlot.position,
        });
      }
    });

    return morphs;
  }, [ipSlots, oopSlots]);

  // Compute press shape for OOP (pressing zones in defensive shape)
  const pressShapeZones = React.useMemo(() => {
    if (!oopSlots) return [];

    const enhancedOopSlots = getEnhancedSlots(oopSlots);
    return enhancedOopSlots
      .filter(s => s.pressingIntensity > 0.15 && s.group !== 'GK')
      .map(s => ({
        slot: s,
        radius: s.coverageRadius * (0.7 + s.pressingIntensity * 0.6),
        intensity: s.pressingIntensity,
      }));
  }, [oopSlots]);

  return (
    <g>
      {/* ─── PASSING LANES ─── */}
      {showLanes && (
        <g clipPath="url(#pitchClip)">
          {passingLanes.map((lane, idx) => {
            const { from, to, weight, style, isBackward, isSideways } = lane;

            // Determine curve control points for natural passing arcs (landscape)
            const dx = to.x - from.x;
            const dy = to.y - from.y;
            const midX = (from.x + to.x) / 2;
            const midY = (from.y + to.y) / 2;

            // Progressive passes curve forward (left), backward passes straighter
            const curveAmount = isBackward ? 0 : (isSideways ? 15 : 30);
            // Curve upward if in top half, downward if in bottom half
            const curveDirection = from.y < VB_H / 2 ? -1 : 1;
            const ctrlX = midX + (isBackward ? 10 : -10);
            const ctrlY = midY + curveDirection * curveAmount;

            const path = quadraticBezier(from.x, from.y, ctrlX, ctrlY, to.x, to.y);

            // Color by style
            let strokeColor = 'rgba(255,255,255,0.3)';
            let strokeDash: string | undefined;

            switch (style) {
              case 'progressive':
                strokeColor = `rgba(34,197,94,${0.25 + weight * 0.35})`;
                break;
              case 'recycle':
                strokeColor = `rgba(96,165,250,${0.2 + weight * 0.3})`;
                strokeDash = '6 4';
                break;
              case 'direct':
                strokeColor = `rgba(249,115,22,${0.3 + weight * 0.4})`;
                strokeDash = '10 2';
                break;
              case 'wide':
                strokeColor = `rgba(251,191,36,${0.2 + weight * 0.35})`;
                strokeDash = '4 3';
                break;
            }

            const strokeWidth = 1 + weight * 2.5;

            return (
              <path
                key={`lane-${idx}`}
                d={path}
                fill="none"
                stroke={strokeColor}
                strokeWidth={strokeWidth}
                strokeDasharray={strokeDash}
                opacity={0.6 + weight * 0.4}
              />
            );
          })}

          {/* Node highlights for playmakers */}
          {enhancedSlots.filter(s => s.isPlaymaker).map((s, idx) => (
            <circle
              key={`pm-node-${idx}`}
              cx={s.x} cy={s.y} r={8 + s.passingWeight * 1.5}
              fill="rgba(34,197,94,0.15)"
              stroke="rgba(34,197,94,0.5)"
              strokeWidth={1.5}
              strokeDasharray="3 3"
            />
          ))}
        </g>
      )}

      {/* ─── PRESSING ZONES ─── */}
      {showZones && (
        <g clipPath="url(#pitchClip)">
          {enhancedSlots
            .filter(s => s.pressingIntensity > 0.15 && s.group !== 'GK')
            .map((s, idx) => {
              const intensity = s.pressingIntensity;
              const radius = s.coverageRadius * (0.7 + intensity * 0.6);

              // Multi-layer gradient effect using multiple circles
              const layers = 3;
              return (
                <g key={`press-${idx}`}>
                  {Array.from({ length: layers }).map((_, i) => {
                    const layerIntensity = intensity * (1 - i * 0.25);
                    const layerRadius = radius * (1 - i * 0.25);
                    const opacity = layerIntensity * 0.15 * (1 - i * 0.2);

                    // Color by role type
                    let baseColor = 'rgba(74,144,226,'; // blue for defenders
                    if (s.group === 'ATT' || s.runPattern === 'hold_line' || s.runPattern === 'drop_deep') {
                      baseColor = 'rgba(239,68,68,'; // red for attackers
                    } else if (s.group === 'MID' && s.pressingIntensity > 0.6) {
                      baseColor = 'rgba(249,115,22,'; // orange for high-press midfield
                    } else if (s.group === 'MID') {
                      baseColor = 'rgba(74,222,128,'; // green for midfield
                    }

                    return (
                      <circle
                        key={`layer-${i}`}
                        cx={s.x} cy={s.y} r={layerRadius}
                        fill={`${baseColor}${opacity})`}
                        stroke={`${baseColor}${layerIntensity * 0.3})`}
                        strokeWidth={i === 0 ? 1.5 : 0.5}
                      />
                    );
                  })}

                  {/* Center indicator for high-intensity pressers */}
                  {intensity > 0.7 && (
                    <circle
                      cx={s.x} cy={s.y} r={6}
                      fill="rgba(255,255,255,0.3)"
                      stroke="rgba(255,255,255,0.8)"
                      strokeWidth={1.5}
                    />
                  )}
                </g>
              );
            })}
        </g>
      )}

      {/* ─── COVERAGE ZONES ─── */}
      {showCoverage && (
        <g clipPath="url(#pitchClip)">
          {coverageZones.map((zone, idx) => (
            <path
              key={`cov-${idx}`}
              d={`M ${zone.polygon.map(p => `${p.x} ${p.y}`).join(' L ')} Z`}
              fill={zone.color}
              stroke="rgba(255,255,255,0.12)"
              strokeWidth={1}
              strokeDasharray="6 4"
            />
          ))}

          {/* Channel markers for CBs */}
          {enhancedSlots.filter(s => s.position === 'CB').map((s, idx) => (
            <g key={`cb-channel-${idx}`}>
              <line
                x1={30} y1={s.y - 50}
                x2={VB_W - 30} y2={s.y - 50}
                stroke="rgba(74,144,226,0.25)"
                strokeWidth={1}
                strokeDasharray="8 6"
              />
              <line
                x1={30} y1={s.y + 50}
                x2={VB_W - 30} y2={s.y + 50}
                stroke="rgba(74,144,226,0.25)"
                strokeWidth={1}
                strokeDasharray="8 6"
              />
            </g>
          ))}

          {/* Half-space markers for midfielders */}
          {enhancedSlots.filter(s => s.group === 'MID' && s.runPattern === 'half_space').map((s, idx) => {
            const hsY = s.y < VB_H / 2 ? VB_H * 0.35 : VB_H * 0.65;
            return (
              <g key={`hs-${idx}`}>
                <line
                  x1={VB_W * 0.2} y1={hsY}
                  x2={VB_W * 0.6} y2={hsY}
                  stroke="rgba(34,197,94,0.25)"
                  strokeWidth={1.5}
                  strokeDasharray="6 4"
                />
                <circle cx={VB_W * 0.35} cy={hsY} r={4} fill="rgba(34,197,94,0.4)" />
              </g>
            );
          })}
        </g>
      )}

      {/* ─── MOVEMENT / ATTACKING RUNS ─── */}
      {showMovement && (
        <g clipPath="url(#pitchClip)">
          {movementRuns.map((run, idx) => (
            <g key={`run-${idx}`}>
              <path
                d={run.path}
                fill="none"
                stroke={run.color}
                strokeWidth={run.strokeWidth}
                strokeDasharray={run.dashArray}
                markerEnd="url(#arrowhead)"
                style={{ filter: 'drop-shadow(0 0 3px rgba(0,0,0,0.4))' }}
              />
              {run.label && (
                <text
                  x={run.slot.x}
                  y={run.slot.y - 40}
                  textAnchor="middle"
                  fontSize={9}
                  fontWeight={600}
                  fill={run.color}
                  style={{ textShadow: '0 1px 2px rgba(0,0,0,0.8)', fontFamily: 'var(--font-display, sans-serif)' }}
                >
                  {run.label}
                </text>
              )}
            </g>
          ))}
        </g>
      )}

      {/* ─── TRANSITION MORPH (IP → OOP) ─── */}
      {isTransition && (
        <g clipPath="url(#pitchClip)">
          {/* IP Formation - Ghosted (green tint) */}
          {ipSlots && ipSlots.map((slot, idx) => (
            <g key={`ip-slot-${idx}`} opacity={0.3 + transitionProgress * 0.2}>
              <circle
                cx={slot.x} cy={slot.y} r={R}
                fill="rgba(34,197,94,0.15)"
                stroke="#4ade80"
                strokeWidth={1.5}
                strokeDasharray="6 4"
              />
              <text
                x={slot.x} y={slot.y + 4}
                textAnchor="middle" fontSize={12} fontWeight="700"
                fill="#4ade80" opacity={0.7}
                style={{ fontFamily: 'var(--font-display, sans-serif)' }}
              >
                {slot.position}
              </text>
              <text
                x={slot.x} y={slot.y - R - 8}
                textAnchor="middle" fontSize={8} fontWeight="600"
                fill="#4ade80" opacity={0.6}
              >
                IP
              </text>
            </g>
          ))}

          {/* OOP Formation - Ghosted (blue tint) */}
          {oopSlots && oopSlots.map((slot, idx) => (
            <g key={`oop-slot-${idx}`} opacity={0.3 + (1 - transitionProgress) * 0.2}>
              <circle
                cx={slot.x} cy={slot.y} r={R}
                fill="rgba(96,165,250,0.15)"
                stroke="#60a5fa"
                strokeWidth={1.5}
                strokeDasharray="6 4"
              />
              <text
                x={slot.x} y={slot.y + 4}
                textAnchor="middle" fontSize={12} fontWeight="700"
                fill="#60a5fa" opacity={0.7}
                style={{ fontFamily: 'var(--font-display, sans-serif)' }}
              >
                {slot.position}
              </text>
              <text
                x={slot.x} y={slot.y - R - 8}
                textAnchor="middle" fontSize={8} fontWeight="600"
                fill="#60a5fa" opacity={0.6}
              >
                OOP
              </text>
            </g>
          ))}

          {/* Morph Arrows - Animated transition paths */}
          {transitionMorphs.map((morph, idx) => {
            const progress = transitionProgress;
            const currentX = morph.fromX + (morph.toX - morph.fromX) * progress;
            const currentY = morph.fromY + (morph.toY - morph.fromY) * progress;

            // Curved path for visual appeal
            const ctrlX = (morph.fromX + morph.toX) / 2 + (morph.fromY < VB_H / 2 ? -30 : 30);
            const ctrlY = (morph.fromY + morph.toY) / 2;
            const path = `M ${morph.fromX} ${morph.fromY} Q ${ctrlX} ${ctrlY} ${morph.toX} ${morph.toY}`;

            return (
              <g key={`morph-${idx}`}>
                {/* Full path (faded) */}
                <path
                  d={path}
                  fill="none"
                  stroke="rgba(251,191,36,0.3)"
                  strokeWidth={2}
                  strokeDasharray="8 4"
                  opacity={0.5}
                />

                {/* Animated player marker moving along path */}
                <motion.circle
                  cx={currentX} cy={currentY} r={R * 0.85}
                  fill="rgba(251,191,36,0.25)"
                  stroke="#fbbf24"
                  strokeWidth={2}
                  animate={{ opacity: [0.6, 1, 0.6] }}
                  transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
                />

                {/* Position label at midpoint */}
                <text
                  x={ctrlX} y={ctrlY - 15}
                  textAnchor="middle" fontSize={8} fontWeight="600"
                  fill="#fbbf24" opacity={0.8 + progress * 0.2}
                  style={{ textShadow: '0 1px 2px rgba(0,0,0,0.6)' }}
                >
                  {morph.position}
                </text>
              </g>
            );
          })}

          {/* Press Shape Overlay - OOP Pressing Net (only show in OOP or pressing_zones mode) */}
          {(['pressing_zones', 'transition'] as const).includes(visualMode) && (
            <>
              {/* Press Shape Net - Connect nearby pressing players to form a press "net" */}
              <g clipPath="url(#pitchClip)">
                {pressShapeZones.map((zoneA, idxA) => {
                  const connections = pressShapeZones
                    .slice(idxA + 1)
                    .map((zoneB, idxB) => ({
                      zoneB,
                      idxB: idxA + 1 + idxB,
                      distance: Math.hypot(zoneA.slot.x - zoneB.slot.x, zoneA.slot.y - zoneB.slot.y),
                    }))
                    .filter(c => c.distance < 200) // Connect players within ~200px
                    .sort((a, b) => a.distance - b.distance)
                    .slice(0, 3); // Max 3 connections per player

                  return connections.map((conn, connIdx) => {
                    const opacity = Math.max(0.15, 0.5 - conn.distance / 400);
                    const strokeWidth = Math.max(0.8, 2 - conn.distance / 150);
                    return (
                      <line
                        key={`press-line-${idxA}-${conn.idxB}`}
                        x1={zoneA.slot.x} y1={zoneA.slot.y}
                        x2={conn.zoneB.slot.x} y2={conn.zoneB.slot.y}
                        stroke="rgba(239,68,68,0.6)"
                        strokeWidth={strokeWidth}
                        strokeDasharray="6 4"
                        opacity={opacity}
                      />
                    );
                  });
                })}
              </g>

              {/* Press Shape Nodes - Small indicators at player positions */}
              {pressShapeZones.map((zone, idx) => {
                const { slot, intensity } = zone;
                return (
                  <g key={`press-node-${idx}`} clipPath="url(#pitchClip)">
                    {/* Subtle pulse ring at high intensity */}
                    {intensity > 0.5 && (
                      <motion.circle
                        cx={slot.x} cy={slot.y} r={12}
                        fill="none"
                        stroke="#ef4444"
                        strokeWidth={1.5}
                        strokeDasharray="4 4"
                        opacity={0.25 + intensity * 0.2}
                        animate={{ r: [10, 18, 10], opacity: [0.15, 0.4, 0.15] }}
                        transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
                      />
                    )}
                    {/* Small center dot */}
                    <circle
                      cx={slot.x} cy={slot.y} r={4}
                      fill="rgba(239,68,68,0.7)"
                      stroke="#fff"
                      strokeWidth={1}
                    />
                  </g>
                );
              })}
            </>
          )}

          {/* Transition Phase Label - inside pitch bounds */}
          <text
            x={PITCH_LEFT + PITCH_WIDTH / 2} y={PITCH_TOP + 30}
            textAnchor="middle" fontSize={14} fontWeight="700"
            fill="#fbbf24"
            style={{ textShadow: '0 2px 4px rgba(0,0,0,0.8)', fontFamily: 'var(--font-display, sans-serif)' }}
          >
            TRANSITION: In Possession ⇄ Out of Possession
          </text>
          <text
            x={PITCH_LEFT + PITCH_WIDTH / 2} y={PITCH_TOP + 48}
            textAnchor="middle" fontSize={10} fontWeight="500"
            fill="rgba(251,191,36,0.8)"
            style={{ fontFamily: 'var(--font-display, sans-serif)' }}
          >
            Press Shape Preview • Morphing Player Positions
          </text>
        </g>
      )}
    </g>
  );
}

function PlayerMarker({
  slot,
  assignment,
  player,
  selected,
  isDragging,
  onSelect,
  onDragStart,
  onDrop,
  x,
  y,
  // Swap mode
  swapMode,
  swapSelection,
  onSwapSelect,
  // Pool player assignment
  isPoolDragTarget,
  onPoolDrop,
}: {
  slot: FormationDefinition['slots'][0];
  assignment?: PlayerAssignment;
  player?: Player;
  selected: boolean;
  isDragging: boolean;
  onSelect: () => void;
  onDragStart: () => void;
  onDrop: (draggedSlotId: string | null, draggedPlayerId: string | null) => void;
  x: number;
  y: number;
  // Swap mode
  swapMode?: SwapModeState;
  swapSelection?: string | null;
  onSwapSelect?: (slotId: string) => void;
  // Pool player assignment
  isPoolDragTarget?: boolean;
  onPoolDrop?: (playerId: string) => void;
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

  const isSelectedForSwap = swapMode !== 'idle' && swapSelection === slot.id;
  const isSecondSelection = swapMode === 'selecting_second' && swapSelection !== slot.id && hasPlayer;
  const isFirstSelection = swapMode === 'selecting_first' && !hasPlayer;

  // Drag handlers - use native HTML5 drag via foreignObject with HTML div
  const handleDragStart = (e: React.DragEvent<HTMLDivElement>) => {
    // Only start drag if there's a player
    if (!hasPlayer) return;
    e.dataTransfer.setData('slotId', slot.id);
    e.dataTransfer.setData('text/plain', slot.id);
    if (player) {
      e.dataTransfer.setData('playerId', player.id);
    }
    e.dataTransfer.effectAllowed = 'move';
    onDragStart();
    setDragOver(false);
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    // Only allow drop on empty slots (for swapping players)
    if (hasPlayer) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    setDragOver(true);
  };

  const handleDragLeave = () => {
    setDragOver(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    // Only allow drop on empty slots
    if (hasPlayer) return;
    e.preventDefault();
    setDragOver(false);
    const sId = e.dataTransfer.getData('slotId');
    const pId = e.dataTransfer.getData('playerId');
    onDrop(sId || null, pId || null);
  };

  const isActiveDragSource = isDragging && hasPlayer;

  // Click handler for swap mode
  const handleClick = () => {
    if (swapMode === 'idle') {
      onSelect();
      return;
    }
    if (onSwapSelect) {
      onSwapSelect(slot.id);
    }
  };

  // Pool player drop handler
  const handlePoolDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragOver(false);
    if (onPoolDrop) {
      const pId = e.dataTransfer.getData('playerId');
      if (pId) onPoolDrop(pId);
    }
  };

  const handlePoolDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    setDragOver(true);
  };

  const handlePoolDragLeave = () => {
    setDragOver(false);
  };

  return (
    <g
      transform={`translate(${x}, ${y})`}
    >
      <g className="cursor-pointer select-none" onClick={handleClick}>
        {/* Transparent drag handle using foreignObject with div for native drag support */}
        <foreignObject
          x={-R - 12} y={-R - 12}
          width={2 * R + 24} height={2 * R + 24}
          style={{ pointerEvents: 'all' }}
        >
          <div
            style={{
              width: '100%',
              height: '100%',
              cursor: hasPlayer ? 'grab' : (isPoolDragTarget ? 'copy' : 'default'),
            }}
            draggable={hasPlayer}
            onDragStart={handleDragStart}
            onDragOver={isPoolDragTarget ? handlePoolDragOver : handleDragOver}
            onDragLeave={isPoolDragTarget ? handlePoolDragLeave : handleDragLeave}
            onDrop={isPoolDragTarget ? handlePoolDrop : handleDrop}
          />
        </foreignObject>

        {/* Swap mode: first selection indicator (player to move) */}
        {isSelectedForSwap && swapMode === 'selecting_first' && (
          <g>
            <circle cx={0} cy={0} r={R + 14} fill="none" stroke="#4ade80" strokeWidth={3} strokeDasharray="8 4" opacity={0.8} style={{ filter: 'drop-shadow(0 0 10px #4ade80)' }} />
            <text x={0} y={-R - 18} textAnchor="middle" fontSize={10} fontWeight="700" fill="#4ade80" style={{ textShadow: '0 1px 3px rgba(0,0,0,0.8)', fontFamily: 'var(--font-display, sans-serif)' }}>
              SELECT DESTINATION
            </text>
          </g>
        )}

        {/* Swap mode: second selection indicator (target slot) */}
        {isSecondSelection && (
          <circle cx={0} cy={0} r={R + 14} fill="none" stroke="#60a5fa" strokeWidth={3} strokeDasharray="6 4" opacity={0.8} style={{ filter: 'drop-shadow(0 0 10px #60a5fa)' }} />
        )}

        {/* Swap mode: empty slot as first selection target */}
        {isFirstSelection && !hasPlayer && (
          <circle cx={0} cy={0} r={R + 10} fill="rgba(34,197,94,0.2)" stroke="#4ade80" strokeWidth={2.5} strokeDasharray="5 3" />
        )}

        {/* Pool player drag target indicator (empty slot) */}
        {isPoolDragTarget && !hasPlayer && dragOver && (
          <circle cx={0} cy={0} r={R + 10} fill="rgba(96,165,250,0.25)" stroke="#60a5fa" strokeWidth={2.5} strokeDasharray="4 3" />
        )}

        {/* Selected glow ring */}
        {selected && !isDragging && swapMode === 'idle' && (
          <circle cx={0} cy={0} r={R + 7} fill="none" stroke={colors.border} strokeWidth={2.5} opacity={0.85} style={{ filter: `drop-shadow(0 0 8px ${colors.border})` }} />
        )}

        {/* Drag-over indicator - only on slot being hovered, using position color */}
        {dragOver && !isDragging && !isPoolDragTarget && (
          <circle cx={0} cy={0} r={R + 10} fill={`${colors.bg}40`} stroke={colors.border} strokeWidth={2} strokeDasharray="4 3" opacity={0.8} />
        )}

        {/* Drag preview - only show on empty slots when dragging a player (not on occupied slots) */}
        {isDragging && !hasPlayer && !isPoolDragTarget && (
          <circle cx={0} cy={0} r={R + 10} fill="rgba(251,191,36,0.15)" stroke="#fbbf24" strokeWidth={2} strokeDasharray="5 3" opacity={0.9} style={{ filter: 'drop-shadow(0 0 8px #fbbf24)' }} />
        )}

        {/* Main player circle */}
        <circle
          cx={0} cy={0} r={R}
          fill={hasPlayer ? colors.bg : 'rgba(15,23,42,0.7)'}
          stroke={isOop ? '#f97316' : isActiveDragSource ? '#fbbf24' : isSelectedForSwap ? '#4ade80' : hasPlayer ? colors.border : 'rgba(255,255,255,0.35)'}
          strokeWidth={isActiveDragSource ? 3 : isSelectedForSwap ? 3 : selected ? 2.5 : isOop ? 2.5 : 1.5}
          strokeDasharray={hasPlayer ? undefined : '5 3'}
          opacity={isActiveDragSource ? 0.9 : hasPlayer ? 1 : 0.65}
          style={isActiveDragSource
            ? { filter: 'drop-shadow(0 0 12px #fbbf24) drop-shadow(0 4px 8px rgba(0,0,0,0.3))' }
            : isSelectedForSwap
              ? { filter: 'drop-shadow(0 0 10px #4ade80)' }
              : selected
                ? { filter: `drop-shadow(0 0 6px ${colors.border})` }
                : undefined}
        />

        {/* Out of position subtle warning halo */}
        {isOop && !isActiveDragSource && !isSelectedForSwap && <circle cx={0} cy={0} r={R + 3} fill="none" stroke="#f97316" strokeWidth={1.5} strokeDasharray="3 2" />}

        {/* Drag source indicator badge */}
        {isActiveDragSource && (
          <text x={R + 8} y={-R - 8} textAnchor="start" fontSize={10} fontWeight="700" fill="#fbbf24" style={{ textShadow: '0 1px 3px rgba(0,0,0,0.8)', fontFamily: 'var(--font-display, sans-serif)' }}>
            DRAGGING
          </text>
        )}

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
        <text x={0} y={-R - 6} textAnchor="middle" fontSize={9} fontWeight="600" fill={isOop ? '#fb923c' : isActiveDragSource ? '#fbbf24' : isSelectedForSwap ? '#4ade80' : 'rgba(255,255,255,0.7)'}>
          {roleDisplay}
        </text>

        {/* Player name below circle */}
        {displayName && (
          <text
            x={0} y={R + 14} textAnchor="middle" fontSize={10} fontWeight="600"
            fill="rgba(255,255,255,0.92)" style={{ textShadow: '0 1px 3px rgba(0,0,0,0.8)' }}
          >
            {displayName.length > 12 ? `${displayName.slice(0, 11)}...` : displayName}
          </text>
        )}
      </g>
    </g>
  );
}
export default function TacticalPitch({
  phase,
  formation,
  assignments,
  players,
  selectedSlotId,
  onSelectSlot,
  onMovePlayer,
  onDropPlayerToSlot,
  visualMode,
  showOverlays = [],
  clubColors,
  // For transition view
  ipFormation,
  ipAssignments,
  oopFormation,
  oopAssignments,
  transitionProgress = 0,
  // Swap mode
  swapMode = 'idle',
  swapSelection = null,
  onSwapSelect,
  onSwapConfirm,
  onSwapCancel,
  // Pool players for drag-to-assign
  poolPlayers = [],
  onAssignPoolPlayer,
}: TacticalPitchProps) {
  const [draggingSlotId, setDraggingSlotId] = useState<string | null>(null);
  const [animProgress, setAnimProgress] = useState(0);

  // Animate transition progress
  React.useEffect(() => {
    if (visualMode === 'transition') {
      const timer = setInterval(() => {
        setAnimProgress(p => (p >= 1 ? 0 : p + 0.008)); // ~2 min cycle
      }, 50);
      return () => clearInterval(timer);
    } else {
      setAnimProgress(0);
    }
  }, [visualMode]);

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
    slotId: s.id,
  }));

  // Compute IP and OOP slots for transition morph
  const ipSlots = React.useMemo(() => {
    if (!ipFormation) return undefined;
    return ipFormation.slots.map(s => {
      const { x, y } = toSvg(s.x, s.y);
      return { ...s, svgX: x, svgY: y, slotId: s.id };
    }).map(s => ({
      x: s.svgX,
      y: s.svgY,
      group: groupFromPosition(s.position),
      position: s.position,
      slotId: s.id,
      roleId: ipAssignments?.find(a => a.slotId === s.id)?.roleId,
      duty: ipAssignments?.find(a => a.slotId === s.id)?.duty,
    }));
  }, [ipFormation, ipAssignments]);

  const oopSlots = React.useMemo(() => {
    if (!oopFormation) return undefined;
    return oopFormation.slots.map(s => {
      const { x, y } = toSvg(s.x, s.y);
      return { ...s, svgX: x, svgY: y, slotId: s.id };
    }).map(s => ({
      x: s.svgX,
      y: s.svgY,
      group: groupFromPosition(s.position),
      position: s.position,
      slotId: s.id,
      roleId: oopAssignments?.find(a => a.slotId === s.id)?.roleId,
      duty: oopAssignments?.find(a => a.slotId === s.id)?.duty,
    }));
  }, [oopFormation, oopAssignments]);

  // Handle swap selection
  const handleSwapSelect = (slotId: string) => {
    if (swapMode === 'selecting_first') {
      const assignment = assignmentMap[slotId];
      if (assignment?.playerId) {
        onSwapSelect?.(slotId);
      }
    } else if (swapMode === 'selecting_second' && swapSelection !== null && slotId !== swapSelection) {
      onSwapConfirm?.(swapSelection, slotId);
    }
  };

  // Handle pool player drop
  const handlePoolDrop = (playerId: string, slotId: string) => {
    if (onAssignPoolPlayer) {
      onAssignPoolPlayer(playerId, slotId);
    }
  };

  // Get unassigned pool players
  const assignedPlayerIds = new Set(assignments.map(a => a.playerId).filter(Boolean));
  const availablePoolPlayers = poolPlayers.filter(p => !assignedPlayerIds.has(p.id));

  return (
    <div className={cn('relative w-full h-full min-h-[600px] flex items-center justify-center select-none')}>
      <svg viewBox={`0 0 ${VB_W} ${VB_H}`} preserveAspectRatio="xMidYMid meet" className="w-full h-full max-h-[90vh] drop-shadow-2xl">
        <defs>
          <marker id="arrowhead" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
            <path d="M 0 0 L 6 3 L 0 6 Z" fill="rgba(255,255,255,0.5)" />
          </marker>
          {/* Clip path for pitch bounds - prevents overlays from exceeding pitch boundaries */}
          <clipPath id="pitchClip">
            <rect x={PITCH_LEFT} y={PITCH_TOP} width={PITCH_WIDTH} height={PITCH_HEIGHT} />
          </clipPath>
        </defs>

        <PitchBackground />

        <AnimatePresence>
          <PitchOverlays
            key={visualMode}
            visualMode={visualMode}
            showOverlays={showOverlays}
            slots={overlaySlots}
            ipSlots={ipSlots}
            oopSlots={oopSlots}
            transitionProgress={animProgress}
          />
        </AnimatePresence>

        {/* Only show player markers in non-transition modes */}
        {visualMode !== 'transition' && slotCoords.map(slot => {
          const assignment = assignmentMap[slot.id];
          const player = assignment?.playerId ? playerMap[assignment.playerId] : undefined;
          const isEmptySlot = !player;
          return (
            <PlayerMarker
              key={slot.id}
              slot={slot}
              assignment={assignment}
              player={player}
              selected={selectedSlotId === slot.id}
              isDragging={draggingSlotId === slot.id}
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
              // Swap mode
              swapMode={swapMode}
              swapSelection={swapSelection}
              onSwapSelect={handleSwapSelect}
              // Pool player assignment
              isPoolDragTarget={isEmptySlot}
              onPoolDrop={(playerId) => handlePoolDrop(playerId, slot.id)}
            />
          );
        })}
      </svg>
    </div>
  );
}