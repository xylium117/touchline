// ============================================================
// POSITION VALIDATION — Futbol Football Manager
// Utilities for validating player-position-role suitability
// ============================================================

import { Player } from '@/store';
import { PositionGroup, getPositionGroup, POSITION_ROLES, RoleDefinition, getRoleDef } from './tactics';

// ─── Position Compatibility Matrix ────────────────────────────

/**
 * Defines which positions a player can naturally play based on their primary position
 * and registered alternative positions (allPositions).
 */
export interface PositionCompatibility {
  canPlay: boolean;
  suitability: 'natural' | 'accomplished' | 'competent' | 'awkward' | 'unable';
  reason: string;
}

/**
 * Check if a player can play a specific position
 */
export function canPlayPosition(player: Player, targetPosition: string): PositionCompatibility {
  const primaryPos = player.position?.toUpperCase() || '';
  const altPositions = (player.allPositions || []).map(p => p.toUpperCase());
  const target = targetPosition.toUpperCase();

  // GK is completely isolated - check FIRST before any other logic
  const primaryGroup = getPositionGroup(primaryPos);
  const targetGroup = getPositionGroup(target);
  if (primaryGroup === 'GK' || targetGroup === 'GK') {
    if (primaryPos === target && primaryPos === 'GK') {
      return { canPlay: true, suitability: 'natural', reason: 'Natural position' };
    }
    return { canPlay: false, suitability: 'unable', reason: 'Goalkeepers cannot play outfield' };
  }

  // Exact primary position match
  if (primaryPos === target) {
    return { canPlay: true, suitability: 'natural', reason: 'Natural position' };
  }

  // Listed in alternative positions (filter out GK positions for outfield players and vice versa)
  const validAltPositions = altPositions.filter(p => getPositionGroup(p) !== 'GK');
  if (validAltPositions.includes(target)) {
    return { canPlay: true, suitability: 'accomplished', reason: 'Accomplished in this position' };
  }

  // Same position group (e.g., CB trying RB, CM trying CDM)
  if (primaryGroup === targetGroup) {
    // Special cases within groups
    if (primaryGroup === 'DEF') {
      // CB can cover RB/LB but not WB well
      if (primaryPos === 'CB' && ['RB', 'LB'].includes(target)) {
        return { canPlay: true, suitability: 'competent', reason: 'Can cover full-back' };
      }
      if (['RB', 'LB'].includes(primaryPos) && target === 'CB') {
        return { canPlay: true, suitability: 'competent', reason: 'Can tuck inside' };
      }
      // Wing-backs are more specialized
      if (['RWB', 'LWB'].includes(target) && !['RWB', 'LWB', 'RB', 'LB'].includes(primaryPos)) {
        return { canPlay: false, suitability: 'unable', reason: 'Requires wing-back specialization' };
      }
    }

    if (primaryGroup === 'MID') {
      // CDM/CM/CAM have some interchangeability
      if (['CDM', 'CM', 'CAM'].includes(primaryPos) && ['CDM', 'CM', 'CAM'].includes(target)) {
        return { canPlay: true, suitability: 'competent', reason: 'Midfield versatility' };
      }
      // Wide mids can cover wingers and vice versa
      if (['RM', 'LM'].includes(primaryPos) && ['RW', 'LW'].includes(target)) {
        return { canPlay: true, suitability: 'competent', reason: 'Can play wider' };
      }
      if (['RW', 'LW'].includes(primaryPos) && ['RM', 'LM'].includes(target)) {
        return { canPlay: true, suitability: 'competent', reason: 'Can track back' };
      }
    }

    if (primaryGroup === 'ATT') {
      // ST/CF/RW/LW have some interchangeability
      if (['ST', 'CF'].includes(primaryPos) && ['ST', 'CF'].includes(target)) {
        return { canPlay: true, suitability: 'accomplished', reason: 'Forward versatility' };
      }
      if (['RW', 'LW'].includes(primaryPos) && ['ST', 'CF'].includes(target)) {
        return { canPlay: true, suitability: 'competent', reason: 'Can play central' };
      }
    }

    return { canPlay: true, suitability: 'awkward', reason: `Same group (${primaryGroup}) but not ideal` };
  }

  return { canPlay: false, suitability: 'unable', reason: `Position mismatch: ${primaryGroup} → ${targetGroup}` };
}

/**
 * Get the best suitability rating for a player across multiple positions
 */
export function getBestPositionFit(player: Player, positions: string[]): PositionCompatibility {
  let best: PositionCompatibility = { canPlay: false, suitability: 'unable', reason: '' };
  const order = ['natural', 'accomplished', 'competent', 'awkward', 'unable'];

  for (const pos of positions) {
    const compat = canPlayPosition(player, pos);
    if (order.indexOf(compat.suitability) < order.indexOf(best.suitability)) {
      best = compat;
    }
  }
  return best;
}

// ─── Role Suitability ────────────────────────────────────────

export interface RoleSuitability {
  roleId: string;
  roleName: string;
  suitability: 'ideal' | 'good' | 'adequate' | 'poor';
  score: number; // 0-100
  reasoning: string[];
  keyAttributes: { name: string; value: number; importance: 'critical' | 'important' | 'useful' }[];
}

/**
 * Map FC IQ roles to tactical role IDs
 * Keys are normalized (lowercase, underscores for spaces/hyphens)
 */
export const FC_IQ_TO_TACTICAL_ROLE: Record<string, string[]> = {
  // GK
  'goalkeeper': ['goalkeeper'],
  'sweeper_keeper': ['sweeper_keeper'],
  'ball_playing_goalkeeper': ['bpd'],

  // CB
  'central_defender': ['central_defender'],
  'ball_playing_defender': ['bpd_cb'],
  'stopper': ['stopper'],
  'libero': ['libero'],
  'cover_defender': ['cover'],

  // FB/WB
  'fullback': ['fullback'],
  'wingback': ['wingback'],
  'complete_wingback': ['complete_wingback'],
  'inverted_fullback': ['inverted_fullback'],
  'inverted_wingback': ['inverted_wingback'],

  // CDM
  'defensive_midfielder': ['defensive_mid', 'anchor'],
  'anchor': ['anchor'],
  'half_back': ['half_back'],
  'deep_lying_playmaker': ['dlp_deep', 'regista'],
  'regista': ['regista'],
  'ball_winning_midfielder': ['bwm'],

  // CM
  'central_midfielder': ['cm_central'],
  'box_to_box': ['box_to_box'],
  'mezzala': ['mezzala'],
  'carrilero': ['carrilero'],
  'advanced_playmaker': ['adv_playmaker'],

  // CAM
  'shadow_striker': ['shadow_striker'],
  'trequartista': ['trequartista'],
  'enganche': ['enganche'],

  // Wingers
  'winger': ['winger'],
  'inside_forward': ['inside_forward'],
  'inverted_winger': ['inverted_winger'],
  'wide_playmaker': ['wide_playmaker'],

  // ST
  'advanced_forward': ['advanced_forward'],
  'complete_forward': ['complete_forward'],
  'deep_lying_forward': ['deep_lying_forward'],
  'pressing_forward': ['pressing_forward'],
  'target_forward': ['target_forward'],
  'poacher': ['poacher'],
  'false_nine': ['false_nine'],
};

/**
 * Normalize FC IQ role name to match FC_IQ_TO_TACTICAL_ROLE keys
 */
export function normalizeFcIqRole(role: string): string {
  return role
    .toLowerCase()
    .replace(/[\s\-]+/g, '_')
    .replace(/[^a-z0-9_]/g, '');
}

/**
 * Calculate role suitability based on player attributes, fcIqRoles, and position
 */
export function calculateRoleSuitability(
  player: Player,
  roleId: string,
  targetPosition: string
): RoleSuitability {
  const roleDef = getRoleDef(roleId);
  if (!roleDef) {
    return {
      roleId,
      roleName: 'Unknown',
      suitability: 'poor',
      score: 0,
      reasoning: ['Role definition not found'],
      keyAttributes: [],
    };
  }

  const reasoning: string[] = [];
  let score = 35; // Base score (lowered from 50)

  // 1. Check FC IQ roles (strongest indicator)
  const fcIqRoles = (player.fcIqRoles || []).map(normalizeFcIqRole);
  const mappedRoles = fcIqRoles.flatMap(r => FC_IQ_TO_TACTICAL_ROLE[r] || []);

  if (mappedRoles.includes(roleId)) {
    score += 15; // Reduced from 20
    reasoning.push(`Has FC IQ role matching ${roleDef.name}`);
  } else {
    // Check for related roles
    const relatedRole = mappedRoles.find(r =>
      getRoleDef(r)?.position.includes(targetPosition)
    );
    if (relatedRole) {
      score += 8; // Reduced from 10
      reasoning.push(`Has related FC IQ role (${getRoleDef(relatedRole)?.name})`);
    }
  }

  // 2. Position compatibility
  const posCompat = canPlayPosition(player, targetPosition);
  switch (posCompat.suitability) {
    case 'natural':
      score += 18; // Reduced from 20
      reasoning.push(`Natural ${targetPosition}`);
      break;
    case 'accomplished':
      score += 12; // Reduced from 15
      reasoning.push(`Accomplished at ${targetPosition}`);
      break;
    case 'competent':
      score += 6; // Reduced from 10
      reasoning.push(`Competent at ${targetPosition}`);
      break;
    case 'awkward':
      score -= 10;
      reasoning.push(`Awkward at ${targetPosition}`);
      break;
    case 'unable':
      score -= 40;
      reasoning.push(`Cannot play ${targetPosition}`);
      break;
  }

  // 3. Key attributes for role
  const attrs = player.attributes || {};
  const keyAttrs = roleDef.keyAttributes;
  const attrScores: RoleSuitability['keyAttributes'] = [];

  for (const attrName of keyAttrs) {
    // Map display names to attribute keys
    const attrKey = mapAttributeNameToKey(attrName);
    // Player attributes are 0-99 scale (EA FC style), normalize to 0-20 for calculation
    const rawValue = attrs[attrKey] ?? 50;
    const value = Math.round((rawValue / 99) * 20);
    let importance: 'critical' | 'important' | 'useful' = 'important';

    // Determine importance based on role
    if (['Reflexes', 'Handling', 'Positioning'].includes(attrName) && targetPosition === 'GK') {
      importance = 'critical';
    } else if (['Tackling', 'Marking', 'Heading'].includes(attrName) && targetPosition === 'CB') {
      importance = 'critical';
    } else if (['Passing', 'Vision'].includes(attrName) && ['CM', 'CAM', 'CDM'].includes(targetPosition)) {
      importance = 'critical';
    } else if (['Finishing', 'Pace', 'Off-the-Ball'].includes(attrName) && ['ST', 'CF', 'RW', 'LW'].includes(targetPosition)) {
      importance = 'critical';
    }

    // Score contribution (using 0-20 scale where 10 is average)
    // Scale: 10=avg, 13=good, 16=great, 19=elite
    // Critical: +1.2 per point above 10, Important: +0.7, Useful: +0.35
    const bonus = Math.max(0, value - 10);
    if (importance === 'critical') {
      score += bonus * 1.2;
    } else if (importance === 'important') {
      score += bonus * 0.7;
    } else {
      score += bonus * 0.35;
    }

    attrScores.push({ name: attrName, value: rawValue, importance });
  }

  // 4. Physical profile match
  const bodyType = player.bodyType?.toLowerCase() || '';
  if (targetPosition === 'GK' && bodyType.includes('tall')) score += 5;
  if (['CB', 'ST', 'CF'].includes(targetPosition) && bodyType.includes('strong')) score += 5;
  if (['RW', 'LW', 'RB', 'LB', 'RWB', 'LWB'].includes(targetPosition) && bodyType.includes('lean')) score += 5;

  // 5. Age/experience factor
  const age = player.age ?? 25;
  if (age >= 27 && age <= 32) score += 5; // Prime years
  if (age > 34 && ['ST', 'CF', 'CAM'].includes(targetPosition)) score -= 5; // Decline in explosive roles

  // Clamp score
  score = Math.max(0, Math.min(100, Math.round(score)));

  // Determine suitability label
  let suitability: RoleSuitability['suitability'] = 'poor';
  if (score >= 80) suitability = 'ideal';
  else if (score >= 65) suitability = 'good';
  else if (score >= 45) suitability = 'adequate';

  return {
    roleId,
    roleName: roleDef.name,
    suitability,
    score,
    reasoning,
    keyAttributes: attrScores,
  };
}

/**
 * Map display attribute names to actual attribute keys in player.attributes
 */
function mapAttributeNameToKey(displayName: string): keyof Player['attributes'] {
  const map: Record<string, keyof Player['attributes']> = {
    'Reflexes': 'gkReflexes',
    'Handling': 'gkHandling',
    'Positioning': 'gkPositioning',
    'Distribution': 'longPassing',
    'Rushing Out': 'gkReflexes',
    'Anticipation': 'interceptions',
    'Kicking': 'longPassing',
    'Tackling': 'standingTackle',
    'Marking': 'defAwareness',
    'Heading': 'headingAccuracy',
    'Pace': 'pace',
    'Passing': 'shortPassing',
    'Vision': 'vision',
    'Stamina': 'stamina',
    'Composure': 'composure',
    'Dribbling': 'dribbling',
    'Finishing': 'finishing',
    'Off-the-Ball': 'interceptions',
    'Strength': 'strength',
    'Aggression': 'aggression',
    'Bravery': 'aggression',
    'Concentration': 'composure',
    'Technique': 'ballControl',
    'Flair': 'dribbling',
    'First Touch': 'ballControl',
    'Work Rate': 'stamina',
    'Reactions': 'reactions',
    'Crossing': 'crossing',
    'Decisions': 'composure',
  };
  return map[displayName] || 'technical';
}

/**
 * Get all role suitabilities for a player at a position
 */
export function getAllRoleSuitabilities(player: Player, position: string): RoleSuitability[] {
  const validRoles = POSITION_ROLES[position] || [];
  return validRoles
    .map(roleId => calculateRoleSuitability(player, roleId, position))
    .sort((a, b) => b.score - a.score);
}

/**
 * Get best role for a player at a position
 */
export function getBestRole(player: Player, position: string): RoleSuitability | null {
  const suitabilities = getAllRoleSuitabilities(player, position);
  return suitabilities[0] || null;
}

// ─── Auto-Assignment Scoring ────────────────────────────────

export interface SlotAssignmentScore {
  slotId: string;
  playerId: string;
  playerName: string;
  positionMatch: PositionCompatibility;
  bestRole: RoleSuitability | null;
  totalScore: number;
}

/**
 * Score all possible player-slot assignments for a formation
 */
export function scoreAllAssignments(
  players: Player[],
  formationSlots: { id: string; position: string; group: PositionGroup }[]
): SlotAssignmentScore[] {
  const scores: SlotAssignmentScore[] = [];

  for (const slot of formationSlots) {
    for (const player of players) {
      const positionMatch = canPlayPosition(player, slot.position);
      if (!positionMatch.canPlay) continue;

      const bestRole = getBestRole(player, slot.position);

      // Weighted total score
      let totalScore = 0;

      // Position suitability (35%) - slightly reduced
      const posScores = { natural: 100, accomplished: 85, competent: 70, awkward: 40, unable: 0 };
      totalScore += (posScores[positionMatch.suitability] || 0) * 0.35;

      // Role suitability (45%) - slightly reduced
      if (bestRole) {
        totalScore += bestRole.score * 0.45;
      } else {
        totalScore += 30 * 0.45; // Default if no role match
      }

      // Overall quality (20%) - increased to favor high-OVR players like Bellingham
      const overall = player.overall ?? 60;
      totalScore += (overall / 100) * 100 * 0.20;

      scores.push({
        slotId: slot.id,
        playerId: player.id,
        playerName: player.shortName ?? `${player.firstName} ${player.lastName}`,
        positionMatch,
        bestRole,
        totalScore: Math.round(totalScore),
      });
    }
  }

  return scores.sort((a, b) => b.totalScore - a.totalScore);
}

/**
 * Hungarian algorithm for optimal assignment (maximizes total score)
 * Better than greedy as it considers global optimum
 */
export function findOptimalAssignment(
  players: Player[],
  formationSlots: { id: string; position: string; group: PositionGroup }[]
): Map<string, string> {
  const scores = scoreAllAssignments(players, formationSlots);

  // Build cost matrix for Hungarian algorithm
  // We need a square matrix, so pad with dummy slots/players
  const slotIds = Array.from(new Set(scores.map(s => s.slotId)));
  const playerIds = Array.from(new Set(scores.map(s => s.playerId)));
  const n = Math.max(slotIds.length, playerIds.length);

  // Create cost matrix (negative scores for maximization)
  const costMatrix: number[][] = Array(n).fill(null).map(() => Array(n).fill(0));
  const slotIndex = new Map(slotIds.map((id, i) => [id, i]));
  const playerIndex = new Map(playerIds.map((id, i) => [id, i]));

  for (const score of scores) {
    const si = slotIndex.get(score.slotId)!;
    const pi = playerIndex.get(score.playerId)!;
    costMatrix[si][pi] = -score.totalScore; // Negative for maximization
  }

  // Hungarian algorithm (simplified for rectangular matrices)
  const assignment = hungarianAlgorithm(costMatrix);

  const result = new Map<string, string>();
  for (let si = 0; si < slotIds.length; si++) {
    const pi = assignment[si];
    if (pi !== -1 && pi < playerIds.length && costMatrix[si][pi] < 0) {
      result.set(slotIds[si], playerIds[pi]);
    }
  }

  return result;
}

/**
 * Hungarian algorithm implementation for assignment problem
 * Returns array where assignment[i] = j means slot i assigned to player j
 */
function hungarianAlgorithm(costMatrix: number[][]): number[] {
  const n = costMatrix.length;
  const u = new Array(n + 1).fill(0);
  const v = new Array(n + 1).fill(0);
  const p = new Array(n + 1).fill(0);
  const way = new Array(n + 1).fill(0);

  for (let i = 1; i <= n; i++) {
    p[0] = i;
    const minv = new Array(n + 1).fill(Infinity);
    const used = new Array(n + 1).fill(false);
    let j0 = 0;

    do {
      used[j0] = true;
      const i0 = p[j0];
      let delta = Infinity;
      let j1 = 0;

      for (let j = 1; j <= n; j++) {
        if (!used[j]) {
          const cur = costMatrix[i0 - 1][j - 1] - u[i0] - v[j];
          if (cur < minv[j]) {
            minv[j] = cur;
            way[j] = j0;
          }
          if (minv[j] < delta) {
            delta = minv[j];
            j1 = j;
          }
        }
      }

      for (let j = 0; j <= n; j++) {
        if (used[j]) {
          u[p[j]] += delta;
          v[j] -= delta;
        } else {
          minv[j] -= delta;
        }
      }
      j0 = j1;
    } while (p[j0] !== 0);

    do {
      const j1 = way[j0];
      p[j0] = p[j1];
      j0 = j1;
    } while (j0 !== 0);
  }

  const assignment = new Array(n).fill(-1);
  for (let j = 1; j <= n; j++) {
    if (p[j] !== 0) {
      assignment[p[j] - 1] = j - 1;
    }
  }

  return assignment;
}

export interface SquadRelativeSuitability extends RoleSuitability {
  rawScore: number;
  squadRank: number;
  squadTotal: number;
  squadPercentile: number;
}

/**
 * Calculate role suitability relative to the entire squad (not global database OVR).
 */
export function calculateSquadRelativeRoleSuitability(
  player: Player,
  roleId: string,
  targetPosition: string,
  squadPlayers: Player[]
): SquadRelativeSuitability {
  const base = calculateRoleSuitability(player, roleId, targetPosition);
  if (!squadPlayers || squadPlayers.length <= 1) {
    return {
      ...base,
      rawScore: base.score,
      squadRank: 1,
      squadTotal: 1,
      squadPercentile: 100,
    };
  }

  const scores = squadPlayers.map((p) =>
    p.id === player.id ? base.score : calculateRoleSuitability(p, roleId, targetPosition).score
  );
  const maxScore = Math.max(...scores, 1);
  const minScore = Math.min(...scores);
  const sortedDesc = [...scores].sort((a, b) => b - a);
  const squadRank = sortedDesc.indexOf(base.score) + 1;
  const squadTotal = scores.length;
  const squadPercentile = Math.round(((squadTotal - squadRank) / Math.max(1, squadTotal - 1)) * 100);

  // Normalize relative to squad range, blended with raw attribute+position score
  const range = Math.max(10, maxScore - minScore);
  const relativeNorm = Math.round(((base.score - minScore) / range) * 100);
  const blendedScore = Math.round(base.score * 0.55 + relativeNorm * 0.45);

  let suitability: RoleSuitability['suitability'] = 'poor';
  if (blendedScore >= 82) suitability = 'ideal';
  else if (blendedScore >= 68) suitability = 'good';
  else if (blendedScore >= 50) suitability = 'adequate';

  return {
    ...base,
    score: Math.min(100, Math.max(0, blendedScore)),
    suitability,
    rawScore: base.score,
    squadRank,
    squadTotal,
    squadPercentile,
  };
}