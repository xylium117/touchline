'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FormationDefinition,
  PlayerAssignment,
  POSITION_COLORS,
  PositionGroup,
  getRoleDef,
  getDefaultRole,
  TeamInstructionState,
  Duty,
  RoleDefinition,
} from '@/lib/tactics';
import { cn } from '@/lib/utils';
import {
  Play,
  Pause,
  RotateCcw,
  Sparkles,
  Shield,
  Zap,
  Activity,
  ArrowRight,
  Maximize2,
  Sliders,
} from 'lucide-react';

export type VisualizationMode =
  | 'formation'
  | 'passing_lanes'
  | 'pressing_zones'
  | 'coverage'
  | 'movement'
  | 'transition';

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
  onSelectVisualMode?: (mode: VisualizationMode) => void;
  showOverlays?: string[];
  clubColors?: { primary: string; secondary: string };
  // For transition view
  ipFormation?: FormationDefinition;
  ipAssignments?: PlayerAssignment[];
  oopFormation?: FormationDefinition;
  oopAssignments?: PlayerAssignment[];
  transitionProgress?: number; // 0-1 animation progress
  teamInstructions?: TeamInstructionState;
  // Swap mode
  swapMode?: SwapModeState;
  swapSelection?: { type: 'slot'; id: string } | { type: 'player'; id: string } | null;
  onSwapSelect?: (selection: { type: 'slot'; id: string } | { type: 'player'; id: string }) => void;
  onSwapConfirm?: (
    first: { type: 'slot'; id: string } | { type: 'player'; id: string },
    second: { type: 'slot'; id: string } | { type: 'player'; id: string }
  ) => void;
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
const PITCH_WIDTH = PITCH_RIGHT - PITCH_LEFT; // 990
const PITCH_HEIGHT = PITCH_BOTTOM - PITCH_TOP; // 600

// Formation coords: x=10-90 (left-right), y=5-95 (opp goal-own goal)
// Landscape: team attacks LEFT (decreasing x)
// portrait y (vertical, 0=opp goal, 100=own goal) → landscape x (horizontal, left=opponent goal, right=own goal)
// portrait x (horizontal, 0=left touchline, 100=right touchline) → landscape y (vertical, top=left, bottom=right)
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
  const stripeW = pitchWidth / 16;
  const lp = { stroke: 'rgba(255,255,255,0.4)', strokeWidth: 1.5, fill: 'none' };
  const hW = VB_W / 2;
  const hH = VB_H / 2;

  return (
    <g>
      {/* Grass stripes - vertical bands in landscape */}
      {Array.from({ length: 16 }, (_, i) => (
        <rect
          key={i}
          x={pitchLeft + i * stripeW}
          y={pitchTop}
          width={stripeW}
          height={pitchHeight}
          fill={i % 2 === 0 ? '#134e26' : '#185d2e'}
        />
      ))}
      {/* Outer Pitch Border */}
      <rect x={pitchLeft} y={pitchTop} width={pitchRight - pitchLeft} height={pitchHeight} {...lp} strokeWidth={2} />
      {/* Halfway line */}
      <line x1={hW} y1={pitchTop} x2={hW} y2={pitchBottom} {...lp} />
      {/* Center circle & dot */}
      <circle cx={hW} cy={hH} r={91} {...lp} />
      <circle cx={hW} cy={hH} r={4.5} fill="rgba(255,255,255,0.7)" />
      {/* Left goal & penalty area (Opponent Goal in landscape) */}
      <rect x={pitchLeft} y={165} width={130} height={350} {...lp} />
      <rect x={pitchLeft} y={255} width={50} height={170} {...lp} />
      <circle cx={170} cy={hH} r={4.5} fill="rgba(255,255,255,0.7)" />
      <path d={`M 170 ${hH - 60} A 70 70 0 0 0 170 ${hH + 60}`} {...lp} />
      <rect x={26} y={hH - 68} width={14} height={136} fill="rgba(255,255,255,0.15)" stroke="rgba(255,255,255,0.8)" strokeWidth={1.5} />
      {/* Right goal & penalty area (Own Goal in landscape) */}
      <rect x={pitchRight - 130} y={165} width={130} height={350} {...lp} />
      <rect x={pitchRight - 50} y={255} width={50} height={170} {...lp} />
      <circle cx={VB_W - 170} cy={hH} r={4.5} fill="rgba(255,255,255,0.7)" />
      <path d={`M ${VB_W - 170} ${hH - 60} A 70 70 0 0 1 ${VB_W - 170} ${hH + 60}`} {...lp} />
      <rect x={pitchRight - 14} y={hH - 68} width={14} height={136} fill="rgba(255,255,255,0.15)" stroke="rgba(255,255,255,0.8)" strokeWidth={1.5} />
      {/* Corner arcs */}
      <path
        d={`M ${pitchLeft + 20} ${pitchTop} A 20 20 0 0 1 ${pitchLeft} ${pitchTop + 20}
            M ${pitchLeft} ${pitchBottom - 20} A 20 20 0 0 1 ${pitchLeft + 20} ${pitchBottom}
            M ${pitchRight - 20} ${pitchTop} A 20 20 0 0 0 ${pitchRight} ${pitchTop + 20}
            M ${pitchRight} ${pitchBottom - 20} A 20 20 0 0 0 ${pitchRight - 20} ${pitchBottom}`}
        {...lp}
      />
    </g>
  );
}

interface EnhancedSlot {
  x: number;
  y: number;
  group: PositionGroup;
  position: string;
  slotId: string;
  roleId: string;
  duty: Duty;
  instructions: string[];
  playerId?: string;
  playerName?: string;
  shirtNumber?: number;
  roleDef?: RoleDefinition;
  isPlaymaker: boolean;
  isAttacker: boolean;
  isDefender: boolean;
  pressingIntensity: number; // 0-1 scale
  coverageRadius: number; // in SVG pixels
  runPattern:
    | 'none'
    | 'overlap'
    | 'underlap'
    | 'cut_inside'
    | 'half_space'
    | 'late_box'
    | 'hold_line'
    | 'drop_deep'
    | 'sweep'
    | 'cover'
    | 'in_behind'
    | 'channel'
    | 'split_build_up';
  passingWeight: number; // how many connections
  passingStyle: 'progressive' | 'recycle' | 'direct' | 'wide';
}

const ROLE_OVERLAY_CONFIG: Record<
  string,
  {
    pressingRadius: number;
    coverageRadius: number;
    pressingIntensity: number;
    runPattern: EnhancedSlot['runPattern'];
    passingWeight: number;
    passingStyle: EnhancedSlot['passingStyle'];
    isPlaymaker: boolean;
  }
> = {
  // GK
  goalkeeper: { pressingRadius: 60, coverageRadius: 80, pressingIntensity: 0.1, runPattern: 'none', passingWeight: 2, passingStyle: 'recycle', isPlaymaker: false },
  sweeper_keeper: { pressingRadius: 180, coverageRadius: 160, pressingIntensity: 0.55, runPattern: 'sweep', passingWeight: 3, passingStyle: 'direct', isPlaymaker: false },
  bpd: { pressingRadius: 130, coverageRadius: 130, pressingIntensity: 0.3, runPattern: 'sweep', passingWeight: 4, passingStyle: 'progressive', isPlaymaker: true },
  // CB
  central_defender: { pressingRadius: 110, coverageRadius: 120, pressingIntensity: 0.35, runPattern: 'channel', passingWeight: 2, passingStyle: 'recycle', isPlaymaker: false },
  bpd_cb: { pressingRadius: 120, coverageRadius: 130, pressingIntensity: 0.45, runPattern: 'channel', passingWeight: 4, passingStyle: 'progressive', isPlaymaker: true },
  stopper: { pressingRadius: 160, coverageRadius: 100, pressingIntensity: 0.8, runPattern: 'cover', passingWeight: 2, passingStyle: 'direct', isPlaymaker: false },
  libero: { pressingRadius: 140, coverageRadius: 150, pressingIntensity: 0.55, runPattern: 'channel', passingWeight: 5, passingStyle: 'progressive', isPlaymaker: true },
  cover: { pressingRadius: 80, coverageRadius: 140, pressingIntensity: 0.25, runPattern: 'cover', passingWeight: 2, passingStyle: 'recycle', isPlaymaker: false },
  // FB/WB
  fullback: { pressingRadius: 120, coverageRadius: 130, pressingIntensity: 0.45, runPattern: 'overlap', passingWeight: 3, passingStyle: 'wide', isPlaymaker: false },
  wingback: { pressingRadius: 140, coverageRadius: 140, pressingIntensity: 0.65, runPattern: 'overlap', passingWeight: 4, passingStyle: 'wide', isPlaymaker: false },
  complete_wingback: { pressingRadius: 150, coverageRadius: 150, pressingIntensity: 0.75, runPattern: 'overlap', passingWeight: 5, passingStyle: 'wide', isPlaymaker: false },
  inverted_fullback: { pressingRadius: 130, coverageRadius: 130, pressingIntensity: 0.5, runPattern: 'underlap', passingWeight: 4, passingStyle: 'progressive', isPlaymaker: false },
  inverted_wingback: { pressingRadius: 140, coverageRadius: 140, pressingIntensity: 0.65, runPattern: 'underlap', passingWeight: 4, passingStyle: 'progressive', isPlaymaker: false },
  // CDM
  defensive_mid: { pressingRadius: 140, coverageRadius: 150, pressingIntensity: 0.55, runPattern: 'cover', passingWeight: 3, passingStyle: 'recycle', isPlaymaker: false },
  anchor: { pressingRadius: 120, coverageRadius: 160, pressingIntensity: 0.4, runPattern: 'cover', passingWeight: 2, passingStyle: 'recycle', isPlaymaker: false },
  half_back: { pressingRadius: 130, coverageRadius: 150, pressingIntensity: 0.45, runPattern: 'drop_deep', passingWeight: 3, passingStyle: 'progressive', isPlaymaker: false },
  dlp_deep: { pressingRadius: 110, coverageRadius: 130, pressingIntensity: 0.35, runPattern: 'cover', passingWeight: 6, passingStyle: 'progressive', isPlaymaker: true },
  regista: { pressingRadius: 110, coverageRadius: 120, pressingIntensity: 0.3, runPattern: 'half_space', passingWeight: 7, passingStyle: 'direct', isPlaymaker: true },
  bwm: { pressingRadius: 180, coverageRadius: 140, pressingIntensity: 0.9, runPattern: 'cover', passingWeight: 3, passingStyle: 'direct', isPlaymaker: false },
  // CM
  cm_central: { pressingRadius: 130, coverageRadius: 130, pressingIntensity: 0.55, runPattern: 'late_box', passingWeight: 4, passingStyle: 'recycle', isPlaymaker: false },
  box_to_box: { pressingRadius: 160, coverageRadius: 150, pressingIntensity: 0.8, runPattern: 'late_box', passingWeight: 5, passingStyle: 'progressive', isPlaymaker: false },
  mezzala: { pressingRadius: 140, coverageRadius: 130, pressingIntensity: 0.65, runPattern: 'half_space', passingWeight: 5, passingStyle: 'progressive', isPlaymaker: false },
  carrilero: { pressingRadius: 130, coverageRadius: 150, pressingIntensity: 0.6, runPattern: 'cover', passingWeight: 3, passingStyle: 'wide', isPlaymaker: false },
  adv_playmaker: { pressingRadius: 120, coverageRadius: 110, pressingIntensity: 0.45, runPattern: 'half_space', passingWeight: 7, passingStyle: 'progressive', isPlaymaker: true },
  // CAM
  shadow_striker: { pressingRadius: 140, coverageRadius: 90, pressingIntensity: 0.75, runPattern: 'in_behind', passingWeight: 4, passingStyle: 'direct', isPlaymaker: false },
  trequartista: { pressingRadius: 90, coverageRadius: 80, pressingIntensity: 0.3, runPattern: 'half_space', passingWeight: 6, passingStyle: 'direct', isPlaymaker: true },
  enganche: { pressingRadius: 80, coverageRadius: 80, pressingIntensity: 0.25, runPattern: 'drop_deep', passingWeight: 5, passingStyle: 'progressive', isPlaymaker: true },
  // Wingers
  winger: { pressingRadius: 130, coverageRadius: 110, pressingIntensity: 0.55, runPattern: 'overlap', passingWeight: 4, passingStyle: 'wide', isPlaymaker: false },
  inside_forward: { pressingRadius: 130, coverageRadius: 100, pressingIntensity: 0.65, runPattern: 'cut_inside', passingWeight: 4, passingStyle: 'direct', isPlaymaker: false },
  inverted_winger: { pressingRadius: 120, coverageRadius: 100, pressingIntensity: 0.6, runPattern: 'cut_inside', passingWeight: 4, passingStyle: 'direct', isPlaymaker: false },
  wide_playmaker: { pressingRadius: 110, coverageRadius: 120, pressingIntensity: 0.45, runPattern: 'underlap', passingWeight: 5, passingStyle: 'progressive', isPlaymaker: true },
  // ST
  advanced_forward: { pressingRadius: 160, coverageRadius: 70, pressingIntensity: 0.85, runPattern: 'in_behind', passingWeight: 3, passingStyle: 'direct', isPlaymaker: false },
  complete_forward: { pressingRadius: 150, coverageRadius: 90, pressingIntensity: 0.75, runPattern: 'in_behind', passingWeight: 4, passingStyle: 'direct', isPlaymaker: false },
  deep_lying_forward: { pressingRadius: 140, coverageRadius: 110, pressingIntensity: 0.65, runPattern: 'drop_deep', passingWeight: 5, passingStyle: 'progressive', isPlaymaker: false },
  pressing_forward: { pressingRadius: 190, coverageRadius: 80, pressingIntensity: 1.0, runPattern: 'in_behind', passingWeight: 3, passingStyle: 'direct', isPlaymaker: false },
  target_forward: { pressingRadius: 110, coverageRadius: 80, pressingIntensity: 0.5, runPattern: 'hold_line', passingWeight: 3, passingStyle: 'direct', isPlaymaker: false },
  poacher: { pressingRadius: 110, coverageRadius: 60, pressingIntensity: 0.4, runPattern: 'in_behind', passingWeight: 2, passingStyle: 'direct', isPlaymaker: false },
  false_nine: { pressingRadius: 140, coverageRadius: 110, pressingIntensity: 0.65, runPattern: 'drop_deep', passingWeight: 6, passingStyle: 'progressive', isPlaymaker: true },
};

function getEnhancedSlots(
  rawSlots: Array<{
    x: number;
    y: number;
    group: PositionGroup;
    position: string;
    slotId: string;
    roleId?: string;
    duty?: Duty;
    instructions?: string[];
    playerId?: string;
    playerName?: string;
    shirtNumber?: number;
  }>,
  teamInstructions?: TeamInstructionState,
  phase: 'ip' | 'oop' | 'transition' = 'ip'
): EnhancedSlot[] {
  return rawSlots.map(s => {
    const roleId = s.roleId || getDefaultRole(s.position);
    const baseConfig = ROLE_OVERLAY_CONFIG[roleId] || ROLE_OVERLAY_CONFIG.cm_central;
    const roleDef = getRoleDef(roleId);
    const instructions = s.instructions || [];
    const isAtt = s.group === 'ATT';
    const isDef = s.group === 'DEF';
    const isMid = s.group === 'MID';
    const isTop = s.y < VB_H / 2; // Left side of pitch (top in landscape)

    // Dynamic Team Instructions Impact
    const ipToggles = teamInstructions?.ipToggles || {};
    const oopSliders = teamInstructions?.oopSliders || {};
    const ipSliders = teamInstructions?.ipSliders || {};

    // Determine Run Pattern
    let pattern = baseConfig.runPattern;

    // Check individual player instructions overrides
    if (instructions.includes('cut_inside')) {
      pattern = 'cut_inside';
    } else if (instructions.includes('get_further_fwd')) {
      pattern = isAtt ? 'in_behind' : 'late_box';
    } else if (instructions.includes('move_to_channels')) {
      pattern = 'half_space';
    } else if (instructions.includes('hold_position')) {
      pattern = 'hold_line';
    } else if (instructions.includes('run_wide')) {
      pattern = 'overlap';
    } else {
      // Check team instruction toggles
      if (['RB', 'RWB', 'LB', 'LWB'].includes(s.position)) {
        const isRight = s.position.startsWith('R');
        if (isRight && ipToggles.underlap_right) pattern = 'underlap';
        else if (!isRight && ipToggles.underlap_left) pattern = 'underlap';
        else if (isRight && ipToggles.overlap_right) pattern = 'overlap';
        else if (!isRight && ipToggles.overlap_left) pattern = 'overlap';
      }
      if (s.position === 'CB' && ipToggles.play_out_back) {
        pattern = 'split_build_up';
      }
      if (['LW', 'RW', 'LM', 'RM'].includes(s.position) && ipToggles.work_into_box) {
        pattern = 'cut_inside';
      }
    }

    // Duty Adjustments
    let pressingMult = 1.0;
    let coverageMult = 1.0;
    if (s.duty === 'attack') {
      pressingMult = 1.25;
      coverageMult = 0.85;
      if (pattern === 'channel') pattern = 'late_box';
    } else if (s.duty === 'defend') {
      pressingMult = 0.8;
      coverageMult = 1.25;
      if (pattern === 'overlap' && s.group === 'DEF') pattern = 'cover';
    }

    // Team Pressing Slider (1-20)
    const teamPressSlider = oopSliders.pressing ?? 10;
    const teamPressFactor = 0.6 + (teamPressSlider / 20) * 0.8; // 0.64 to 1.4

    // Horizontal position bonus (further forward = more pressing intensity)
    const forwardFactor = Math.max(0.6, 1.4 - s.x / VB_W);

    const calculatedPressing = Math.min(
      1,
      baseConfig.pressingIntensity * pressingMult * teamPressFactor * forwardFactor
    );

    return {
      ...s,
      roleId,
      duty: s.duty || 'support',
      instructions,
      roleDef,
      isPlaymaker: baseConfig.isPlaymaker || ['dlp_deep', 'adv_playmaker', 'regista', 'false_nine', 'libero'].includes(roleId),
      isAttacker: isAtt || (isMid && ['late_box', 'in_behind', 'half_space'].includes(pattern)),
      isDefender: isDef || ['anchor', 'half_back', 'cover'].includes(pattern),
      pressingIntensity: calculatedPressing,
      coverageRadius: baseConfig.coverageRadius * coverageMult * (1 + (10 - (oopSliders.def_width ?? 10)) * 0.03),
      runPattern: pattern,
      passingWeight: baseConfig.passingWeight + (ipSliders.directness && ipSliders.directness > 14 ? 1 : 0),
      passingStyle: baseConfig.passingStyle,
    };
  });
}

function cubicBezier(
  x1: number,
  y1: number,
  cx1: number,
  cy1: number,
  cx2: number,
  cy2: number,
  x2: number,
  y2: number
): string {
  return `M ${x1} ${y1} C ${cx1} ${cy1} ${cx2} ${cy2} ${x2} ${y2}`;
}

function quadraticBezier(x1: number, y1: number, mx: number, my: number, x2: number, y2: number): string {
  return `M ${x1} ${y1} Q ${mx} ${my} ${x2} ${y2}`;
}

interface PassingLane {
  from: EnhancedSlot;
  to: EnhancedSlot;
  weight: number;
  style: 'progressive' | 'recycle' | 'direct' | 'wide' | 'switch';
  isBackward: boolean;
  isSideways: boolean;
}

interface PassingTriangle {
  p1: EnhancedSlot;
  p2: EnhancedSlot;
  p3: EnhancedSlot;
}

function computePassingLanes(slots: EnhancedSlot[], teamInstructions?: TeamInstructionState): {
  lanes: PassingLane[];
  triangles: PassingTriangle[];
} {
  const lanes: PassingLane[] = [];
  const directness = teamInstructions?.ipSliders?.directness ?? 10;
  const directnessMult = 0.7 + (directness / 20) * 0.6; // 0.7 to 1.3

  for (let i = 0; i < slots.length; i++) {
    for (let j = i + 1; j < slots.length; j++) {
      const a = slots[i];
      const b = slots[j];

      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const maxDist = VB_W * 0.42;

      if (dist > maxDist) continue;

      // In landscape: team attacks towards decreasing x (left)
      const forwardGain = a.x - b.x; // >0 means passing towards opponent goal
      const lateralDistance = Math.abs(dy);

      const playmakerBonus = (a.isPlaymaker ? 1.4 : 1) * (b.isPlaymaker ? 1.2 : 1);

      let style: PassingLane['style'] = 'progressive';
      let isBackward = false;
      let isSideways = false;

      if (forwardGain < -20) {
        style = 'recycle';
        isBackward = true;
      } else if (lateralDistance > 220) {
        style = 'switch';
      } else if (Math.abs(forwardGain) < 35 && lateralDistance > 60) {
        style = 'wide';
        isSideways = true;
      } else if (forwardGain > 65) {
        style = 'direct';
      }

      // Positional affinities
      let posAffinity = 1.0;
      if (a.group === 'GK' && (b.group === 'DEF' || b.group === 'MID')) posAffinity = 1.6;
      if (a.group === 'DEF' && b.group === 'MID') posAffinity = 1.5;
      if (a.group === 'MID' && b.group === 'ATT') posAffinity = 1.5;
      if (a.group === 'MID' && b.group === 'MID') posAffinity = 1.4;
      if (a.group === 'ATT' && b.group === 'ATT') posAffinity = 1.3;

      let weight =
        (1 - dist / maxDist) *
        playmakerBonus *
        posAffinity *
        ((a.passingWeight + b.passingWeight) / 8);

      if (style === 'direct') weight *= directnessMult;
      if (style === 'recycle' && directness > 15) weight *= 0.7;

      if (weight < 0.22) continue;

      lanes.push({
        from: a,
        to: b,
        weight: Math.min(1, weight),
        style,
        isBackward,
        isSideways,
      });
    }
  }

  // Detect Passing Triangles (Rondos)
  const triangles: PassingTriangle[] = [];
  const outfield = slots.filter(s => s.group !== 'GK');
  for (let i = 0; i < outfield.length; i++) {
    for (let j = i + 1; j < outfield.length; j++) {
      for (let k = j + 1; k < outfield.length; k++) {
        const p1 = outfield[i];
        const p2 = outfield[j];
        const p3 = outfield[k];

        const d12 = Math.hypot(p1.x - p2.x, p1.y - p2.y);
        const d23 = Math.hypot(p2.x - p3.x, p2.y - p3.y);
        const d31 = Math.hypot(p3.x - p1.x, p3.y - p1.y);

        if (d12 < 240 && d23 < 240 && d31 < 240) {
          triangles.push({ p1, p2, p3 });
        }
      }
    }
  }

  return { lanes, triangles: triangles.slice(0, 6) };
}

interface MovementRun {
  slot: EnhancedSlot;
  path: string;
  color: string;
  markerId: string;
  strokeWidth: number;
  dashArray: string;
  label: string;
  targetX: number;
  targetY: number;
  midX: number;
  midY: number;
}

function computeMovementRuns(slots: EnhancedSlot[], teamInstructions?: TeamInstructionState): MovementRun[] {
  const runs: MovementRun[] = [];
  const tempo = teamInstructions?.ipSliders?.tempo ?? 10;
  const directness = teamInstructions?.ipSliders?.directness ?? 10;
  const runDistFactor = 0.85 + (directness / 20) * 0.35; // 0.85 to 1.2

  slots.forEach(s => {
    if (s.group === 'GK' && s.runPattern !== 'sweep') return;

    const startX = s.x;
    const startY = s.y;
    const isTop = s.y < VB_H / 2; // Left side
    const sign = isTop ? -1 : 1;

    let path = '';
    let color = '#fbbf24'; // Amber default
    let markerId = 'arrow-amber';
    let strokeWidth = 2.8;
    let dashArray = '7 4';
    let label = '';
    let targetX = startX;
    let targetY = startY;
    let midX = startX;
    let midY = startY;

    switch (s.runPattern) {
      case 'overlap': {
        // High surge along touchline
        targetX = Math.max(70, startX - 250 * runDistFactor);
        targetY = isTop ? 65 : VB_H - 65;
        const ctrlX = (startX + targetX) / 2 + 15;
        const ctrlY = startY + sign * 35;
        path = quadraticBezier(startX, startY, ctrlX, ctrlY, targetX, targetY);
        color = '#10b981'; // Emerald
        markerId = 'arrow-emerald';
        label = s.group === 'DEF' ? `Overlap (${s.position})` : 'Touchline Sprint';
        midX = ctrlX;
        midY = ctrlY;
        break;
      }
      case 'underlap': {
        // Inverted run cutting into half-space
        targetX = Math.max(90, startX - 210 * runDistFactor);
        targetY = isTop ? 220 : VB_H - 220; // Drifts towards center
        const ctrlX = startX - 70;
        const ctrlY = startY + sign * (-25);
        path = quadraticBezier(startX, startY, ctrlX, ctrlY, targetX, targetY);
        color = '#a855f7'; // Purple
        markerId = 'arrow-purple';
        label = `Underlap (${s.position})`;
        midX = ctrlX;
        midY = ctrlY;
        break;
      }
      case 'cut_inside': {
        // Diagonal cut towards penalty box
        targetX = Math.max(65, startX - 220 * runDistFactor);
        targetY = isTop ? 280 : VB_H - 280;
        const ctrlX = startX - 85;
        const ctrlY = startY + sign * (-55);
        path = quadraticBezier(startX, startY, ctrlX, ctrlY, targetX, targetY);
        color = '#f43f5e'; // Rose
        markerId = 'arrow-rose';
        label = `Cut Inside (${s.position})`;
        midX = ctrlX;
        midY = ctrlY;
        break;
      }
      case 'half_space': {
        // Mezzala / AP channel surge
        targetX = Math.max(100, startX - 200 * runDistFactor);
        targetY = isTop ? 200 : VB_H - 200;
        const ctrlX = startX - 80;
        const ctrlY = (startY + targetY) / 2 + sign * 15;
        path = quadraticBezier(startX, startY, ctrlX, ctrlY, targetX, targetY);
        color = '#06b6d4'; // Cyan
        markerId = 'arrow-cyan';
        label = 'Half-Space Surge';
        midX = ctrlX;
        midY = ctrlY;
        break;
      }
      case 'late_box': {
        // BBM box-to-box arrival
        targetX = Math.max(75, startX - 240 * runDistFactor);
        targetY = startY + (isTop ? 25 : -25);
        const ctrlX = startX - 100;
        const ctrlY = startY + (isTop ? 10 : -10);
        path = quadraticBezier(startX, startY, ctrlX, ctrlY, targetX, targetY);
        color = '#38bdf8'; // Sky Blue
        markerId = 'arrow-blue';
        label = `Box Arrival (${s.position})`;
        midX = ctrlX;
        midY = ctrlY;
        break;
      }
      case 'in_behind': {
        // Striker piercing run
        targetX = Math.max(50, startX - 180 * runDistFactor);
        targetY = startY + (isTop ? -20 : 20);
        const ctrlX = startX - 70;
        const ctrlY = startY;
        path = quadraticBezier(startX, startY, ctrlX, ctrlY, targetX, targetY);
        color = '#f59e0b'; // Amber
        markerId = 'arrow-amber';
        label = `In Behind (${s.position})`;
        midX = ctrlX;
        midY = ctrlY;
        break;
      }
      case 'drop_deep': {
        // False 9 dropping deep to create space (positive x = dropping towards own half!)
        targetX = Math.min(540, startX + 110);
        targetY = startY;
        const ctrlX = (startX + targetX) / 2;
        const ctrlY = startY + sign * 25;
        path = quadraticBezier(startX, startY, ctrlX, ctrlY, targetX, targetY);
        color = '#ec4899'; // Pink
        markerId = 'arrow-rose';
        label = `Drop Deep (${s.position})`;
        midX = ctrlX;
        midY = ctrlY;
        break;
      }
      case 'hold_line': {
        // Target forward holding defender
        targetX = Math.max(45, startX - 40);
        targetY = startY;
        path = `M ${startX} ${startY} L ${targetX} ${targetY}`;
        color = '#eab308'; // Yellow
        markerId = 'arrow-amber';
        label = 'Pin Defender';
        midX = (startX + targetX) / 2;
        midY = startY;
        break;
      }
      case 'split_build_up': {
        // CB splitting wide for build-up
        targetX = startX + 25;
        targetY = startY + sign * 75;
        path = quadraticBezier(startX, startY, startX + 10, targetY, targetX, targetY);
        color = '#10b981';
        markerId = 'arrow-emerald';
        label = 'Split Build-Up';
        midX = (startX + targetX) / 2;
        midY = (startY + targetY) / 2;
        break;
      }
      case 'channel': {
        // BPD/Libero progressive carry
        targetX = startX - 130 * runDistFactor;
        targetY = startY;
        path = `M ${startX} ${startY} L ${targetX} ${targetY}`;
        color = '#06b6d4';
        markerId = 'arrow-cyan';
        label = 'Progressive Carry';
        midX = (startX + targetX) / 2;
        midY = startY;
        break;
      }
      case 'cover': {
        // Defensive sliding cover
        targetX = startX + 45;
        targetY = startY + sign * 45;
        path = quadraticBezier(startX, startY, startX + 20, startY + sign * 20, targetX, targetY);
        color = '#64748b'; // Slate
        markerId = 'arrow-white';
        label = 'Rest Defense';
        midX = (startX + targetX) / 2;
        midY = (startY + targetY) / 2;
        break;
      }
      case 'sweep': {
        // Sweeper keeper
        targetX = startX - 95;
        targetY = startY;
        path = `M ${startX} ${startY} L ${targetX} ${targetY}`;
        color = '#fbbf24';
        markerId = 'arrow-amber';
        label = 'Sweeper Line';
        midX = (startX + targetX) / 2;
        midY = startY;
        break;
      }
      default: {
        // Gentle tactical support vector
        targetX = startX - 80 * runDistFactor;
        targetY = startY;
        path = `M ${startX} ${startY} L ${targetX} ${targetY}`;
        color = '#94a3b8';
        markerId = 'arrow-white';
        label = 'Support';
        midX = (startX + targetX) / 2;
        midY = startY;
      }
    }

    if (path) {
      runs.push({
        slot: s,
        path,
        color,
        markerId,
        strokeWidth,
        dashArray,
        label,
        targetX,
        targetY,
        midX,
        midY,
      });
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
  teamInstructions,
  phase,
  transitionProgress = 0,
}: {
  slots: Array<{
    x: number;
    y: number;
    group: PositionGroup;
    position: string;
    slotId: string;
    roleId?: string;
    duty?: Duty;
    instructions?: string[];
    playerId?: string;
    playerName?: string;
    shirtNumber?: number;
  }>;
  visualMode: VisualizationMode;
  showOverlays?: string[];
  ipSlots?: Array<{
    x: number;
    y: number;
    group: PositionGroup;
    position: string;
    slotId: string;
    roleId?: string;
    duty?: Duty;
    playerId?: string;
    playerName?: string;
    shirtNumber?: number;
  }>;
  oopSlots?: Array<{
    x: number;
    y: number;
    group: PositionGroup;
    position: string;
    slotId: string;
    roleId?: string;
    duty?: Duty;
    playerId?: string;
    playerName?: string;
    shirtNumber?: number;
  }>;
  teamInstructions?: TeamInstructionState;
  phase: 'ip' | 'oop' | 'transition';
  transitionProgress?: number;
}) {
  const showLanes =
    visualMode === 'passing_lanes' || showOverlays.includes('passing') || showOverlays.includes('passing_lanes');
  const showZones =
    visualMode === 'pressing_zones' ||
    showOverlays.includes('zones') ||
    showOverlays.includes('pressing_zones');
  const showCompactness = showOverlays.includes('compactness');
  const showCoverage = visualMode === 'coverage' || showOverlays.includes('coverage');
  const showMovement =
    visualMode === 'movement' || showOverlays.includes('arrows') || showOverlays.includes('movement');
  const isTransition = visualMode === 'transition';

  // Enhanced slots with tactical instructions
  const enhancedSlots = useMemo(
    () => getEnhancedSlots(slots, teamInstructions, phase),
    [slots, teamInstructions, phase]
  );

  const { lanes: passingLanes, triangles: passingTriangles } = useMemo(
    () => computePassingLanes(enhancedSlots, teamInstructions),
    [enhancedSlots, teamInstructions]
  );

  const movementRuns = useMemo(
    () => computeMovementRuns(enhancedSlots, teamInstructions),
    [enhancedSlots, teamInstructions]
  );

  // Landscape: own goal is at PITCH_RIGHT (~990), opponent goal at PITCH_LEFT (~30)
  // High defensive line pushes leftward (lower x). Deep line stays near right goal (higher x).
  const defLineSlider = teamInstructions?.oopSliders?.def_line ?? 10;
  const lineEngageSlider = teamInstructions?.oopSliders?.line_engage ?? 10;

  // def_line: 1 (deep) = 870, 20 (step up) = 610
  const defLineX = 870 - ((defLineSlider - 1) / 19) * 260;

  // line_engage: 1 (low block) = 540, 20 (high press) = 260
  const lineEngageX = 540 - ((lineEngageSlider - 1) / 19) * 280;

  interface TransitionMorph {
    fromX: number;
    fromY: number;
    toX: number;
    toY: number;
    fromSlotId: string;
    toSlotId: string;
    position: string;
    roleId?: string;
    playerName?: string;
    shirtNumber?: number;
    group: PositionGroup;
  }

  const transitionMorphs = useMemo((): TransitionMorph[] => {
    if (!ipSlots || !oopSlots) return [];

    const matchedOopSlotIds = new Set<string>();
    const morphs: TransitionMorph[] = [];

    // Step 1: Match by assigned playerId if available
    ipSlots.forEach(ip => {
      if (ip.playerId) {
        const oopMatch = oopSlots.find(
          o => !matchedOopSlotIds.has(o.slotId) && o.playerId && o.playerId === ip.playerId
        );
        if (oopMatch) {
          matchedOopSlotIds.add(oopMatch.slotId);
          morphs.push({
            fromX: ip.x,
            fromY: ip.y,
            toX: oopMatch.x,
            toY: oopMatch.y,
            fromSlotId: ip.slotId,
            toSlotId: oopMatch.slotId,
            position: ip.position,
            roleId: ip.roleId,
            playerName: ip.playerName,
            shirtNumber: ip.shirtNumber,
            group: ip.group,
          });
        }
      }
    });

    // Step 2: Match remaining by exact position string
    ipSlots.forEach(ip => {
      const alreadyMatched = morphs.some(m => m.fromSlotId === ip.slotId);
      if (alreadyMatched) return;

      const oopMatch = oopSlots.find(o => !matchedOopSlotIds.has(o.slotId) && o.position === ip.position);
      if (oopMatch) {
        matchedOopSlotIds.add(oopMatch.slotId);
        morphs.push({
          fromX: ip.x,
          fromY: ip.y,
          toX: oopMatch.x,
          toY: oopMatch.y,
          fromSlotId: ip.slotId,
          toSlotId: oopMatch.slotId,
          position: ip.position,
          roleId: ip.roleId,
          playerName: ip.playerName,
          shirtNumber: ip.shirtNumber,
          group: ip.group,
        });
      }
    });

    // Step 3: Match remaining by Position Group hierarchy
    ipSlots.forEach(ip => {
      const alreadyMatched = morphs.some(m => m.fromSlotId === ip.slotId);
      if (alreadyMatched) return;

      const groupMatch = oopSlots.find(o => !matchedOopSlotIds.has(o.slotId) && o.group === ip.group);
      if (groupMatch) {
        matchedOopSlotIds.add(groupMatch.slotId);
        morphs.push({
          fromX: ip.x,
          fromY: ip.y,
          toX: groupMatch.x,
          toY: groupMatch.y,
          fromSlotId: ip.slotId,
          toSlotId: groupMatch.slotId,
          position: ip.position,
          roleId: ip.roleId,
          playerName: ip.playerName,
          shirtNumber: ip.shirtNumber,
          group: ip.group,
        });
      } else {
        // Nearest available unmatched slot
        const fallback = oopSlots.find(o => !matchedOopSlotIds.has(o.slotId));
        if (fallback) {
          matchedOopSlotIds.add(fallback.slotId);
          morphs.push({
            fromX: ip.x,
            fromY: ip.y,
            toX: fallback.x,
            toY: fallback.y,
            fromSlotId: ip.slotId,
            toSlotId: fallback.slotId,
            position: ip.position,
            roleId: ip.roleId,
            playerName: ip.playerName,
            shirtNumber: ip.shirtNumber,
            group: ip.group,
          });
        }
      }
    });

    return morphs;
  }, [ipSlots, oopSlots]);

  return (
    <g>
      {/* ─── PASSING LANES OVERLAY ─── */}
      {showLanes && (
        <g clipPath="url(#pitchClip)">
          {/* Subtle Translucent Passing Triangles */}
          {passingTriangles.map((tri, idx) => (
            <polygon
              key={`tri-${idx}`}
              points={`${tri.p1.x},${tri.p1.y} ${tri.p2.x},${tri.p2.y} ${tri.p3.x},${tri.p3.y}`}
              fill="rgba(16, 185, 129, 0.08)"
              stroke="rgba(16, 185, 129, 0.35)"
              strokeWidth={1.2}
              strokeDasharray="4 3"
            />
          ))}

          {/* Dynamic Passing Lanes */}
          {passingLanes.map((lane, idx) => {
            const { from, to, weight, style, isBackward, isSideways } = lane;

            const midX = (from.x + to.x) / 2;
            const midY = (from.y + to.y) / 2;
            const curveAmount = isBackward ? 8 : isSideways ? 18 : 28;
            const curveDirection = from.y < VB_H / 2 ? -1 : 1;
            const ctrlX = midX + (isBackward ? 10 : -10);
            const ctrlY = midY + curveDirection * curveAmount;

            const path = quadraticBezier(from.x, from.y, ctrlX, ctrlY, to.x, to.y);

            let strokeColor = '#10b981';
            let strokeDash = undefined;
            let strokeWidth = 2 + weight * 2.8;

            switch (style) {
              case 'progressive':
                strokeColor = '#10b981'; // Emerald
                break;
              case 'direct':
                strokeColor = '#f59e0b'; // Amber
                strokeDash = '12 3';
                strokeWidth = 2.8 + weight * 3;
                break;
              case 'recycle':
                strokeColor = '#38bdf8'; // Sky Blue
                strokeDash = '6 4';
                break;
              case 'wide':
                strokeColor = '#38bdf8';
                strokeDash = '5 3';
                break;
              case 'switch':
                strokeColor = '#c084fc'; // Purple
                strokeDash = '8 4';
                strokeWidth = 2.5 + weight * 2;
                break;
            }

            return (
              <g key={`lane-${idx}`}>
                {/* Glow backdrop */}
                <path
                  d={path}
                  fill="none"
                  stroke={strokeColor}
                  strokeWidth={strokeWidth + 2.5}
                  strokeOpacity={0.25}
                  strokeDasharray={strokeDash}
                />
                {/* Active animated foreground path */}
                <path
                  d={path}
                  fill="none"
                  stroke={strokeColor}
                  strokeWidth={strokeWidth}
                  strokeOpacity={0.88}
                  strokeDasharray={strokeDash}
                  className="animate-pass-flow"
                />
              </g>
            );
          })}

          {/* Sonar Pulsing Radar Rings on Playmakers */}
          {enhancedSlots
            .filter(s => s.isPlaymaker)
            .map((s, idx) => (
              <g key={`pm-${idx}`}>
                <circle
                  cx={s.x}
                  cy={s.y}
                  r={32}
                  fill="none"
                  stroke="#10b981"
                  strokeWidth={1.5}
                  strokeDasharray="4 4"
                  opacity={0.65}
                />
                <circle
                  cx={s.x}
                  cy={s.y}
                  r={46}
                  fill="none"
                  stroke="#10b981"
                  strokeWidth={1}
                  strokeDasharray="2 3"
                  opacity={0.35}
                />
                <text
                  x={s.x}
                  y={s.y - 34}
                  textAnchor="middle"
                  fontSize={8.5}
                  fontWeight="700"
                  fill="#10b981"
                  style={{ textShadow: '0 1px 3px rgba(0,0,0,0.9)', letterSpacing: '0.05em' }}
                >
                  PLAYMAKER
                </text>
              </g>
            ))}
        </g>
      )}

      {/* ─── PRESSING ZONES OVERLAY ─── */}
      {showZones && (
        <g clipPath="url(#pitchClip)">
          {/* Line of Engagement (LoE) */}
          <line
            x1={lineEngageX}
            y1={PITCH_TOP}
            x2={lineEngageX}
            y2={PITCH_BOTTOM}
            stroke="#f43f5e"
            strokeWidth={2.5}
            strokeDasharray="8 4"
            style={{ filter: 'drop-shadow(0 0 6px #f43f5e)' }}
          />
          {/* LoE Pill Badge */}
          <g transform={`translate(${lineEngageX}, ${PITCH_TOP + 20})`}>
            <rect x={-80} y={-12} width={160} height={22} rx={11} fill="rgba(15, 23, 42, 0.88)" stroke="#f43f5e" strokeWidth={1.5} />
            <text x={0} y={3} textAnchor="middle" fontSize={9} fontWeight="700" fill="#f43f5e">
              ENGAGEMENT LINE ({lineEngageSlider}/20)
            </text>
          </g>

          {/* Defensive Line (DL) */}
          <line
            x1={defLineX}
            y1={PITCH_TOP}
            x2={defLineX}
            y2={PITCH_BOTTOM}
            stroke="#38bdf8"
            strokeWidth={2.5}
            strokeDasharray="8 4"
            style={{ filter: 'drop-shadow(0 0 6px #38bdf8)' }}
          />
          {/* DL Pill Badge */}
          <g transform={`translate(${defLineX}, ${PITCH_TOP + 20})`}>
            <rect x={-75} y={-12} width={150} height={22} rx={11} fill="rgba(15, 23, 42, 0.88)" stroke="#38bdf8" strokeWidth={1.5} />
            <text x={0} y={3} textAnchor="middle" fontSize={9} fontWeight="700" fill="#38bdf8">
              DEFENSIVE LINE ({defLineSlider}/20)
            </text>
          </g>

          {/* Pressing Zones Heatmaps around Players */}
          {enhancedSlots
            .filter(s => s.group !== 'GK' && s.pressingIntensity > 0.2)
            .map((s, idx) => {
              const radius = s.coverageRadius * (0.8 + s.pressingIntensity * 0.7);
              const isHigh = s.pressingIntensity > 0.65;
              const isMedium = s.pressingIntensity > 0.45;
              const gradId = isHigh ? 'pressGradRed' : isMedium ? 'pressGradOrange' : 'pressGradBlue';
              const ringColor = isHigh ? '#ef4444' : isMedium ? '#f97316' : '#38bdf8';

              return (
                <g key={`pz-${idx}`}>
                  {/* Radial Heat Aura */}
                  <circle cx={s.x} cy={s.y} r={radius} fill={`url(#${gradId})`} />
                  {/* Outer Pulsing Contour */}
                  <circle
                    cx={s.x}
                    cy={s.y}
                    r={radius}
                    fill="none"
                    stroke={ringColor}
                    strokeWidth={1.5}
                    strokeOpacity={0.45 + s.pressingIntensity * 0.35}
                    strokeDasharray="6 4"
                  />
                  {/* High Intensity Sonar Center */}
                  {isHigh && (
                    <circle
                      cx={s.x}
                      cy={s.y}
                      r={18}
                      fill="none"
                      stroke="#ef4444"
                      strokeWidth={1.5}
                      strokeOpacity={0.8}
                      strokeDasharray="3 3"
                    />
                  )}
                </g>
              );
            })}
        </g>
      )}

      {/* ─── WIDTH & COMPACTNESS OVERLAY (Team Instructions & Role Duties) ─── */}
      {showCompactness && (() => {
        const outfield = enhancedSlots.filter((s) => s.group !== 'GK');
        if (outfield.length === 0) return null;
        const minX = Math.min(...outfield.map((s) => s.x));
        const maxX = Math.max(...outfield.map((s) => s.x));
        const minY = Math.min(...outfield.map((s) => s.y));
        const maxY = Math.max(...outfield.map((s) => s.y));
        const blockW = Math.max(40, maxX - minX);
        const blockH = Math.max(40, maxY - minY);
        const widthMeters = Math.round((blockH / PITCH_HEIGHT) * 68);
        const depthMeters = Math.round((blockW / PITCH_WIDTH) * 105);
        const widthVal = (teamInstructions as any)?.attackingWidth ?? 5;
        const compVal = (teamInstructions as any)?.compactness ?? 5;
        const mentality = (teamInstructions as any)?.mentality ?? 'balanced';

        const cx = outfield.reduce((acc, s) => acc + s.x, 0) / outfield.length;
        const cy = outfield.reduce((acc, s) => acc + s.y, 0) / outfield.length;

        return (
          <g clipPath="url(#pitchClip)">
            <rect
              x={PITCH_LEFT}
              y={minY}
              width={PITCH_WIDTH}
              height={blockH}
              fill="rgba(16, 185, 129, 0.05)"
              stroke="rgba(16, 185, 129, 0.3)"
              strokeWidth={1.2}
              strokeDasharray="6 4"
            />
            <rect
              x={minX}
              y={minY}
              width={blockW}
              height={blockH}
              rx={16}
              fill="rgba(16, 185, 129, 0.09)"
              stroke="#10b981"
              strokeWidth={2}
              strokeDasharray="8 4"
            />
            {/* Block Centroid Crosshair */}
            <g transform={`translate(${cx}, ${cy})`} opacity={0.85}>
              <circle cx={0} cy={0} r={10} fill="rgba(16, 185, 129, 0.15)" stroke="#34d399" strokeWidth={1.2} />
              <line x1={-15} y1={0} x2={15} y2={0} stroke="#34d399" strokeWidth={1} />
              <line x1={0} y1={-15} x2={0} y2={15} stroke="#34d399" strokeWidth={1} />
            </g>
            <g transform={`translate(${(minX + maxX) / 2}, ${minY - 12})`}>
              <rect x={-98} y={-11} width={196} height={20} rx={10} fill="rgba(15, 23, 42, 0.92)" stroke="#10b981" strokeWidth={1.2} />
              <text x={0} y={3} textAnchor="middle" fontSize={9} fontWeight="700" fill="#34d399">
                BLOCK {depthMeters}m × {widthMeters}m · {mentality.replace(/_/g, ' ').toUpperCase()}
              </text>
            </g>
            <g transform={`translate(${PITCH_RIGHT - 90}, ${maxY + 14})`}>
              <rect x={-82} y={-10} width={164} height={18} rx={9} fill="rgba(15, 23, 42, 0.88)" stroke="rgba(16,185,129,0.5)" strokeWidth={1} />
              <text x={0} y={2} textAnchor="middle" fontSize={8.5} fontWeight="600" fill="#a7f3d0">
                WIDTH {widthVal}/10 · COMPACT {compVal}/10
              </text>
            </g>
          </g>
        );
      })()}

      {/* ─── COVERAGE ZONES OVERLAY ─── */}
      {showCoverage && (
        <g clipPath="url(#pitchClip)">
          {/* Five Broadcast Tactical Corridors */}
          {/* Flank 1: y=40 to y=160 */}
          {/* Half-Space 1: y=160 to y=280 */}
          {/* Central: y=280 to y=400 */}
          {/* Half-Space 2: y=400 to y=520 */}
          {/* Flank 2: y=520 to y=640 */}
          <rect x={PITCH_LEFT} y={160} width={PITCH_WIDTH} height={120} fill="rgba(168, 85, 247, 0.08)" />
          <rect x={PITCH_LEFT} y={400} width={PITCH_WIDTH} height={120} fill="rgba(168, 85, 247, 0.08)" />

          {/* Corridor Boundaries */}
          {[160, 280, 400, 520].map((yVal, idx) => (
            <line
              key={`corr-${idx}`}
              x1={PITCH_LEFT}
              y1={yVal}
              x2={PITCH_RIGHT}
              y2={yVal}
              stroke="rgba(255, 255, 255, 0.2)"
              strokeWidth={1.2}
              strokeDasharray="8 6"
            />
          ))}

          {/* Tactical Thirds Dividers */}
          <line x1={PITCH_LEFT + PITCH_WIDTH * 0.33} y1={PITCH_TOP} x2={PITCH_LEFT + PITCH_WIDTH * 0.33} y2={PITCH_BOTTOM} stroke="rgba(255, 255, 255, 0.22)" strokeWidth={1.2} strokeDasharray="10 8" />
          <line x1={PITCH_LEFT + PITCH_WIDTH * 0.66} y1={PITCH_TOP} x2={PITCH_LEFT + PITCH_WIDTH * 0.66} y2={PITCH_BOTTOM} stroke="rgba(255, 255, 255, 0.22)" strokeWidth={1.2} strokeDasharray="10 8" />

          {/* Channel Labels */}
          <text x={PITCH_LEFT + 25} y={105} fontSize={10} fontWeight="700" fill="rgba(255,255,255,0.45)">LEFT FLANK</text>
          <text x={PITCH_LEFT + 25} y={225} fontSize={10} fontWeight="700" fill="#c084fc" opacity={0.8}>LEFT HALF-SPACE</text>
          <text x={PITCH_LEFT + 25} y={345} fontSize={10} fontWeight="700" fill="rgba(255,255,255,0.5)">CENTRAL CORRIDOR</text>
          <text x={PITCH_LEFT + 25} y={465} fontSize={10} fontWeight="700" fill="#c084fc" opacity={0.8}>RIGHT HALF-SPACE</text>
          <text x={PITCH_LEFT + 25} y={585} fontSize={10} fontWeight="700" fill="rgba(255,255,255,0.45)">RIGHT FLANK</text>

          {/* Individual Zonal Defensive Territory Polygons */}
          {enhancedSlots.map((s, idx) => {
            const rx = s.coverageRadius * 0.85;
            const ry = s.coverageRadius * 0.65;
            return (
              <g key={`cov-node-${idx}`}>
                <ellipse
                  cx={s.x}
                  cy={s.y}
                  rx={rx}
                  ry={ry}
                  fill="rgba(56, 189, 248, 0.12)"
                  stroke="#38bdf8"
                  strokeWidth={1.5}
                  strokeOpacity={0.6}
                  strokeDasharray="6 4"
                />
              </g>
            );
          })}
        </g>
      )}

      {/* ─── MOVEMENT & ATTACKING RUNS OVERLAY ─── */}
      {showMovement && (
        <g clipPath="url(#pitchClip)">
          {movementRuns.map((run, idx) => (
            <g key={`run-${idx}`}>
              {/* Outer Glow Halo */}
              <path
                d={run.path}
                fill="none"
                stroke={run.color}
                strokeWidth={run.strokeWidth + 3.5}
                strokeOpacity={0.25}
                strokeDasharray={run.dashArray}
              />
              {/* Animated Main Vector Line */}
              <path
                d={run.path}
                fill="none"
                stroke={run.color}
                strokeWidth={run.strokeWidth}
                strokeOpacity={0.95}
                strokeDasharray={run.dashArray}
                markerEnd={`url(#${run.markerId})`}
                className="animate-run-flow"
                style={{ filter: `drop-shadow(0 0 5px ${run.color})` }}
              />
              {/* Destination Landing Node Target */}
              <circle
                cx={run.targetX}
                cy={run.targetY}
                r={6}
                fill="rgba(15, 23, 42, 0.9)"
                stroke={run.color}
                strokeWidth={2}
              />
              <circle
                cx={run.targetX}
                cy={run.targetY}
                r={2.5}
                fill={run.color}
              />

              {/* Tactical Badge Pill */}
              {run.label && (
                <g transform={`translate(${run.midX}, ${run.midY - 14})`}>
                  <rect
                    x={-45}
                    y={-10}
                    width={90}
                    height={18}
                    rx={9}
                    fill="rgba(15, 23, 42, 0.88)"
                    stroke={run.color}
                    strokeWidth={1}
                    style={{ filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.7))' }}
                  />
                  <text
                    x={0}
                    y={3}
                    textAnchor="middle"
                    fontSize={8.5}
                    fontWeight="700"
                    fill={run.color}
                    style={{ fontFamily: 'var(--font-display, sans-serif)' }}
                  >
                    {run.label}
                  </text>
                </g>
              )}
            </g>
          ))}
        </g>
      )}

      {/* ─── SEAMLESS ANIMATED TRANSITION OVERLAY (IP ⇄ OOP) ─── */}
      {isTransition && (
        <g clipPath="url(#pitchClip)">
          {/* Ghosted In Possession (IP) Shape (Emerald) */}
          {ipSlots && (
            <g opacity={Math.max(0.18, 1 - transitionProgress * 0.75)}>
              {/* Connecting formation lines */}
              {ipSlots.slice(1).map((s, idx) => {
                const partner = ipSlots[idx];
                if (!partner) return null;
                return (
                  <line
                    key={`ip-conn-${idx}`}
                    x1={s.x}
                    y1={s.y}
                    x2={partner.x}
                    y2={partner.y}
                    stroke="#10b981"
                    strokeWidth={1.2}
                    strokeDasharray="4 4"
                    strokeOpacity={0.4}
                  />
                );
              })}
              {/* Ghosted slot circles */}
              {ipSlots.map((slot, idx) => (
                <g key={`ip-slot-${idx}`}>
                  <circle
                    cx={slot.x}
                    cy={slot.y}
                    r={R}
                    fill="rgba(16, 185, 129, 0.12)"
                    stroke="#10b981"
                    strokeWidth={1.5}
                    strokeDasharray="5 3"
                  />
                  <text
                    x={slot.x}
                    y={slot.y + 4}
                    textAnchor="middle"
                    fontSize={11}
                    fontWeight="700"
                    fill="#10b981"
                  >
                    {slot.position}
                  </text>
                  <text x={slot.x} y={slot.y - R - 6} textAnchor="middle" fontSize={8} fontWeight="700" fill="#10b981">
                    IP ATTACK
                  </text>
                </g>
              ))}
            </g>
          )}

          {/* Ghosted Out of Possession (OOP) Shape (Blue) */}
          {oopSlots && (
            <g opacity={Math.max(0.18, 0.25 + transitionProgress * 0.75)}>
              {/* Connecting formation lines */}
              {oopSlots.slice(1).map((s, idx) => {
                const partner = oopSlots[idx];
                if (!partner) return null;
                return (
                  <line
                    key={`oop-conn-${idx}`}
                    x1={s.x}
                    y1={s.y}
                    x2={partner.x}
                    y2={partner.y}
                    stroke="#38bdf8"
                    strokeWidth={1.2}
                    strokeDasharray="4 4"
                    strokeOpacity={0.4}
                  />
                );
              })}
              {/* Ghosted slot circles */}
              {oopSlots.map((slot, idx) => (
                <g key={`oop-slot-${idx}`}>
                  <circle
                    cx={slot.x}
                    cy={slot.y}
                    r={R}
                    fill="rgba(56, 189, 248, 0.12)"
                    stroke="#38bdf8"
                    strokeWidth={1.5}
                    strokeDasharray="5 3"
                  />
                  <text
                    x={slot.x}
                    y={slot.y + 4}
                    textAnchor="middle"
                    fontSize={11}
                    fontWeight="700"
                    fill="#38bdf8"
                  >
                    {slot.position}
                  </text>
                  <text x={slot.x} y={slot.y - R - 6} textAnchor="middle" fontSize={8} fontWeight="700" fill="#38bdf8">
                    OOP BLOCK
                  </text>
                </g>
              ))}
            </g>
          )}

          {/* Dynamic Vector Trajectories & Gliding Active Player Tokens */}
          {transitionMorphs.map((morph, idx) => {
            // Sinusoidal easing for fluid organic movement
            const easedT = (1 - Math.cos(transitionProgress * Math.PI)) / 2;
            const currentX = morph.fromX + (morph.toX - morph.fromX) * easedT;
            const currentY = morph.fromY + (morph.toY - morph.fromY) * easedT;

            // Curved trajectory path
            const midX = (morph.fromX + morph.toX) / 2;
            const midY = (morph.fromY + morph.toY) / 2 + (morph.fromY < VB_H / 2 ? -25 : 25);
            const path = `M ${morph.fromX} ${morph.fromY} Q ${midX} ${midY} ${morph.toX} ${morph.toY}`;

            // Interpolate color from Emerald (#10b981) to Sky Blue (#38bdf8)
            const tokenStroke = transitionProgress < 0.5 ? '#10b981' : '#38bdf8';
            const tokenFill = transitionProgress < 0.5 ? 'rgba(16, 185, 129, 0.85)' : 'rgba(56, 189, 248, 0.85)';

            return (
              <g key={`morph-${idx}`}>
                {/* Full Curved Path Trail */}
                <path
                  d={path}
                  fill="none"
                  stroke="#fbbf24"
                  strokeWidth={2}
                  strokeDasharray="6 4"
                  strokeOpacity={0.65}
                  className="animate-run-flow"
                />

                {/* Gliding Active Player Token */}
                <g transform={`translate(${currentX}, ${currentY})`}>
                  {/* Outer pulse aura */}
                  <circle cx={0} cy={0} r={R + 4} fill="none" stroke={tokenStroke} strokeWidth={1.5} opacity={0.6} />
                  {/* Token Body */}
                  <circle
                    cx={0}
                    cy={0}
                    r={R}
                    fill={tokenFill}
                    stroke="#ffffff"
                    strokeWidth={2}
                    style={{ filter: `drop-shadow(0 0 10px ${tokenStroke})` }}
                  />
                  {/* Number or Position */}
                  <text
                    x={0}
                    y={5}
                    textAnchor="middle"
                    fontSize={morph.shirtNumber ? 15 : 12}
                    fontWeight="800"
                    fill="#ffffff"
                    style={{ fontFamily: 'var(--font-display, sans-serif)' }}
                  >
                    {morph.shirtNumber ?? morph.position}
                  </text>
                  {/* Player Name Pill */}
                  {morph.playerName && (
                    <text
                      x={0}
                      y={R + 15}
                      textAnchor="middle"
                      fontSize={10}
                      fontWeight="700"
                      fill="#ffffff"
                      style={{ textShadow: '0 2px 4px rgba(0,0,0,0.9)' }}
                    >
                      {morph.playerName.length > 12 ? `${morph.playerName.slice(0, 11)}...` : morph.playerName}
                    </text>
                  )}
                </g>
              </g>
            );
          })}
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
  swapSelection?: { type: 'slot'; id: string } | { type: 'player'; id: string } | null;
  onSwapSelect?: (selection: { type: 'slot'; id: string } | { type: 'player'; id: string }) => void;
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

  const isSelectedForSwap = swapMode !== 'idle' && swapSelection?.type === 'slot' && swapSelection.id === slot.id;
  const isPlayerSelectedForSwap = swapMode !== 'idle' && swapSelection?.type === 'player' && player && swapSelection.id === player.id;

  const isSecondSelectionTarget =
    swapMode === 'selecting_second' &&
    swapSelection != null &&
    ((swapSelection.type === 'player' && !hasPlayer) ||
      (swapSelection.type === 'slot' && hasPlayer && swapSelection.id !== slot.id) ||
      (swapSelection.type === 'player' && hasPlayer && player && swapSelection.id !== player.id));

  const isFirstSelection = swapMode === 'selecting_first' && !hasPlayer;

  const handleDragStart = (e: React.DragEvent<HTMLDivElement>) => {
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
    if (hasPlayer) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    setDragOver(true);
  };

  const handleDragLeave = () => {
    setDragOver(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    if (hasPlayer) return;
    e.preventDefault();
    setDragOver(false);
    const sId = e.dataTransfer.getData('slotId');
    const pId = e.dataTransfer.getData('playerId');
    onDrop(sId || null, pId || null);
  };

  const isActiveDragSource = isDragging && hasPlayer;

  const handleClick = () => {
    if (swapMode === 'idle') {
      onSelect();
      return;
    }
    if (onSwapSelect && hasPlayer && player) {
      onSwapSelect({ type: 'player', id: player.id });
    } else if (onSwapSelect) {
      onSwapSelect({ type: 'slot', id: slot.id });
    }
  };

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
    <motion.g
      initial={false}
      animate={{ x, y }}
      transition={{ type: 'tween', duration: 5, ease: [0.22, 1, 0.36, 1] }}
    >
      <g className="cursor-pointer select-none" onClick={handleClick}>
        {isSelectedForSwap && swapMode === 'selecting_first' && (
          <circle
            cx={0}
            cy={0}
            r={R + 14}
            fill="none"
            stroke="#4ade80"
            strokeWidth={3}
            strokeDasharray="8 4"
            opacity={0.8}
            style={{ filter: 'drop-shadow(0 0 10px #4ade80)' }}
          />
        )}

        {isPlayerSelectedForSwap && swapMode === 'selecting_first' && (
          <circle
            cx={0}
            cy={0}
            r={R + 14}
            fill="none"
            stroke="#4ade80"
            strokeWidth={3}
            strokeDasharray="8 4"
            opacity={0.8}
            style={{ filter: 'drop-shadow(0 0 10px #4ade80)' }}
          />
        )}

        {isSecondSelectionTarget && (
          <circle
            cx={0}
            cy={0}
            r={R + 14}
            fill="none"
            stroke="#60a5fa"
            strokeWidth={3}
            strokeDasharray="6 4"
            opacity={0.8}
            style={{ filter: 'drop-shadow(0 0 10px #60a5fa)' }}
          />
        )}

        {isFirstSelection && !hasPlayer && (
          <circle
            cx={0}
            cy={0}
            r={R + 10}
            fill="rgba(34,197,94,0.2)"
            stroke="#4ade80"
            strokeWidth={2.5}
            strokeDasharray="5 3"
          />
        )}

        {isPoolDragTarget && !hasPlayer && dragOver && (
          <circle
            cx={0}
            cy={0}
            r={R + 10}
            fill="rgba(96,165,250,0.25)"
            stroke="#60a5fa"
            strokeWidth={2.5}
            strokeDasharray="4 3"
          />
        )}

        {selected && !isDragging && swapMode === 'idle' && (
          <circle
            cx={0}
            cy={0}
            r={R + 7}
            fill="none"
            stroke={colors.border}
            strokeWidth={2.5}
            opacity={0.85}
            style={{ filter: `drop-shadow(0 0 8px ${colors.border})` }}
          />
        )}

        {dragOver && !isDragging && !isPoolDragTarget && (
          <circle
            cx={0}
            cy={0}
            r={R + 10}
            fill={`${colors.bg}40`}
            stroke={colors.border}
            strokeWidth={2}
            strokeDasharray="4 3"
            opacity={0.8}
          />
        )}

        {isDragging && !hasPlayer && !isPoolDragTarget && (
          <circle
            cx={0}
            cy={0}
            r={R + 10}
            fill="rgba(251,191,36,0.15)"
            stroke="#fbbf24"
            strokeWidth={2}
            strokeDasharray="5 3"
            opacity={0.9}
            style={{ filter: 'drop-shadow(0 0 8px #fbbf24)' }}
          />
        )}

        {/* Main Player Circle */}
        <circle
          cx={0}
          cy={0}
          r={R}
          fill={hasPlayer ? colors.bg : 'rgba(15,23,42,0.7)'}
          stroke={
            isOop
              ? '#f97316'
              : isActiveDragSource
              ? '#fbbf24'
              : isSelectedForSwap || isPlayerSelectedForSwap
              ? '#4ade80'
              : hasPlayer
              ? colors.border
              : 'rgba(255,255,255,0.35)'
          }
          strokeWidth={
            isActiveDragSource || isSelectedForSwap || isPlayerSelectedForSwap ? 3 : selected || isOop ? 2.5 : 1.5
          }
          strokeDasharray={hasPlayer ? undefined : '5 3'}
          opacity={isActiveDragSource ? 0.9 : hasPlayer ? 1 : 0.65}
          style={
            isActiveDragSource
              ? { filter: 'drop-shadow(0 0 12px #fbbf24) drop-shadow(0 4px 8px rgba(0,0,0,0.3))' }
              : isSelectedForSwap || isPlayerSelectedForSwap
              ? { filter: 'drop-shadow(0 0 10px #4ade80)' }
              : selected
              ? { filter: `drop-shadow(0 0 6px ${colors.border})` }
              : undefined
          }
        />

        {isOop && !isActiveDragSource && !isSelectedForSwap && (
          <circle cx={0} cy={0} r={R + 3} fill="none" stroke="#f97316" strokeWidth={1.5} strokeDasharray="3 2" />
        )}

        {/* Shirt Number or Position */}
        <text
          x={0}
          y={5}
          textAnchor="middle"
          fontSize={shirtNum !== null ? 15 : 12}
          fontWeight="700"
          fill={hasPlayer ? colors.text : 'rgba(255,255,255,0.6)'}
          style={{ fontFamily: 'var(--font-display, sans-serif)' }}
        >
          {shirtNum !== null ? shirtNum : slot.position}
        </text>

        {/* Role Indicator Above */}
        <text
          x={0}
          y={-R - 6}
          textAnchor="middle"
          fontSize={9}
          fontWeight="600"
          fill={
            isOop
              ? '#fb923c'
              : isActiveDragSource
              ? '#fbbf24'
              : isSelectedForSwap
              ? '#4ade80'
              : 'rgba(255,255,255,0.7)'
          }
        >
          {roleDisplay}
        </text>

        {/* Player Name Below */}
        {displayName && (
          <text
            x={0}
            y={R + 14}
            textAnchor="middle"
            fontSize={10}
            fontWeight="600"
            fill="rgba(255,255,255,0.92)"
            style={{ textShadow: '0 1px 3px rgba(0,0,0,0.8)' }}
          >
            {displayName.length > 12 ? `${displayName.slice(0, 11)}...` : displayName}
          </text>
        )}

        {/* Full-circle hit target placed last so it sits on top of SVG shapes */}
        <foreignObject
          x={-R - 12}
          y={-R - 12}
          width={2 * R + 24}
          height={2 * R + 24}
          style={{ pointerEvents: 'all' }}
        >
          <div
            data-pitch-slot={slot.id}
            style={{
              width: '100%',
              height: '100%',
              borderRadius: '9999px',
              cursor: hasPlayer ? 'grab' : isPoolDragTarget ? 'copy' : 'default',
            }}
            onPointerDown={(e) => {
              if (!hasPlayer || e.button !== 0) return;
              const startX = e.clientX;
              const startY = e.clientY;
              const onMoveCheck = (ev: PointerEvent) => {
                if (Math.hypot(ev.clientX - startX, ev.clientY - startY) > 6) {
                  window.removeEventListener('pointermove', onMoveCheck);
                  window.removeEventListener('pointerup', onCancelCheck);
                  onDragStart();
                  window.dispatchEvent(
                    new CustomEvent('touchline:pitch-drag-start', {
                      detail: {
                        slotId: slot.id,
                        label: player?.shortName || player?.lastName || slot.position,
                        pos: slot.position,
                        x: ev.clientX,
                        y: ev.clientY,
                      },
                    })
                  );
                }
              };
              const onCancelCheck = () => {
                window.removeEventListener('pointermove', onMoveCheck);
                window.removeEventListener('pointerup', onCancelCheck);
              };
              window.addEventListener('pointermove', onMoveCheck);
              window.addEventListener('pointerup', onCancelCheck);
            }}
            onDragOver={isPoolDragTarget ? handlePoolDragOver : handleDragOver}
            onDragLeave={isPoolDragTarget ? handlePoolDragLeave : handleDragLeave}
            onDrop={isPoolDragTarget ? handlePoolDrop : handleDrop}
          />
        </foreignObject>
      </g>
    </motion.g>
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
  onSelectVisualMode,
  showOverlays = [],
  clubColors,
  // For transition view
  ipFormation,
  ipAssignments,
  oopFormation,
  oopAssignments,
  transitionProgress = 0,
  teamInstructions,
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
  const [pointerDrag, setPointerDrag] = useState<{
    slotId: string;
    label: string;
    pos: string;
    x: number;
    y: number;
  } | null>(null);
  const [hoveredDropSlotId, setHoveredDropSlotId] = useState<string | null>(null);

  useEffect(() => {
    const onPitchDragStart = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (detail?.slotId) setPointerDrag(detail);
    };
    window.addEventListener('touchline:pitch-drag-start', onPitchDragStart);
    return () => window.removeEventListener('touchline:pitch-drag-start', onPitchDragStart);
  }, []);

  useEffect(() => {
    if (!pointerDrag) return;
    const handleMove = (e: PointerEvent) => {
      setPointerDrag((prev) => (prev ? { ...prev, x: e.clientX, y: e.clientY } : null));
      const els = document.elementsFromPoint(e.clientX, e.clientY);
      const hit = els.find((el) => el.getAttribute('data-pitch-slot'));
      setHoveredDropSlotId(hit ? hit.getAttribute('data-pitch-slot') : null);
    };
    const handleUp = (e: PointerEvent) => {
      const els = document.elementsFromPoint(e.clientX, e.clientY);
      const hit = els.find((el) => el.getAttribute('data-pitch-slot'));
      const targetSlotId = hit ? hit.getAttribute('data-pitch-slot') : null;
      if (targetSlotId && targetSlotId !== pointerDrag.slotId) {
        onMovePlayer(pointerDrag.slotId, targetSlotId);
      }
      setPointerDrag(null);
      setHoveredDropSlotId(null);
      setDraggingSlotId(null);
    };
    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
    };
  }, [pointerDrag?.slotId, onMovePlayer]);

  // Transition Animation State & Controls
  const [isTransitionPlaying, setIsTransitionPlaying] = useState(true);
  const [localTransitionProgress, setLocalTransitionProgress] = useState(0);

  useEffect(() => {
    if (visualMode !== 'transition' || !isTransitionPlaying) return;

    let startTime = performance.now();
    const cycleDuration = 4200; // 4.2s seamless ping-pong cycle

    const interval = setInterval(() => {
      const elapsed = (performance.now() - startTime) % cycleDuration;
      // 0 -> 1 -> 0 ping pong
      const half = cycleDuration / 2;
      const t = elapsed < half ? elapsed / half : (cycleDuration - elapsed) / half;
      setLocalTransitionProgress(t);
    }, 30);

    return () => clearInterval(interval);
  }, [visualMode, isTransitionPlaying]);

  const effectiveTransitionProgress = visualMode === 'transition' ? localTransitionProgress : transitionProgress;

  const assignmentMap = useMemo(() => Object.fromEntries(assignments.map(a => [a.slotId, a])), [assignments]);
  const playerMap = useMemo(() => Object.fromEntries(players.map(p => [p.id, p])), [players]);

  const slotCoords = useMemo(
    () =>
      formation.slots.map(s => {
        const { x, y } = toSvg(s.x, s.y);
        return { ...s, svgX: x, svgY: y };
      }),
    [formation]
  );

  const liveSlotCoords = useMemo(() => {
    const base = slotCoords.map((s) => {
      const assignment = assignmentMap[s.id];
      const roleId = assignment?.roleId || getDefaultRole(s.position);
      const duty = assignment?.duty || 'support';
      const instructions =
        phase === 'ip' ? assignment?.instructionsIP || [] : assignment?.instructionsOOP || [];
      return {
        x: s.svgX,
        y: s.svgY,
        group: groupFromPosition(s.position),
        position: s.position,
        slotId: s.id,
        roleId,
        duty,
        instructions,
        playerId: assignment?.playerId || null,
      };
    });
    const enhanced = getEnhancedSlots(base as any, teamInstructions, phase);
    return slotCoords.map((s, idx) => ({
      ...s,
      svgX: enhanced[idx]?.x ?? s.svgX,
      svgY: enhanced[idx]?.y ?? s.svgY,
      playerId: base[idx]?.playerId || null,
    }));
  }, [slotCoords, assignmentMap, teamInstructions, phase]);

  const prevPhaseRef = useRef(phase);
  const prevCoordsRef = useRef<Array<{ id: string; playerId: string | null; x: number; y: number }>>([]);
  const [phaseGuidelines, setPhaseGuidelines] = useState<
    Array<{ id: string; x1: number; y1: number; x2: number; y2: number }>
  >([]);
  const isTransitioningPhase = phaseGuidelines.length > 0;

  useEffect(() => {
    const curr = liveSlotCoords.map((s) => ({
      id: s.id,
      playerId: s.playerId,
      x: s.svgX,
      y: s.svgY,
    }));
    if (prevPhaseRef.current !== phase && prevCoordsRef.current.length > 0) {
      const prev = prevCoordsRef.current;
      const lines = curr
        .map((c, idx) => {
          const match =
            (c.playerId && prev.find((p) => p.playerId === c.playerId)) || prev[idx];
          if (!match) return null;
          if (Math.hypot(c.x - match.x, c.y - match.y) < 8) return null;
          return { id: `${phase}-${c.id}-${idx}`, x1: match.x, y1: match.y, x2: c.x, y2: c.y };
        })
        .filter(Boolean) as Array<{ id: string; x1: number; y1: number; x2: number; y2: number }>;
      setPhaseGuidelines(lines);
      const timer = setTimeout(() => setPhaseGuidelines([]), 5000);
      prevPhaseRef.current = phase;
      prevCoordsRef.current = curr;
      return () => clearTimeout(timer);
    }
    prevPhaseRef.current = phase;
    prevCoordsRef.current = curr;
  }, [phase, liveSlotCoords]);

  // Enhanced overlay slots containing full player assignment info
  const overlaySlots = useMemo(
    () =>
      slotCoords.map(s => {
        const assignment = assignmentMap[s.id];
        const roleId = assignment?.roleId || getDefaultRole(s.position);
        const duty = assignment?.duty || 'support';
        const instructions =
          phase === 'ip' ? assignment?.instructionsIP || [] : assignment?.instructionsOOP || [];
        const player = assignment?.playerId ? playerMap[assignment.playerId] : undefined;

        return {
          x: s.svgX,
          y: s.svgY,
          group: groupFromPosition(s.position),
          position: s.position,
          slotId: s.id,
          roleId,
          duty,
          instructions,
          playerId: assignment?.playerId || undefined,
          playerName: player?.shortName || (player ? `${player.firstName[0]}. ${player.lastName}` : undefined),
          shirtNumber: player?.shirtNumber,
        };
      }),
    [slotCoords, assignmentMap, playerMap, phase]
  );

  // Compute IP and OOP slots for transition morph
  const ipSlots = useMemo(() => {
    if (!ipFormation) return undefined;
    return ipFormation.slots.map(s => {
      const { x, y } = toSvg(s.x, s.y);
      const assignment = ipAssignments?.find(a => a.slotId === s.id);
      const player = assignment?.playerId ? playerMap[assignment.playerId] : undefined;
      return {
        x,
        y,
        group: groupFromPosition(s.position),
        position: s.position,
        slotId: s.id,
        roleId: assignment?.roleId || getDefaultRole(s.position),
        duty: assignment?.duty || 'support',
        playerId: assignment?.playerId || undefined,
        playerName: player?.shortName || (player ? `${player.firstName[0]}. ${player.lastName}` : undefined),
        shirtNumber: player?.shirtNumber,
      };
    });
  }, [ipFormation, ipAssignments, playerMap]);

  const oopSlots = useMemo(() => {
    if (!oopFormation) return undefined;
    return oopFormation.slots.map(s => {
      const { x, y } = toSvg(s.x, s.y);
      const assignment = oopAssignments?.find(a => a.slotId === s.id);
      const player = assignment?.playerId ? playerMap[assignment.playerId] : undefined;
      return {
        x,
        y,
        group: groupFromPosition(s.position),
        position: s.position,
        slotId: s.id,
        roleId: assignment?.roleId || getDefaultRole(s.position),
        duty: assignment?.duty || 'support',
        playerId: assignment?.playerId || undefined,
        playerName: player?.shortName || (player ? `${player.firstName[0]}. ${player.lastName}` : undefined),
        shirtNumber: player?.shirtNumber,
      };
    });
  }, [oopFormation, oopAssignments, playerMap]);

  const handlePoolDrop = (playerId: string, slotId: string) => {
    if (onAssignPoolPlayer) {
      onAssignPoolPlayer(playerId, slotId);
    }
  };

  const assignedPlayerIds = useMemo(
    () => new Set(assignments.map(a => a.playerId).filter(Boolean)),
    [assignments]
  );

  return (
    <div className={cn('relative w-full h-full flex items-center justify-center select-none')}>
      {/* Bottom-Left Minimal Transition Dock (Only when transition overlay is selected) */}
      {visualMode === 'transition' && (
        <div className="absolute bottom-3 left-3 z-40 flex items-center gap-2.5 px-3.5 py-2 rounded-2xl bg-card/85 backdrop-blur-2xl border border-white/15 shadow-2xl select-none">
          {/* Pause / Play Button */}
          <button
            type="button"
            onClick={() => setIsTransitionPlaying(prev => !prev)}
            className={cn(
              'flex items-center justify-center w-7 h-7 rounded-lg border transition-all shrink-0 cursor-pointer',
              isTransitionPlaying
                ? 'bg-amber-500/20 text-amber-400 border-amber-500/40 hover:bg-amber-500/30'
                : 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40 hover:bg-emerald-500/30'
            )}
            title={isTransitionPlaying ? 'Pause' : 'Play Transition'}
          >
            {isTransitionPlaying ? (
              <Pause className="h-3.5 w-3.5" />
            ) : (
              <Play className="h-3.5 w-3.5 ml-0.5" />
            )}
          </button>

          <div className="h-5 w-px bg-white/15 shrink-0" />

          {/* Slider with 0%, 25%, 50%, 75%, 100% Markers */}
          <div className="flex flex-col gap-1 w-36 sm:w-44">
            <div className="relative flex items-center h-3">
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={effectiveTransitionProgress}
                onChange={e => {
                  setIsTransitionPlaying(false);
                  setLocalTransitionProgress(parseFloat(e.target.value));
                }}
                className="w-full h-1 bg-white/20 rounded-lg appearance-none cursor-pointer accent-emerald-400 hover:accent-emerald-300 transition-all"
              />
            </div>
            <div className="flex justify-between items-center text-[9px] font-mono text-white/50 px-0.5 leading-none">
              {[0, 0.25, 0.5, 0.75, 1].map(pct => {
                const isCurrent = Math.abs(effectiveTransitionProgress - pct) < 0.12;
                return (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => {
                      setIsTransitionPlaying(false);
                      setLocalTransitionProgress(pct);
                    }}
                    className={cn(
                      'hover:text-emerald-300 transition-colors cursor-pointer',
                      isCurrent ? 'text-emerald-400 font-bold' : 'text-white/45'
                    )}
                    title={`Jump to ${Math.round(pct * 100)}%`}
                  >
                    {Math.round(pct * 100)}%
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      <svg
        viewBox={`0 0 ${VB_W} ${VB_H}`}
        preserveAspectRatio="xMidYMid meet"
        className={cn(
          'w-full h-full drop-shadow-2xl',
          isTransitioningPhase && 'pointer-events-none cursor-wait'
        )}
      >
        <defs>
          {/* Arrowhead Markers for All Tactical Colors */}
          <marker id="arrow-amber" markerWidth="7" markerHeight="7" refX="5" refY="3.5" orient="auto">
            <path d="M 0 1 L 6 3.5 L 0 6 Z" fill="#f59e0b" />
          </marker>
          <marker id="arrow-emerald" markerWidth="7" markerHeight="7" refX="5" refY="3.5" orient="auto">
            <path d="M 0 1 L 6 3.5 L 0 6 Z" fill="#10b981" />
          </marker>
          <marker id="arrow-cyan" markerWidth="7" markerHeight="7" refX="5" refY="3.5" orient="auto">
            <path d="M 0 1 L 6 3.5 L 0 6 Z" fill="#06b6d4" />
          </marker>
          <marker id="arrow-rose" markerWidth="7" markerHeight="7" refX="5" refY="3.5" orient="auto">
            <path d="M 0 1 L 6 3.5 L 0 6 Z" fill="#f43f5e" />
          </marker>
          <marker id="arrow-purple" markerWidth="7" markerHeight="7" refX="5" refY="3.5" orient="auto">
            <path d="M 0 1 L 6 3.5 L 0 6 Z" fill="#c084fc" />
          </marker>
          <marker id="arrow-blue" markerWidth="7" markerHeight="7" refX="5" refY="3.5" orient="auto">
            <path d="M 0 1 L 6 3.5 L 0 6 Z" fill="#38bdf8" />
          </marker>
          <marker id="arrow-white" markerWidth="7" markerHeight="7" refX="5" refY="3.5" orient="auto">
            <path d="M 0 1 L 6 3.5 L 0 6 Z" fill="#ffffff" />
          </marker>

          {/* Pressing Zones Radial Gradients */}
          <radialGradient id="pressGradRed" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#ef4444" stopOpacity="0.55" />
            <stop offset="50%" stopColor="#ef4444" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#ef4444" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="pressGradOrange" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#f97316" stopOpacity="0.5" />
            <stop offset="55%" stopColor="#f97316" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#f97316" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="pressGradBlue" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.45" />
            <stop offset="60%" stopColor="#38bdf8" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#38bdf8" stopOpacity="0" />
          </radialGradient>

          {/* Compactness Corridor Gradient */}
          <linearGradient id="compactnessGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="rgba(244, 63, 94, 0.12)" />
            <stop offset="50%" stopColor="rgba(56, 189, 248, 0.06)" />
            <stop offset="100%" stopColor="rgba(56, 189, 248, 0.14)" />
          </linearGradient>

          {/* Clip path for pitch bounds */}
          <clipPath id="pitchClip">
            <rect x={PITCH_LEFT} y={PITCH_TOP} width={PITCH_WIDTH} height={PITCH_HEIGHT} />
          </clipPath>

          {/* Embedded Flow Animations */}
          <style>{`
            @keyframes passFlow {
              to {
                stroke-dashoffset: -32;
              }
            }
            @keyframes runFlow {
              to {
                stroke-dashoffset: -28;
              }
            }
            .animate-pass-flow {
              animation: passFlow 1.3s linear infinite;
            }
            .animate-run-flow {
              animation: runFlow 1.6s linear infinite;
            }
          `}</style>
        </defs>

        <PitchBackground />

        {!isTransitioningPhase && (
          <AnimatePresence>
            <PitchOverlays
              key={visualMode}
              visualMode={visualMode}
              showOverlays={showOverlays}
              slots={overlaySlots}
              ipSlots={ipSlots}
              oopSlots={oopSlots}
              teamInstructions={teamInstructions}
              phase={phase}
              transitionProgress={effectiveTransitionProgress}
            />
          </AnimatePresence>
        )}

        {/* Flowing Animated Positional Transition Pathways (5s, overlays off) */}
        {isTransitioningPhase && (
          <g clipPath="url(#pitchClip)" style={{ pointerEvents: 'none' }}>
            {phaseGuidelines.map((g) => (
              <motion.line
                key={g.id}
                x1={g.x1}
                y1={g.y1}
                x2={g.x2}
                y2={g.y2}
                stroke={phase === 'oop' ? '#f97316' : '#06b6d4'}
                strokeWidth={3}
                strokeDasharray="10 6"
                className="animate-run-flow"
                markerEnd={phase === 'oop' ? 'url(#arrow-amber)' : 'url(#arrow-cyan)'}
                initial={{ opacity: 0.95 }}
                animate={{ opacity: 0 }}
                transition={{ duration: 5, ease: 'easeOut' }}
              />
            ))}
          </g>
        )}

        {/* Only show standard player markers in non-transition modes */}
        {visualMode !== 'transition' &&
          liveSlotCoords.map((slot, idx) => {
            const assignment = assignmentMap[slot.id];
            const player = assignment?.playerId ? playerMap[assignment.playerId] : undefined;
            const isEmptySlot = !player;
            return (
              <PlayerMarker
                key={slot.playerId || `slot-idx-${idx}`}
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
                onSwapSelect={onSwapSelect}
                // Pool player assignment
                isPoolDragTarget={isEmptySlot}
                onPoolDrop={playerId => handlePoolDrop(playerId, slot.id)}
              />
            );
          })}
      </svg>

      {pointerDrag && typeof document !== 'undefined' && createPortal(
        <div
          className="fixed pointer-events-none z-[9999] -translate-x-1/2 -translate-y-1/2 flex items-center gap-2 rounded-full border border-white/30 bg-slate-950/90 px-3 py-1.5 text-xs font-semibold text-white shadow-2xl backdrop-blur-md"
          style={{ left: pointerDrag.x, top: pointerDrag.y }}
        >
          <span className="rounded bg-white/15 px-1.5 py-0.5 text-[10px] font-bold">{pointerDrag.pos}</span>
          <span>{pointerDrag.label}</span>
          {hoveredDropSlotId && hoveredDropSlotId !== pointerDrag.slotId && (
            <span className="text-[10px] text-emerald-400">→ {hoveredDropSlotId}</span>
          )}
        </div>,
        document.body
      )}
    </div>
  );
}
