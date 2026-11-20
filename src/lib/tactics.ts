// ============================================================
// TACTICAL DATA MODEL — Futbol Football Manager
// Complete types, formation data, role definitions, analytics
// ============================================================

// ─── Core Phase Types ───────────────────────────────────────

export type TacticalPhase = 'ip' | 'oop' | 'transition';
export type TransitionMode = 'attacking' | 'defensive';
export type PositionGroup = 'GK' | 'DEF' | 'MID' | 'ATT';

export type Duty = 'defend' | 'support' | 'attack' | 'auto';
export type Mentality =
  | 'very_defensive' | 'defensive' | 'cautious' | 'balanced'
  | 'positive' | 'attacking' | 'very_attacking';

// ─── Formation Definitions ───────────────────────────────────

export interface FormationSlot {
  id: string;             // unique slot key e.g. "CB_L", "ST_1"
  position: string;       // positional label: GK, CB, CDM, CM, ST ...
  group: PositionGroup;
  /** Percentage coords on a portrait pitch (0=left, 100=right; 0=goal=top/bottom) */
  x: number;              // 0–100 horizontal (0=left, 100=right)
  y: number;              // 0–100 vertical (0=opponent goal, 100=own goal) — attacking = top
  label: string;          // display label
}

export interface FormationDefinition {
  id: string;
  name: string;
  slots: FormationSlot[];
}

// Utility: build a slot
function slot(
  id: string,
  position: string,
  group: PositionGroup,
  x: number,
  y: number,
  label: string
): FormationSlot {
  return { id, position, group, x, y, label };
}

// ─── Formation Coordinate Library ───────────────────────────
// Pitch orientation: team attacks upward (y=5 is opponent's goal line, y=95 is own goal)
// x=50 is center, x=10 is left touchline, x=90 is right touchline

export const FORMATIONS: FormationDefinition[] = [
  {
    id: '4-4-2',
    name: '4-4-2',
    slots: [
      slot('GK',    'GK',  'GK',  50, 90, 'GK'),
      slot('RB',    'RB',  'DEF', 82, 73, 'RB'),
      slot('CB_R',  'CB',  'DEF', 63, 73, 'CB'),
      slot('CB_L',  'CB',  'DEF', 37, 73, 'CB'),
      slot('LB',    'LB',  'DEF', 18, 73, 'LB'),
      slot('RM',    'RM',  'MID', 82, 52, 'RM'),
      slot('CM_R',  'CM',  'MID', 63, 52, 'CM'),
      slot('CM_L',  'CM',  'MID', 37, 52, 'CM'),
      slot('LM',    'LM',  'MID', 18, 52, 'LM'),
      slot('ST_R',  'ST',  'ATT', 63, 38, 'ST'),
      slot('ST_L',  'ST',  'ATT', 37, 38, 'ST'),
    ],
  },
  {
    id: '4-3-3',
    name: '4-3-3',
    slots: [
      slot('GK',    'GK',  'GK',  50, 90, 'GK'),
      slot('RB',    'RB',  'DEF', 82, 73, 'RB'),
      slot('CB_R',  'CB',  'DEF', 63, 73, 'CB'),
      slot('CB_L',  'CB',  'DEF', 37, 73, 'CB'),
      slot('LB',    'LB',  'DEF', 18, 73, 'LB'),
      slot('CM_R',  'CM',  'MID', 68, 52, 'CM'),
      slot('CM_C',  'CM',  'MID', 50, 52, 'CM'),
      slot('CM_L',  'CM',  'MID', 32, 52, 'CM'),
      slot('RW',    'RW',  'ATT', 82, 38, 'RW'),
      slot('ST',    'ST',  'ATT', 50, 35, 'ST'),
      slot('LW',    'LW',  'ATT', 18, 38, 'LW'),
    ],
  },
  {
    id: '4-2-3-1',
    name: '4-2-3-1',
    slots: [
      slot('GK',    'GK',  'GK',  50, 90, 'GK'),
      slot('RB',    'RB',  'DEF', 82, 73, 'RB'),
      slot('CB_R',  'CB',  'DEF', 63, 73, 'CB'),
      slot('CB_L',  'CB',  'DEF', 37, 73, 'CB'),
      slot('LB',    'LB',  'DEF', 18, 73, 'LB'),
      slot('CDM_R', 'CDM', 'MID', 60, 60, 'DM'),
      slot('CDM_L', 'CDM', 'MID', 40, 60, 'DM'),
      slot('RW',    'CAM', 'MID', 72, 42, 'RAM'),
      slot('CAM',   'CAM', 'MID', 50, 40, 'CAM'),
      slot('LW',    'CAM', 'MID', 28, 42, 'LAM'),
      slot('ST',    'ST',  'ATT', 50, 35, 'ST'),
    ],
  },
  {
    id: '4-1-4-1',
    name: '4-1-4-1',
    slots: [
      slot('GK',    'GK',  'GK',  50, 90, 'GK'),
      slot('RB',    'RB',  'DEF', 82, 73, 'RB'),
      slot('CB_R',  'CB',  'DEF', 63, 73, 'CB'),
      slot('CB_L',  'CB',  'DEF', 37, 73, 'CB'),
      slot('LB',    'LB',  'DEF', 18, 73, 'LB'),
      slot('CDM',   'CDM', 'MID', 50, 62, 'DM'),
      slot('RM',    'RM',  'MID', 80, 48, 'RM'),
      slot('CM_R',  'CM',  'MID', 63, 48, 'CM'),
      slot('CM_L',  'CM',  'MID', 37, 48, 'CM'),
      slot('LM',    'LM',  'MID', 20, 48, 'LM'),
      slot('ST',    'ST',  'ATT', 50, 35, 'ST'),
    ],
  },
  {
    id: '4-3-1-2',
    name: '4-3-1-2',
    slots: [
      slot('GK',    'GK',  'GK',  50, 90, 'GK'),
      slot('RB',    'RB',  'DEF', 82, 73, 'RB'),
      slot('CB_R',  'CB',  'DEF', 63, 73, 'CB'),
      slot('CB_L',  'CB',  'DEF', 37, 73, 'CB'),
      slot('LB',    'LB',  'DEF', 18, 73, 'LB'),
      slot('CM_R',  'CM',  'MID', 68, 58, 'CM'),
      slot('CM_C',  'CM',  'MID', 50, 60, 'CM'),
      slot('CM_L',  'CM',  'MID', 32, 58, 'CM'),
      slot('CAM',   'CAM', 'MID', 50, 44, 'CAM'),
      slot('ST_R',  'ST',  'ATT', 62, 35, 'ST'),
      slot('ST_L',  'ST',  'ATT', 38, 35, 'ST'),
    ],
  },
  {
    id: '3-4-3',
    name: '3-4-3',
    slots: [
      slot('GK',    'GK',  'GK',  50, 90, 'GK'),
      slot('CB_R',  'CB',  'DEF', 70, 73, 'CB'),
      slot('CB_C',  'CB',  'DEF', 50, 75, 'CB'),
      slot('CB_L',  'CB',  'DEF', 30, 73, 'CB'),
      slot('RWB',   'RWB', 'MID', 88, 56, 'RWB'),
      slot('CM_R',  'CM',  'MID', 65, 56, 'CM'),
      slot('CM_L',  'CM',  'MID', 35, 56, 'CM'),
      slot('LWB',   'LWB', 'MID', 12, 56, 'LWB'),
      slot('RW',    'RW',  'ATT', 78, 38, 'RW'),
      slot('ST',    'ST',  'ATT', 50, 35, 'ST'),
      slot('LW',    'LW',  'ATT', 22, 38, 'LW'),
    ],
  },
  {
    id: '3-5-2',
    name: '3-5-2',
    slots: [
      slot('GK',    'GK',  'GK',  50, 90, 'GK'),
      slot('CB_R',  'CB',  'DEF', 68, 75, 'CB'),
      slot('CB_C',  'CB',  'DEF', 50, 77, 'CB'),
      slot('CB_L',  'CB',  'DEF', 32, 75, 'CB'),
      slot('RWB',   'RWB', 'MID', 88, 56, 'RWB'),
      slot('CM_R',  'CM',  'MID', 68, 52, 'CM'),
      slot('CM_C',  'CM',  'MID', 50, 52, 'CM'),
      slot('CM_L',  'CM',  'MID', 32, 52, 'CM'),
      slot('LWB',   'LWB', 'MID', 12, 56, 'LWB'),
      slot('ST_R',  'ST',  'ATT', 62, 38, 'ST'),
      slot('ST_L',  'ST',  'ATT', 38, 38, 'ST'),
    ],
  },
  {
    id: '3-4-2-1',
    name: '3-4-2-1',
    slots: [
      slot('GK',    'GK',  'GK',  50, 90, 'GK'),
      slot('CB_R',  'CB',  'DEF', 68, 75, 'CB'),
      slot('CB_C',  'CB',  'DEF', 50, 77, 'CB'),
      slot('CB_L',  'CB',  'DEF', 32, 75, 'CB'),
      slot('RWB',   'RWB', 'MID', 88, 56, 'RWB'),
      slot('CM_R',  'CM',  'MID', 65, 55, 'CM'),
      slot('CM_L',  'CM',  'MID', 35, 55, 'CM'),
      slot('LWB',   'LWB', 'MID', 12, 56, 'LWB'),
      slot('CAM_R', 'CAM', 'ATT', 65, 38, 'SS'),
      slot('CAM_L', 'CAM', 'ATT', 35, 38, 'SS'),
      slot('ST',    'ST',  'ATT', 50, 35, 'ST'),
    ],
  },
  {
    id: '5-3-2',
    name: '5-3-2',
    slots: [
      slot('GK',    'GK',  'GK',  50, 90, 'GK'),
      slot('RWB',   'RWB', 'DEF', 88, 68, 'RWB'),
      slot('CB_R',  'CB',  'DEF', 70, 76, 'CB'),
      slot('CB_C',  'CB',  'DEF', 50, 78, 'CB'),
      slot('CB_L',  'CB',  'DEF', 30, 76, 'CB'),
      slot('LWB',   'LWB', 'DEF', 12, 68, 'LWB'),
      slot('CM_R',  'CM',  'MID', 65, 52, 'CM'),
      slot('CM_C',  'CM',  'MID', 50, 52, 'CM'),
      slot('CM_L',  'CM',  'MID', 35, 52, 'CM'),
      slot('ST_R',  'ST',  'ATT', 62, 38, 'ST'),
      slot('ST_L',  'ST',  'ATT', 38, 38, 'ST'),
    ],
  },
  {
    id: '5-4-1',
    name: '5-4-1',
    slots: [
      slot('GK',    'GK',  'GK',  50, 90, 'GK'),
      slot('RWB',   'RWB', 'DEF', 88, 68, 'RWB'),
      slot('CB_R',  'CB',  'DEF', 70, 76, 'CB'),
      slot('CB_C',  'CB',  'DEF', 50, 78, 'CB'),
      slot('CB_L',  'CB',  'DEF', 30, 76, 'CB'),
      slot('LWB',   'LWB', 'DEF', 12, 68, 'LWB'),
      slot('RM',    'RM',  'MID', 80, 50, 'RM'),
      slot('CM_R',  'CM',  'MID', 62, 52, 'CM'),
      slot('CM_L',  'CM',  'MID', 38, 52, 'CM'),
      slot('LM',    'LM',  'MID', 20, 50, 'LM'),
      slot('ST',    'ST',  'ATT', 50, 35, 'ST'),
    ],
  },
  {
    id: '4-4-2-dm',
    name: '4-4-2 DM',
    slots: [
      slot('GK',    'GK',  'GK',  50, 90, 'GK'),
      slot('RB',    'RB',  'DEF', 82, 73, 'RB'),
      slot('CB_R',  'CB',  'DEF', 63, 75, 'CB'),
      slot('CB_L',  'CB',  'DEF', 37, 75, 'CB'),
      slot('LB',    'LB',  'DEF', 18, 73, 'LB'),
      slot('CDM',   'CDM', 'MID', 50, 62, 'DM'),
      slot('RM',    'RM',  'MID', 80, 50, 'RM'),
      slot('CM',    'CM',  'MID', 50, 50, 'CM'),
      slot('LM',    'LM',  'MID', 20, 50, 'LM'),
      slot('ST_R',  'ST',  'ATT', 62, 38, 'ST'),
      slot('ST_L',  'ST',  'ATT', 38, 38, 'ST'),
    ],
  },
  // ── Attacking Phase Shapes ──
  {
    id: '3-2-5',
    name: '3-2-5 (IP)',
    slots: [
      slot('GK',    'GK',  'GK',  50, 90, 'GK'),
      slot('CB_R',  'CB',  'DEF', 70, 75, 'CB'),
      slot('CB_C',  'CB',  'DEF', 50, 77, 'CB'),
      slot('CB_L',  'CB',  'DEF', 30, 75, 'CB'),
      slot('CDM_R', 'CDM', 'MID', 60, 60, 'DM'),
      slot('CDM_L', 'CDM', 'MID', 40, 60, 'DM'),
      slot('RW',    'RW',  'ATT', 85, 22, 'RW'),
      slot('CAM_R', 'CAM', 'ATT', 65, 28, 'IFR'),
      slot('ST',    'ST',  'ATT', 50, 15, 'ST'),
      slot('CAM_L', 'CAM', 'ATT', 35, 28, 'IFL'),
      slot('LW',    'LW',  'ATT', 15, 22, 'LW'),
    ],
  },
  {
    id: '2-3-5',
    name: '2-3-5 (IP)',
    slots: [
      slot('GK',    'GK',  'GK',  50, 90, 'GK'),
      slot('CB_R',  'CB',  'DEF', 65, 78, 'CB'),
      slot('CB_L',  'CB',  'DEF', 35, 78, 'CB'),
      slot('CDM_R', 'CDM', 'MID', 68, 60, 'DM'),
      slot('CM_C',  'CM',  'MID', 50, 58, 'CM'),
      slot('CDM_L', 'CDM', 'MID', 32, 60, 'DM'),
      slot('RW',    'RW',  'ATT', 85, 20, 'RW'),
      slot('CAM_R', 'CAM', 'ATT', 65, 25, 'IFR'),
      slot('ST',    'ST',  'ATT', 50, 14, 'ST'),
      slot('CAM_L', 'CAM', 'ATT', 35, 25, 'IFL'),
      slot('LW',    'LW',  'ATT', 15, 20, 'LW'),
    ],
  },
];

export function getFormation(id: string): FormationDefinition {
  return FORMATIONS.find(f => f.id === id) || FORMATIONS[0];
}

// ─── Role Definitions ────────────────────────────────────────

export interface RoleDefinition {
  id: string;
  name: string;
  position: string[];        // which positions this role applies to
  duties: Duty[];
  description: string;
  keyAttributes: string[];
  movementTendencies: string[];
  attackingResponsibilities: string[];
  defensiveResponsibilities: string[];
  // Default instructions that are always active for this role (cannot be removed by user)
  defaultInstructionsIP?: string[];
  defaultInstructionsOOP?: string[];
}

export const ROLE_DEFINITIONS: RoleDefinition[] = [
  // ── Goalkeepers ──
  {
    id: 'goalkeeper',
    name: 'Goalkeeper',
    position: ['GK'],
    duties: ['defend'],
    description: 'Standard shot-stopper. Stays on the line, distributes safely.',
    keyAttributes: ['Reflexes', 'Handling', 'Positioning'],
    movementTendencies: ['Stays on line', 'Limited sweeping'],
    attackingResponsibilities: ['Short distribution', 'Safe outlets'],
    defensiveResponsibilities: ['Shot-stopping', 'Command of area', 'Cross collection'],
    defaultInstructionsIP: ['fewer_risks', 'cross_less', 'gk_distribute_feet'],
    defaultInstructionsOOP: ['hold_def', 'protect_centre', 'gk_claim_crosses'],
  },
  {
    id: 'sweeper_keeper',
    name: 'Sweeper Keeper',
    position: ['GK'],
    duties: ['defend', 'support'],
    description: 'Aggressive sweeping GK who acts as an extra defender outside the box.',
    keyAttributes: ['Rushing Out', 'Anticipation', 'Kicking', 'Reflexes'],
    movementTendencies: ['Sweeps behind defense', 'Aggressive line'],
    attackingResponsibilities: ['Initiates build-up', 'Long distribution'],
    defensiveResponsibilities: ['Aggressive sweeping', 'Cut out through balls'],
    defaultInstructionsIP: ['take_risks', 'cross_more', 'gk_distribute_feet', 'gk_come_crosses'],
    defaultInstructionsOOP: ['press_more', 'gk_rush_out', 'gk_claim_crosses'],
  },
  {
    id: 'bpd',
    name: 'Ball-Playing Goalkeeper',
    position: ['GK'],
    duties: ['defend', 'support'],
    description: 'Technical GK who starts attacks with precise distribution.',
    keyAttributes: ['Distribution', 'Vision', 'Kicking', 'Handling'],
    movementTendencies: ['Positions to receive back-passes', 'Distributes accurately'],
    attackingResponsibilities: ['Initiates possession', 'Precise distribution'],
    defensiveResponsibilities: ['Standard shot-stopping', 'Positional play'],
    defaultInstructionsIP: ['take_risks', 'cross_more', 'gk_distribute_feet'],
    defaultInstructionsOOP: ['hold_def', 'gk_claim_crosses'],
  },

  // ── Centre-Backs ──
  {
    id: 'central_defender',
    name: 'Central Defender',
    position: ['CB'],
    duties: ['defend', 'support'],
    description: 'Disciplined defender who defends their zone and wins headers.',
    keyAttributes: ['Marking', 'Tackling', 'Heading', 'Positioning'],
    movementTendencies: ['Maintains defensive shape', 'Minimal forward runs'],
    attackingResponsibilities: ['Supports build-up', 'Simple distribution'],
    defensiveResponsibilities: ['Zonal marking', 'Aerial duels', 'Covering runs'],
    defaultInstructionsIP: ['fewer_risks'],
    defaultInstructionsOOP: ['tight_mark', 'tackle_harder', 'hold_def'],
  },
  {
    id: 'bpd_cb',
    name: 'Ball-Playing Defender',
    position: ['CB'],
    duties: ['defend', 'support'],
    description: 'Progressive CB who carries or passes out of the back to start attacks.',
    keyAttributes: ['Passing', 'Vision', 'Composure', 'Dribbling'],
    movementTendencies: ['Steps forward with ball', 'Carries into midfield'],
    attackingResponsibilities: ['Initiates attacks', 'Progressive passing'],
    defensiveResponsibilities: ['Covers space behind midfield', 'Aerial duels'],
    defaultInstructionsIP: ['take_risks', 'dribble_more'],
    defaultInstructionsOOP: ['cover_wide'],
  },
  {
    id: 'stopper',
    name: 'Stopper',
    position: ['CB'],
    duties: ['defend'],
    description: 'Aggressive CB who steps out to close down and win the ball early.',
    keyAttributes: ['Tackling', 'Aggression', 'Bravery', 'Marking'],
    movementTendencies: ['Steps out to press', 'Aggressive positioning'],
    attackingResponsibilities: ['Minimal', 'Simple distribution'],
    defensiveResponsibilities: ['Early pressure', 'Man-oriented', 'Aerial dominance'],
    defaultInstructionsIP: ['fewer_risks'],
    defaultInstructionsOOP: ['press_more', 'tackle_harder', 'tight_mark'],
  },
  {
    id: 'libero',
    name: 'Libero',
    position: ['CB'],
    duties: ['support', 'attack'],
    description: 'Sweeper who roams freely, carries forward, and supports midfield.',
    keyAttributes: ['Passing', 'Dribbling', 'Vision', 'Anticipation'],
    movementTendencies: ['Roams forward', 'Supports midfield'],
    attackingResponsibilities: ['Carries into midfield', 'Progressive dribbling'],
    defensiveResponsibilities: ['Covers behind partners', 'Reads danger'],
    defaultInstructionsIP: ['roam', 'dribble_more', 'take_risks'],
    defaultInstructionsOOP: ['cover_wide', 'track_runners'],
  },
  {
    id: 'cover',
    name: 'Cover Defender',
    position: ['CB'],
    duties: ['defend'],
    description: 'Provides cover behind the defensive line, reads danger and intercepts.',
    keyAttributes: ['Anticipation', 'Positioning', 'Composure'],
    movementTendencies: ['Drops deeper to cover', 'Rarely steps out'],
    attackingResponsibilities: ['Simple distribution'],
    defensiveResponsibilities: ['Deep cover', 'Interceptions', 'Recovery runs'],
    defaultInstructionsIP: ['fewer_risks', 'hold_position'],
    defaultInstructionsOOP: ['hold_def', 'protect_centre', 'track_runners'],
  },

  // ── Full-Backs & Wing-Backs ──
  {
    id: 'fullback',
    name: 'Full-Back',
    position: ['RB', 'LB'],
    duties: ['defend', 'support', 'attack'],
    description: 'Balanced wide defender with controllable attacking contribution.',
    keyAttributes: ['Marking', 'Tackling', 'Crossing', 'Stamina'],
    movementTendencies: ['Overlaps on support/attack duty', 'Tracks wingers'],
    attackingResponsibilities: ['Overlapping runs', 'Crosses from byline'],
    defensiveResponsibilities: ['Wide area coverage', 'Tracks opposition wingers'],
    defaultInstructionsIP: ['cross_more', 'cross_byline'],
    defaultInstructionsOOP: ['cover_wide', 'track_runners', 'tight_mark'],
  },
  {
    id: 'wingback',
    name: 'Wing-Back',
    position: ['RB', 'LB', 'RWB', 'LWB'],
    duties: ['support', 'attack'],
    description: 'Wide midfielder hybrid who provides width and attacking thrust.',
    keyAttributes: ['Crossing', 'Stamina', 'Pace', 'Dribbling'],
    movementTendencies: ['High and wide', 'Aggressive overlaps'],
    attackingResponsibilities: ['Width provider', 'Crosses', 'Underlapping runs'],
    defensiveResponsibilities: ['Tracks back when needed', 'Wide defensive cover'],
    defaultInstructionsIP: ['stay_wider', 'cross_more', 'get_further_fwd'],
    defaultInstructionsOOP: ['cover_wide', 'track_runners', 'press_more'],
  },
  {
    id: 'complete_wingback',
    name: 'Complete Wing-Back',
    position: ['RB', 'LB', 'RWB', 'LWB'],
    duties: ['attack'],
    description: 'Highly athletic wide player who contributes massively in both phases.',
    keyAttributes: ['Crossing', 'Dribbling', 'Stamina', 'Tackling', 'Pace'],
    movementTendencies: ['Acts as a winger', 'Provides constant width'],
    attackingResponsibilities: ['Wide attacks', 'Cut inside', 'Crosses'],
    defensiveResponsibilities: ['Tracks back', 'Wide defensive coverage'],
    defaultInstructionsIP: ['stay_wider', 'cross_more', 'get_further_fwd', 'dribble_more'],
    defaultInstructionsOOP: ['cover_wide', 'track_runners', 'tackle_harder', 'press_more'],
  },
  {
    id: 'inverted_fullback',
    name: 'Inverted Full-Back',
    position: ['RB', 'LB'],
    duties: ['support', 'attack'],
    description: 'Cuts inside into midfield in possession to form overloads centrally.',
    keyAttributes: ['Passing', 'Vision', 'Positioning', 'Composure'],
    movementTendencies: ['Inverts into half-space', 'Central presence'],
    attackingResponsibilities: ['Central combinations', 'Third-man runs', 'Switching play'],
    defensiveResponsibilities: ['Wide coverage when tracking back'],
    defaultInstructionsIP: ['sit_narrower', 'move_to_channels', 'take_risks'],
    defaultInstructionsOOP: ['cover_wide', 'track_runners', 'protect_centre'],
  },
  {
    id: 'inverted_wingback',
    name: 'Inverted Wing-Back',
    position: ['RB', 'LB', 'RWB', 'LWB'],
    duties: ['support', 'attack'],
    description: 'Attacks from wide but cuts inside to shoot or combine centrally.',
    keyAttributes: ['Dribbling', 'Finishing', 'Crossing', 'Stamina'],
    movementTendencies: ['Cuts inside', 'Half-space occupation'],
    attackingResponsibilities: ['Shoots from half-space', 'Central combinations'],
    defensiveResponsibilities: ['Recovery runs', 'Wide defensive duties when tracking back'],
    defaultInstructionsIP: ['cut_inside', 'move_to_channels', 'shoot_more'],
    defaultInstructionsOOP: ['cover_wide', 'track_runners', 'press_more'],
  },

  // ── Defensive Midfielders ──
  {
    id: 'defensive_mid',
    name: 'Defensive Midfielder',
    position: ['CDM'],
    duties: ['defend', 'support'],
    description: 'Disciplined screen in front of defense. Wins ball and distributes simply.',
    keyAttributes: ['Marking', 'Tackling', 'Positioning', 'Anticipation'],
    movementTendencies: ['Shields back four', 'Minimal forward runs'],
    attackingResponsibilities: ['Simple distribution', 'Recycling possession'],
    defensiveResponsibilities: ['Screens', 'Interceptions', 'Ball-winning'],
    defaultInstructionsIP: ['fewer_risks', 'hold_position'],
    defaultInstructionsOOP: ['hold_def', 'protect_centre', 'tackle_harder'],
  },
  {
    id: 'anchor',
    name: 'Anchor Man',
    position: ['CDM'],
    duties: ['defend'],
    description: 'Stays deep as the last outfield shield. Pure defensive pivot.',
    keyAttributes: ['Marking', 'Tackling', 'Concentration', 'Interceptions'],
    movementTendencies: ['Rarely advances', 'Positional discipline'],
    attackingResponsibilities: ['Minimal', 'Short recycling'],
    defensiveResponsibilities: ['Deep shield', 'Aerial duels', 'Positioning'],
    defaultInstructionsIP: ['fewer_risks', 'hold_position'],
    defaultInstructionsOOP: ['hold_def', 'protect_centre', 'tackle_harder', 'tight_mark'],
  },
  {
    id: 'half_back',
    name: 'Half-Back',
    position: ['CDM'],
    duties: ['defend'],
    description: 'Drops between CBs when team attacks, creating 3-at-the-back structure.',
    keyAttributes: ['Positioning', 'Anticipation', 'Marking', 'Composure'],
    movementTendencies: ['Drops into back line in possession', 'Covers wide areas'],
    attackingResponsibilities: ['Initiates from deep', 'First pass out'],
    defensiveResponsibilities: ['Deep cover', 'Links with CBs'],
    defaultInstructionsIP: ['fewer_risks', 'hold_position'],
    defaultInstructionsOOP: ['hold_def', 'protect_centre', 'cover_wide'],
  },
  {
    id: 'dlp_deep',
    name: 'Deep-Lying Playmaker',
    position: ['CDM', 'CM'],
    duties: ['defend', 'support'],
    description: 'Dictates tempo from deep. Finds pockets and distributes progressively.',
    keyAttributes: ['Passing', 'Vision', 'Technique', 'Composure'],
    movementTendencies: ['Drops for the ball', 'Central positioning'],
    attackingResponsibilities: ['Long switch', 'Progressive passing', 'Tempo control'],
    defensiveResponsibilities: ['Positional awareness', 'Ball recovery'],
    defaultInstructionsIP: ['take_risks', 'roam', 'dribble_more'],
    defaultInstructionsOOP: ['hold_def', 'track_runners', 'cover_wide'],
  },
  {
    id: 'regista',
    name: 'Regista',
    position: ['CDM'],
    duties: ['support'],
    description: 'Free-roaming deep playmaker who carries, dribbles, and plays ambitious passes.',
    keyAttributes: ['Passing', 'Vision', 'Dribbling', 'Technique', 'Flair'],
    movementTendencies: ['Roams freely', 'Progressive carrier'],
    attackingResponsibilities: ['Ambitious passes', 'Carries forward', 'Dictates tempo'],
    defensiveResponsibilities: ['Positional rather than pressuring'],
    defaultInstructionsIP: ['take_risks', 'roam', 'dribble_more', 'get_further_fwd'],
    defaultInstructionsOOP: ['press_less', 'track_runners'],
  },
  {
    id: 'bwm',
    name: 'Ball-Winning Midfielder',
    position: ['CDM', 'CM'],
    duties: ['defend', 'support'],
    description: 'Aggressive ball-hunter who hunts down opponents and wins possession.',
    keyAttributes: ['Tackling', 'Aggression', 'Stamina', 'Anticipation'],
    movementTendencies: ['Aggressive pressing', 'Chases opposition'],
    attackingResponsibilities: ['Simple distribution after winning ball'],
    defensiveResponsibilities: ['Aggressive ball-winning', 'Pressing triggers'],
    defaultInstructionsIP: ['fewer_risks', 'hold_position'],
    defaultInstructionsOOP: ['press_more', 'tackle_harder', 'tight_mark', 'track_runners'],
  },

  // ── Central Midfielders ──
  {
    id: 'cm_central',
    name: 'Central Midfielder',
    position: ['CM'],
    duties: ['defend', 'support', 'attack'],
    description: 'Versatile engine. Duty determines how far forward or back they operate.',
    keyAttributes: ['Passing', 'Stamina', 'Positioning', 'Decisions'],
    movementTendencies: ['Balanced', 'Duty-driven positioning'],
    attackingResponsibilities: ['Box arrivals', 'Combinations', 'Recycling'],
    defensiveResponsibilities: ['Midfield shape', 'Tracking runners'],
    defaultInstructionsIP: ['roam', 'take_risks'],
    defaultInstructionsOOP: ['track_runners', 'cover_wide'],
  },
  {
    id: 'box_to_box',
    name: 'Box-to-Box Midfielder',
    position: ['CM'],
    duties: ['support'],
    description: 'Dynamic all-action midfielder who covers every inch, scores, and defends.',
    keyAttributes: ['Stamina', 'Work Rate', 'Passing', 'Finishing', 'Tackling'],
    movementTendencies: ['High distance covered', 'Box arrivals from deep'],
    attackingResponsibilities: ['Box arrivals', 'Second ball', 'Combinations'],
    defensiveResponsibilities: ['Ball-winning', 'Tracks back', 'Recovery runs'],
    defaultInstructionsIP: ['get_further_fwd', 'roam', 'fwd_runs', 'shoot_more'],
    defaultInstructionsOOP: ['press_more', 'tackle_harder', 'track_runners', 'tight_mark'],
  },
  {
    id: 'mezzala',
    name: 'Mezzala',
    position: ['CM'],
    duties: ['support', 'attack'],
    description: 'Attacks the half-space aggressively, arriving late from midfield.',
    keyAttributes: ['Off-the-Ball', 'Dribbling', 'Finishing', 'Passing'],
    movementTendencies: ['Half-space runs', 'Third-man into the box'],
    attackingResponsibilities: ['Half-space occupation', 'Box arrivals', 'Cut inside'],
    defensiveResponsibilities: ['Tracks back to midfield', 'Covers flank when WB attacks'],
    defaultInstructionsIP: ['move_to_channels', 'get_further_fwd', 'cut_inside', 'shoot_more'],
    defaultInstructionsOOP: ['track_runners', 'cover_wide', 'press_more'],
  },
  {
    id: 'carrilero',
    name: 'Carrilero',
    position: ['CM'],
    duties: ['support'],
    description: 'Disciplined half-winger who covers wide areas and maintains shape.',
    keyAttributes: ['Stamina', 'Work Rate', 'Passing', 'Off-the-Ball'],
    movementTendencies: ['Covers wide areas', 'Covers for attacking full-back'],
    attackingResponsibilities: ['Wide combinations', 'Support forward runs'],
    defensiveResponsibilities: ['Wide defensive cover', 'Tracking runs'],
    defaultInstructionsIP: ['stay_wider', 'hold_position', 'cross_more'],
    defaultInstructionsOOP: ['cover_wide', 'track_runners', 'hold_def'],
  },
  {
    id: 'adv_playmaker',
    name: 'Advanced Playmaker',
    position: ['CM', 'CAM'],
    duties: ['support', 'attack'],
    description: 'Creative hub who attracts the ball, plays penetrating passes, and sets tempo.',
    keyAttributes: ['Passing', 'Vision', 'Technique', 'Composure', 'Flair'],
    movementTendencies: ['Drops to receive', 'Half-space occupation'],
    attackingResponsibilities: ['Key passes', 'Through balls', 'Tempo control', 'Set up chances'],
    defensiveResponsibilities: ['Minimal pressing', 'Maintains positional shape'],
    defaultInstructionsIP: ['take_risks', 'roam', 'move_to_channels', 'dribble_more'],
    defaultInstructionsOOP: ['press_less', 'track_runners'],
  },

  // ── Attacking Midfielders ──
  {
    id: 'shadow_striker',
    name: 'Shadow Striker',
    position: ['CAM'],
    duties: ['attack'],
    description: 'Second striker who makes aggressive forward runs and arrives late.',
    keyAttributes: ['Off-the-Ball', 'Finishing', 'Anticipation', 'Composure'],
    movementTendencies: ['Deep forward runs', 'Arrives in box', 'Exploits blind side'],
    attackingResponsibilities: ['Box arrivals', 'Second striker', 'Runs in behind'],
    defensiveResponsibilities: ['Initiates press from front'],
    defaultInstructionsIP: ['get_further_fwd', 'move_to_channels', 'shoot_more', 'roam'],
    defaultInstructionsOOP: ['press_more', 'tackle_harder', 'track_runners'],
  },
  {
    id: 'trequartista',
    name: 'Trequartista',
    position: ['CAM'],
    duties: ['attack'],
    description: 'Free-roaming number 10 with minimal defensive duties and total creative freedom.',
    keyAttributes: ['Flair', 'Dribbling', 'Vision', 'Technique', 'Passing'],
    movementTendencies: ['Roams freely', 'No defensive responsibilities', 'Exploits pockets'],
    attackingResponsibilities: ['Creative freedom', 'Links play', 'Shoots', 'Assists'],
    defensiveResponsibilities: ['Effectively none'],
    defaultInstructionsIP: ['roam', 'take_risks', 'dribble_more', 'shoot_more'],
    defaultInstructionsOOP: ['press_less'],
  },
  {
    id: 'enganche',
    name: 'Enganche',
    position: ['CAM'],
    duties: ['support'],
    description: 'Static but genius playmaker who holds position and distributes from the pocket.',
    keyAttributes: ['Passing', 'Vision', 'Composure', 'Technique'],
    movementTendencies: ['Minimal movement', 'Holds the 10 position'],
    attackingResponsibilities: ['Key passes', 'Central orchestration'],
    defensiveResponsibilities: ['Minimal'],
    defaultInstructionsIP: ['hold_position', 'take_risks', 'roam'],
    defaultInstructionsOOP: ['press_less', 'hold_def'],
  },

  // ── Wingers ──
  {
    id: 'winger',
    name: 'Winger',
    position: ['LW', 'RW', 'LM', 'RM'],
    duties: ['support', 'attack'],
    description: 'Wide attacker who runs at defenders and delivers from the byline.',
    keyAttributes: ['Pace', 'Dribbling', 'Crossing', 'Off-the-Ball'],
    movementTendencies: ['Hugs the touchline', 'Runs in behind'],
    attackingResponsibilities: ['Width', 'Crosses', 'Dribbles', 'Byline delivery'],
    defensiveResponsibilities: ['Tracks back', 'First line of press'],
    defaultInstructionsIP: ['stay_wider', 'cross_more', 'cross_byline', 'dribble_more', 'get_further_fwd'],
    defaultInstructionsOOP: ['press_more', 'track_runners', 'cover_wide'],
  },
  {
    id: 'inside_forward',
    name: 'Inside Forward',
    position: ['LW', 'RW', 'LM', 'RM'],
    duties: ['support', 'attack'],
    description: 'Cuts inside onto strong foot to shoot or combine centrally.',
    keyAttributes: ['Dribbling', 'Finishing', 'Pace', 'Off-the-Ball'],
    movementTendencies: ['Cuts inside', 'Half-space occupation', 'Shoots on sight'],
    attackingResponsibilities: ['Goal threat', 'Combinations', 'Crosses occasionally'],
    defensiveResponsibilities: ['Sporadic pressing'],
    defaultInstructionsIP: ['cut_inside', 'shoot_more', 'roam'],
    defaultInstructionsOOP: ['press_more', 'track_runners'],
  },
  {
    id: 'inverted_winger',
    name: 'Inverted Winger',
    position: ['LW', 'RW'],
    duties: ['support', 'attack'],
    description: 'Opposite-footed winger who consistently inverts and plays centrally.',
    keyAttributes: ['Dribbling', 'Finishing', 'Flair', 'Pace'],
    movementTendencies: ['Inverts into half-space', 'Central finishing position'],
    attackingResponsibilities: ['Shoots from half-space', 'Combines centrally'],
    defensiveResponsibilities: ['Minimal pressing'],
    defaultInstructionsIP: ['cut_inside', 'get_further_fwd'],
    defaultInstructionsOOP: ['press_more'],
  },
  {
    id: 'wide_playmaker',
    name: 'Wide Playmaker',
    position: ['LW', 'RW', 'LM', 'RM'],
    duties: ['support', 'attack'],
    description: 'Creates from wide areas, holding the ball and linking play.',
    keyAttributes: ['Passing', 'Vision', 'Crossing', 'Technique'],
    movementTendencies: ['Holds wide position', 'Links with full-back and striker'],
    attackingResponsibilities: ['Key passes', 'Crosses', 'Combinations'],
    defensiveResponsibilities: ['Tracks back', 'First press'],
    defaultInstructionsIP: ['cross_more', 'cross_byline', 'take_risks'],
    defaultInstructionsOOP: ['press_less', 'cover_wide'],
  },

  // ── Strikers ──
  {
    id: 'advanced_forward',
    name: 'Advanced Forward',
    position: ['ST', 'CF'],
    duties: ['attack'],
    description: 'Direct attacker who runs in behind, exploits the offside line and finishes.',
    keyAttributes: ['Pace', 'Finishing', 'Off-the-Ball', 'Composure'],
    movementTendencies: ['Runs in behind', 'Exploits defensive line', 'Stretches defense'],
    attackingResponsibilities: ['Goal threat', 'Runs behind', 'Finishing'],
    defensiveResponsibilities: ['Initiates press from front'],
    defaultInstructionsIP: ['get_further_fwd', 'shoot_more', 'press_more'],
    defaultInstructionsOOP: ['press_more', 'tackle_harder'],
  },
  {
    id: 'complete_forward',
    name: 'Complete Forward',
    position: ['ST', 'CF'],
    duties: ['support', 'attack'],
    description: 'All-around striker who can hold up play, run in behind, dribble, and finish.',
    keyAttributes: ['Finishing', 'Heading', 'Strength', 'Pace', 'Dribbling'],
    movementTendencies: ['Varies movement', 'Holds up and runs behind'],
    attackingResponsibilities: ['Finishing', 'Hold-up', 'Link play', 'Assists'],
    defensiveResponsibilities: ['Leads press'],
    defaultInstructionsIP: ['roam', 'get_further_fwd', 'shoot_more', 'hold_up', 'dribble_more'],
    defaultInstructionsOOP: ['press_more', 'tackle_harder', 'track_runners'],
  },
  {
    id: 'deep_lying_forward',
    name: 'Deep-Lying Forward',
    position: ['ST', 'CF'],
    duties: ['support'],
    description: 'Drops into midfield to link play and create space for runners.',
    keyAttributes: ['Passing', 'Vision', 'First Touch', 'Dribbling'],
    movementTendencies: ['Drops deep', 'Creates space for midfield runners'],
    attackingResponsibilities: ['Link-up', 'Assists', 'Space creation'],
    defensiveResponsibilities: ['Leads press', 'Cuts passing lanes'],
    defaultInstructionsIP: ['hold_position', 'move_to_channels', 'take_risks', 'hold_up'],
    defaultInstructionsOOP: ['press_more', 'track_runners', 'cover_wide'],
  },
  {
    id: 'pressing_forward',
    name: 'Pressing Forward',
    position: ['ST', 'CF'],
    duties: ['defend', 'support', 'attack'],
    description: 'High-energy striker who leads the press aggressively and wins the ball high.',
    keyAttributes: ['Work Rate', 'Stamina', 'Anticipation', 'Aggression'],
    movementTendencies: ['Aggressive press', 'Covers CBs and GK'],
    attackingResponsibilities: ['Disrupt build-up', 'Transition goals', 'Finishing'],
    defensiveResponsibilities: ['Leads press', 'Cover shadows', 'Cuts passing lanes'],
    defaultInstructionsIP: ['get_further_fwd', 'press_more', 'tackle_harder', 'shoot_more'],
    defaultInstructionsOOP: ['press_more', 'tackle_harder', 'track_runners', 'tight_mark'],
  },
  {
    id: 'target_forward',
    name: 'Target Forward',
    position: ['ST', 'CF'],
    duties: ['support', 'attack'],
    description: 'Physical aerial threat who holds up play and brings others into the game.',
    keyAttributes: ['Heading', 'Strength', 'First Touch', 'Bravery'],
    movementTendencies: ['Holds up ball', 'Aerial contests', 'Layoffs'],
    attackingResponsibilities: ['Hold-up play', 'Aerial threat', 'Target for long balls'],
    defensiveResponsibilities: ['Flick-ons at set pieces', 'Press high'],
    defaultInstructionsIP: ['hold_up', 'shoot_more', 'cross_more', 'hold_position'],
    defaultInstructionsOOP: ['press_more', 'tackle_harder', 'tight_mark'],
  },
  {
    id: 'poacher',
    name: 'Poacher',
    position: ['ST', 'CF'],
    duties: ['attack'],
    description: 'Pure finisher who stays in the box waiting for the right moment.',
    keyAttributes: ['Finishing', 'Composure', 'Anticipation', 'Reactions'],
    movementTendencies: ['Stays in box', 'Minimal build-up'],
    attackingResponsibilities: ['Finishing', 'Positional sense', 'Quick reactions'],
    defensiveResponsibilities: ['Minimal pressing'],
    defaultInstructionsIP: ['get_further_fwd', 'shoot_more', 'hold_position', 'shoot_less'],
    defaultInstructionsOOP: ['press_less', 'hold_def'],
  },
  {
    id: 'false_nine',
    name: 'False Nine',
    position: ['ST', 'CF'],
    duties: ['support'],
    description: 'Drops deep to create numerical superiority in midfield, dragging CBs out.',
    keyAttributes: ['Passing', 'Vision', 'Dribbling', 'Composure'],
    movementTendencies: ['Drops into midfield', 'Creates space for runners'],
    attackingResponsibilities: ['Deep combinations', 'Space creation', 'Assists'],
    defensiveResponsibilities: ['Initiates press', 'Tracks back to midfield'],
    defaultInstructionsIP: ['roam', 'move_to_channels', 'take_risks', 'dribble_more', 'hold_up'],
    defaultInstructionsOOP: ['press_more', 'track_runners', 'protect_centre'],
  },
];

// Position → valid roles mapping
export const POSITION_ROLES: Record<string, string[]> = {
  GK:  ['goalkeeper', 'sweeper_keeper', 'bpd'],
  CB:  ['central_defender', 'bpd_cb', 'stopper', 'libero', 'cover'],
  RB:  ['fullback', 'wingback', 'complete_wingback', 'inverted_fullback', 'inverted_wingback'],
  LB:  ['fullback', 'wingback', 'complete_wingback', 'inverted_fullback', 'inverted_wingback'],
  RWB: ['wingback', 'complete_wingback', 'inverted_wingback'],
  LWB: ['wingback', 'complete_wingback', 'inverted_wingback'],
  CDM: ['defensive_mid', 'anchor', 'half_back', 'dlp_deep', 'regista', 'bwm'],
  CM:  ['cm_central', 'box_to_box', 'mezzala', 'carrilero', 'adv_playmaker', 'dlp_deep', 'bwm'],
  CAM: ['adv_playmaker', 'shadow_striker', 'trequartista', 'enganche'],
  RM:  ['winger', 'inside_forward', 'wide_playmaker'],
  LM:  ['winger', 'inside_forward', 'wide_playmaker'],
  RW:  ['winger', 'inside_forward', 'inverted_winger', 'wide_playmaker'],
  LW:  ['winger', 'inside_forward', 'inverted_winger', 'wide_playmaker'],
  ST:  ['advanced_forward', 'complete_forward', 'deep_lying_forward', 'pressing_forward', 'target_forward', 'poacher', 'false_nine'],
  CF:  ['advanced_forward', 'complete_forward', 'deep_lying_forward', 'pressing_forward', 'target_forward', 'poacher', 'false_nine'],
};

export function getDefaultRole(position: string): string {
  const roles = POSITION_ROLES[position];
  if (!roles || roles.length === 0) return 'cm_central';
  return roles[0];
}

export function getRoleDef(roleId: string): RoleDefinition | undefined {
  return ROLE_DEFINITIONS.find(r => r.id === roleId);
}

// ─── Individual Player Instructions ─────────────────────────

export interface PlayerInstruction {
  id: string;
  label: string;
  phase: TacticalPhase | 'both';
  positions?: string[];  // if undefined, applies to all
  tooltip: string;
  type: 'toggle';
}

export const PLAYER_INSTRUCTIONS_IP: PlayerInstruction[] = [
  // Universal
  { id: 'stay_wider',       label: 'Stay Wider',          phase: 'ip', tooltip: 'Hug the touchline in possession, maintaining width for the team.',        type: 'toggle' },
  { id: 'sit_narrower',     label: 'Sit Narrower',        phase: 'ip', tooltip: 'Move inside in possession to create central overloads.',                    type: 'toggle' },
  { id: 'get_further_fwd',  label: 'Get Further Forward', phase: 'ip', tooltip: 'Pushes higher up the pitch in possession.',                                type: 'toggle' },
  { id: 'hold_position',    label: 'Hold Position',       phase: 'ip', tooltip: 'Maintains their starting position rather than moving to support.',          type: 'toggle' },
  { id: 'roam',             label: 'Roam From Position',  phase: 'ip', tooltip: 'Moves freely in possession, creating unpredictability.',                   type: 'toggle' },
  { id: 'fwd_runs',         label: 'Make Forward Runs',   phase: 'ip', tooltip: 'Makes aggressive runs beyond the ball in attacking transitions.',           type: 'toggle' },
  { id: 'move_to_channels', label: 'Move Into Channels',  phase: 'ip', tooltip: 'Exploits the space between defenders and wide areas.',                      type: 'toggle' },
  { id: 'cut_inside',       label: 'Cut Inside',          phase: 'ip', tooltip: 'Drifts centrally from wide to shoot or combine.',                          type: 'toggle' },
  { id: 'run_wide',         label: 'Run Wide With Ball',  phase: 'ip', tooltip: 'Takes defenders wide to create space for central runners.',                  type: 'toggle' },
  { id: 'take_risks',       label: 'Take More Risks',     phase: 'ip', tooltip: 'Attempts ambitious passes and dribbles more frequently.',                   type: 'toggle' },
  { id: 'fewer_risks',      label: 'Take Fewer Risks',    phase: 'ip', tooltip: 'Plays safe, maintains possession, avoids risky decisions.',                 type: 'toggle' },
  { id: 'shoot_more',       label: 'Shoot More Often',    phase: 'ip', positions: ['ST', 'CF', 'CAM', 'RW', 'LW', 'CM'], tooltip: 'Attempts shots whenever a chance presents itself.', type: 'toggle' },
  { id: 'shoot_less',       label: 'Shoot Less Often',    phase: 'ip', positions: ['ST', 'CF', 'CAM', 'RW', 'LW', 'CM'], tooltip: 'Lays off rather than shooting, looks for a better option.', type: 'toggle' },
  { id: 'cross_more',       label: 'Cross More Often',    phase: 'ip', positions: ['RB', 'LB', 'RWB', 'LWB', 'RM', 'LM', 'RW', 'LW'], tooltip: 'Delivers crosses into the box when in wide positions.', type: 'toggle' },
  { id: 'cross_byline',     label: 'Cross From Byline',   phase: 'ip', positions: ['RB', 'LB', 'RWB', 'LWB', 'RM', 'LM', 'RW', 'LW'], tooltip: 'Takes the ball to the byline before crossing.', type: 'toggle' },
  { id: 'cross_early',      label: 'Cross Early',         phase: 'ip', positions: ['RB', 'LB', 'RWB', 'LWB', 'RM', 'LM', 'RW', 'LW'], tooltip: 'Delivers crosses early before defenders can recover.', type: 'toggle' },
  { id: 'dribble_more',     label: 'Dribble More',        phase: 'ip', tooltip: 'Takes on defenders more frequently.',                                      type: 'toggle' },
  { id: 'dribble_less',     label: 'Dribble Less',        phase: 'ip', tooltip: 'Passes instead of carrying to maintain flow.',                              type: 'toggle' },
  { id: 'hold_up',          label: 'Hold Up Ball',        phase: 'ip', positions: ['ST', 'CF', 'CAM'], tooltip: 'Shields the ball to allow teammates to join.', type: 'toggle' },
  // GK-specific
  { id: 'gk_distribute_throws', label: 'Distribute by Throws', phase: 'ip', positions: ['GK'], tooltip: 'Prefers throwing the ball to start counter-attacks.', type: 'toggle' },
  { id: 'gk_distribute_feet',   label: 'Distribute by Feet',   phase: 'ip', positions: ['GK'], tooltip: 'Prefers playing out from the back with feet.', type: 'toggle' },
  { id: 'gk_come_crosses',      label: 'Come for Crosses',     phase: 'ip', positions: ['GK'], tooltip: 'Aggressively claims aerial balls into the box.', type: 'toggle' },
];

export const PLAYER_INSTRUCTIONS_OOP: PlayerInstruction[] = [
  // Universal
  { id: 'press_more',       label: 'Press More Often',    phase: 'oop', tooltip: 'Applies pressure to opponents in possession whenever nearby.', type: 'toggle' },
  { id: 'press_less',       label: 'Press Less Often',    phase: 'oop', tooltip: 'Drops deeper, conserves energy, avoids chasing.', type: 'toggle' },
  { id: 'tight_mark',       label: 'Mark Tighter',        phase: 'oop', tooltip: 'Stays very close to the nearest opponent.', type: 'toggle' },
  { id: 'tackle_harder',    label: 'Tackle Harder',       phase: 'oop', tooltip: 'Commits more aggressively to challenges.', type: 'toggle' },
  { id: 'track_runners',    label: 'Track Runners',       phase: 'oop', tooltip: 'Follows opposition runners out of position.', type: 'toggle' },
  { id: 'hold_def',         label: 'Hold Defensive Position', phase: 'oop', tooltip: 'Maintains their defensive position rather than pressing.', type: 'toggle' },
  { id: 'cover_wide',       label: 'Cover Wide Areas',    phase: 'oop', tooltip: 'Prioritises covering wide space when out of possession.', type: 'toggle' },
  { id: 'protect_centre',   label: 'Protect Central Space', phase: 'oop', tooltip: 'Drops into central channels to prevent through balls.', type: 'toggle' },
  // GK-specific
  { id: 'gk_rush_out',      label: 'Rush Out of Goal',    phase: 'oop', positions: ['GK'], tooltip: 'GK acts as sweeper, rushing out to clear through balls.', type: 'toggle' },
  { id: 'gk_claim_crosses', label: 'Claim Crosses',       phase: 'oop', positions: ['GK'], tooltip: 'GK aggressively claims aerial balls into the penalty area.', type: 'toggle' },
  { id: 'gk_punch_clear',   label: 'Punch Clearances',    phase: 'oop', positions: ['GK'], tooltip: 'Prefers punching over catching when dealing with crosses.', type: 'toggle' },
];

// ─── Team Instructions ───────────────────────────────────────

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

export const TEAM_INSTRUCTIONS_IP_SLIDERS: SliderInstruction[] = [
  { id: 'width',       label: 'Attacking Width',    min: 1, max: 20, default: 12, leftLabel: 'Narrow',  rightLabel: 'Wide',       tooltip: 'Controls how wide the team spreads in possession.', phase: 'ip' },
  { id: 'tempo',       label: 'Tempo',              min: 1, max: 20, default: 11, leftLabel: 'Patient', rightLabel: 'Direct',     tooltip: 'Speed of play. High tempo moves the ball quickly through the lines.', phase: 'ip' },
  { id: 'directness',  label: 'Passing Directness', min: 1, max: 20, default: 10, leftLabel: 'Short',   rightLabel: 'Direct',     tooltip: 'Whether players pass short or play balls in behind immediately.', phase: 'ip' },
  { id: 'freedom',     label: 'Creative Freedom',   min: 1, max: 20, default: 10, leftLabel: 'Rigid',   rightLabel: 'Expressive', tooltip: 'Whether players follow the system or improvise.', phase: 'ip' },
  { id: 'crossing',    label: 'Crossing Frequency', min: 1, max: 20, default: 10, leftLabel: 'Rarely',  rightLabel: 'Often',      tooltip: 'How frequently wide players attempt to cross.', phase: 'ip' },
];

export const TEAM_INSTRUCTIONS_IP_TOGGLES: ToggleInstruction[] = [
  { id: 'work_into_box',   label: 'Work Ball Into Box',    tooltip: 'Prioritise short combinations to work the ball into shooting positions rather than crossing.', phase: 'ip' },
  { id: 'shoot_on_sight',  label: 'Shoot on Sight',        tooltip: 'Shoot whenever there is a chance, even from distance.', phase: 'ip' },
  { id: 'play_out_back',   label: 'Play Out of Defence',   tooltip: 'Goalkeeper and defenders play out from the back rather than clearing.', phase: 'ip' },
  { id: 'overlap_right',   label: 'Overlap Right',         tooltip: 'Right back or wing-back makes runs forward for the right winger to exploit.', phase: 'ip' },
  { id: 'overlap_left',    label: 'Overlap Left',          tooltip: 'Left back or wing-back makes runs forward for the left winger to exploit.', phase: 'ip' },
  { id: 'underlap_right',  label: 'Underlap Right',        tooltip: 'Right winger holds wide, right back cuts inside into the half-space.', phase: 'ip' },
  { id: 'underlap_left',   label: 'Underlap Left',         tooltip: 'Left winger holds wide, left back cuts inside into the half-space.', phase: 'ip' },
  { id: 'run_at_defence',  label: 'Run at Defence',        tooltip: 'Players carry the ball at defenders rather than playing around them.', phase: 'ip' },
  { id: 'time_wasting',    label: 'Time Wasting',          tooltip: 'Players slow the game down and retain possession in safe areas.', phase: 'ip' },
];

export const TEAM_INSTRUCTIONS_OOP_SLIDERS: SliderInstruction[] = [
  { id: 'def_line',      label: 'Defensive Line',        min: 1, max: 20, default: 10, leftLabel: 'Deep',   rightLabel: 'High',       tooltip: 'How high the defensive line pushes up the pitch when out of possession.', phase: 'oop' },
  { id: 'line_engage',   label: 'Line of Engagement',    min: 1, max: 20, default: 10, leftLabel: 'Low',    rightLabel: 'High',       tooltip: 'How high up the pitch pressure is applied. Distinct from the defensive line.', phase: 'oop' },
  { id: 'pressing',      label: 'Pressing Intensity',    min: 1, max: 20, default: 10, leftLabel: 'Low',    rightLabel: 'High',       tooltip: 'How aggressively the team hunts the ball when out of possession.', phase: 'oop' },
  { id: 'def_width',     label: 'Defensive Width',       min: 1, max: 20, default: 10, leftLabel: 'Narrow', rightLabel: 'Wide',       tooltip: 'Whether the team defends compactly or covers wider areas.', phase: 'oop' },
  { id: 'tackle_intens', label: 'Tackling Intensity',    min: 1, max: 20, default: 10, leftLabel: 'Soft',   rightLabel: 'Aggressive', tooltip: 'How aggressively players commit to tackles.', phase: 'oop' },
];

export const TEAM_INSTRUCTIONS_OOP_TOGGLES: ToggleInstruction[] = [
  { id: 'offside_trap',    label: 'Offside Trap',                   tooltip: 'Defensive line steps up in coordination to catch forwards offside.', phase: 'oop' },
  { id: 'prevent_gk_dist',label: 'Prevent Short GK Distribution',   tooltip: 'Striker presses the goalkeeper to prevent short distribution.', phase: 'oop' },
  { id: 'tight_marking',   label: 'Tight Marking',                  tooltip: 'Defenders stick close to their direct opponents.', phase: 'oop' },
];

export const TEAM_INSTRUCTIONS_OOP_DROPDOWNS: DropdownInstruction[] = [
  {
    id: 'marking_approach',
    label: 'Marking Approach',
    options: [
      { value: 'zonal', label: 'Zonal Marking' },
      { value: 'man',   label: 'Man Marking' },
      { value: 'mixed', label: 'Mixed Marking' },
    ],
    default: 'zonal',
    tooltip: 'Whether the team defends by zone, tracking individual opponents, or a combination.',
    phase: 'oop',
  },
  {
    id: 'trigger_press',
    label: 'Pressing Trigger',
    options: [
      { value: 'immediate',    label: 'Immediate' },
      { value: 'press_touch',  label: 'On First Touch' },
      { value: 'engage_press', label: 'On Receiving' },
      { value: 'manual',       label: 'Manual' },
    ],
    default: 'engage_press',
    tooltip: 'What triggers the team to press — immediate reaction, waiting for first touch, etc.',
    phase: 'oop',
  },
];

export const TEAM_INSTRUCTIONS_TRANSITION_SLIDERS: SliderInstruction[] = [
  { id: 'counter_speed',   label: 'Counter-Attack Speed', min: 1, max: 20, default: 12, leftLabel: 'Patient', rightLabel: 'Immediate', tooltip: 'How quickly the team transitions to attack after winning the ball.', phase: 'transition' },
  { id: 'recovery_speed',  label: 'Recovery Speed',       min: 1, max: 20, default: 12, leftLabel: 'Patient', rightLabel: 'Immediate', tooltip: 'How quickly players recover defensively after losing the ball.', phase: 'transition' },
];

export const TEAM_INSTRUCTIONS_TRANSITION_TOGGLES: ToggleInstruction[] = [
  { id: 'counter',         label: 'Counter',          tooltip: 'Team looks to exploit transitions quickly when winning the ball.', phase: 'transition' },
  { id: 'hold_shape',      label: 'Hold Shape',       tooltip: 'Team holds structure rather than immediately advancing when winning the ball.', phase: 'transition' },
  { id: 'counter_press',   label: 'Counter-Press',    tooltip: 'Team presses immediately after losing possession to win it back quickly.', phase: 'transition' },
  { id: 'regroup',         label: 'Regroup',          tooltip: 'Team drops back to defensive structure when losing possession rather than pressing.', phase: 'transition' },
];

export const TEAM_INSTRUCTIONS_TRANSITION_DROPDOWNS: DropdownInstruction[] = [
  {
    id: 'gk_distribution',
    label: 'GK Distribution',
    options: [
      { value: 'short',      label: 'Short' },
      { value: 'long',       label: 'Long' },
      { value: 'mixed',      label: 'Mixed' },
      { value: 'to_fullbacks', label: 'To Full-Backs' },
      { value: 'to_cbs',     label: 'To Centre-Backs' },
      { value: 'to_mid',     label: 'To Midfield' },
    ],
    default: 'mixed',
    tooltip: 'Target and style of goalkeeper distribution after a save or restart.',
    phase: 'transition',
  },
  {
    id: 'distribution_speed',
    label: 'Distribution Speed',
    options: [
      { value: 'quick', label: 'Quick' },
      { value: 'slow',  label: 'Slow' },
    ],
    default: 'quick',
    tooltip: 'How quickly the goalkeeper releases the ball after gaining possession.',
    phase: 'transition',
  },
];

// ─── Tactical State Model ────────────────────────────────────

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

// ─── Default State Factories ─────────────────────────────────

export function defaultAssignmentsForFormation(formationId: string): PlayerAssignment[] {
  const formation = getFormation(formationId);
  return formation.slots.map(s => ({
    slotId: s.id,
    playerId: null,
    roleId: getDefaultRole(s.position),
    duty: 'support' as Duty,
    instructionsIP: [],
    instructionsOOP: [],
  }));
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

// ─── Tactical Analytics Engine ───────────────────────────────

export interface TacticalIdentity {
  primary: string;
  secondary: string;
  tags: string[];
}

export interface TacticalObservation {
  type: 'strength' | 'weakness' | 'neutral';
  title: string;
  detail: string;
  phase: 'ip' | 'oop' | 'both';
}

export interface TacticalAnalysisResult {
  identity: TacticalIdentity;
  observations: TacticalObservation[];
  ipScore: number;      // 0-100 attacking effectiveness estimate
  oopScore: number;     // 0-100 defensive solidity estimate
  balanceScore: number; // 0-100 overall tactical balance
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

  const isCounter = ti.transitionToggles['counter'] ?? false;
  const isCounterPress = ti.transitionToggles['counter_press'] ?? false;
  const isHighPress = pressing >= 15;
  const isHighLine = defLine >= 14;
  const isMidBlock = defLine >= 7 && defLine <= 13;
  const isLowBlock = defLine <= 6;
  const isWide = width >= 14;
  const isDirect = directness >= 14;
  const isFast = tempo >= 14;
  const mentality = ti.mentality;

  // --- Identity inference ---
  let primary = 'Balanced';
  let secondary = '';
  const tags: string[] = [];

  if (isHighPress && isHighLine && isFast && !isDirect) {
    primary = 'Positional Play';
    secondary = 'High press, build from back, control';
    tags.push('High Press', 'Possession', 'High Line');
  } else if (isHighPress && isCounterPress && isFast) {
    primary = 'Gegenpressing';
    secondary = 'Aggressive counter-press, win ball high';
    tags.push('Counter-Press', 'High Press', 'Intensity');
  } else if (isCounter && !isHighPress) {
    primary = 'Counter-Attacking';
    secondary = 'Deep block, quick transitions';
    tags.push('Counter', 'Transitions', 'Direct');
  } else if (isLowBlock && !isHighPress) {
    primary = 'Low Block';
    secondary = 'Deep defensive structure, absorb pressure';
    tags.push('Defensive', 'Low Block', 'Compact');
  } else if (isDirect && isFast) {
    primary = 'Direct Football';
    secondary = 'Quick, vertical, direct passes forward';
    tags.push('Direct', 'Vertical', 'Fast');
  } else if (isWide && !isDirect) {
    primary = 'Wide Attacking';
    secondary = 'Exploits width, crosses, overlaps';
    tags.push('Wide', 'Crossing', 'Overlaps');
  } else if (mentality === 'attacking' || mentality === 'very_attacking') {
    primary = 'Fluid Attacking';
    secondary = 'High-risk, high-reward attacking approach';
    tags.push('Attacking', 'Fluid', 'Aggressive');
  } else if (mentality === 'defensive' || mentality === 'very_defensive') {
    primary = 'Defensive';
    secondary = 'Disciplined shape, limit opponent chances';
    tags.push('Defensive', 'Disciplined', 'Conservative');
  }

  // --- Observations ---
  const observations: TacticalObservation[] = [];

  // High line vulnerability
  if (isHighLine) {
    observations.push({
      type: 'weakness',
      title: 'High Line Vulnerable to Runs Behind',
      detail: 'Defensive line at high setting leaves space behind for quick forwards to exploit.',
      phase: 'oop',
    });
  }

  // High press without support
  if (isHighPress && oopForm.slots.filter(s => s.group === 'ATT').length < 2) {
    observations.push({
      type: 'weakness',
      title: 'Press Needs More Forward Support',
      detail: 'High pressing intensity with few forwards makes it harder to cut passing lanes effectively.',
      phase: 'oop',
    });
  }

  // Good defensive compactness
  if (isMidBlock && !isWide) {
    observations.push({
      type: 'strength',
      title: 'Compact Defensive Block',
      detail: 'Mid-block combined with narrow shape creates excellent central defensive coverage.',
      phase: 'oop',
    });
  }

  // Low block + counter
  if (isLowBlock && isCounter) {
    observations.push({
      type: 'strength',
      title: 'Disciplined Counter-Attacking Structure',
      detail: 'Deep block with quick counter instructions creates dangerous transitions.',
      phase: 'both',
    });
  }

  // Wide attack without crossing toggle
  const crossingFreq = ti.ipSliders['crossing'] ?? 10;
  if (isWide && crossingFreq < 8) {
    observations.push({
      type: 'neutral',
      title: 'Width Without Crossing',
      detail: 'Using wide shape but crossing frequency is low. Consider whether the wide players will cut inside or rely on combinations.',
      phase: 'ip',
    });
  }

  // Check IP forward numbers
  const ipAttackers = countSlotGroup(ipForm.slots, 'ATT');
  const oopDefenders = countSlotGroup(oopForm.slots, 'DEF');

  if (ipAttackers >= 5) {
    observations.push({
      type: 'strength',
      title: 'Overloaded Attack in Possession',
      detail: `${ipAttackers} attackers in possession creates numerical advantages in the final third.`,
      phase: 'ip',
    });
    if (oopDefenders < 4) {
      observations.push({
        type: 'weakness',
        title: 'Rest Defence Exposure',
        detail: 'Committing many players forward leaves limited cover on transitions. Ensure CDMs or FBs are assigned rest-defence duties.',
        phase: 'oop',
      });
    }
  }

  // Formation asymmetry between phases
  if (ip.formationId !== oop.formationId) {
    observations.push({
      type: 'strength',
      title: `Dual-Phase System: ${ip.formationId.toUpperCase()} → ${oop.formationId.toUpperCase()}`,
      detail: 'Team uses different structures in and out of possession. Ensure players understand phase-specific roles.',
      phase: 'both',
    });
  }

  // Tempo + directness conflict
  if (isFast && !isDirect) {
    observations.push({
      type: 'neutral',
      title: 'Fast Tempo, Short Passing',
      detail: 'High tempo with short passing requires excellent technical quality and positional awareness from every player.',
      phase: 'ip',
    });
  }

  // Scoring estimates (simplified heuristics)
  const ipScore = Math.min(100, Math.max(0,
    50 +
    (ipAttackers - 2) * 8 +
    (width - 10) * 1.5 +
    (tempo - 10) * 1 +
    (mentality === 'attacking' ? 10 : mentality === 'very_attacking' ? 20 : mentality === 'defensive' ? -15 : 0)
  ));

  const oopScore = Math.min(100, Math.max(0,
    50 +
    (oopDefenders - 4) * 8 +
    (pressing - 10) * 1.5 +
    (isMidBlock ? 5 : isLowBlock ? 10 : -5) +
    (mentality === 'defensive' ? 15 : mentality === 'very_defensive' ? 25 : mentality === 'attacking' ? -15 : 0)
  ));

  const balanceScore = Math.round((ipScore + oopScore) / 2);

  return {
    identity: { primary, secondary, tags },
    observations,
    ipScore: Math.round(ipScore),
    oopScore: Math.round(oopScore),
    balanceScore,
  };
}

// ─── Utility helpers ─────────────────────────────────────────

export function getPositionGroup(position: string): PositionGroup {
  if (position === 'GK') return 'GK';
  if (['CB', 'RB', 'LB', 'RWB', 'LWB'].includes(position)) return 'DEF';
  if (['CDM', 'CM', 'CAM', 'RM', 'LM'].includes(position)) return 'MID';
  return 'ATT';
}

export const POSITION_COLORS: Record<PositionGroup, { bg: string; border: string; text: string }> = {
  GK:  { bg: '#d4a017',  border: '#f5c842', text: '#000' },
  DEF: { bg: '#1a5fab',  border: '#4a90e2', text: '#fff' },
  MID: { bg: '#1e7a3e',  border: '#4ade80', text: '#fff' },
  ATT: { bg: '#b01010',  border: '#f87171', text: '#fff' },
};

export const MENTALITY_LABELS: Record<Mentality, { label: string; color: string; desc: string }> = {
  very_defensive: { label: 'Very Defensive', color: '#3b82f6', desc: 'Ultra-low block, counter only' },
  defensive:      { label: 'Defensive',      color: '#60a5fa', desc: 'Deep block, absorb pressure' },
  cautious:       { label: 'Cautious',        color: '#34d399', desc: 'Control risk, careful buildup' },
  balanced:       { label: 'Balanced',        color: '#a3e635', desc: 'Adapt to match flow' },
  positive:       { label: 'Positive',        color: '#fbbf24', desc: 'Take the initiative' },
  attacking:      { label: 'Attacking',       color: '#fb923c', desc: 'High press, create chances' },
  very_attacking: { label: 'Very Attacking',  color: '#ef4444', desc: 'All-out attack, maximum risk' },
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

// ─── Re-export position validation utilities ──────────────────
export {
  canPlayPosition,
  getBestPositionFit,
  calculateRoleSuitability,
  getAllRoleSuitabilities,
  getBestRole,
  scoreAllAssignments,
  findOptimalAssignment,
  FC_IQ_TO_TACTICAL_ROLE,
  type PositionCompatibility,
  type RoleSuitability,
  type SlotAssignmentScore,
} from './positionValidation';

