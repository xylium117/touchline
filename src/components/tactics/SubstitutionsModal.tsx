'use client';

import * as React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeftRight,
  Clock,
  Shield,
  Zap,
  X,
  Check,
  Plus,
  Trash2,
  Users,
  Target,
  AlertTriangle,
  HeartPulse,
  Award,
  Sparkles,
  Sliders,
  ChevronDown,
  ChevronRight,
  Info,
  Search,
  Filter,
  Flame,
  RefreshCw,
  TrendingUp,
  TrendingDown,
  Activity,
  Layers,
  Calendar,
  Settings,
  ChevronUp,
  Edit2,
  Copy,
  SlidersHorizontal,
  FlameKindling,
  Timer,
  AlertCircle,
} from 'lucide-react';

import { cn } from '@/lib/utils';
import { getPlayerDisplayName } from '@/lib/formatters';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { ScrollArea } from '@/components/ui/ScrollArea';
import { Separator } from '@/components/ui/Separator';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/DropdownMenu';
import {
  computeOverall,
  getFormation,
  getPositionGroup,
  POSITION_COLORS,
  POSITION_ROLES,
  getRoleDef,
  type PlayerAssignment,
  type Duty,
  type PositionGroup,
  type Mentality,
  MENTALITY_LABELS,
} from '@/lib/tactics';
import {
  canPlayPosition,
  calculateRoleSuitability,
  getAllRoleSuitabilities,
  getBestRole,
} from '@/lib/positionValidation';
import { Player, useGameStore, Club } from '@/store';

// ─── TYPES ─────────────────────────────────────────────────────────

export interface Substitution {
  fromPlayerId: string;
  toPlayerId: string;
  minute: number;
  reason?: string;
  ipRoleId?: string;
  ipDuty?: Duty;
  oopRoleId?: string;
  oopDuty?: Duty;
  slotId?: string;
  targetPosition?: string;
}

export type TriggerCategory = 'scoreline' | 'red_card' | 'discipline' | 'fatigue' | 'injury' | 'stalemate';

export interface ContingencyPlan {
  id: string;
  title: string;
  category: TriggerCategory;
  triggerLabel: string;
  conditionDescription: string;
  tacticalAction: string;
  enabled: boolean;
  minuteThreshold?: number; // e.g., 45, 60, 65, 70, 75, 80, 85
  scoreState?: 'trailing_1' | 'trailing_2' | 'leading_1' | 'leading_2' | 'level' | 'any';
  outPlayerId?: string | null; // specific player id or null
  dynamicOutRule?: 'fatigued' | 'booked' | 'winger' | 'midfielder' | 'forward' | 'specific';
  inPlayerId?: string | null; // specific bench player id or null
  dynamicInRule?: 'best_def' | 'best_mid' | 'best_att' | 'highest_ovr' | 'fresh_legs' | 'specific';
  targetPosition?: string;
  ipRoleId?: string;
  ipDuty?: Duty;
  oopRoleId?: string;
  oopDuty?: Duty;
  mentalityShift?: Mentality | 'keep_current';
  tempoInstruction?: 'much_lower' | 'lower' | 'standard' | 'higher' | 'much_higher' | 'slow' | 'fast' | 'keep_current';
  notes?: string;
}

export interface SubstitutionsModalProps {
  isOpen: boolean;
  onClose: () => void;
  players: Player[];
  club?: Club | null;
  tactics: {
    ip: { formationId: string; assignments: PlayerAssignment[] };
    oop: { formationId: string; assignments: PlayerAssignment[] };
    teamInstructions: any;
  };
  activePhase: 'ip' | 'oop' | 'transition';
  subOrder: string[];
  onSubOrderChange: (order: string[]) => void;
  onApplySubstitutions: (substitutions: Substitution[]) => void;
}

type CompatibilityLevel = 'natural' | 'excellent' | 'good' | 'acceptable' | 'out_of_position';

interface CompatibilityAssessment {
  level: CompatibilityLevel;
  label: string;
  score: number;
  color: string;
  bgColor: string;
  borderColor: string;
  explanation: string;
  suggestedIpRole: string;
  suggestedOopRole: string;
}

// ─── HELPERS ───────────────────────────────────────────────────────

function getPlayerAge(dob?: string): number {
  if (!dob) return 25;
  const birth = new Date(dob);
  const now = new Date();
  let age = now.getFullYear() - birth.getFullYear();
  if (now < new Date(now.getFullYear(), birth.getMonth(), birth.getDate())) age--;
  return isNaN(age) ? 25 : age;
}

function evaluateCompatibility(
  player: Player,
  targetPosition: string
): CompatibilityAssessment {
  const posCompat = canPlayPosition(player, targetPosition);
  const targetGroup = getPositionGroup(targetPosition);
  const playerGroup = getPositionGroup(player.position);
  const bestRole = getBestRole(player, targetPosition);

  let level: CompatibilityLevel = 'out_of_position';
  let label = 'Out of Position';
  let score = 42;
  let explanation = `Position mismatch (${playerGroup} → ${targetGroup}).`;

  if (posCompat.suitability === 'natural') {
    level = 'natural';
    label = 'Natural Fit';
    score = 96;
    explanation = `Natural at ${targetPosition}. Full positional mastery.`;
  } else if (posCompat.suitability === 'accomplished') {
    level = 'excellent';
    label = 'Excellent Fit';
    score = 88;
    explanation = `Accomplished at ${targetPosition}. Versatile secondary position.`;
  } else if (posCompat.suitability === 'competent') {
    level = 'good';
    label = 'Good Fit';
    score = 76;
    explanation = `Competent alternative at ${targetPosition}. Maintains team balance.`;
  } else if (posCompat.suitability === 'awkward') {
    level = 'acceptable';
    label = 'Acceptable';
    score = 62;
    explanation = `Emergency option at ${targetPosition}. Tactical adjustments required.`;
  }

  const styles: Record<CompatibilityLevel, { color: string; bgColor: string; borderColor: string }> = {
    natural: { color: '#4ade80', bgColor: 'rgba(74, 222, 128, 0.15)', borderColor: 'rgba(74, 222, 128, 0.35)' },
    excellent: { color: '#38bdf8', bgColor: 'rgba(56, 189, 248, 0.15)', borderColor: 'rgba(56, 189, 248, 0.35)' },
    good: { color: '#a3e635', bgColor: 'rgba(163, 230, 53, 0.15)', borderColor: 'rgba(163, 230, 53, 0.35)' },
    acceptable: { color: '#fbbf24', bgColor: 'rgba(251, 191, 36, 0.15)', borderColor: 'rgba(251, 191, 36, 0.35)' },
    out_of_position: { color: '#f87171', bgColor: 'rgba(248, 113, 113, 0.15)', borderColor: 'rgba(248, 113, 113, 0.35)' },
  };

  const style = styles[level];

  return {
    level,
    label,
    score,
    color: style.color,
    bgColor: style.bgColor,
    borderColor: style.borderColor,
    explanation,
    suggestedIpRole: bestRole?.roleId || 'central_midfielder',
    suggestedOopRole: bestRole?.roleId || 'central_midfielder',
  };
}

// ─── REALISTIC CONTINGENCY PRESETS LIBRARY ─────────────────────────

function getRealisticContingencyPresets(startingXI: { player: Player }[], bench: Player[]): ContingencyPlan[] {
  const cbs = startingXI.filter(x => x.player.position === 'CB');
  const wingers = startingXI.filter(x => ['LW', 'RW', 'LM', 'RM'].includes(x.player.position));
  const dms = startingXI.filter(x => ['CDM', 'CM'].includes(x.player.position));
  const attackers = startingXI.filter(x => ['ST', 'CF', 'CAM', 'LW', 'RW'].includes(x.player.position));

  const benchCb = bench.find(p => p.position === 'CB' || p.allPositions?.includes('CB'));
  const benchDm = bench.find(p => p.position === 'CDM' || p.position === 'CM');
  const benchFwd = bench.find(p => ['ST', 'CF', 'LW', 'RW'].includes(p.position));

  return [
    {
      id: 'plan_red_card_cb',
      title: 'Red Card (Defender)',
      category: 'red_card',
      triggerLabel: 'Red Card',
      conditionDescription: 'When any centre-back or full-back is sent off',
      tacticalAction: 'Sacrifice a winger to bring on backup CB and hold back 4',
      enabled: true,
      minuteThreshold: 0,
      dynamicOutRule: 'winger',
      dynamicInRule: 'best_def',
      outPlayerId: wingers[0]?.player.id || null,
      inPlayerId: benchCb?.id || bench[0]?.id || null,
      targetPosition: 'CB',
      ipRoleId: 'central_defender',
      ipDuty: 'defend',
      oopRoleId: 'central_defender',
      oopDuty: 'defend',
      mentalityShift: 'defensive',
      tempoInstruction: 'lower',
      notes: 'Preserves defensive solidity with 10 men.',
    },
    {
      id: 'plan_trailing_late',
      title: 'Trailing Late (65’+)',
      category: 'scoreline',
      triggerLabel: 'Trailing (65’+)',
      conditionDescription: 'When trailing by 1 goal entering the final 25 minutes',
      tacticalAction: 'Bring on second striker for a defensive midfielder',
      enabled: true,
      minuteThreshold: 65,
      scoreState: 'trailing_1',
      dynamicOutRule: 'midfielder',
      dynamicInRule: 'best_att',
      outPlayerId: dms[0]?.player.id || null,
      inPlayerId: benchFwd?.id || bench[1]?.id || null,
      targetPosition: 'ST',
      ipRoleId: 'advanced_forward',
      ipDuty: 'attack',
      oopRoleId: 'pressing_forward',
      oopDuty: 'attack',
      mentalityShift: 'attacking',
      tempoInstruction: 'higher',
      notes: 'Overload opposition box and press high.',
    },
    {
      id: 'plan_trailing_desperate',
      title: 'Trailing by 2+ (70’+)',
      category: 'scoreline',
      triggerLabel: 'Trailing 2+',
      conditionDescription: 'When trailing by two or more goals late in the match',
      tacticalAction: 'Deploy extra forward and push numbers up',
      enabled: true,
      minuteThreshold: 70,
      scoreState: 'trailing_2',
      dynamicOutRule: 'specific',
      dynamicInRule: 'best_att',
      outPlayerId: attackers[0]?.player.id || null,
      inPlayerId: benchFwd?.id || bench[0]?.id || null,
      targetPosition: 'ST',
      ipRoleId: 'target_forward',
      ipDuty: 'attack',
      oopRoleId: 'poacher',
      oopDuty: 'attack',
      mentalityShift: 'very_attacking',
      tempoInstruction: 'much_higher',
      notes: 'Maximum risk approach to rescue points.',
    },
    {
      id: 'plan_protect_lead_late',
      title: 'Protect Lead (75’+)',
      category: 'scoreline',
      triggerLabel: 'Leading (75’+)',
      conditionDescription: 'When defending a slender 1-goal advantage in the final 15 minutes',
      tacticalAction: 'Bring on defensive anchor to close out the game',
      enabled: true,
      minuteThreshold: 75,
      scoreState: 'leading_1',
      dynamicOutRule: 'forward',
      dynamicInRule: 'best_def',
      outPlayerId: attackers[0]?.player.id || null,
      inPlayerId: benchDm?.id || bench[2]?.id || null,
      targetPosition: 'CDM',
      ipRoleId: 'defensive_mid',
      ipDuty: 'defend',
      oopRoleId: 'anchor',
      oopDuty: 'defend',
      mentalityShift: 'defensive',
      tempoInstruction: 'lower',
      notes: 'Control passing lanes, limit transitions.',
    },
    {
      id: 'plan_stalemate_breakthrough',
      title: 'Break Deadlock (70’+)',
      category: 'stalemate',
      triggerLabel: 'Drawing (70’+)',
      conditionDescription: 'When game is deadlocked and opposition backline is tiring',
      tacticalAction: 'Bring on fast winger to attack tired defenders',
      enabled: true,
      minuteThreshold: 70,
      scoreState: 'level',
      dynamicOutRule: 'winger',
      dynamicInRule: 'fresh_legs',
      outPlayerId: wingers[0]?.player.id || null,
      inPlayerId: benchFwd?.id || bench[0]?.id || null,
      targetPosition: 'LW',
      ipRoleId: 'inside_forward',
      ipDuty: 'attack',
      oopRoleId: 'winger',
      oopDuty: 'support',
      mentalityShift: 'positive',
      tempoInstruction: 'higher',
      notes: 'Exploit tired full-backs in transitions.',
    },
    {
      id: 'plan_yellow_card_shield',
      title: 'Yellow Card Risk',
      category: 'discipline',
      triggerLabel: 'Yellow Card',
      conditionDescription: 'When a centre-back or CDM is booked before the 70th minute',
      tacticalAction: 'Sub off booked defender to avoid a second yellow',
      enabled: true,
      minuteThreshold: 60,
      dynamicOutRule: 'booked',
      dynamicInRule: 'best_def',
      outPlayerId: cbs[0]?.player.id || null,
      inPlayerId: benchCb?.id || null,
      targetPosition: 'CB',
      ipRoleId: 'central_defender',
      ipDuty: 'defend',
      oopRoleId: 'central_defender',
      oopDuty: 'defend',
      mentalityShift: 'keep_current',
      tempoInstruction: 'keep_current',
      notes: 'Guarantees finishing the match with 11 men.',
    },
    {
      id: 'plan_fatigue_threshold',
      title: 'Tired Player (<65% Fit)',
      category: 'fatigue',
      triggerLabel: 'Fatigue (<65%)',
      conditionDescription: 'When physical exertion drops below injury and turnover threshold',
      tacticalAction: 'Replace tired player with fresh legs',
      enabled: true,
      minuteThreshold: 60,
      dynamicOutRule: 'fatigued',
      dynamicInRule: 'fresh_legs',
      outPlayerId: null,
      inPlayerId: null,
      targetPosition: 'CM',
      ipRoleId: 'box_to_box',
      ipDuty: 'support',
      oopRoleId: 'cm_central',
      oopDuty: 'support',
      mentalityShift: 'keep_current',
      tempoInstruction: 'keep_current',
      notes: 'Preserves squad fitness and tactical pressing intensity.',
    },
    {
      id: 'plan_early_injury_cover',
      title: 'Early Injury',
      category: 'injury',
      triggerLabel: 'Injury',
      conditionDescription: 'When a starting player sustains a knock in the opening 45 minutes',
      tacticalAction: 'Direct replacement for injured starter',
      enabled: true,
      minuteThreshold: 45,
      dynamicOutRule: 'specific',
      dynamicInRule: 'highest_ovr',
      outPlayerId: null,
      inPlayerId: bench[0]?.id || null,
      targetPosition: 'CM',
      ipRoleId: 'cm_central',
      ipDuty: 'support',
      oopRoleId: 'cm_central',
      oopDuty: 'support',
      mentalityShift: 'keep_current',
      tempoInstruction: 'keep_current',
      notes: 'Seamless like-for-like injury contingency.',
    },
  ];
}

// ─── CUSTOM GLASS SELECT COMPONENT ──────────────────────────────────

interface GlassSelectOption<T extends string | number> {
  value: T;
  label: string;
  sublabel?: string;
  color?: string;
}

function GlassSelect<T extends string | number>({
  value,
  onChange,
  options,
  placeholder,
  triggerClassName,
  menuClassName,
}: {
  value: T;
  onChange: (val: T) => void;
  options: GlassSelectOption<T>[];
  placeholder?: string;
  triggerClassName?: string;
  menuClassName?: string;
}) {
  const selected = options.find(o => o.value === value);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className={cn(
            'w-full flex items-center justify-between text-xs px-3 py-2 rounded-lg bg-black/60 border border-white/15 text-white hover:border-white/30 hover:bg-white/[0.04] transition-all focus:outline-none focus:border-emerald-500/80 shadow-sm text-left',
            triggerClassName
          )}
        >
          <span className="truncate flex items-center gap-2">
            {selected?.color && (
              <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: selected.color }} />
            )}
            <span className="font-medium text-white truncate">{selected ? selected.label : placeholder || 'Select...'}</span>
          </span>
          <ChevronDown className="h-3.5 w-3.5 text-white/40 shrink-0 ml-1.5" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        sideOffset={4}
        onWheel={(e) => e.stopPropagation()}
        onTouchMove={(e) => e.stopPropagation()}
        className={cn(
          'w-[var(--radix-dropdown-menu-trigger-width)] min-w-[240px] max-h-64 overflow-y-auto custom-scrollbar-sm glass-card border border-white/15 bg-zinc-950/98 backdrop-blur-2xl p-1 rounded-xl shadow-2xl z-[70] text-white',
          menuClassName
        )}
        style={{ overscrollBehavior: 'contain' }}
      >
        <div className="space-y-0.5 p-0.5">
          {options.map(opt => {
            const isSelected = opt.value === value;
            return (
              <DropdownMenuItem
                key={String(opt.value)}
                onClick={() => onChange(opt.value)}
                className={cn(
                  'flex items-center justify-between px-2.5 py-1.5 text-xs rounded-lg cursor-pointer transition-colors outline-none select-none',
                  isSelected
                    ? 'bg-emerald-500/20 text-emerald-300 font-bold'
                    : 'text-white/80 hover:bg-white/10 hover:text-white'
                )}
              >
                <div className="flex items-center gap-2 truncate">
                  {opt.color && (
                    <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: opt.color }} />
                  )}
                  <span className="truncate">{opt.label}</span>
                  {opt.sublabel && (
                    <span className="text-[10px] text-white/40 truncate">{opt.sublabel}</span>
                  )}
                </div>
                {isSelected && <Check className="h-3.5 w-3.5 text-emerald-400 shrink-0 ml-2" />}
              </DropdownMenuItem>
            );
          })}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

const CATEGORY_OPTIONS: { value: TriggerCategory; label: string }[] = [
  { value: 'scoreline', label: 'Scoreline Event' },
  { value: 'red_card', label: 'Red Card Dismissal' },
  { value: 'discipline', label: 'Yellow Card Warning' },
  { value: 'fatigue', label: 'Fatigue Threshold' },
  { value: 'stalemate', label: 'Level Score Late' },
  { value: 'injury', label: 'Physical Injury' },
];

const MINUTE_OPTIONS = [
  { value: 0, label: 'Any Minute (Immediate)' },
  { value: 45, label: 'After 45’ (Half-Time)' },
  { value: 60, label: 'After 60’' },
  { value: 65, label: 'After 65’' },
  { value: 70, label: 'After 70’' },
  { value: 75, label: 'After 75’' },
  { value: 80, label: 'After 80’ (Late Game)' },
  { value: 85, label: 'After 85’ (Stoppage)' },
];

const DUTY_OPTIONS: { value: Duty; label: string }[] = [
  { value: 'defend', label: 'Defend' },
  { value: 'support', label: 'Support' },
  { value: 'attack', label: 'Attack' },
];

const MENTALITY_OPTIONS = [
  { value: 'keep_current', label: 'Keep Current Mentality' },
  { value: 'very_defensive', label: 'Very Defensive', color: '#60a5fa' },
  { value: 'defensive', label: 'Defensive', color: '#38bdf8' },
  { value: 'cautious', label: 'Cautious', color: '#94a3b8' },
  { value: 'balanced', label: 'Balanced', color: '#a3e635' },
  { value: 'positive', label: 'Positive', color: '#4ade80' },
  { value: 'attacking', label: 'Attacking', color: '#f59e0b' },
  { value: 'very_attacking', label: 'Very Attacking', color: '#ef4444' },
];

const TEMPO_OPTIONS = [
  { value: 'keep_current', label: 'Keep Current Tempo' },
  { value: 'much_lower', label: 'Much Lower' },
  { value: 'lower', label: 'Lower' },
  { value: 'standard', label: 'Standard' },
  { value: 'higher', label: 'Higher' },
  { value: 'much_higher', label: 'Much Higher' },
];

// ─── MAIN COMPONENT ────────────────────────────────────────────────

export default function SubstitutionsModal({
  isOpen,
  onClose,
  players,
  club: propClub,
  tactics,
  activePhase,
  subOrder,
  onSubOrderChange,
  onApplySubstitutions,
}: SubstitutionsModalProps) {
  const storeClub = useGameStore(s => s.club);
  const storeClubs = useGameStore(s => s.clubs);
  const storeFixtures = useGameStore(s => s.fixtures);

  const activeClub = propClub || storeClub || {
    id: 'user_club',
    name: 'Manchester United',
    shortName: 'MUN',
    colors: { primary: '#da291c', secondary: '#000000', tertiary: '#fbe122' },
  };

  const upcomingMatch = React.useMemo(() => {
    if (storeFixtures && storeFixtures.length > 0 && storeClubs && storeClubs.length > 0) {
      const currentFixture = storeFixtures.find(
        f => (f.homeTeamId === activeClub.id || f.awayTeamId === activeClub.id) && f.status !== 'finished'
      );
      if (currentFixture) {
        const oppId = currentFixture.homeTeamId === activeClub.id ? currentFixture.awayTeamId : currentFixture.homeTeamId;
        const found = storeClubs.find(c => c.id === oppId);
        if (found) {
          const isHome = currentFixture.homeTeamId === activeClub.id;
          return {
            opponentName: found.name,
            opponentShort: found.shortName,
            isHome,
            venue: isHome ? 'Home' : 'Away',
            competition: 'Premier League',
          };
        }
      }
    }
    return {
      opponentName: 'Arsenal FC',
      opponentShort: 'ARS',
      isHome: true,
      venue: 'Home (Old Trafford)',
      competition: 'Premier League',
    };
  }, [storeFixtures, storeClubs, activeClub.id]);

  // Modal Navigation Tabs
  const [activeTab, setActiveTab] = React.useState<'planner' | 'contingency' | 'hierarchy'>('planner');

  // Staged Planned Substitutions
  const [stagedSubs, setStagedSubs] = React.useState<Substitution[]>([]);

  // Selection states for Column 1 & Column 2
  const [selectedOutPlayerId, setSelectedOutPlayerId] = React.useState<string | null>(null);
  const [selectedInPlayerId, setSelectedInPlayerId] = React.useState<string | null>(null);

  // Planned Sub Minute
  const [targetMinute, setTargetMinute] = React.useState(60);

  // Filter & Search states
  const [positionFilter, setPositionFilter] = React.useState<'ALL' | 'GK' | 'DEF' | 'MID' | 'ATT'>('ALL');
  const [searchQuery, setSearchQuery] = React.useState('');
  const [sortBy, setSortBy] = React.useState<'fit' | 'ovr' | 'condition'>('fit');

  // Role Configurations for Incoming Player
  const [configuredIpRole, setConfiguredIpRole] = React.useState<string>('');
  const [configuredIpDuty, setConfiguredIpDuty] = React.useState<Duty>('support');
  const [configuredOopRole, setConfiguredOopRole] = React.useState<string>('');
  const [configuredOopDuty, setConfiguredOopDuty] = React.useState<Duty>('support');

  // Notification Toast
  const [toastMessage, setToastMessage] = React.useState<string | null>(null);

  // Contingency Protocol Customization State
  const [editingPlan, setEditingPlan] = React.useState<ContingencyPlan | null>(null);
  const [isCreatingNewPlan, setIsCreatingNewPlan] = React.useState(false);
  const [selectedCategoryFilter, setSelectedCategoryFilter] = React.useState<'ALL' | TriggerCategory>('ALL');

  // Keyboard shortcut: Escape to close
  React.useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape' && isOpen) {
        if (editingPlan) {
          setEditingPlan(null);
        } else {
          onClose();
        }
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose, editingPlan]);

  const currentAssignments = (activePhase === 'oop' ? tactics?.oop?.assignments : tactics?.ip?.assignments) ?? [];
  const currentFormation = getFormation((activePhase === 'oop' ? tactics?.oop?.formationId : tactics?.ip?.formationId) ?? '4-3-3');

  // Real Starting XI
  const startingXI = React.useMemo(() => {
    return currentAssignments
      .filter(a => a.playerId)
      .map(a => {
        const player = players.find(p => p.id === a.playerId);
        return {
          assignment: a,
          player,
          overall: player ? computeOverall(player) : 75,
          condition: player?.condition ?? 95,
          morale: player?.morale ?? 75,
        };
      })
      .filter(x => x.player) as {
        assignment: PlayerAssignment;
        player: Player;
        overall: number;
        condition: number;
        morale: number;
      }[];
  }, [currentAssignments, players]);

  // Real Bench Players
  const benchPlayers = React.useMemo(() => {
    const startingIds = new Set(startingXI.map(x => x.player.id));
    const stagedInIds = new Set(stagedSubs.map(s => s.toPlayerId));

    return players
      .filter(p => !startingIds.has(p.id))
      .map(p => ({
        player: p,
        condition: p.condition ?? 98,
        morale: p.morale ?? 75,
        overall: computeOverall(p),
        group: getPositionGroup(p.position),
        isStagedIn: stagedInIds.has(p.id),
      }));
  }, [players, startingXI, stagedSubs]);

  const allRoleOptions = React.useMemo(() => {
    const uniqueRoles = Object.keys(POSITION_ROLES)
      .flatMap(pos => POSITION_ROLES[pos])
      .filter((v, i, a) => a.indexOf(v) === i);
    return uniqueRoles.map(r => ({
      value: r,
      label: getRoleDef(r)?.name || r.replace(/_/g, ' '),
    }));
  }, []);

  // Contingency Plans state with rich realistic presets
  const [contingencyPlans, setContingencyPlans] = React.useState<ContingencyPlan[]>(() =>
    getRealisticContingencyPresets(startingXI, benchPlayers.map(b => b.player))
  );

  const selectedOutItem = React.useMemo(() => {
    if (!selectedOutPlayerId) return null;
    return startingXI.find(x => x.player.id === selectedOutPlayerId) || null;
  }, [selectedOutPlayerId, startingXI]);

  const targetPosition = React.useMemo(() => {
    if (!selectedOutItem) return '';
    const slot = currentFormation.slots.find(s => s.id === selectedOutItem.assignment.slotId);
    return slot?.position || selectedOutItem.player.position;
  }, [selectedOutItem, currentFormation]);

  const selectedInItem = React.useMemo(() => {
    if (!selectedInPlayerId) return null;
    return benchPlayers.find(x => x.player.id === selectedInPlayerId) || null;
  }, [selectedInPlayerId, benchPlayers]);

  const currentCompatibility = React.useMemo<CompatibilityAssessment | null>(() => {
    if (!selectedInItem || !targetPosition) return null;
    return evaluateCompatibility(selectedInItem.player, targetPosition);
  }, [selectedInItem, targetPosition]);

  React.useEffect(() => {
    if (selectedInItem && targetPosition) {
      const assessment = evaluateCompatibility(selectedInItem.player, targetPosition);
      setConfiguredIpRole(assessment.suggestedIpRole);
      setConfiguredOopRole(assessment.suggestedOopRole);
      setConfiguredIpDuty(selectedOutItem?.assignment.duty || 'support');
      setConfiguredOopDuty(selectedOutItem?.assignment.duty || 'support');
    }
  }, [selectedInItem, targetPosition, selectedOutItem]);

  const evaluatedBench = React.useMemo(() => {
    let list = benchPlayers.filter(b => {
      if (positionFilter !== 'ALL' && b.group !== positionFilter) return false;
      if (searchQuery.trim()) {
        const name = getPlayerDisplayName(b.player).toLowerCase();
        const pos = b.player.position.toLowerCase();
        const q = searchQuery.toLowerCase();
        if (!name.includes(q) && !pos.includes(q)) return false;
      }
      return true;
    });

    const evaluated = list.map(item => {
      const assessment = targetPosition
        ? evaluateCompatibility(item.player, targetPosition)
        : null;
      return {
        ...item,
        assessment,
      };
    });

    if (sortBy === 'fit' && targetPosition) {
      evaluated.sort((a, b) => (b.assessment?.score || 0) - (a.assessment?.score || 0));
    } else if (sortBy === 'ovr') {
      evaluated.sort((a, b) => b.overall - a.overall);
    } else if (sortBy === 'condition') {
      evaluated.sort((a, b) => b.condition - a.condition);
    }

    return evaluated;
  }, [benchPlayers, positionFilter, searchQuery, targetPosition, sortBy]);

  const avgStartingFitness = React.useMemo(() => {
    if (startingXI.length === 0) return 100;
    const sum = startingXI.reduce((acc, curr) => acc + curr.condition, 0);
    return Math.round(sum / startingXI.length);
  }, [startingXI]);

  // Filtered Contingency Plans
  const filteredContingencyPlans = React.useMemo(() => {
    if (selectedCategoryFilter === 'ALL') return contingencyPlans;
    return contingencyPlans.filter(p => p.category === selectedCategoryFilter);
  }, [contingencyPlans, selectedCategoryFilter]);

  function handleStageSubstitution() {
    if (!selectedOutPlayerId || !selectedInPlayerId) return;

    const outItem = startingXI.find(x => x.player.id === selectedOutPlayerId);
    if (!outItem) return;

    const slot = currentFormation.slots.find(s => s.id === outItem.assignment.slotId);
    const targetPos = slot?.position || outItem.player.position;

    const newSub: Substitution = {
      fromPlayerId: selectedOutPlayerId,
      toPlayerId: selectedInPlayerId,
      minute: targetMinute,
      reason: 'Tactical Plan',
      ipRoleId: configuredIpRole || outItem.assignment.roleId,
      ipDuty: configuredIpDuty || outItem.assignment.duty,
      oopRoleId: configuredOopRole || outItem.assignment.roleId,
      oopDuty: configuredOopDuty || outItem.assignment.duty,
      slotId: outItem.assignment.slotId,
      targetPosition: targetPos,
    };

    setStagedSubs(prev => [...prev.filter(s => s.fromPlayerId !== selectedOutPlayerId), newSub]);
    setSelectedOutPlayerId(null);
    setSelectedInPlayerId(null);

    setToastMessage('Substitution added to Match Plan');
    setTimeout(() => setToastMessage(null), 2000);
  }

  function handleApplyDirectlyToXI() {
    if (!selectedOutPlayerId || !selectedInPlayerId) return;

    const outItem = startingXI.find(x => x.player.id === selectedOutPlayerId);
    if (!outItem) return;

    const slot = currentFormation.slots.find(s => s.id === outItem.assignment.slotId);
    const targetPos = slot?.position || outItem.player.position;

    const directSub: Substitution = {
      fromPlayerId: selectedOutPlayerId,
      toPlayerId: selectedInPlayerId,
      minute: 0,
      reason: 'Tactical Lineup Change',
      ipRoleId: configuredIpRole || outItem.assignment.roleId,
      ipDuty: configuredIpDuty || outItem.assignment.duty,
      oopRoleId: configuredOopRole || outItem.assignment.roleId,
      oopDuty: configuredOopDuty || outItem.assignment.duty,
      slotId: outItem.assignment.slotId,
      targetPosition: targetPos,
    };

    onApplySubstitutions([directSub]);
    setSelectedOutPlayerId(null);
    setSelectedInPlayerId(null);

    setToastMessage('Lineup updated successfully');
    setTimeout(() => setToastMessage(null), 2000);
  }

  function handleRemoveStagedSub(fromPlayerId: string) {
    setStagedSubs(prev => prev.filter(s => s.fromPlayerId !== fromPlayerId));
  }

  // Toggle single contingency plan
  function handleToggleContingency(planId: string) {
    setContingencyPlans(prev =>
      prev.map(p => (p.id === planId ? { ...p, enabled: !p.enabled } : p))
    );
  }

  // Toggle all contingency plans
  function handleToggleAllContingencies(enable: boolean) {
    setContingencyPlans(prev => prev.map(p => ({ ...p, enabled: enable })));
    setToastMessage(enable ? 'All contingency protocols enabled' : 'All contingency protocols disabled');
    setTimeout(() => setToastMessage(null), 2000);
  }

  // Save edited or newly created contingency plan
  function handleSaveContingencyPlan(plan: ContingencyPlan) {
    if (isCreatingNewPlan) {
      setContingencyPlans(prev => [plan, ...prev]);
      setIsCreatingNewPlan(false);
      setToastMessage('New Contingency Protocol Created');
    } else {
      setContingencyPlans(prev => prev.map(p => (p.id === plan.id ? plan : p)));
      setToastMessage('Protocol Customizations Saved');
    }
    setEditingPlan(null);
    setTimeout(() => setToastMessage(null), 2000);
  }

  // Delete a contingency plan
  function handleDeleteContingencyPlan(planId: string) {
    setContingencyPlans(prev => prev.filter(p => p.id !== planId));
    if (editingPlan?.id === planId) {
      setEditingPlan(null);
    }
    setToastMessage('Contingency Protocol Removed');
    setTimeout(() => setToastMessage(null), 2000);
  }

  // Duplicate plan
  function handleDuplicateContingencyPlan(plan: ContingencyPlan) {
    const copy: ContingencyPlan = {
      ...plan,
      id: `plan_copy_${Date.now()}`,
      title: `${plan.title} (Copy)`,
    };
    setContingencyPlans(prev => [copy, ...prev]);
    setToastMessage('Protocol Duplicated');
    setTimeout(() => setToastMessage(null), 2000);
  }

  // Create a brand new contingency plan
  function handleStartNewPlan() {
    const defaultOut = startingXI[0]?.player.id || null;
    const defaultIn = benchPlayers[0]?.player.id || null;
    const newPlan: ContingencyPlan = {
      id: `plan_custom_${Date.now()}`,
      title: 'Custom Match Scenario Plan',
      category: 'scoreline',
      triggerLabel: 'Custom Match Trigger',
      conditionDescription: 'When custom tactical trigger condition is met during match',
      tacticalAction: 'Execute tactical role shift and planned substitution',
      enabled: true,
      minuteThreshold: 70,
      scoreState: 'trailing_1',
      outPlayerId: defaultOut,
      inPlayerId: defaultIn,
      targetPosition: 'ST',
      ipRoleId: 'advanced_forward',
      ipDuty: 'attack',
      oopRoleId: 'pressing_forward',
      oopDuty: 'support',
      mentalityShift: 'attacking',
      tempoInstruction: 'fast',
      notes: 'Custom manager contingency plan.',
    };
    setIsCreatingNewPlan(true);
    setEditingPlan(newPlan);
  }

  // Confirm match plan
  function handleConfirmMatchPlan() {
    if (stagedSubs.length > 0) {
      onApplySubstitutions(stagedSubs);
    }
    setToastMessage('Match Plans & Substitutions Saved');
    setTimeout(() => {
      setToastMessage(null);
      onClose();
    }, 1000);
  }

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-2 sm:p-4 md:p-6"
        onClick={e => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <motion.div
          initial={{ scale: 0.95, opacity: 0, y: 12 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.95, opacity: 0, y: 12 }}
          transition={{ type: 'spring', damping: 28, stiffness: 320 }}
          className="w-[96vw] max-w-[1720px] h-[92vh] glass-card border border-white/15 bg-[#090b10] backdrop-blur-3xl shadow-[0_32px_100px_rgba(0,0,0,0.85)] rounded-2xl overflow-hidden flex flex-col relative select-none"
          onClick={e => e.stopPropagation()}
        >
          {/* ═════════════════════════════════════════════════════════
              HEADER: MATCH PLANNING & SQUAD READINESS
             ═════════════════════════════════════════════════════════ */}
          <div className="px-6 py-4 border-b border-white/10 bg-gradient-to-r from-black/90 via-black/60 to-black/90 shrink-0">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              {/* Left: Modal Identity & Real Upcoming Fixture */}
              <div className="flex items-center gap-4">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500/30 to-emerald-500/10 border border-emerald-500/40 text-emerald-400 shadow-[0_0_20px_rgba(16,185,129,0.3)] shrink-0">
                  <ArrowLeftRight className="h-6 w-6" />
                </div>

                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-extrabold uppercase tracking-widest text-emerald-400 whitespace-nowrap">
                      Tactical Substitution & Contingency Plans
                    </span>
                    <span className="text-white/20">•</span>
                    <Badge variant="outline" className="text-[10px] font-mono border-white/15 text-white/60 px-2 py-0.5 whitespace-nowrap">
                      {currentFormation.name}
                    </Badge>
                  </div>

                  <div className="flex items-center gap-3 mt-1">
                    <div className="flex items-center gap-2">
                      <span className="font-display font-extrabold text-white text-base md:text-lg whitespace-nowrap">
                        {activeClub.name}
                      </span>
                      <span className="text-xs font-bold text-white/40 uppercase">vs</span>
                      <span className="font-display font-extrabold text-white/75 text-base md:text-lg whitespace-nowrap">
                        {upcomingMatch.opponentName}
                      </span>
                    </div>

                    <span className="text-xs text-white/40 px-2.5 py-0.5 rounded-full bg-white/5 border border-white/10 whitespace-nowrap hidden sm:inline-flex items-center gap-1.5">
                      <Calendar className="h-3 w-3 text-emerald-400" />
                      Next: {upcomingMatch.venue}
                    </span>
                  </div>
                </div>
              </div>

              {/* Right: Squad Health & Close */}
              <div className="flex items-center gap-4">
                <div className="flex items-center gap-3 bg-white/[0.03] border border-white/10 px-3.5 py-1.5 rounded-xl whitespace-nowrap">
                  <div>
                    <p className="text-[10px] uppercase font-bold text-white/40">Squad Fitness</p>
                    <p className="text-xs font-mono font-bold text-emerald-400 flex items-center gap-1">
                      <HeartPulse className="h-3.5 w-3.5 text-emerald-400" />
                      {avgStartingFitness}% Avg
                    </p>
                  </div>

                  <div className="w-px h-6 bg-white/10" />

                  <div>
                    <p className="text-[10px] uppercase font-bold text-white/40">Planned Subs</p>
                    <p className="text-xs font-mono font-bold text-white flex items-center gap-1">
                      <Zap className="h-3.5 w-3.5 text-amber-400" />
                      {stagedSubs.length} Staged
                    </p>
                  </div>

                  <div className="w-px h-6 bg-white/10" />

                  <div>
                    <p className="text-[10px] uppercase font-bold text-white/40">Active Contingencies</p>
                    <p className="text-xs font-mono font-bold text-sky-400 flex items-center gap-1">
                      <Shield className="h-3.5 w-3.5 text-sky-400" />
                      {contingencyPlans.filter(p => p.enabled).length}/{contingencyPlans.length} Active
                    </p>
                  </div>
                </div>

                <button
                  onClick={onClose}
                  className="p-2 rounded-xl text-white/40 hover:text-white hover:bg-white/10 border border-white/10 transition-colors"
                  aria-label="Close modal"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {/* Navigation Tabs Bar */}
            <div className="flex items-center justify-between mt-3.5 pt-3 border-t border-white/5">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => { setActiveTab('planner'); setEditingPlan(null); }}
                  className={cn(
                    'flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap',
                    activeTab === 'planner'
                      ? 'bg-emerald-500 text-black shadow-lg shadow-emerald-500/20 font-extrabold'
                      : 'text-white/60 hover:text-white hover:bg-white/5'
                  )}
                >
                  <Users className="h-3.5 w-3.5" />
                  Tactical Lineup & Subs Planner
                </button>

                <button
                  onClick={() => setActiveTab('contingency')}
                  className={cn(
                    'flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap relative',
                    activeTab === 'contingency'
                      ? 'bg-emerald-500 text-black shadow-lg shadow-emerald-500/20 font-extrabold'
                      : 'text-white/60 hover:text-white hover:bg-white/5'
                  )}
                >
                  <Shield className="h-3.5 w-3.5 text-amber-400" />
                  Match Contingency Protocols
                  <span className="w-4 h-4 rounded-full bg-amber-400 text-black font-mono font-extrabold text-[9px] flex items-center justify-center ml-1">
                    {contingencyPlans.filter(p => p.enabled).length}
                  </span>
                </button>

                <button
                  onClick={() => { setActiveTab('hierarchy'); setEditingPlan(null); }}
                  className={cn(
                    'flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap',
                    activeTab === 'hierarchy'
                      ? 'bg-emerald-500 text-black shadow-lg shadow-emerald-500/20 font-extrabold'
                      : 'text-white/60 hover:text-white hover:bg-white/5'
                  )}
                >
                  <Layers className="h-3.5 w-3.5" />
                  Bench Sub Priority & Coverage
                </button>
              </div>

              {stagedSubs.length > 0 && (
                <div className="flex items-center gap-2">
                  <Badge className="bg-emerald-500/20 text-emerald-300 border-emerald-500/40 text-xs font-mono px-2.5 py-0.5 whitespace-nowrap">
                    {stagedSubs.length} Planned Substitution{stagedSubs.length > 1 ? 's' : ''} Staged
                  </Badge>
                </div>
              )}
            </div>
          </div>

          {/* ═════════════════════════════════════════════════════════
              MODAL BODY
             ═════════════════════════════════════════════════════════ */}
          <div className="flex-1 min-h-0 overflow-hidden flex flex-col">
            {activeTab === 'contingency' ? (
              /* ── TAB 2: CONTINGENCY PLANS (CUSTOMIZATION & PRESETS) ── */
              <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-hidden divide-y md:divide-y-0 md:divide-x divide-white/10 bg-black/20">
                {/* Left/Main Column: Protocols List */}
                <div className={cn(
                  'flex flex-col min-w-0 transition-all duration-300',
                  editingPlan ? 'w-full md:w-[55%]' : 'w-full'
                )}>
                  {/* Contingency Sub-Header & Action Controls */}
                  <div className="p-4 border-b border-white/10 bg-white/[0.02] space-y-3 shrink-0">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <h3 className="text-sm font-bold text-white flex items-center gap-2 whitespace-nowrap">
                          <Shield className="h-4 w-4 text-amber-400 shrink-0" />
                          Match Contingency Protocols ({filteredContingencyPlans.length})
                        </h3>
                        <p className="text-[11px] text-white/50 mt-0.5 truncate max-w-sm">
                          Autonomous in-game tactical reaction rules.
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleToggleAllContingencies(true)}
                          className="h-7 text-[11px] px-2.5 border-white/15 text-white/70 hover:text-white"
                        >
                          Enable All
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleToggleAllContingencies(false)}
                          className="h-7 text-[11px] px-2.5 border-white/15 text-white/70 hover:text-white"
                        >
                          Disable All
                        </Button>
                        <Button
                          size="sm"
                          onClick={handleStartNewPlan}
                          className="h-7 text-[11px] px-3 bg-emerald-500 hover:bg-emerald-400 text-black font-extrabold gap-1.5 shadow-sm"
                        >
                          <Plus className="h-3.5 w-3.5 stroke-[3]" />
                          New Protocol
                        </Button>
                      </div>
                    </div>

                    {/* Category Filter Pills */}
                    <div className="flex items-center gap-1.5 overflow-x-auto pt-1">
                      {[
                        { id: 'ALL', label: 'All Protocols' },
                        { id: 'scoreline', label: 'Scoreline Shifts' },
                        { id: 'red_card', label: 'Red Card Crisis' },
                        { id: 'discipline', label: 'Discipline / Yellows' },
                        { id: 'fatigue', label: 'Fatigue Protection' },
                        { id: 'stalemate', label: 'Late Stalemate' },
                        { id: 'injury', label: 'Injuries' },
                      ].map(cat => (
                        <button
                          key={cat.id}
                          onClick={() => setSelectedCategoryFilter(cat.id as any)}
                          className={cn(
                            'text-[10px] font-bold px-3 py-1 rounded-lg transition-all whitespace-nowrap shrink-0',
                            selectedCategoryFilter === cat.id
                              ? 'bg-emerald-500 text-black font-extrabold shadow-sm'
                              : 'bg-white/[0.03] text-white/50 hover:bg-white/10 hover:text-white'
                          )}
                        >
                          {cat.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* List of Protocol Cards */}
                  <ScrollArea className="flex-1">
                    <div className="p-4 space-y-3">
                      {filteredContingencyPlans.map(plan => {
                        const outPlayer = startingXI.find(x => x.player.id === plan.outPlayerId)?.player;
                        const inPlayer = benchPlayers.find(b => b.player.id === plan.inPlayerId)?.player;
                        const isEditingThis = editingPlan?.id === plan.id;

                        return (
                          <div
                            key={plan.id}
                            className={cn(
                              'p-4 rounded-xl border transition-all relative overflow-hidden',
                              isEditingThis
                                ? 'bg-emerald-500/10 border-emerald-500/50 ring-2 ring-emerald-500/30'
                                : plan.enabled
                                ? 'bg-white/[0.025] border-white/15 hover:border-white/25 shadow-sm'
                                : 'bg-white/[0.01] border-white/5 opacity-50'
                            )}
                          >
                            {/* Card Header: Trigger badge & Enable Toggle */}
                            <div className="flex items-start justify-between gap-4">
                              <div className="space-y-1 min-w-0 flex-1">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <Badge
                                    className={cn(
                                      'text-[10px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 whitespace-nowrap',
                                      plan.category === 'red_card' && 'bg-red-500/20 text-red-400 border-red-500/30',
                                      plan.category === 'scoreline' && 'bg-amber-500/20 text-amber-400 border-amber-500/30',
                                      plan.category === 'discipline' && 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30',
                                      plan.category === 'fatigue' && 'bg-blue-500/20 text-blue-400 border-blue-500/30',
                                      plan.category === 'stalemate' && 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30',
                                      plan.category === 'injury' && 'bg-rose-500/20 text-rose-400 border-rose-500/30'
                                    )}
                                  >
                                    {plan.triggerLabel}
                                  </Badge>

                                  {plan.minuteThreshold && plan.minuteThreshold > 0 && (
                                    <span className="text-[10px] font-mono text-white/40 flex items-center gap-1">
                                      <Timer className="h-3 w-3" /> {plan.minuteThreshold}’+
                                    </span>
                                  )}

                                  {plan.mentalityShift && plan.mentalityShift !== 'keep_current' && (
                                    <span className="text-[10px] px-2 py-0.5 rounded bg-white/5 border border-white/10 text-white/70 capitalize">
                                      {plan.mentalityShift.replace(/_/g, ' ')}
                                    </span>
                                  )}
                                </div>

                                <h4 className="text-sm font-bold text-white truncate pt-0.5">{plan.title}</h4>
                                <p className="text-xs text-white/60 leading-relaxed">{plan.tacticalAction}</p>
                              </div>

                              {/* Toggle & Quick Actions */}
                              <div className="flex items-center gap-2 shrink-0">
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => setEditingPlan(plan)}
                                  className={cn(
                                    'h-8 px-2.5 text-xs font-semibold gap-1.5 border',
                                    isEditingThis
                                      ? 'border-emerald-500/40 text-emerald-300 bg-emerald-500/20'
                                      : 'border-white/10 text-white/70 hover:text-white hover:bg-white/10'
                                  )}
                                >
                                  <Edit2 className="h-3.5 w-3.5" />
                                  Customize
                                </Button>

                                <button
                                  onClick={() => handleToggleContingency(plan.id)}
                                  className={cn(
                                    'px-3 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap',
                                    plan.enabled
                                      ? 'bg-emerald-500 text-black shadow-md'
                                      : 'bg-white/10 text-white/50 hover:bg-white/20 hover:text-white'
                                  )}
                                >
                                  {plan.enabled ? 'Enabled' : 'Disabled'}
                                </button>
                              </div>
                            </div>

                            {/* Plan Detailed Execution Specs */}
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-3 pt-3 border-t border-white/5">
                              {/* Sub OFF */}
                              <div className="p-2.5 rounded-lg bg-black/40 border border-white/5">
                                <span className="text-[10px] uppercase font-bold text-red-400 block mb-0.5 whitespace-nowrap">
                                  Default Sub Off (OUT)
                                </span>
                                <p className="text-xs font-semibold text-white truncate">
                                  {outPlayer ? getPlayerDisplayName(outPlayer) : plan.dynamicOutRule ? `Auto: ${plan.dynamicOutRule}` : 'Position sacrifice'}
                                </p>
                                <span className="text-[10px] text-white/40 truncate block">
                                  {outPlayer ? `${outPlayer.position} • ${computeOverall(outPlayer)} OVR` : 'Automatic selection'}
                                </span>
                              </div>

                              {/* Sub ON */}
                              <div className="p-2.5 rounded-lg bg-black/40 border border-white/5">
                                <span className="text-[10px] uppercase font-bold text-emerald-400 block mb-0.5 whitespace-nowrap">
                                  Default Sub On (IN)
                                </span>
                                <p className="text-xs font-semibold text-white truncate">
                                  {inPlayer ? getPlayerDisplayName(inPlayer) : plan.dynamicInRule ? `Auto: ${plan.dynamicInRule}` : 'Best Available Bench'}
                                </p>
                                <span className="text-[10px] text-white/40 truncate block">
                                  {inPlayer ? `${inPlayer.position} • ${computeOverall(inPlayer)} OVR` : 'Top fit substitute'}
                                </span>
                              </div>

                              {/* Role Assignment */}
                              <div className="p-2.5 rounded-lg bg-black/40 border border-white/5">
                                <span className="text-[10px] uppercase font-bold text-white/40 block mb-0.5 whitespace-nowrap">
                                  Target Role & Duty
                                </span>
                                <p className="text-xs font-semibold text-white truncate capitalize">
                                  {plan.ipRoleId ? plan.ipRoleId.replace(/_/g, ' ') : 'System Default'}
                                </p>
                                <span className="text-[10px] text-white/40 uppercase block">
                                  Duty: {plan.ipDuty || 'Support'}
                                </span>
                              </div>
                            </div>
                          </div>
                        );
                      })}

                      {filteredContingencyPlans.length === 0 && (
                        <div className="text-center py-12 text-white/30 text-xs border border-white/5 rounded-xl">
                          No contingency plans found for this filter category.
                        </div>
                      )}
                    </div>
                  </ScrollArea>
                </div>

                {/* Right Column: Interactive Plan Customizer / Editor */}
                {editingPlan && (
                  <motion.div
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 20 }}
                    className="w-full md:w-[45%] flex flex-col bg-black/40 min-w-0"
                  >
                    <div className="p-4 border-b border-white/10 bg-white/[0.02] flex items-center justify-between shrink-0">
                      <div>
                        <h4 className="text-xs font-extrabold uppercase tracking-wider text-emerald-400 flex items-center gap-2 whitespace-nowrap">
                          <SlidersHorizontal className="h-4 w-4" />
                          {isCreatingNewPlan ? 'Create New Contingency Plan' : 'Customize Contingency Protocol'}
                        </h4>
                        <p className="text-[11px] text-white/50 truncate max-w-sm mt-0.5">
                          Fine-tune trigger parameters, player swaps, and tactical mentality shifts.
                        </p>
                      </div>

                      <button
                        onClick={() => setEditingPlan(null)}
                        className="p-1.5 rounded-lg text-white/40 hover:text-white hover:bg-white/10"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>

                    <ScrollArea className="flex-1">
                      <div className="p-4 space-y-4">
                        {/* 1. Protocol Title & Description */}
                        <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3 space-y-3">
                          <span className="text-[10px] font-extrabold text-white/40 uppercase tracking-wider block">
                            1. Protocol Information
                          </span>

                          <div className="space-y-1">
                            <label className="text-[11px] font-semibold text-white/70">Protocol Title</label>
                            <input
                              type="text"
                              value={editingPlan.title}
                              onChange={e => setEditingPlan({ ...editingPlan, title: e.target.value })}
                              className="w-full text-xs p-2 rounded-lg bg-black/50 border border-white/15 text-white focus:outline-none focus:border-emerald-500"
                            />
                          </div>

                          <div className="space-y-1">
                            <label className="text-[11px] font-semibold text-white/70">Trigger Label</label>
                            <input
                              type="text"
                              value={editingPlan.triggerLabel}
                              onChange={e => setEditingPlan({ ...editingPlan, triggerLabel: e.target.value })}
                              className="w-full text-xs p-2 rounded-lg bg-black/50 border border-white/15 text-white focus:outline-none focus:border-emerald-500"
                            />
                          </div>

                          <div className="space-y-1">
                            <label className="text-[11px] font-semibold text-white/70">Tactical Action Summary</label>
                            <input
                              type="text"
                              value={editingPlan.tacticalAction}
                              onChange={e => setEditingPlan({ ...editingPlan, tacticalAction: e.target.value })}
                              className="w-full text-xs p-2 rounded-lg bg-black/50 border border-white/15 text-white focus:outline-none focus:border-emerald-500"
                            />
                          </div>
                        </div>

                        {/* 2. Trigger Conditions */}
                        <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3 space-y-3">
                          <span className="text-[10px] font-extrabold text-white/40 uppercase tracking-wider block">
                            2. Trigger Parameters (When Does This Activate?)
                          </span>

                          <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1">
                              <label className="text-[11px] font-semibold text-white/70">Category</label>
                              <GlassSelect
                                value={editingPlan.category}
                                onChange={val => setEditingPlan({ ...editingPlan, category: val as TriggerCategory })}
                                options={CATEGORY_OPTIONS}
                              />
                            </div>

                            <div className="space-y-1">
                              <label className="text-[11px] font-semibold text-white/70">Minute Trigger</label>
                              <GlassSelect
                                value={editingPlan.minuteThreshold || 0}
                                onChange={val => setEditingPlan({ ...editingPlan, minuteThreshold: Number(val) })}
                                options={MINUTE_OPTIONS}
                              />
                            </div>
                          </div>
                        </div>

                        {/* 3. Planned Substitution Pair */}
                        <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3 space-y-3">
                          <span className="text-[10px] font-extrabold text-white/40 uppercase tracking-wider block">
                            3. Planned Substitution Pair
                          </span>

                          {/* Outgoing Player */}
                          <div className="space-y-1">
                            <label className="text-[11px] font-bold text-red-400">Player Coming OFF (Starting XI)</label>
                            <GlassSelect
                              value={editingPlan.outPlayerId || ''}
                              onChange={val => setEditingPlan({ ...editingPlan, outPlayerId: val || null })}
                              options={[
                                { value: '', label: 'Dynamic Rule (Most Fatigued / Booked)' },
                                ...startingXI.map(x => ({
                                  value: x.player.id,
                                  label: `${x.player.position} • ${getPlayerDisplayName(x.player)} (${x.overall} OVR)`,
                                })),
                              ]}
                              triggerClassName="focus:border-red-400 hover:border-red-400/50"
                            />
                          </div>

                          {/* Incoming Player */}
                          <div className="space-y-1">
                            <label className="text-[11px] font-bold text-emerald-400">Player Coming ON (Bench)</label>
                            <GlassSelect
                              value={editingPlan.inPlayerId || ''}
                              onChange={val => setEditingPlan({ ...editingPlan, inPlayerId: val || null })}
                              options={[
                                { value: '', label: 'Dynamic Rule (Best Position Match / Fresh Legs)' },
                                ...benchPlayers.map(b => ({
                                  value: b.player.id,
                                  label: `${b.player.position} • ${getPlayerDisplayName(b.player)} (${b.overall} OVR • ${b.condition}% Fit)`,
                                })),
                              ]}
                              triggerClassName="focus:border-emerald-400 hover:border-emerald-400/50"
                            />
                          </div>
                        </div>

                        {/* 4. Tactical Roles & Mentality Shift */}
                        <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3 space-y-3">
                          <span className="text-[10px] font-extrabold text-white/40 uppercase tracking-wider block">
                            4. Tactical Role & System Adjustments
                          </span>

                          <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1">
                              <label className="text-[11px] font-semibold text-green-300">IP Role</label>
                              <GlassSelect
                                value={editingPlan.ipRoleId || 'central_midfielder'}
                                onChange={val => setEditingPlan({ ...editingPlan, ipRoleId: val })}
                                options={allRoleOptions}
                              />
                            </div>

                            <div className="space-y-1">
                              <label className="text-[11px] font-semibold text-white/70">Duty</label>
                              <GlassSelect
                                value={editingPlan.ipDuty || 'support'}
                                onChange={val => setEditingPlan({ ...editingPlan, ipDuty: val as Duty, oopDuty: val as Duty })}
                                options={DUTY_OPTIONS}
                              />
                            </div>
                          </div>

                          <div className="grid grid-cols-2 gap-3 pt-1">
                            <div className="space-y-1">
                              <label className="text-[11px] font-semibold text-white/70">Mentality Shift</label>
                              <GlassSelect
                                value={editingPlan.mentalityShift || 'keep_current'}
                                onChange={val => setEditingPlan({ ...editingPlan, mentalityShift: val as any })}
                                options={MENTALITY_OPTIONS}
                              />
                            </div>

                            <div className="space-y-1">
                              <label className="text-[11px] font-semibold text-white/70">Tempo & Clock</label>
                              <GlassSelect
                                value={
                                  editingPlan.tempoInstruction === 'slow'
                                    ? 'lower'
                                    : editingPlan.tempoInstruction === 'fast'
                                    ? 'higher'
                                    : (editingPlan.tempoInstruction || 'keep_current')
                                }
                                onChange={val => setEditingPlan({ ...editingPlan, tempoInstruction: val as any })}
                                options={TEMPO_OPTIONS}
                              />
                            </div>
                          </div>
                        </div>

                        {/* Save & Delete Actions */}
                        <div className="flex items-center justify-between pt-2">
                          {!isCreatingNewPlan && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleDeleteContingencyPlan(editingPlan.id)}
                              className="text-red-400 hover:text-red-300 hover:bg-red-500/10 text-xs gap-1.5"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Delete Plan
                            </Button>
                          )}

                          <div className="flex items-center gap-2 ml-auto">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => setEditingPlan(null)}
                              className="border-white/15 text-white/70 text-xs"
                            >
                              Cancel
                            </Button>

                            <Button
                              size="sm"
                              onClick={() => handleSaveContingencyPlan(editingPlan)}
                              className="bg-emerald-500 hover:bg-emerald-400 text-black font-extrabold text-xs px-4 gap-1.5 shadow-md shadow-emerald-500/20"
                            >
                              <Check className="h-4 w-4 stroke-[3]" />
                              {isCreatingNewPlan ? 'Create Protocol' : 'Save Changes'}
                            </Button>
                          </div>
                        </div>
                      </div>
                    </ScrollArea>
                  </motion.div>
                )}
              </div>
            ) : activeTab === 'hierarchy' ? (
              /* ── TAB 3: BENCH HIERARCHY ── */
              <ScrollArea className="flex-1 bg-black/20">
                <div className="max-w-4xl mx-auto p-6 space-y-4">
                  <div className="flex items-center justify-between pb-2 border-b border-white/10">
                    <div>
                      <h3 className="text-base font-bold text-white flex items-center gap-2">
                        <Layers className="h-5 w-5 text-emerald-400" /> Bench Hierarchy & Impact Priority
                      </h3>
                      <p className="text-xs text-white/50 mt-1">
                        Organize substitute priority for in-match rotations. Priority subs are evaluated first by the assistant coach.
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2">
                    {benchPlayers.map((item, idx) => {
                      const isPriority = subOrder.includes(item.player.id);
                      const priorityIndex = subOrder.indexOf(item.player.id);
                      const group = getPositionGroup(item.player.position);
                      const groupColor = POSITION_COLORS[group];

                      return (
                        <div
                          key={item.player.id}
                          className="flex items-center justify-between p-3 rounded-xl bg-white/[0.02] border border-white/10 hover:border-white/20 transition-all"
                        >
                          <div className="flex items-center gap-3">
                            <span className="w-6 font-mono text-xs font-bold text-white/40 text-center">
                              #{idx + 1}
                            </span>

                            <div
                              className="w-8 h-8 rounded-lg flex items-center justify-center text-[10px] font-extrabold shrink-0"
                              style={{
                                backgroundColor: `${groupColor.bg}30`,
                                color: groupColor.border,
                                border: `1px solid ${groupColor.border}50`,
                              }}
                            >
                              {item.player.position}
                            </div>

                            <div>
                              <p className="text-xs font-bold text-white">{getPlayerDisplayName(item.player)}</p>
                              <div className="flex items-center gap-2 text-[10px] text-white/40">
                                <span>{item.overall} OVR</span>
                                <span>•</span>
                                <span>{item.condition}% Fit</span>
                                <span>•</span>
                                <span>{getPlayerAge(item.player.dateOfBirth)} years</span>
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            {isPriority ? (
                              <Badge className="bg-emerald-500/20 text-emerald-300 border-emerald-500/40 text-[10px] font-mono">
                                Priority #{priorityIndex + 1}
                              </Badge>
                            ) : (
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => {
                                  if (subOrder.length < 5) {
                                    onSubOrderChange([...subOrder, item.player.id]);
                                  }
                                }}
                                className="text-xs text-white/40 hover:text-white"
                              >
                                Set as Priority
                              </Button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </ScrollArea>
            ) : (
              /* ── TAB 1: SQUAD SUBSTITUTIONS PLANNER (3 SPACIOUS COLUMNS) ── */
              <div className="flex-1 min-h-0 flex flex-row divide-x divide-white/10">
                {/* ─────────────────────────────────────────────────────
                    COLUMN 1: STARTING XI (ON PITCH) — 32%
                   ───────────────────────────────────────────────────── */}
                <div className="w-[32%] min-w-[370px] flex flex-col bg-black/20">
                  <div className="p-3.5 border-b border-white/10 bg-white/[0.02] flex items-center justify-between shrink-0">
                    <div className="flex items-center gap-2">
                      <Users className="h-4 w-4 text-emerald-400" />
                      <h4 className="text-xs font-bold text-white uppercase tracking-wider whitespace-nowrap">
                        Starting Lineup ({startingXI.length}/11)
                      </h4>
                    </div>
                    <span className="text-[10px] text-white/40 whitespace-nowrap">Select player to replace</span>
                  </div>

                  <ScrollArea className="flex-1">
                    <div className="p-3 space-y-1.5">
                      {startingXI.map(({ assignment, player, overall, condition, morale }) => {
                        const isSelected = selectedOutPlayerId === player.id;
                        const isStagedOff = stagedSubs.some(s => s.fromPlayerId === player.id);
                        const group = getPositionGroup(player.position);
                        const groupColor = POSITION_COLORS[group];

                        return (
                          <motion.button
                            key={player.id}
                            onClick={() => {
                              setSelectedOutPlayerId(isSelected ? null : player.id);
                            }}
                            whileHover={{ scale: 1.01 }}
                            whileTap={{ scale: 0.99 }}
                            className={cn(
                              'w-full flex items-center justify-between p-3 rounded-xl border transition-all text-left relative',
                              isSelected
                                ? 'bg-emerald-500/15 border-emerald-500/60 ring-2 ring-emerald-500/30 shadow-[0_0_15px_rgba(16,185,129,0.2)]'
                                : isStagedOff
                                ? 'bg-amber-500/5 border-amber-500/30'
                                : 'bg-white/[0.02] border-white/8 hover:bg-white/[0.05] hover:border-white/20'
                            )}
                            style={{ borderLeft: `3px solid ${groupColor.border}` }}
                          >
                            {/* Left: Position and Name */}
                            <div className="flex items-center gap-3 min-w-0">
                              <div
                                className="w-8 h-8 rounded-lg flex items-center justify-center text-[10px] font-extrabold shrink-0"
                                style={{
                                  backgroundColor: `${groupColor.bg}30`,
                                  color: groupColor.border,
                                  border: `1px solid ${groupColor.border}50`,
                                }}
                              >
                                {player.position}
                              </div>

                              <div className="min-w-0">
                                <p className="text-xs font-bold text-white truncate max-w-[170px]">
                                  {getPlayerDisplayName(player)}
                                </p>
                                <p className="text-[10px] text-white/40 truncate max-w-[170px]">
                                  {getRoleDef(assignment.roleId)?.name || 'Role'} • {assignment.duty}
                                </p>
                              </div>
                            </div>

                            {/* Right: Real Overall & Real Condition */}
                            <div className="flex items-center gap-3 shrink-0">
                              <div className="text-right">
                                <span className="text-xs font-mono font-bold text-white block">
                                  {overall} <span className="text-[9px] text-white/40">OVR</span>
                                </span>
                                <span className="text-[10px] font-mono text-emerald-400 block">
                                  {condition}% Fit
                                </span>
                              </div>

                              {isStagedOff && (
                                <Badge className="text-[9px] bg-amber-500/20 text-amber-300 border-amber-500/40 px-1.5 py-0.5 whitespace-nowrap">
                                  PLANNED SUB
                                </Badge>
                              )}

                              {isSelected && (
                                <div className="w-5 h-5 rounded-full bg-emerald-500 flex items-center justify-center text-black shrink-0">
                                  <Check className="h-3 w-3 stroke-[3]" />
                                </div>
                              )}
                            </div>
                          </motion.button>
                        );
                      })}
                    </div>
                  </ScrollArea>
                </div>

                {/* ─────────────────────────────────────────────────────
                    COLUMN 2: AVAILABLE SUBSTITUTES (BENCH) — 34%
                   ───────────────────────────────────────────────────── */}
                <div className="w-[34%] min-w-[390px] flex flex-col bg-black/10">
                  <div className="p-3.5 border-b border-white/10 bg-white/[0.02] space-y-2.5 shrink-0">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Shield className="h-4 w-4 text-emerald-400" />
                        <h4 className="text-xs font-bold text-white uppercase tracking-wider whitespace-nowrap">
                          Available Bench ({evaluatedBench.length})
                        </h4>
                      </div>
                      {targetPosition && (
                        <Badge variant="outline" className="text-[10px] font-mono border-emerald-500/40 text-emerald-400 whitespace-nowrap">
                          Slot Target: {targetPosition}
                        </Badge>
                      )}
                    </div>

                    {/* Search & Sort */}
                    <div className="flex items-center gap-2">
                      <div className="relative flex-1">
                        <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-white/30" />
                        <input
                          type="text"
                          value={searchQuery}
                          onChange={e => setSearchQuery(e.target.value)}
                          placeholder="Search bench players..."
                          className="w-full pl-8 pr-2 py-1 text-xs rounded-lg bg-black/50 border border-white/10 text-white placeholder-white/30 focus:outline-none focus:border-emerald-500/50"
                        />
                      </div>

                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="outline" size="sm" className="h-7 text-[10px] px-2.5 border-white/10 text-white/70 whitespace-nowrap">
                            Sort: {sortBy.toUpperCase()}
                            <ChevronDown className="h-3 w-3 ml-1" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent className="bg-black/90 border-white/15 text-white text-xs">
                          <DropdownMenuItem onClick={() => setSortBy('fit')}>Position Fit</DropdownMenuItem>
                          <DropdownMenuItem onClick={() => setSortBy('ovr')}>Highest Overall</DropdownMenuItem>
                          <DropdownMenuItem onClick={() => setSortBy('condition')}>Fitness Condition</DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>

                    {/* Position Pills */}
                    <div className="flex items-center gap-1.5 overflow-x-auto">
                      {(['ALL', 'DEF', 'MID', 'ATT', 'GK'] as const).map(group => (
                        <button
                          key={group}
                          onClick={() => setPositionFilter(group)}
                          className={cn(
                            'text-[10px] font-bold px-2.5 py-0.5 rounded-md transition-all whitespace-nowrap shrink-0',
                            positionFilter === group
                              ? 'bg-emerald-500 text-black shadow-sm font-extrabold'
                              : 'bg-white/[0.03] text-white/50 hover:bg-white/10 hover:text-white'
                          )}
                        >
                          {group}
                        </button>
                      ))}
                    </div>
                  </div>

                  <ScrollArea className="flex-1">
                    <div className="p-3 space-y-1.5">
                      {evaluatedBench.map(({ player, condition, overall, assessment, isStagedIn }) => {
                        const isSelected = selectedInPlayerId === player.id;
                        const group = getPositionGroup(player.position);
                        const groupColor = POSITION_COLORS[group];

                        return (
                          <motion.button
                            key={player.id}
                            onClick={() => {
                              setSelectedInPlayerId(isSelected ? null : player.id);
                            }}
                            whileHover={{ scale: 1.01 }}
                            whileTap={{ scale: 0.99 }}
                            className={cn(
                              'w-full flex items-center justify-between p-3 rounded-xl border transition-all text-left relative',
                              isSelected
                                ? 'bg-emerald-500/15 border-emerald-500/60 ring-2 ring-emerald-500/30 shadow-[0_0_15px_rgba(16,185,129,0.2)]'
                                : isStagedIn
                                ? 'bg-emerald-500/5 border-emerald-500/20'
                                : 'bg-white/[0.02] border-white/8 hover:bg-white/[0.05] hover:border-white/20'
                            )}
                            style={{ borderLeft: `3px solid ${groupColor.border}` }}
                          >
                            {/* Left: Position & Details */}
                            <div className="flex items-center gap-3 min-w-0">
                              <div
                                className="w-8 h-8 rounded-lg flex items-center justify-center text-[10px] font-extrabold shrink-0"
                                style={{
                                  backgroundColor: `${groupColor.bg}30`,
                                  color: groupColor.border,
                                  border: `1px solid ${groupColor.border}50`,
                                }}
                              >
                                {player.position}
                              </div>

                              <div className="min-w-0">
                                <p className="text-xs font-bold text-white truncate max-w-[160px]">
                                  {getPlayerDisplayName(player)}
                                </p>
                                <div className="flex items-center gap-1.5 text-[10px] text-white/40 whitespace-nowrap">
                                  <span>{getPlayerAge(player.dateOfBirth)}y</span>
                                  <span>•</span>
                                  <span className="uppercase">{player.preferredFoot || 'R'} foot</span>
                                  {assessment && (
                                    <>
                                      <span>•</span>
                                      <span
                                        className="font-bold px-1.5 py-0.2 rounded"
                                        style={{
                                          color: assessment.color,
                                          backgroundColor: assessment.bgColor,
                                          border: `1px solid ${assessment.borderColor}`,
                                        }}
                                      >
                                        {assessment.label}
                                      </span>
                                    </>
                                  )}
                                </div>
                              </div>
                            </div>

                            {/* Right: Overall & Readiness */}
                            <div className="flex items-center gap-3 shrink-0">
                              <div className="text-right">
                                <span className="text-xs font-mono font-bold text-white block">
                                  {overall} <span className="text-[9px] text-white/40">OVR</span>
                                </span>
                                <span className="text-[10px] font-mono text-emerald-400 block">
                                  {condition}% Fit
                                </span>
                              </div>

                              {isSelected && (
                                <div className="w-5 h-5 rounded-full bg-emerald-500 flex items-center justify-center text-black shrink-0">
                                  <Check className="h-3 w-3 stroke-[3]" />
                                </div>
                              )}
                            </div>
                          </motion.button>
                        );
                      })}

                      {evaluatedBench.length === 0 && (
                        <div className="text-center py-10 text-white/30 text-xs">
                          No bench players match current search/filters
                        </div>
                      )}
                    </div>
                  </ScrollArea>
                </div>

                {/* ─────────────────────────────────────────────────────
                    COLUMN 3: CONFIGURATION & HEAD-TO-HEAD — 34%
                   ───────────────────────────────────────────────────── */}
                <div className="w-[34%] min-w-[410px] flex flex-col bg-black/30">
                  <div className="p-3.5 border-b border-white/10 bg-white/[0.02] flex items-center justify-between shrink-0">
                    <h4 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2 whitespace-nowrap">
                      <Target className="h-4 w-4 text-emerald-400" /> Tactical Substitution Config
                    </h4>
                    {selectedOutItem && selectedInItem && (
                      <Badge className="bg-emerald-500/20 text-emerald-300 border-emerald-500/30 text-[10px] whitespace-nowrap">
                        Pair Selected
                      </Badge>
                    )}
                  </div>

                  <ScrollArea className="flex-1">
                    <div className="p-4 space-y-4">
                      {selectedOutItem && selectedInItem ? (
                        <>
                          {/* OUT vs IN Comparison Header */}
                          <div className="grid grid-cols-2 gap-3 p-3.5 rounded-xl bg-white/[0.02] border border-white/10">
                            {/* OUT */}
                            <div className="space-y-1 min-w-0 pr-2 border-r border-white/10">
                              <span className="text-[10px] font-extrabold uppercase tracking-wider text-red-400 block">
                                Going Off (OUT)
                              </span>
                              <p className="text-sm font-bold text-white truncate">
                                {getPlayerDisplayName(selectedOutItem.player)}
                              </p>
                              <p className="text-[11px] text-white/50 truncate">
                                {selectedOutItem.player.position} • {selectedOutItem.overall} OVR • {selectedOutItem.condition}% Fit
                              </p>
                            </div>

                            {/* IN */}
                            <div className="space-y-1 min-w-0 pl-1">
                              <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-400 block">
                                Coming On (IN)
                              </span>
                              <p className="text-sm font-bold text-white truncate">
                                {getPlayerDisplayName(selectedInItem.player)}
                              </p>
                              <p className="text-[11px] text-white/50 truncate">
                                {selectedInItem.player.position} • {selectedInItem.overall} OVR • {selectedInItem.condition}% Fit
                              </p>
                            </div>
                          </div>

                          {/* Compatibility Evaluation */}
                          {currentCompatibility && (
                            <div
                              className="p-3 rounded-xl border space-y-1"
                              style={{
                                backgroundColor: currentCompatibility.bgColor,
                                borderColor: currentCompatibility.borderColor,
                              }}
                            >
                              <div className="flex items-center justify-between">
                                <span
                                  className="text-xs font-bold uppercase tracking-wider"
                                  style={{ color: currentCompatibility.color }}
                                >
                                  {currentCompatibility.label} ({currentCompatibility.score}% Match)
                                </span>
                              </div>
                              <p className="text-xs text-white/80 leading-relaxed">
                                {currentCompatibility.explanation}
                              </p>
                            </div>
                          )}

                          {/* Attribute Comparison */}
                          <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3 space-y-2.5">
                            <span className="text-[10px] font-extrabold text-white/40 uppercase tracking-wider block">
                              Real Attribute Delta
                            </span>

                            <div className="space-y-2">
                              {[
                                {
                                  label: 'Overall Quality',
                                  outVal: selectedOutItem.overall,
                                  inVal: selectedInItem.overall,
                                },
                                {
                                  label: 'Physical Condition',
                                  outVal: selectedOutItem.condition,
                                  inVal: selectedInItem.condition,
                                },
                                {
                                  label: 'Pace',
                                  outVal: selectedOutItem.player.attributes?.pace || 70,
                                  inVal: selectedInItem.player.attributes?.pace || 70,
                                },
                                {
                                  label: 'Short Passing',
                                  outVal: selectedOutItem.player.attributes?.shortPassing || 70,
                                  inVal: selectedInItem.player.attributes?.shortPassing || 70,
                                },
                                {
                                  label: 'Defensive Awareness',
                                  outVal: selectedOutItem.player.attributes?.defAwareness || 70,
                                  inVal: selectedInItem.player.attributes?.defAwareness || 70,
                                },
                                {
                                  label: 'Stamina',
                                  outVal: selectedOutItem.player.attributes?.stamina || 70,
                                  inVal: selectedInItem.player.attributes?.stamina || 70,
                                },
                              ].map(({ label, outVal, inVal }) => {
                                const diff = inVal - outVal;
                                return (
                                  <div key={label} className="text-xs">
                                    <div className="flex items-center justify-between text-[11px] mb-1">
                                      <span className="text-white/60 whitespace-nowrap">{label}</span>
                                      <div className="flex items-center gap-2 font-mono whitespace-nowrap">
                                        <span className="text-white/40">{outVal}</span>
                                        <span className="text-white/20">➔</span>
                                        <span
                                          className={cn(
                                            'font-bold',
                                            diff > 0 ? 'text-emerald-400' : diff < 0 ? 'text-red-400' : 'text-white'
                                          )}
                                        >
                                          {inVal} ({diff >= 0 ? `+${diff}` : diff})
                                        </span>
                                      </div>
                                    </div>

                                    {/* Dual comparison bar */}
                                    <div className="grid grid-cols-2 gap-1 h-1.5 bg-black/40 rounded-full overflow-hidden">
                                      <div className="flex justify-end">
                                        <div
                                          className="h-full bg-red-400/70 rounded-l-full"
                                          style={{ width: `${Math.min(100, (outVal / 99) * 100)}%` }}
                                        />
                                      </div>
                                      <div>
                                        <div
                                          className="h-full bg-emerald-400/90 rounded-r-full"
                                          style={{ width: `${Math.min(100, (inVal / 99) * 100)}%` }}
                                        />
                                      </div>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>

                          {/* Tactical Role Assignments */}
                          <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3 space-y-3">
                            <span className="text-[10px] font-extrabold text-white/40 uppercase tracking-wider block">
                              Configure Tactical Roles (When Subbed In)
                            </span>

                            {/* In Possession */}
                            <div className="space-y-1.5">
                              <label className="text-[11px] font-bold text-green-300 flex items-center gap-1.5">
                                <Zap className="h-3 w-3" /> In Possession (IP) Role
                              </label>
                              <select
                                value={configuredIpRole}
                                onChange={e => setConfiguredIpRole(e.target.value)}
                                className="w-full text-xs p-2 rounded-lg bg-black/50 border border-white/15 text-white focus:outline-none focus:border-emerald-500"
                              >
                                {(POSITION_ROLES[targetPosition] || ['central_midfielder']).map(roleId => (
                                  <option key={roleId} value={roleId}>
                                    {getRoleDef(roleId)?.name || roleId}
                                  </option>
                                ))}
                              </select>

                              {/* Duty Toggle */}
                              <div className="grid grid-cols-3 gap-1 pt-1">
                                {(['defend', 'support', 'attack'] as Duty[]).map(duty => (
                                  <button
                                    key={duty}
                                    type="button"
                                    onClick={() => setConfiguredIpDuty(duty)}
                                    className={cn(
                                      'text-[10px] font-bold py-1 rounded-md uppercase transition-all whitespace-nowrap',
                                      configuredIpDuty === duty
                                        ? 'bg-green-500/20 text-green-300 border border-green-500/50'
                                        : 'bg-white/[0.02] text-white/40 hover:bg-white/5'
                                    )}
                                  >
                                    {duty}
                                  </button>
                                ))}
                              </div>
                            </div>

                            {/* Out of Possession */}
                            <div className="space-y-1.5 pt-2 border-t border-white/5">
                              <label className="text-[11px] font-bold text-blue-300 flex items-center gap-1.5">
                                <Shield className="h-3 w-3" /> Out of Possession (OOP) Role
                              </label>
                              <select
                                value={configuredOopRole}
                                onChange={e => setConfiguredOopRole(e.target.value)}
                                className="w-full text-xs p-2 rounded-lg bg-black/50 border border-white/15 text-white focus:outline-none focus:border-blue-500"
                              >
                                {(POSITION_ROLES[targetPosition] || ['central_midfielder']).map(roleId => (
                                  <option key={roleId} value={roleId}>
                                    {getRoleDef(roleId)?.name || roleId}
                                  </option>
                                ))}
                              </select>

                              {/* Duty Toggle */}
                              <div className="grid grid-cols-3 gap-1 pt-1">
                                {(['defend', 'support', 'attack'] as Duty[]).map(duty => (
                                  <button
                                    key={duty}
                                    type="button"
                                    onClick={() => setConfiguredOopDuty(duty)}
                                    className={cn(
                                      'text-[10px] font-bold py-1 rounded-md uppercase transition-all whitespace-nowrap',
                                      configuredOopDuty === duty
                                        ? 'bg-blue-500/20 text-blue-300 border border-blue-500/50'
                                        : 'bg-white/[0.02] text-white/40 hover:bg-white/5'
                                    )}
                                  >
                                    {duty}
                                  </button>
                                ))}
                              </div>
                            </div>

                            {/* Target Minute Slider */}
                            <div className="space-y-1.5 pt-2 border-t border-white/5">
                              <div className="flex items-center justify-between text-[11px]">
                                <span className="font-bold text-white/70">Planned Minute Trigger</span>
                                <span className="font-mono font-bold text-amber-400">{targetMinute}' Min</span>
                              </div>
                              <input
                                type="range"
                                min={45}
                                max={85}
                                step={5}
                                value={targetMinute}
                                onChange={e => setTargetMinute(parseInt(e.target.value, 10))}
                                className="w-full accent-emerald-500 cursor-pointer"
                              />
                            </div>
                          </div>

                          {/* Action Buttons: Apply Now vs Stage in Match Plan */}
                          <div className="grid grid-cols-2 gap-2 pt-1">
                            <Button
                              onClick={handleApplyDirectlyToXI}
                              variant="outline"
                              className="w-full border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/20 text-xs font-bold py-2 whitespace-nowrap"
                            >
                              Apply to Lineup Now
                            </Button>

                            <Button
                              onClick={handleStageSubstitution}
                              className="w-full bg-emerald-500 hover:bg-emerald-400 text-black font-extrabold text-xs py-2 shadow-md shadow-emerald-500/20 gap-1.5 whitespace-nowrap"
                            >
                              <Plus className="h-4 w-4 stroke-[3]" /> Stage in Match Plan
                            </Button>
                          </div>
                        </>
                      ) : (
                        <div className="text-center py-20 px-4 space-y-3">
                          <div className="w-12 h-12 rounded-2xl bg-white/[0.03] border border-white/10 flex items-center justify-center mx-auto text-white/30">
                            <ArrowLeftRight className="h-6 w-6" />
                          </div>
                          <div>
                            <p className="text-sm font-bold text-white/80">Select Substitution Pair</p>
                            <p className="text-xs text-white/40 mt-1 max-w-xs mx-auto">
                              {!selectedOutPlayerId
                                ? 'Step 1: Choose a player from the starting lineup (left).'
                                : 'Step 2: Choose their tactical replacement from the bench (middle).'}
                            </p>
                          </div>
                        </div>
                      )}
                    </div>
                  </ScrollArea>
                </div>
              </div>
            )}
          </div>

          {/* ═════════════════════════════════════════════════════════
              BOTTOM FOOTER: STAGED MATCH PLANS & CONFIRMATION
             ═════════════════════════════════════════════════════════ */}
          <div className="border-t border-white/10 bg-black/70 p-4 shrink-0">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              {/* Left: Staged Substitutions Queue */}
              <div className="flex-1 flex items-center gap-2.5 overflow-x-auto pr-2">
                {stagedSubs.length === 0 ? (
                  <div className="text-xs text-white/40 flex items-center gap-2 whitespace-nowrap">
                    <Info className="h-4 w-4 text-white/30 shrink-0" />
                    <span>No planned substitutions staged. Configure routine rotations or contingency plans above.</span>
                  </div>
                ) : (
                  stagedSubs.map((sub, idx) => {
                    const fromP = players.find(p => p.id === sub.fromPlayerId);
                    const toP = players.find(p => p.id === sub.toPlayerId);
                    return (
                      <motion.div
                        key={idx}
                        initial={{ scale: 0.9, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/[0.04] border border-white/15 shrink-0 whitespace-nowrap"
                      >
                        <span className="text-[10px] font-mono text-amber-400 font-bold">{sub.minute}'</span>
                        <span className="text-xs font-semibold text-red-300 truncate max-w-[100px]">
                          {fromP ? getPlayerDisplayName(fromP) : 'Player'}
                        </span>
                        <ArrowLeftRight className="h-3 w-3 text-white/30" />
                        <span className="text-xs font-semibold text-emerald-300 truncate max-w-[100px]">
                          {toP ? getPlayerDisplayName(toP) : 'Player'}
                        </span>
                        <button
                          onClick={() => handleRemoveStagedSub(sub.fromPlayerId)}
                          className="p-1 rounded text-white/30 hover:text-red-400 transition-colors ml-1"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </motion.div>
                    );
                  })
                )}
              </div>

              {/* Right: Confirmation Actions */}
              <div className="flex items-center gap-2 shrink-0">
                {stagedSubs.length > 0 && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setStagedSubs([])}
                    className="text-white/40 hover:text-white text-xs h-9"
                  >
                    Clear All
                  </Button>
                )}

                <Button
                  size="sm"
                  onClick={handleConfirmMatchPlan}
                  className="bg-emerald-500 hover:bg-emerald-400 text-black font-extrabold text-xs h-9 px-4 gap-2 shadow-lg shadow-emerald-500/20 whitespace-nowrap"
                >
                  <Check className="h-4 w-4 stroke-[3]" />
                  Save Match Plans ({stagedSubs.length})
                </Button>
              </div>
            </div>
          </div>

          {/* Toast Notification */}
          <AnimatePresence>
            {toastMessage && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                className="absolute top-6 right-6 z-50 px-4 py-2.5 rounded-xl bg-black/90 border border-emerald-500/50 shadow-2xl flex items-center gap-2.5 backdrop-blur-xl"
              >
                <Check className="h-4 w-4 text-emerald-400" />
                <span className="text-xs font-bold text-white">{toastMessage}</span>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
