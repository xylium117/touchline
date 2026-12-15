import formationsData from '@/data/tactics/formations.json';
import rolesData from '@/data/tactics/roles.json';
import instructionsData from '@/data/tactics/instructions.json';

export type TacticalPhase = 'ip' | 'oop' | 'transition';
export type TransitionMode = 'attacking' | 'defensive';
export type PositionGroup = 'GK' | 'DEF' | 'MID' | 'ATT';

export type Duty = 'defend' | 'support' | 'attack' | 'auto';
export type Mentality =
  | 'very_defensive' | 'defensive' | 'cautious' | 'balanced'
  | 'positive' | 'attacking' | 'very_attacking';

export interface FormationSlot {
  id: string;
  position: string;
  group: PositionGroup;
  x: number;
  y: number;
  label: string;
  role?: string;
  duty?: Duty;
}

export interface FormationDefinition {
  id: string;
  name: string;
  slots: FormationSlot[];
}

export const FORMATIONS: FormationDefinition[] = formationsData as FormationDefinition[];

export function getFormation(id: string): FormationDefinition {
  return FORMATIONS.find(f => f.id === id) || FORMATIONS[0];
}

export interface RoleDefinition {
  id: string;
  name: string;
  position: string[];
  duties: Duty[];
  description: string;
  keyAttributes: string[];
  movementTendencies: string[];
  attackingResponsibilities: string[];
  defensiveResponsibilities: string[];
  defaultInstructionsIP?: string[];
  defaultInstructionsOOP?: string[];
}

export const ROLE_DEFINITIONS: RoleDefinition[] = rolesData.roles as RoleDefinition[];
export const POSITION_ROLES: Record<string, string[]> = rolesData.positionRoles as Record<string, string[]>;

export function getDefaultRole(position: string): string {
  const roles = POSITION_ROLES[position];
  if (!roles || roles.length === 0) return 'cm_central';
  return roles[0];
}

export function getDefaultDuty(position: string, roleId?: string): Duty {
  const roleDef = roleId ? getRoleDef(roleId) : undefined;
  if (roleDef && roleDef.duties.length === 1) {
    return roleDef.duties[0];
  }

  if (position === 'GK' || position === 'CB') return 'defend';
  if (position === 'CDM') {
    if (roleId === 'regista') return 'support';
    return 'defend';
  }
  if (position === 'ST') {
    if (roleId === 'false_nine' || roleId === 'deep_lying_forward') return 'support';
    return 'attack';
  }
  if (position === 'CF') {
    if (roleId === 'advanced_forward' || roleId === 'poacher') return 'attack';
    return 'support';
  }
  if (position === 'RW' || position === 'LW') {
    if (roleId === 'wide_playmaker') return 'support';
    return 'attack';
  }
  if (position === 'CAM') {
    if (roleId === 'shadow_striker' || roleId === 'trequartista') return 'attack';
    return 'support';
  }
  return 'support';
}

export function getFormationSlotDefaults(formationId: string, slot: FormationSlot): { roleId: string; duty: Duty } {
  if (slot.role) {
    const roleId = slot.role;
    const duty = slot.duty || getDefaultDuty(slot.position, roleId);
    return { roleId, duty };
  }

  let roleId = getDefaultRole(slot.position);

  if (formationId === '4-3-3-false9' && slot.position === 'CF') {
    roleId = 'false_nine';
  } else if (formationId.includes('false9') && (slot.position === 'RW' || slot.position === 'LW')) {
    roleId = 'inside_forward';
  } else if (formationId.includes('diamond') && slot.id === 'CAM') {
    roleId = 'adv_playmaker';
  } else if (slot.id === 'CB_L' && (formationId.startsWith('4-') || formationId.startsWith('3-'))) {
    roleId = 'bpd_cb';
  } else if (slot.id === 'ST_L' && formationId.includes('diamond')) {
    roleId = 'deep_lying_forward';
  } else if (formationId === '3-4-2-1' && (slot.id === 'CAM_R' || slot.id === 'CAM_L')) {
    roleId = 'shadow_striker';
  } else if (formationId === '4-2-3-1' && slot.id === 'CDM_L') {
    roleId = 'dlp_deep';
  }

  let duty = getDefaultDuty(slot.position, roleId);
  return { roleId, duty };
}

export function getRoleDef(roleId: string): RoleDefinition | undefined {
  return ROLE_DEFINITIONS.find(r => r.id === roleId);
}

export interface PlayerInstruction {
  id: string;
  label: string;
  phase: TacticalPhase | 'both';
  positions?: string[];
  tooltip: string;
  type: 'toggle';
}

export const PLAYER_INSTRUCTIONS_IP: PlayerInstruction[] = instructionsData.playerInstructionsIP as PlayerInstruction[];
export const GK_INSTRUCTIONS_IP: PlayerInstruction[] = instructionsData.gkInstructionsIP as PlayerInstruction[];
export const PLAYER_INSTRUCTIONS_OOP: PlayerInstruction[] = instructionsData.playerInstructionsOOP as PlayerInstruction[];
export const GK_INSTRUCTIONS_OOP: PlayerInstruction[] = instructionsData.gkInstructionsOOP as PlayerInstruction[];
export const MUTUALLY_EXCLUSIVE_GROUPS: string[][] = instructionsData.mutuallyExclusiveGroups as string[][];

export function getConflictsForInstruction(instructionId: string): string[] {
  const conflicts = new Set<string>();
  for (const group of MUTUALLY_EXCLUSIVE_GROUPS) {
    if (group.includes(instructionId)) {
      for (const item of group) {
        if (item !== instructionId) {
          conflicts.add(item);
        }
      }
    }
  }
  return Array.from(conflicts);
}

export interface SliderInstruction {
  id: string;
  label: string;
  min: number;
  max: number;
  default: number;
  leftLabel: string;
  rightLabel: string;
  tooltip: string;
  phase: 'ip' | 'oop' | 'transition' | 'global';
}

export interface ToggleInstruction {
  id: string;
  label: string;
  tooltip: string;
  phase: 'ip' | 'oop' | 'transition' | 'global';
}

export interface DropdownInstruction {
  id: string;
  label: string;
  options: { value: string; label: string }[];
  default: string;
  tooltip: string;
  phase: 'ip' | 'oop' | 'transition' | 'global';
}

export const TEAM_INSTRUCTIONS_IP_SLIDERS: SliderInstruction[] = instructionsData.teamInstructions.ipSliders as SliderInstruction[];
export const TEAM_INSTRUCTIONS_IP_TOGGLES: ToggleInstruction[] = instructionsData.teamInstructions.ipToggles as ToggleInstruction[];
export const TEAM_INSTRUCTIONS_OOP_SLIDERS: SliderInstruction[] = instructionsData.teamInstructions.oopSliders as SliderInstruction[];
export const TEAM_INSTRUCTIONS_OOP_TOGGLES: ToggleInstruction[] = instructionsData.teamInstructions.oopToggles as ToggleInstruction[];
export const TEAM_INSTRUCTIONS_OOP_DROPDOWNS: DropdownInstruction[] = instructionsData.teamInstructions.oopDropdowns as DropdownInstruction[];
export const TEAM_INSTRUCTIONS_TRANSITION_SLIDERS: SliderInstruction[] = instructionsData.teamInstructions.transitionSliders as SliderInstruction[];
export const TEAM_INSTRUCTIONS_TRANSITION_TOGGLES: ToggleInstruction[] = instructionsData.teamInstructions.transitionToggles as ToggleInstruction[];
export const TEAM_INSTRUCTIONS_TRANSITION_DROPDOWNS: DropdownInstruction[] = instructionsData.teamInstructions.transitionDropdowns as DropdownInstruction[];

export interface PlayerAssignment {
  slotId: string;
  playerId: string | null;
  roleId: string;
  duty: Duty;
  instructionsIP: string[];    // active instruction ids
  instructionsOOP: string[];
}

export interface PhaseConfig {
  formationId: string;
  assignments: PlayerAssignment[];         // one per slot
  customPositions?: Record<string, { x: number; y: number }>;  // override slot coords
}

export interface TeamInstructionState {
  mentality: Mentality;
  // IP sliders: id → value
  ipSliders: Record<string, number>;
  // IP toggles: id → boolean
  ipToggles: Record<string, boolean>;
  // OOP sliders
  oopSliders: Record<string, number>;
  // OOP toggles
  oopToggles: Record<string, boolean>;
  // OOP dropdowns
  oopDropdowns: Record<string, string>;
  // Transition sliders
  transitionSliders: Record<string, number>;
  // Transition toggles
  transitionToggles: Record<string, boolean>;
  // Transition dropdowns
  transitionDropdowns: Record<string, string>;
}

export interface SetPieceConfig {
  cornerTaker: string | null;        // playerId
  cornerRoutine: string;
  defensiveCorner: string;
  freeKickTaker: string | null;
  penaltyTaker: string | null;
  penaltyHierarchy: (string | null)[];
}

export interface TacticalPreset {
  id: string;
  name: string;
  createdAt: string;
  ip: PhaseConfig;
  oop: PhaseConfig;
  teamInstructions: TeamInstructionState;
  setPieces: SetPieceConfig;
}

export interface TacticsState {
  systemName: string;
  ip: PhaseConfig;
  oop: PhaseConfig;
  teamInstructions: TeamInstructionState;
  setPieces: SetPieceConfig;
  presets: TacticalPreset[];
  hasUnsavedChanges: boolean;
  tacticalFamiliarity: number; // 0-100
}

export function defaultAssignmentsForFormation(formationId: string): PlayerAssignment[] {
  const formation = getFormation(formationId);
  return formation.slots.map(s => {
    const { roleId, duty } = getFormationSlotDefaults(formationId, s);
    const roleDef = getRoleDef(roleId);
    return {
      slotId: s.id,
      playerId: null,
      roleId,
      duty,
      instructionsIP: roleDef?.defaultInstructionsIP ?? [],
      instructionsOOP: roleDef?.defaultInstructionsOOP ?? [],
    };
  });
}

export function defaultTeamInstructions(): TeamInstructionState {
  const ipSliders = Object.fromEntries(TEAM_INSTRUCTIONS_IP_SLIDERS.map(s => [s.id, s.default]));
  const oopSliders = Object.fromEntries(TEAM_INSTRUCTIONS_OOP_SLIDERS.map(s => [s.id, s.default]));
  const transitionSliders = Object.fromEntries(TEAM_INSTRUCTIONS_TRANSITION_SLIDERS.map(s => [s.id, s.default]));
  const oopDropdowns = Object.fromEntries(TEAM_INSTRUCTIONS_OOP_DROPDOWNS.map(d => [d.id, d.default]));
  const transitionDropdowns = Object.fromEntries(TEAM_INSTRUCTIONS_TRANSITION_DROPDOWNS.map(d => [d.id, d.default]));

  return {
    mentality: 'balanced',
    ipSliders,
    ipToggles: {},
    oopSliders,
    oopToggles: {},
    oopDropdowns,
    transitionSliders,
    transitionToggles: {},
    transitionDropdowns,
  };
}

export function defaultSetPieces(): SetPieceConfig {
  return {
    cornerTaker: null,
    cornerRoutine: 'mixed',
    defensiveCorner: 'zonal',
    freeKickTaker: null,
    penaltyTaker: null,
    penaltyHierarchy: [null, null, null, null, null],
  };
}

export function defaultTacticsState(): TacticsState {
  const ipFormation = '4-3-3';
  const oopFormation = '4-4-2';

  return {
    systemName: 'Main System',
    ip: {
      formationId: ipFormation,
      assignments: defaultAssignmentsForFormation(ipFormation),
    },
    oop: {
      formationId: oopFormation,
      assignments: defaultAssignmentsForFormation(oopFormation),
    },
    teamInstructions: defaultTeamInstructions(),
    setPieces: defaultSetPieces(),
    presets: [],
    hasUnsavedChanges: false,
    tacticalFamiliarity: 42,
  };
}

export interface TacticalIdentity {
  primary: string;
  secondary: string;
  tags: string[];
}

export interface TacticalObservation {
  type: 'strength' | 'weakness' | 'neutral' | 'tradeoff';
  title: string;
  detail: string;
  phase: 'ip' | 'oop' | 'both' | 'transition';
  category?: 'formation' | 'roles' | 'transition' | 'instructions' | 'tradeoff' | 'fatigue';
  impact?: 'critical' | 'moderate' | 'minor';
}

export interface FormationMatchup {
  formationId: string;
  formationName: string;
  verdict: 'dominant' | 'favorable' | 'vulnerable' | 'critical';
  title: string;
  explanation: string;
  keyTacticalVector: string;
}

export interface TacticalAnalysisResult {
  identity: TacticalIdentity;
  observations: TacticalObservation[];
  effectiveAgainst: FormationMatchup[];
  vulnerableAgainst: FormationMatchup[];
  ipScore: number;        // 0-100 attacking effectiveness estimate
  oopScore: number;       // 0-100 defensive solidity estimate
  balanceScore: number;   // 0-100 overall tactical balance
  fatigueRisk: number;    // 0-100 physical strain & burnout risk
  transitionRisk: number; // 0-100 rest defence / counter vulnerability
  fluidityScore: number;  // 0-100 dual-phase tactical fluidity
  strengthsCount: number;
  weaknessesCount: number;
  tradeoffsCount: number;
}

function countSlotGroup(slots: FormationSlot[], group: PositionGroup): number {
  return slots.filter(s => s.group === group).length;
}

export function analyzeTactics(state: TacticsState): TacticalAnalysisResult {
  const { ip, oop, teamInstructions: ti } = state;
  const ipForm = getFormation(ip.formationId);
  const oopForm = getFormation(oop.formationId);

  const pressing = ti.oopSliders['pressing'] ?? 10;
  const defLine = ti.oopSliders['def_line'] ?? 10;
  const tempo = ti.ipSliders['tempo'] ?? 10;
  const directness = ti.ipSliders['directness'] ?? 10;
  const width = ti.ipSliders['width'] ?? 10;
  const crossingFreq = ti.ipSliders['crossing'] ?? 10;

  const isCounter = ti.transitionToggles['counter'] ?? false;
  const isCounterPress = ti.transitionToggles['counter_press'] ?? false;
  const isHighPress = pressing >= 14;
  const isLowPress = pressing <= 7;
  const isHighLine = defLine >= 14;
  const isMidBlock = defLine >= 8 && defLine <= 13;
  const isLowBlock = defLine <= 7;
  const isWide = width >= 14;
  const isNarrow = width <= 7;
  const isDirect = directness >= 14;
  const isShortPassing = directness <= 7;
  const isFast = tempo >= 14;
  const isSlow = tempo <= 7;
  const mentality = ti.mentality;
  const ipAssignments = ip.assignments || [];
  const oopAssignments = oop.assignments || [];

  const allIPRoles = ipAssignments.map(a => a.roleId).filter(Boolean);
  const allOOPRoles = oopAssignments.map(a => a.roleId).filter(Boolean);

  const ipDuties = ipAssignments.map(a => a.duty).filter(Boolean);
  const attackDuties = ipDuties.filter(d => d === 'attack').length;
  const defendDuties = ipDuties.filter(d => d === 'defend').length;
  const supportDuties = ipDuties.filter(d => d === 'support').length;

  const hasInvertedFB = allIPRoles.some(r => r === 'inverted_fullback' || r === 'inverted_wingback');
  const hasFalseNine = allIPRoles.some(r => r === 'false_nine');
  const hasSweeperKeeper = allIPRoles.includes('sweeper_keeper') || allOOPRoles.includes('sweeper_keeper');
  const isTraditionalGK = allIPRoles.includes('goalkeeper') || allOOPRoles.includes('goalkeeper');

  const creativeRoles = ['regista', 'dlp_deep', 'adv_playmaker', 'wide_playmaker', 'trequartista', 'enganche'];
  const ballWinnerRoles = ['anchor', 'bwm', 'stopper', 'defensive_mid', 'half_back'];
  const runnerRoles = ['inside_forward', 'inverted_winger', 'shadow_striker', 'box_to_box', 'mezzala', 'advanced_forward'];

  const creativeCount = allIPRoles.filter(r => creativeRoles.includes(r)).length;
  const ballWinnerCount = allOOPRoles.filter(r => ballWinnerRoles.includes(r)).length;
  const runnerCount = allIPRoles.filter(r => runnerRoles.includes(r)).length;
  const allIPInstructions = ipAssignments.flatMap(a => a.instructionsIP || []);
  const allOOPInstructions = oopAssignments.flatMap(a => a.instructionsOOP || []);

  const riskTakersCount = allIPInstructions.filter(i => i === 'take_risks').length;
  const conservativePassersCount = allIPInstructions.filter(i => i === 'fewer_risks').length;
  const hardTacklersCount = allOOPInstructions.filter(i => i === 'tackle_harder').length;
  const aggressivePressersCount = allOOPInstructions.filter(i => i === 'press_more').length;
  const roamingPlayersCount = allIPInstructions.filter(i => i === 'roam').length;
  const ipAttackers = countSlotGroup(ipForm.slots, 'ATT');
  const ipMidfielders = countSlotGroup(ipForm.slots, 'MID');
  const ipDefenders = countSlotGroup(ipForm.slots, 'DEF');

  const oopDefenders = countSlotGroup(oopForm.slots, 'DEF');
  const oopMidfielders = countSlotGroup(oopForm.slots, 'MID');
  const oopAttackers = countSlotGroup(oopForm.slots, 'ATT');

  const isThreeBack = oopDefenders === 3 || oopDefenders === 5;
  const isNarrowFormation = ['4-3-1-2', '4-4-2-diamond-narrow', '4-3-2-1', '4-2-3-1-narrow'].includes(ipForm.id);
  const isDoublePivotMidfield = ['4-4-2', '4-2-4', '4-2-3-1', '3-4-3', '5-2-3', '5-2-1-2'].includes(ipForm.id);
  let primary = 'Adaptive Tactical System';
  let secondary = 'Balanced setup that adjusts to match situations';
  const tags: string[] = [];

  if (isHighPress && isCounterPress && isHighLine && isFast) {
    primary = 'Gegenpress';
    secondary = 'Fast, high-pressing football that hunts the ball in the opponent half';
    tags.push('Gegenpress', 'High Line', 'High Tempo', 'Counter-Press');
  } else if (isHighLine && isShortPassing && !isDirect && isHighPress) {
    primary = 'Positional Play';
    secondary = 'Dominates possession, creates overloads, and builds from the back';
    tags.push('Positional Play', 'Build from Back', 'Rest Defence', 'Overload');
  } else if (isLowBlock && isCounter && isDirect) {
    primary = 'Fast-Break Counter';
    secondary = 'Sits deep in a solid block and breaks forward rapidly';
    tags.push('Low Block', 'Direct Counter', 'Deep Shape', 'Low Risk');
  } else if (isLowBlock && !isCounter && isSlow) {
    primary = 'Catenaccio Low Block';
    secondary = 'Deep defensive wall that locks down the box and gives away no space';
    tags.push('Defensive Wall', 'Space Denial', 'Ultra Conservative');
  } else if (isDirect && isFast && !isLowBlock) {
    primary = 'Direct Attacking';
    secondary = 'Fast forward passing, fighting for second balls at high tempo';
    tags.push('Direct', 'Verticality', 'Second Balls', 'High Tempo');
  } else if (hasInvertedFB && isShortPassing) {
    primary = 'Inverted Fullbacks System';
    secondary = 'Fullbacks move inside into midfield to control the center';
    tags.push('Inverted Fullbacks', '3-2-5 Shape', 'Midfield Overload');
  } else if (isThreeBack && (isCounter || isCounterPress)) {
    primary = 'Wing-Back Warfare';
    secondary = '3 at the back giving wing-backs complete freedom to attack wide';
    tags.push('3-at-the-back', 'Wing-Backs', 'Wide Attacks');
  } else if (isWide && crossingFreq >= 13) {
    primary = 'Wing Play & Crosses';
    secondary = 'Pushes play wide and whips crosses into target men in the box';
    tags.push('Wide Play', 'Aerial Crosses', 'Stretched Flanks');
  } else if (mentality === 'attacking' || mentality === 'very_attacking') {
    primary = 'Front-Foot Attacking';
    secondary = 'Commits extra players forward to create chances and score';
    tags.push('Attacking', 'Adventurous', 'High Numbers');
  } else if (mentality === 'defensive' || mentality === 'very_defensive') {
    primary = 'No-Nonsense Defensive';
    secondary = 'Disciplined setup focused on keeping a clean sheet and limiting chances';
    tags.push('Defensive', 'Caution', 'Disciplined');
  }
  // Evaluates our tactical shape, pressing line, and role interactions against standard opponent archetypes
  const effectiveCM = (ipForm.slots.filter(s => ['CDM', 'CM', 'CAM'].includes(s.position)).length) + (hasInvertedFB ? 1 : 0) + (hasFalseNine ? 0.7 : 0);
  const hasTrueWingers = ipForm.slots.some(s => ['RW', 'LW', 'RM', 'LM'].includes(s.position));
  const cbCount = oopForm.slots.filter(s => s.position === 'CB').length;
  const strikerCount = ipForm.slots.filter(s => ['ST', 'CF'].includes(s.position)).length;

  interface ArchetypeCandidate {
    id: string;
    name: string;
    cmCount: number;
    hasWingers: boolean;
    strikers: number;
    cbs: number;
    isNarrow: boolean;
    isHighLine: boolean;
    isDirect: boolean;
    score: number;
    favorableReason: { title: string; explanation: string; vector: string };
    vulnerableReason: { title: string; explanation: string; vector: string };
  }

  const archetypes: ArchetypeCandidate[] = [
    {
      id: '4-4-2',
      name: '4-4-2 Flat',
      cmCount: 2,
      hasWingers: true,
      strikers: 2,
      cbs: 2,
      isNarrow: false,
      isHighLine: false,
      isDirect: true,
      score: 0,
      favorableReason: {
        title: 'Overrun Their 2-Man Midfield',
        explanation: `Your midfield ${effectiveCM >= 3 ? `outnumbers their 2 central midfielders (${effectiveCM.toFixed(0)}v2)` : 'moves fluidly'}, finding easy passes into the pockets between their lines.`,
        vector: 'Midfield Overload',
      },
      vulnerableReason: {
        title: 'Twin Strikers Going 2v2',
        explanation: 'Their two strikers go directly against your center-backs, and direct long balls bypass your midfield press.',
        vector: 'Twin Strikers',
      },
    },
    {
      id: '4-3-3',
      name: '4-3-3 Single Pivot',
      cmCount: 3,
      hasWingers: true,
      strikers: 1,
      cbs: 2,
      isNarrow: false,
      isHighLine: true,
      isDirect: false,
      score: 0,
      favorableReason: {
        title: 'Suffocate the Lone Pivot',
        explanation: 'Swarming their single holding midfielder cuts off their build-up and forces turnovers in dangerous areas.',
        vector: 'Pressing the Pivot',
      },
      vulnerableReason: {
        title: 'Wide Wingers Isolating Fullbacks',
        explanation: 'Their wingers stay wide on the touchline, taking on your fullbacks 1v1 and looking for cutbacks.',
        vector: 'Wide 1v1s',
      },
    },
    {
      id: '4-2-3-1',
      name: '4-2-3-1 Wide',
      cmCount: 3,
      hasWingers: true,
      strikers: 1,
      cbs: 2,
      isNarrow: false,
      isHighLine: false,
      isDirect: false,
      score: 0,
      favorableReason: {
        title: 'Play Around the Double Pivot',
        explanation: 'Quick passing moves around their two central midfielders, forcing their back four deep into their box.',
        vector: 'Finding Pockets',
      },
      vulnerableReason: {
        title: 'Central #10 in the Hole',
        explanation: 'Their attacking midfielder finds room between your midfield and defense to pick out dangerous passes.',
        vector: 'Space in the Hole',
      },
    },
    {
      id: '3-5-2',
      name: '3-5-2 Inter Block',
      cmCount: 3,
      hasWingers: false,
      strikers: 2,
      cbs: 3,
      isNarrow: false,
      isHighLine: false,
      isDirect: true,
      score: 0,
      favorableReason: {
        title: 'Attack Space Behind Wing-Backs',
        explanation: 'When their wing-backs push high, the wide channels beside their outside center-backs are open to exploit.',
        vector: 'Open Flanks',
      },
      vulnerableReason: {
        title: 'Overlapping Wing-Back Crosses',
        explanation: 'Their wing-backs get forward without being tracked, delivering crosses to two strikers in the box.',
        vector: 'Wing-Back Crosses',
      },
    },
    {
      id: '4-1-2-1-2',
      name: '4-1-2-1-2 Narrow Diamond',
      cmCount: 4,
      hasWingers: false,
      strikers: 2,
      cbs: 2,
      isNarrow: true,
      isHighLine: false,
      isDirect: false,
      score: 0,
      favorableReason: {
        title: 'Overload Their Lone Fullbacks',
        explanation: 'They have no wide midfielders, so your wide players and fullbacks easily create 2v1 overloads on the wings.',
        vector: '2v1 on the Wings',
      },
      vulnerableReason: {
        title: 'Diamond Midfield Overrun',
        explanation: 'Their 4-man diamond keeps the ball easily in the center, making it hard for you to win possession back.',
        vector: 'Central Diamond',
      },
    },
    {
      id: '3-4-2-1',
      name: '3-4-2-1 Dual 10s',
      cmCount: 4,
      hasWingers: false,
      strikers: 1,
      cbs: 3,
      isNarrow: false,
      isHighLine: true,
      isDirect: false,
      score: 0,
      favorableReason: {
        title: 'Stretch Their Back 3',
        explanation: 'Playing wide pulls their outside center-backs out of position, opening up lanes through the middle.',
        vector: 'Stretching Backline',
      },
      vulnerableReason: {
        title: 'Two Playmakers in the Pockets',
        explanation: 'Their twin attacking midfielders float between your midfield and defense, creating 2v1 overloads.',
        vector: 'Twin #10s',
      },
    },
    {
      id: '5-4-1',
      name: '5-4-1 Defensive Low Block',
      cmCount: 2,
      hasWingers: true,
      strikers: 1,
      cbs: 3,
      isNarrow: false,
      isHighLine: false,
      isDirect: true,
      score: 0,
      favorableReason: {
        title: 'Camp in Their Half',
        explanation: 'They sit deep and give up possession. You can comfortably circulate the ball and patiently create chances.',
        vector: 'Territory Control',
      },
      vulnerableReason: {
        title: 'Fast Breaks Behind Your Defense',
        explanation: 'They pack their box and launch fast, direct long balls into the open space behind your defensive line.',
        vector: 'Deep Counter-Attack',
      },
    },
    {
      id: '4-2-4',
      name: '4-2-4 Heavy Attack',
      cmCount: 2,
      hasWingers: true,
      strikers: 4,
      cbs: 2,
      isNarrow: false,
      isHighLine: true,
      isDirect: true,
      score: 0,
      favorableReason: {
        title: 'Walk Through Their Midfield',
        explanation: 'They only have 2 midfielders. You easily dominate the middle, keep the ball, and cut through their core.',
        vector: 'Empty Midfield',
      },
      vulnerableReason: {
        title: '4 Attackers Pinning the Backline',
        explanation: 'Facing four forwards forces your defenders into 1v1 duels, creating chaos in the box on crosses and rebounds.',
        vector: '4-Man Forward Overload',
      },
    },
  ];

  // Dynamically calculate matchup scores based on tactical geometry
  archetypes.forEach(arch => {
    let s = 0;
    // 1. Central Midfield Battle
    const cmDiff = effectiveCM - arch.cmCount;
    s += cmDiff * 14;

    // 2. Wide vs Narrow Dynamics
    if (arch.isNarrow && hasTrueWingers) s += 24;
    if (isNarrowFormation && arch.hasWingers) s -= 22;
    if (isWide && !arch.hasWingers) s += 16;

    // 3. Strikers vs Backline
    if (arch.strikers >= 2 && cbCount >= 3) s += 18; // 3 CBs comfortably handle 2 strikers
    if (arch.strikers >= 2 && cbCount === 2) s -= 12; // 2 CBs locked 2v2 against twin strikers
    if (arch.strikers === 1 && cbCount === 2) s += 10; // 2 CBs have spare man vs 1 striker
    if (strikerCount >= 2 && arch.cbs === 2) s += 14; // Our twin strikers pin their 2 CBs

    // 4. Pressing & Line Dynamics
    if (isHighLine && isHighPress) {
      if (!arch.isDirect) s += 18; // We suffocate possession teams
      if (arch.isDirect) s -= 20;  // Direct long balls threaten high line
      if (hasSweeperKeeper && arch.isDirect) s += 12; // Sweeper keeper mitigates direct threat
    }
    if (isLowBlock) {
      if (arch.isDirect) s += 16;  // Low block absorbs direct balls easily
      if (!arch.isDirect && arch.cmCount >= 3) s -= 14; // Vulnerable to patient possession encirclement
    }

    // 5. Special Roles
    if (hasInvertedFB) {
      if (arch.cmCount <= 2) s += 18; // Inverted fullbacks crush 2-man midfields
      if (arch.hasWingers) s -= 12;   // But wingers attack the vacated wide channels
    }
    if (hasFalseNine) {
      if (arch.cbs === 2) s += 15; // False 9 drags 2-man CB pairs out
      if (arch.cbs >= 3) s -= 12;  // 3-CB system has spare defender to stay deep
    }
    if (creativeCount >= 2 && ballWinnerCount === 0 && arch.isDirect) {
      s -= 16; // Pure creative midfield lacks steel against direct play
    }

    arch.score = s;
  });

  // Sort archetypes by score
  const sortedMatchups = [...archetypes].sort((a, b) => b.score - a.score);

  const effectiveAgainst: FormationMatchup[] = sortedMatchups.slice(0, 2).map(m => ({
    formationId: m.id,
    formationName: m.name,
    verdict: m.score >= 20 ? 'dominant' : 'favorable',
    title: m.favorableReason.title,
    explanation: m.favorableReason.explanation,
    keyTacticalVector: m.favorableReason.vector,
  }));

  const vulnerableAgainst: FormationMatchup[] = sortedMatchups.slice(-2).reverse().map(m => ({
    formationId: m.id,
    formationName: m.name,
    verdict: m.score <= -15 ? 'critical' : 'vulnerable',
    title: m.vulnerableReason.title,
    explanation: m.vulnerableReason.explanation,
    keyTacticalVector: m.vulnerableReason.vector,
  }));
  const observations: TacticalObservation[] = [];
  if (isHighPress && isHighLine) {
    observations.push({
      type: 'tradeoff',
      category: 'tradeoff',
      title: 'High Line Leaves Space Behind',
      detail: 'Squeezes opponents into their half, but leaves open turf behind your center-backs for balls over the top.',
      phase: 'oop',
      impact: 'critical',
    });
  } else if (isLowBlock) {
    observations.push({
      type: 'tradeoff',
      category: 'tradeoff',
      title: 'Low Block Sits Deep & Concedes Space',
      detail: 'Guards the penalty box well, but invites pressure and lets opponents shoot from the edge of the area.',
      phase: 'oop',
      impact: 'moderate',
    });
  } else if (isMidBlock) {
    observations.push({
      type: 'tradeoff',
      category: 'tradeoff',
      title: 'Mid-Block Balance vs High Turnovers',
      detail: 'Stays compact and pushes opponents wide, but wins fewer turnovers close to the opponent goal.',
      phase: 'oop',
      impact: 'moderate',
    });
  }

  if (hasInvertedFB) {
    observations.push({
      type: 'tradeoff',
      category: 'tradeoff',
      title: 'Inverted Fullbacks Leave Flanks Open',
      detail: 'Moving inside helps control the midfield, but leaves wide spaces behind when you lose the ball.',
      phase: 'transition',
      impact: 'critical',
    });
  }

  if (isThreeBack) {
    observations.push({
      type: 'tradeoff',
      category: 'tradeoff',
      title: 'Space Behind Advancing Wing-Backs',
      detail: 'Wing-backs give great width in attack, but leave channels open beside the outside CBs on counters.',
      phase: 'transition',
      impact: 'moderate',
    });
  } else if (cbCount === 2) {
    observations.push({
      type: 'tradeoff',
      category: 'tradeoff',
      title: '2 Center-Backs on Counters',
      detail: 'Back 4 gives natural flank coverage, but leaves only two center-backs if both fullbacks get forward.',
      phase: 'oop',
      impact: 'minor',
    });
  }

  if (isNarrowFormation) {
    observations.push({
      type: 'tradeoff',
      category: 'tradeoff',
      title: 'Narrow Shape Lacks Natural Width',
      detail: 'Packed middle helps quick short passing, but relies completely on fullbacks to provide width.',
      phase: 'both',
      impact: 'moderate',
    });
  } else if (isWide && hasTrueWingers) {
    observations.push({
      type: 'tradeoff',
      category: 'tradeoff',
      title: 'Wide Wingers Have Long Recovery Runs',
      detail: 'Stretches the opponent defense wide, but wingers have further to track back when possession turns over.',
      phase: 'both',
      impact: 'minor',
    });
  }
  if (effectiveCM >= 4) {
    observations.push({
      type: 'strength',
      category: 'roles',
      title: `Overloaded Midfield (${effectiveCM.toFixed(0)} Central Players)`,
      detail: 'Heavy numbers in central midfield make it easy to keep the ball and bypass opposition presses.',
      phase: 'ip',
      impact: 'critical',
    });
  } else if (effectiveCM >= 3) {
    observations.push({
      type: 'strength',
      category: 'roles',
      title: `Solid 3-Man Midfield Base (${effectiveCM.toFixed(0)} Players)`,
      detail: 'Staggered midfield gives good passing angles going forward and shields the backline defensively.',
      phase: 'both',
      impact: 'moderate',
    });
  } else {
    observations.push({
      type: 'tradeoff',
      category: 'tradeoff',
      title: '2-Man Midfield Workload',
      detail: 'Frees an extra player out wide or up front, but your two central midfielders will have to cover a lot of ground.',
      phase: 'oop',
      impact: 'moderate',
    });
  }
  const restDefCount = defendDuties + (hasInvertedFB ? 1 : 0);
  if (restDefCount >= 5) {
    observations.push({
      type: 'strength',
      category: 'roles',
      title: `Solid Rest Defence (${restDefCount} Staying Back)`,
      detail: `${restDefCount} players stay back to shut down opponent counter-attacks before they can get started.`,
      phase: 'transition',
      impact: 'moderate',
    });
  } else if (restDefCount === 4) {
    observations.push({
      type: 'strength',
      category: 'roles',
      title: 'Balanced Rest Defence (4 Staying Back)',
      detail: '4 players stay behind the ball to manage counters while the remaining 6 commit to attacks.',
      phase: 'transition',
      impact: 'moderate',
    });
  } else {
    observations.push({
      type: 'weakness',
      category: 'roles',
      title: `Vulnerable on Counters (${restDefCount} Staying Back)`,
      detail: 'Too many players push forward. A turnover in midfield leaves your center-backs isolated in 2v2s.',
      phase: 'transition',
      impact: 'critical',
    });
  }
  if (strikerCount >= 2) {
    observations.push({
      type: 'strength',
      category: 'roles',
      title: 'Twin Strikers Keep CBs Busy',
      detail: 'Two forwards occupy both opposition center-backs, fighting for knockdowns and second balls.',
      phase: 'ip',
      impact: 'moderate',
    });
  } else if (strikerCount === 1) {
    observations.push({
      type: 'tradeoff',
      category: 'tradeoff',
      title: 'Lone Striker Needs Box Support',
      detail: 'Single forward can get double-marked unless wingers or attacking midfielders arrive in the box.',
      phase: 'ip',
      impact: 'minor',
    });
  }
  if (isHighLine && isLowPress) {
    observations.push({
      type: 'weakness',
      category: 'instructions',
      title: 'High Line With No Pressure on Ball',
      detail: 'Defense pushes high but forwards do not press, giving opponents easy time to pick through-balls.',
      phase: 'oop',
      impact: 'critical',
    });
  }

  if (isHighPress && isLowBlock) {
    observations.push({
      type: 'weakness',
      category: 'instructions',
      title: 'Gap in Midfield (Big Space Between Lines)',
      detail: 'Attackers press high while defenders sit deep, leaving a huge empty area in the center of the pitch.',
      phase: 'oop',
      impact: 'critical',
    });
  }

  if (isFast && isShortPassing) {
    observations.push({
      type: 'neutral',
      category: 'instructions',
      title: 'Fast Short Passing Needs High Composure',
      detail: 'Playing fast 1-2 touch football risks unnecessary turnovers if your players lack passing quality.',
      phase: 'ip',
      impact: 'moderate',
    });
  }

  if (isWide && crossingFreq < 7) {
    observations.push({
      type: 'neutral',
      category: 'instructions',
      title: 'Wide Play With Few Crosses',
      detail: 'Players stretch wide but cross rarely. Ensure wingers cut inside or recycle into midfielders.',
      phase: 'ip',
      impact: 'minor',
    });
  }
  if (hasSweeperKeeper && isHighLine) {
    observations.push({
      type: 'strength',
      category: 'roles',
      title: 'Sweeper Keeper Covers Behind Backline',
      detail: 'Goalkeeper rushes out to clear through-balls, protecting the space behind your high line.',
      phase: 'oop',
      impact: 'moderate',
    });
  } else if (isTraditionalGK && isHighLine) {
    observations.push({
      type: 'weakness',
      category: 'roles',
      title: 'No Cover Behind High Defensive Line',
      detail: 'The defense plays high up the pitch, but your keeper stays rooted to the line instead of sweeping.',
      phase: 'oop',
      impact: 'critical',
    });
  }

  if (hasFalseNine) {
    if (runnerCount >= 2) {
      observations.push({
        type: 'strength',
        category: 'roles',
        title: 'False Nine Dragging CBs Out of Position',
        detail: 'Striker drops into midfield to pull defenders away while wingers attack the open space.',
        phase: 'ip',
        impact: 'moderate',
      });
    } else {
      observations.push({
        type: 'weakness',
        category: 'roles',
        title: 'Empty Box with False Nine',
        detail: 'Striker drops deep into midfield, but nobody is making runs into the box to finish chances.',
        phase: 'ip',
        impact: 'critical',
      });
    }
  }

  if (creativeCount >= 2 && ballWinnerCount === 0) {
    observations.push({
      type: 'weakness',
      category: 'roles',
      title: 'Midfield Lacks a Ball-Winner',
      detail: 'Plenty of playmaking quality, but lacks an anchor or ball-winner to break up opponent counter-attacks.',
      phase: 'oop',
      impact: 'critical',
    });
  } else if (creativeCount >= 2 && ballWinnerCount >= 1) {
    observations.push({
      type: 'strength',
      category: 'roles',
      title: 'Balanced Midfield (Creators + Destroyer)',
      detail: 'Ball-winning midfielder breaks up play and lets your creative midfielders focus on attack.',
      phase: 'both',
      impact: 'moderate',
    });
  }

  // Duties balance
  if (attackDuties >= 5) {
    observations.push({
      type: 'weakness',
      category: 'roles',
      title: 'Too Many Attacking Duties (5+ Forward)',
      detail: 'Overcommitting runners forward leaves your backline exposed on quick transitions.',
      phase: 'transition',
      impact: 'critical',
    });
  } else if (attackDuties <= 2) {
    observations.push({
      type: 'weakness',
      category: 'roles',
      title: 'Few Box Runners (≤ 2 Attack Duties)',
      detail: 'Solid defensively, but forwards can be isolated without enough players getting into the box.',
      phase: 'ip',
      impact: 'critical',
    });
  } else if (attackDuties >= 3 && attackDuties <= 4 && defendDuties >= 3) {
    observations.push({
      type: 'strength',
      category: 'roles',
      title: 'Good Balance of Duties',
      detail: 'Well-spread attack, support, and defend duties keep the team balanced across all phases.',
      phase: 'both',
      impact: 'moderate',
    });
  }
  if (riskTakersCount >= 4) {
    observations.push({
      type: 'tradeoff',
      category: 'instructions',
      title: 'High-Risk Passing Style',
      detail: 'Ambitious passing can unlock defenses, but causes more frequent turnovers.',
      phase: 'ip',
      impact: 'moderate',
    });
  }

  if (conservativePassersCount >= 5) {
    observations.push({
      type: 'neutral',
      category: 'instructions',
      title: 'Safe Passing Retention',
      detail: 'Low-risk passing keeps possession well, but can become too safe without forward penetration.',
      phase: 'ip',
      impact: 'minor',
    });
  }

  if (hardTacklersCount >= 3 && aggressivePressersCount >= 3) {
    observations.push({
      type: 'tradeoff',
      category: 'instructions',
      title: 'Aggressive Tackling & Yellow Card Risk',
      detail: 'Tough tackling wins duels and rattles opponents, but will pick up more fouls and bookings.',
      phase: 'oop',
      impact: 'moderate',
    });
  }

  if (roamingPlayersCount >= 3) {
    observations.push({
      type: 'tradeoff',
      category: 'instructions',
      title: 'Roaming Freedom vs Defensive Gaps',
      detail: 'Roaming players make attacking unpredictable, but can leave their defensive positions empty.',
      phase: 'both',
      impact: 'moderate',
    });
  }
  if (ip.formationId !== oop.formationId) {
    observations.push({
      type: 'strength',
      category: 'transition',
      title: `Shape Shift: ${ipForm.name} ⇄ ${oopForm.name}`,
      detail: `Attacks in a ${ipForm.name} to stretch the pitch, then drops into a compact ${oopForm.name} to defend.`,
      phase: 'transition',
      impact: 'moderate',
    });
  }

  if (isCounterPress) {
    if (isHighLine) {
      observations.push({
        type: 'strength',
        category: 'transition',
        title: 'Instant Counter-Pressing Swarm',
        detail: 'Immediate swarm on the ball when lost wins possession back high up the pitch.',
        phase: 'transition',
        impact: 'moderate',
      });
    } else {
      observations.push({
        type: 'tradeoff',
        category: 'transition',
        title: 'Counter-Pressing Without High Line',
        detail: 'Forwards press hard when losing the ball, but defenders stay deep, creating a gap if the press fails.',
        phase: 'transition',
        impact: 'moderate',
      });
    }
  }

  if (isCounter && isLowBlock) {
    observations.push({
      type: 'strength',
      category: 'transition',
      title: 'Fast Direct Counter-Attacks',
      detail: 'Soaks up pressure deep before hitting quick forward passes into open space.',
      phase: 'transition',
      impact: 'moderate',
    });
  }
  // Physical fatigue demand (0 to 100)
  const baseFatigue = 40;
  const pressingFatigue = (pressing - 10) * 2.2;
  const tempoFatigue = (tempo - 10) * 1.8;
  const defLineFatigue = (defLine - 10) * 1.2;
  const instructionFatigue = (aggressivePressersCount * 2.5) + (hardTacklersCount * 1.5);
  const counterPressFatigue = isCounterPress ? 8 : 0;
  const fatigueRisk = Math.min(100, Math.max(15, Math.round(
    baseFatigue + pressingFatigue + tempoFatigue + defLineFatigue + instructionFatigue + counterPressFatigue
  )));

  // Transition vulnerability (0 to 100)
  const restDefenseScore = (defendDuties * 8) + (ballWinnerCount * 7) + (oopDefenders * 5);
  const overCommitmentPenalty = (attackDuties * 9) + (riskTakersCount * 4) + (hasInvertedFB ? 6 : 0) - (hasSweeperKeeper ? 5 : 0);
  const transitionRisk = Math.min(100, Math.max(10, Math.round(
    45 + overCommitmentPenalty - restDefenseScore
  )));

  // Fluidity score
  const isDualPhase = ip.formationId !== oop.formationId;
  const fluidityScore = Math.min(100, Math.max(20, Math.round(
    50 + (isDualPhase ? 20 : 5) + (supportDuties * 5) + (roamingPlayersCount * 4) + (creativeCount * 3)
  )));

  // Attacking index (0-100)
  const baseIP = 50;
  const attackerWeight = (ipAttackers - 2) * 6;
  const dutyAttackWeight = (attackDuties - 2) * 5;
  const mentalityIP = mentality === 'very_attacking' ? 20 : mentality === 'attacking' ? 12 : mentality === 'positive' ? 6 : mentality === 'defensive' ? -12 : mentality === 'very_defensive' ? -20 : 0;
  const ipScore = Math.min(98, Math.max(15, Math.round(
    baseIP + attackerWeight + dutyAttackWeight + (width - 10) * 1.2 + (tempo - 10) * 1.1 + mentalityIP + (creativeCount * 2.5)
  )));

  // Defensive index (0-100)
  const baseOOP = 50;
  const defenderWeight = (oopDefenders - 4) * 7;
  const dutyDefendWeight = (defendDuties - 2) * 5;
  const mentalityOOP = mentality === 'very_defensive' ? 22 : mentality === 'defensive' ? 14 : mentality === 'cautious' ? 6 : mentality === 'attacking' ? -12 : mentality === 'very_attacking' ? -20 : 0;
  const oopScore = Math.min(98, Math.max(15, Math.round(
    baseOOP + defenderWeight + dutyDefendWeight + (isMidBlock ? 6 : isLowBlock ? 12 : -6) + (ballWinnerCount * 3) + mentalityOOP
  )));

  // Tactical Balance
  const balanceGap = Math.abs(ipScore - oopScore);
  const balanceScore = Math.min(100, Math.max(20, Math.round(
    ((ipScore + oopScore) / 2) - (balanceGap * 0.25) - (transitionRisk > 70 ? 10 : 0)
  )));
  if (fatigueRisk >= 68) {
    observations.push({
      type: 'weakness',
      category: 'tradeoff',
      title: `High Stamina Drain (${fatigueRisk}%)`,
      detail: 'High pressing and tempo will tire players out fast. Be ready to use your substitutes by the 60th minute.',
      phase: 'both',
      impact: 'moderate',
    });
  }

  if (transitionRisk >= 65) {
    observations.push({
      type: 'weakness',
      category: 'tradeoff',
      title: `Vulnerable to Counter-Attacks (${transitionRisk}%)`,
      detail: 'Committing lots of players forward leaves space behind when you turn the ball over in midfield.',
      phase: 'transition',
      impact: 'critical',
    });
  }

  if (balanceScore >= 75) {
    observations.push({
      type: 'strength',
      category: 'roles',
      title: `Well-Balanced Tactic (${balanceScore}%)`,
      detail: 'Good blend of attacking threat and defensive solidity without obvious tactical holes.',
      phase: 'both',
      impact: 'moderate',
    });
  }

  const strengthsCount = observations.filter(o => o.type === 'strength').length;
  const weaknessesCount = observations.filter(o => o.type === 'weakness').length;
  const tradeoffsCount = observations.filter(o => o.type === 'tradeoff').length;

  return {
    identity: { primary, secondary, tags },
    observations,
    effectiveAgainst,
    vulnerableAgainst,
    ipScore,
    oopScore,
    balanceScore,
    fatigueRisk,
    transitionRisk,
    fluidityScore,
    strengthsCount,
    weaknessesCount,
    tradeoffsCount,
  };
}

export function getPositionGroup(position: string): PositionGroup {
  if (position === 'GK') return 'GK';
  if (['CB', 'RB', 'LB', 'RWB', 'LWB'].includes(position)) return 'DEF';
  if (['CDM', 'CM', 'CAM', 'RM', 'LM'].includes(position)) return 'MID';
  return 'ATT';
}

export const POSITION_COLORS: Record<PositionGroup, { bg: string; border: string; text: string }> = {
  GK: { bg: '#d4a017', border: '#f5c842', text: '#000' },
  DEF: { bg: '#1a5fab', border: '#4a90e2', text: '#fff' },
  MID: { bg: '#1e7a3e', border: '#4ade80', text: '#fff' },
  ATT: { bg: '#b01010', border: '#f87171', text: '#fff' },
};

export const MENTALITY_LABELS: Record<Mentality, { label: string; color: string; desc: string }> = {
  very_defensive: { label: 'Very Defensive', color: '#3b82f6', desc: 'Ultra-low block, counter only' },
  defensive: { label: 'Defensive', color: '#60a5fa', desc: 'Deep block, absorb pressure' },
  cautious: { label: 'Cautious', color: '#34d399', desc: 'Control risk, careful buildup' },
  balanced: { label: 'Balanced', color: '#a3e635', desc: 'Adapt to match flow' },
  positive: { label: 'Positive', color: '#fbbf24', desc: 'Take the initiative' },
  attacking: { label: 'Attacking', color: '#fb923c', desc: 'High press, create chances' },
  very_attacking: { label: 'Very Attacking', color: '#ef4444', desc: 'All-out attack, maximum risk' },
};

export type VisualizationMode =
  | 'formation'
  | 'passing_lanes'
  | 'pressing_zones'
  | 'coverage'
  | 'movement'
  | 'transition';

export const FORMATION_NAMES = FORMATIONS.map(f => f.name);

/**
 * Compute overall rating from player attributes
 */
export function computeOverall(player: any): number {
  if (player?.overall && player.overall > 0) return player.overall;
  const attrs = player?.attributes;
  if (!attrs) return 60;
  return Math.round(((attrs.technical || 10) + (attrs.mental || 10) + (attrs.physical || 10)) / 3);
}
export {
  canPlayPosition,
  getBestPositionFit,
  calculateRoleSuitability,
  calculateSquadRelativeRoleSuitability,
  type SquadRelativeSuitability,
  getAllRoleSuitabilities,
  getBestRole,
  scoreAllAssignments,
  findOptimalAssignment,
  FC_IQ_TO_TACTICAL_ROLE,
  type PositionCompatibility,
  type RoleSuitability,
  type SlotAssignmentScore,
} from './positionValidation';

