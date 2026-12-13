'use client';

import * as React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Save,
  RotateCcw,
  ChevronDown,
  Plus,
  Trash2,
  Shield,
  Zap,
  ArrowLeftRight,
  Shuffle,
  UserPlus,
  Settings2,
  Users,
  Brain,
  Target,
  Flag,
  Layers,
  ChevronRight,
  ChevronLeft,
  Sliders,
  Check,
  Download,
  Upload,
  Eye,
  X,
  Star,
  Activity,
  Search,
} from 'lucide-react';

import { useGameStore, type Player } from '@/store';
import { AiTacticalAdvisor } from '@/components/tactics/AiTacticalAdvisor';
import { api } from '@/lib/api';
import { useCareerSession } from '@/lib/useCareer';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { ScrollArea } from '@/components/ui/ScrollArea';
import { Separator } from '@/components/ui/Separator';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuLabel,
} from '@/components/ui/DropdownMenu';

import {
  FORMATIONS,
  getFormation,
  defaultTacticsState,
  defaultAssignmentsForFormation,
  analyzeTactics,
  MENTALITY_LABELS,
  type TacticsState,
  type TacticalPhase,
  type FormationDefinition,
  type FormationSlot,
  type PlayerAssignment,
  type Duty,
  type Mentality,
  type TacticalPreset,
  type VisualizationMode,
  canPlayPosition,
  getBestPositionFit,
  calculateRoleSuitability,
  getAllRoleSuitabilities,
  getBestRole,
  scoreAllAssignments,
  findOptimalAssignment,
  computeOverall,
  getPositionGroup,
  getRoleDef,
  POSITION_ROLES,
  getConflictsForInstruction,
} from '@/lib/tactics';

import TacticalPitch from '@/components/tactics/TacticalPitch';
import PlayerConfigPanel from '@/components/tactics/PlayerConfigPanel';
import SquadPanel from '@/components/tactics/SquadPanel';
import TacticalAnalysisPanel from '@/components/tactics/TacticalAnalysisPanel';
import TacticalAnalysisModal from '@/components/tactics/TacticalAnalysisModal';
import PlayerRoleInstructionModal from '@/components/tactics/PlayerRoleInstructionModal';
import TeamInstructionsModal from '@/components/tactics/TeamInstructionsModal';
import { PlayerProfileModal } from '@/components/player/PlayerProfileModal';
import SubstitutionsModal from '@/components/tactics/SubstitutionsModal';

type SidePanelView = 'squad' | 'player' | 'team_instructions' | 'analysis' | 'setpieces' | 'presets';
type ActivePhase = 'ip' | 'oop' | 'transition';

interface AutoAssignResult {
  startingXI: Record<string, string>;
  substitutes: string[]; // playerIds for the 5 best subs
  assignedPlayerIds: string[]; // the 11 players assigned to starting XI
}

/**
 * Auto-assign the best starting XI and recommend 5 substitutes
 * Uses Hungarian algorithm for globally optimal assignment
 */
function autoAssignXI(
  players: any[],
  formation: FormationDefinition,
  preferredXI?: string[] // Optional: preferred player IDs to keep in XI - MUST use these exact 11
): AutoAssignResult {
  let availablePlayers = players;
  let assignedPlayerIds: string[] = [];

  if (preferredXI && preferredXI.length > 0) {
    // CRITICAL: When preferredXI is provided, we MUST use ONLY those 11 players
    // This ensures single-squad concept: same 11 players for both IP and OOP
    availablePlayers = players.filter(p => preferredXI.includes(p.id));
    assignedPlayerIds = [...preferredXI];
  }

  // Use Hungarian algorithm for optimal assignment (will only use availablePlayers)
  const optimalAssignment = findOptimalAssignment(availablePlayers, formation.slots);

  const startingXI: Record<string, string> = {};
  const assignedPlayers = new Set<string>();

  // Convert Map to Record
  optimalAssignment.forEach((playerId, slotId) => {
    startingXI[slotId] = playerId;
    assignedPlayers.add(playerId);
  });

  // If preferredXI was provided but Hungarian didn't assign all, fill remaining slots
  if (preferredXI && preferredXI.length > 0) {
    const unassignedPreferred = preferredXI.filter(pid => !assignedPlayers.has(pid));
    const emptySlots = formation.slots.filter(s => !startingXI[s.id]);
    unassignedPreferred.forEach((pid, idx) => {
      if (emptySlots[idx]) {
        startingXI[emptySlots[idx].id] = pid;
        assignedPlayers.add(pid);
      }
    });
    assignedPlayerIds = Array.from(assignedPlayers);
  } else {
    assignedPlayerIds = Array.from(assignedPlayers);
  }

  // Select top 5 substitutes from remaining players (highest overall who can play at least one position)
  const remainingPlayers = players.filter(p => !assignedPlayers.has(p.id));
  const substitutes = remainingPlayers
    .filter(p => {
      // Must be able to play at least one position in the formation
      return formation.slots.some(slot => canPlayPosition(p, slot.position).canPlay);
    })
    .sort((a, b) => computeOverall(b) - computeOverall(a))
    .slice(0, 5)
    .map(p => p.id);

  return { startingXI, substitutes, assignedPlayerIds };
}

export default function TacticsPage() {
  const { players, club, _hasHydrated, isLoadingDatabase } = useGameStore();
  const [mounted, setMounted] = React.useState(false);

  // Core Tactical State
  const [tactics, setTactics] = React.useState<TacticsState>(() => defaultTacticsState());
  const [activePhase, setActivePhase] = React.useState<ActivePhase>('ip');
  const [sidePanelView, setSidePanelView] = React.useState<SidePanelView>('squad');
  const [selectedSlotId, setSelectedSlotId] = React.useState<string | null>(null);
  const [visualMode, setVisualMode] = React.useState<VisualizationMode>('formation');
  const [rightPanelOpen, setRightPanelOpen] = React.useState(true);
  const [showPresetsModal, setShowPresetsModal] = React.useState(false);
  const [presetName, setPresetName] = React.useState('');
  const [activeFormationTab, setActiveFormationTab] = React.useState<'ip' | 'oop'>('ip');
  const [formationCategory, setFormationCategory] = React.useState<'all' | '4-back' | '3-back' | '5-back' | 'overload'>('all');
  const [formationSearch, setFormationSearch] = React.useState('');
  const [saveToast, setSaveToast] = React.useState(false);
  const [subOrder, setSubOrder] = React.useState<string[]>([]); // manual sub priority (max 5)
  const [roleInstructionModal, setRoleInstructionModal] = React.useState<{
    slot: FormationSlot;
    assignment: PlayerAssignment | null;
    player: Player | null;
    phase: 'ip' | 'oop';
  } | null>(null);
  const [teamInstructionsModalOpen, setTeamInstructionsModalOpen] = React.useState(false);
  const [tacticalAnalysisModalOpen, setTacticalAnalysisModalOpen] = React.useState(false);
  const [playerProfileModalOpen, setPlayerProfileModalOpen] = React.useState(false);
  const [profilePlayer, setProfilePlayer] = React.useState<Player | null>(null);
  // Assign modal state - shows eligible players for empty slot
  const [assignModal, setAssignModal] = React.useState<{ slotId: string; position: string; eligiblePlayers: Player[] } | null>(null);
  // Substitutions Modal
  const [substitutionsModalOpen, setSubstitutionsModalOpen] = React.useState(false);
  // Swap mode state
  type SwapSelection = { type: 'slot'; id: string } | { type: 'player'; id: string } | null;

  const [swapMode, setSwapMode] = React.useState<'idle' | 'selecting_first' | 'selecting_second'>('idle');
  const [swapSelection, setSwapSelection] = React.useState<SwapSelection>(null);

  // Visualization modes for toolbar dropdown
  const visualizationModes = React.useMemo(() => [
    { id: 'formation', label: 'Formation', icon: Users },
    { id: 'passing_lanes', label: 'Passing Lanes', icon: ArrowLeftRight },
    { id: 'pressing_zones', label: 'Pressing Zones', icon: Target },
    { id: 'coverage', label: 'Coverage', icon: Shield },
    { id: 'movement', label: 'Movement', icon: Zap },
    { id: 'transition', label: 'Transition', icon: RotateCcw },
  ], []);

  // Filtered formations for selection list (declared before any early return)
  const availableFormations = React.useMemo(() => {
    return FORMATIONS.filter(f => activeFormationTab === 'ip' ? true : (!f.id.includes('3-2-5') && !f.id.includes('2-3-5') && !f.id.includes('3-1-6')));
  }, [activeFormationTab]);

  const filteredFormations = React.useMemo(() => {
    return availableFormations.filter(f => {
      if (formationCategory === '4-back' && !f.name.startsWith('4-')) return false;
      if (formationCategory === '3-back' && (!f.name.startsWith('3-') || f.id.includes('3-2-5') || f.id.includes('3-1-6'))) return false;
      if (formationCategory === '5-back' && !f.name.startsWith('5-')) return false;
      if (formationCategory === 'overload' && !f.id.includes('3-2-5') && !f.id.includes('2-3-5') && !f.id.includes('3-1-6')) return false;

      if (formationSearch.trim()) {
        const q = formationSearch.toLowerCase().trim();
        return f.name.toLowerCase().includes(q) || f.id.toLowerCase().includes(q);
      }
      return true;
    });
  }, [availableFormations, formationCategory, formationSearch]);

  // Handle auto-assign from toolbar
  const handleAutoAssign = React.useCallback(() => {
    if (!players.length) return;
    const ipForm = getFormation(tactics.ip.formationId);
    const oopForm = getFormation(tactics.oop.formationId);
    const ipResult = autoAssignXI(players, ipForm);
    const oopResult = autoAssignXI(players, oopForm, ipResult.assignedPlayerIds);

    setTactics(prev => ({
      ...prev,
      ip: {
        ...prev.ip,
        assignments: prev.ip.assignments.map(a => ({
          ...a,
          playerId: ipResult.startingXI[a.slotId] || null,
        })),
      },
      oop: {
        ...prev.oop,
        assignments: prev.oop.assignments.map(a => ({
          ...a,
          playerId: oopResult.startingXI[a.slotId] || null,
        })),
      },
    }));
    setSubOrder(ipResult.substitutes);
  }, [players, tactics.ip.formationId, tactics.oop.formationId]);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  // Auto-assign squad if empty on mount
  React.useEffect(() => {
    if (!players.length) return;
    const ipHasAssignments = tactics.ip.assignments.some(a => a.playerId);
    if (!ipHasAssignments) {
      const ipForm = getFormation(tactics.ip.formationId);
      const oopForm = getFormation(tactics.oop.formationId);
      // Run IP first to get the preferred XI
      const ipResult = autoAssignXI(players, ipForm);
      // Use the same 11 players for OOP
      const oopResult = autoAssignXI(players, oopForm, ipResult.assignedPlayerIds);

      setTactics(prev => ({
        ...prev,
        ip: {
          ...prev.ip,
          assignments: prev.ip.assignments.map(a => ({
            ...a,
            playerId: ipResult.startingXI[a.slotId] || null,
          })),
        },
        oop: {
          ...prev.oop,
          assignments: prev.oop.assignments.map(a => ({
            ...a,
            playerId: oopResult.startingXI[a.slotId] || null,
          })),
        },
      }));
      // Set sub order from IP phase (primary)
      setSubOrder(ipResult.substitutes);
    }
  }, [players.length]);

  if (!mounted || !_hasHydrated || isLoadingDatabase || !club) {
    return (
      <div className="flex h-[75vh] items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <motion.div
            className="h-10 w-10 rounded-full border-4 border-primary border-t-transparent"
            animate={{ rotate: 360 }}
            transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
          />
          <p className="text-muted-foreground text-sm font-medium">Loading Tactical Center...</p>
        </div>
      </div>
    );
  }

  // Derived state
  const currentPhaseConfig = activePhase === 'oop' ? tactics.oop : tactics.ip;
  const currentFormation = getFormation(currentPhaseConfig.formationId);
  const currentAssignments = currentPhaseConfig.assignments;
  const analysis = analyzeTactics(tactics);

  const selectedSlot = selectedSlotId
    ? currentFormation.slots.find(s => s.id === selectedSlotId) || null
    : null;
  const selectedAssignment = selectedSlotId
    ? currentAssignments.find(a => a.slotId === selectedSlotId) || null
    : null;
  const selectedPlayer = selectedAssignment?.playerId
    ? players.find(p => p.id === selectedAssignment.playerId) || null
    : null;

  // Handlers

  function handleSelectSlot(slotId: string) {
    const assignment = currentAssignments.find(a => a.slotId === slotId);
    const player = assignment?.playerId ? players.find(p => p.id === assignment.playerId) : null;

    if (!player) {
      // Empty slot - show assign options with eligible players
      const slot = currentFormation.slots.find(s => s.id === slotId);
      if (slot) {
        const eligible = players
          .filter(p => !currentAssignments.some(a => a.playerId === p.id))
          .filter(p => canPlayPosition(p, slot.position).canPlay)
          .sort((a, b) => (b.overall || 0) - (a.overall || 0));

        if (eligible.length > 0) {
          setAssignModal({ slotId, position: slot.position, eligiblePlayers: eligible });
          return;
        }
      }
    }

    // Slot has player or no eligible players - normal selection
    setSelectedSlotId(prev => (prev === slotId ? null : slotId));
    setSidePanelView('player');
    setRightPanelOpen(true);
  }

  function handleMovePlayer(fromSlotId: string, toSlotId: string) {
    setTactics(prev => {
      const phase = activePhase === 'oop' ? 'oop' : 'ip';
      const fromAssignment = prev[phase].assignments.find(a => a.slotId === fromSlotId);
      const toAssignment = prev[phase].assignments.find(a => a.slotId === toSlotId);

      const newAssignments = prev[phase].assignments.map(a => {
        if (a.slotId === fromSlotId) return { ...a, playerId: toAssignment?.playerId || null };
        if (a.slotId === toSlotId) return { ...a, playerId: fromAssignment?.playerId || null };
        return a;
      });

      // Sync the same player swap to the other phase - match by position when slot IDs differ
      const otherPhase = phase === 'ip' ? 'oop' : 'ip';
      const otherForm = getFormation(prev[otherPhase].formationId);
      const currentForm = getFormation(prev[phase].formationId);

      // Get positions of the swapped slots
      const fromSlot = currentForm.slots.find(s => s.id === fromSlotId);
      const toSlot = currentForm.slots.find(s => s.id === toSlotId);
      const fromPos = fromSlot?.position;
      const toPos = toSlot?.position;

      let otherAssignments = prev[otherPhase].assignments;
      if (fromPos && toPos) {
        // Find corresponding slots in other formation by position
        const otherFromSlot = otherForm.slots.find(s => s.position === fromPos);
        const otherToSlot = otherForm.slots.find(s => s.position === toPos);

        if (otherFromSlot && otherToSlot) {
          const otherFrom = otherAssignments.find(a => a.slotId === otherFromSlot.id);
          const otherTo = otherAssignments.find(a => a.slotId === otherToSlot.id);
          otherAssignments = otherAssignments.map(a => {
            if (a.slotId === otherFromSlot.id) return { ...a, playerId: otherTo?.playerId || null };
            if (a.slotId === otherToSlot.id) return { ...a, playerId: otherFrom?.playerId || null };
            return a;
          });
        }
      }

      return {
        ...prev,
        [phase]: { ...prev[phase], assignments: newAssignments },
        [otherPhase]: { ...prev[otherPhase], assignments: otherAssignments },
        hasUnsavedChanges: true,
      };
    });
  }

  function handleDropPlayerToSlot(playerId: string, slotId: string) {
    setTactics(prev => {
      const phase = activePhase === 'oop' ? 'oop' : 'ip';
      const newAssignments = prev[phase].assignments.map(a => {
        if (a.slotId === slotId) return { ...a, playerId };
        if (a.playerId === playerId) return { ...a, playerId: null };
        return a;
      });

      // Sync to other phase - match by position when slot IDs differ
      const otherPhase = phase === 'ip' ? 'oop' : 'ip';
      const otherForm = getFormation(prev[otherPhase].formationId);
      const currentForm = getFormation(prev[phase].formationId);

      // Get position of the target slot
      const targetSlot = currentForm.slots.find(s => s.id === slotId);
      const targetPos = targetSlot?.position;

      let otherAssignments = prev[otherPhase].assignments;
      if (targetPos) {
        // Find corresponding slot in other formation by position
        const otherTargetSlot = otherForm.slots.find(s => s.position === targetPos);

        if (otherTargetSlot) {
          otherAssignments = otherAssignments.map(a => {
            if (a.slotId === otherTargetSlot.id) return { ...a, playerId };
            if (a.playerId === playerId) return { ...a, playerId: null };
            return a;
          });
        }
      }

      return {
        ...prev,
        [phase]: { ...prev[phase], assignments: newAssignments },
        [otherPhase]: { ...prev[otherPhase], assignments: otherAssignments },
        hasUnsavedChanges: true,
      };
    });
  }

  // Swap mode handlers
  function handleSwapSelect(selection: { type: 'slot'; id: string } | { type: 'player'; id: string }) {
    if (swapMode === 'selecting_first') {
      // First click: select a player/slot to move
      setSwapSelection(selection);
      setSwapMode('selecting_second');
    } else if (swapMode === 'selecting_second' && swapSelection !== null) {
      // Second click: confirm swap
      // Only swap if different items selected
      const isSame = swapSelection.type === selection.type && swapSelection.id === selection.id;
      if (!isSame) {
        handleSwapConfirm(swapSelection, selection);
      }
      setSwapMode('idle');
      setSwapSelection(null);
    }
  }

  function handleSwapConfirm(
    first: { type: 'slot'; id: string } | { type: 'player'; id: string },
    second: { type: 'slot'; id: string } | { type: 'player'; id: string }
  ) {
    const currentAssignments = tactics[activePhase === 'oop' ? 'oop' : 'ip'].assignments;
    const assignedPlayerIds = new Set(currentAssignments.map(a => a.playerId).filter(Boolean));

    // Check if players are on pitch (assigned) or bench (unassigned)
    const isFirstOnPitch = first.type === 'player' && assignedPlayerIds.has(first.id);
    const isSecondOnPitch = second.type === 'player' && assignedPlayerIds.has(second.id);

    // Slot to Slot
    if (first.type === 'slot' && second.type === 'slot') {
      handleMovePlayer(first.id, second.id);
    }
    // Slot to Player (field player <-> sub/reserve)
    else if (first.type === 'slot' && second.type === 'player') {
      handleSwapSlotWithPlayer(first.id, second.id);
    }
    else if (first.type === 'player' && second.type === 'slot') {
      handleSwapSlotWithPlayer(second.id, first.id);
    }
    // Player to Player
    else if (first.type === 'player' && second.type === 'player') {
      if (isFirstOnPitch && isSecondOnPitch) {
        // Both on pitch: swap their slots
        handleSwapPlayerWithPlayer(first.id, second.id);
      } else if (!isFirstOnPitch && !isSecondOnPitch) {
        // Both on bench: reorder sub priority
        handleSwapBenchPlayers(first.id, second.id);
      } else {
        // One on pitch, one on bench: swap slot with bench
        const pitchPlayerId = isFirstOnPitch ? first.id : second.id;
        const benchPlayerId = isFirstOnPitch ? second.id : first.id;
        // Find which slot the pitch player is in
        const pitchAssignment = currentAssignments.find(a => a.playerId === pitchPlayerId);
        if (pitchAssignment) {
          handleSwapSlotWithPlayer(pitchAssignment.slotId, benchPlayerId);
        }
      }
    }
    setSwapMode('idle');
    setSwapSelection(null);
  }

  function handleSwapCancel() {
    setSwapMode('idle');
    setSwapSelection(null);
  }

  // Swap field player (slot) with bench player (playerId from subs/reserves)
  function handleSwapSlotWithPlayer(slotId: string, playerId: string) {
    setTactics(prev => {
      const phase = activePhase === 'oop' ? 'oop' : 'ip';
      const currentAssignments = prev[phase].assignments;
      const currentForm = getFormation(prev[phase].formationId);

      // Find the player currently in the slot
      const slotAssignment = currentAssignments.find(a => a.slotId === slotId);
      const currentPlayerId = slotAssignment?.playerId || null;

      // If the slot is empty, just assign the player
      if (!currentPlayerId) {
        const newAssignments = currentAssignments.map(a =>
          a.slotId === slotId ? { ...a, playerId } : a
        );
        // Remove from other slots if already assigned
        const otherAssignments = newAssignments.map(a =>
          a.playerId === playerId && a.slotId !== slotId ? { ...a, playerId: null } : a
        );

        // Sync to other phase
        const otherPhase = phase === 'ip' ? 'oop' : 'ip';
        const otherForm = getFormation(prev[otherPhase].formationId);
        const targetSlot = currentForm.slots.find(s => s.id === slotId);
        const targetPos = targetSlot?.position;

        let syncedOtherAssignments = prev[otherPhase].assignments;
        if (targetPos) {
          const otherTargetSlot = otherForm.slots.find(s => s.position === targetPos);
          if (otherTargetSlot) {
            syncedOtherAssignments = syncedOtherAssignments.map(a => {
              if (a.slotId === otherTargetSlot.id) return { ...a, playerId };
              if (a.playerId === playerId) return { ...a, playerId: null };
              return a;
            });
          }
        }

        return {
          ...prev,
          [phase]: { ...prev[phase], assignments: otherAssignments },
          [otherPhase]: { ...prev[otherPhase], assignments: syncedOtherAssignments },
          hasUnsavedChanges: true,
        };
      }

      // Slot has a player - swap them
      const newAssignments = currentAssignments.map(a => {
        if (a.slotId === slotId) return { ...a, playerId };
        if (a.playerId === playerId) return { ...a, playerId: currentPlayerId };
        return a;
      });

      // Sync to other phase
      const otherPhase = phase === 'ip' ? 'oop' : 'ip';
      const otherForm = getFormation(prev[otherPhase].formationId);
      const targetSlot = currentForm.slots.find(s => s.id === slotId);
      const targetPos = targetSlot?.position;

      let syncedOtherAssignments = prev[otherPhase].assignments;
      if (targetPos) {
        const otherTargetSlot = otherForm.slots.find(s => s.position === targetPos);
        if (otherTargetSlot) {
          syncedOtherAssignments = syncedOtherAssignments.map(a => {
            if (a.slotId === otherTargetSlot.id) return { ...a, playerId };
            if (a.playerId === playerId) return { ...a, playerId: currentPlayerId };
            if (a.playerId === currentPlayerId) return { ...a, playerId: null };
            return a;
          });
        }
      }

      return {
        ...prev,
        [phase]: { ...prev[phase], assignments: newAssignments },
        [otherPhase]: { ...prev[otherPhase], assignments: syncedOtherAssignments },
        hasUnsavedChanges: true,
      };
    });
  }

  // Swap two players (pitch <-> pitch, or bench <-> bench, or pitch <-> bench)
  function handleSwapPlayerWithPlayer(playerId1: string, playerId2: string) {
    setTactics(prev => {
      const phase = activePhase === 'oop' ? 'oop' : 'ip';
      const currentAssignments = prev[phase].assignments;
      const currentForm = getFormation(prev[phase].formationId);

      // Find which slots these players are in (for pitch players)
      const assignment1 = currentAssignments.find(a => a.playerId === playerId1);
      const assignment2 = currentAssignments.find(a => a.playerId === playerId2);

      const isPlayer1OnPitch = !!assignment1;
      const isPlayer2OnPitch = !!assignment2;

      let newAssignments = currentAssignments;

      if (isPlayer1OnPitch && isPlayer2OnPitch) {
        // Both on pitch: swap their slot assignments
        newAssignments = currentAssignments.map(a => {
          if (a.slotId === assignment1!.slotId) return { ...a, playerId: playerId2 };
          if (a.slotId === assignment2!.slotId) return { ...a, playerId: playerId1 };
          return a;
        });
      } else if (isPlayer1OnPitch && !isPlayer2OnPitch) {
        // Player1 on pitch, player2 on bench: swap slot with bench (handled by handleSwapSlotWithPlayer)
        // This case shouldn't happen via handleSwapPlayerWithPlayer since handleSwapConfirm routes it
        return prev;
      } else if (!isPlayer1OnPitch && isPlayer2OnPitch) {
        // Player2 on pitch, player1 on bench: swap slot with bench (handled by handleSwapSlotWithPlayer)
        return prev;
      } else {
        // Both on bench (subs/reserves): handled by handleSwapBenchPlayers
        return prev;
      }

      // Sync to other phase
      const otherPhase = phase === 'ip' ? 'oop' : 'ip';
      const otherForm = getFormation(prev[otherPhase].formationId);
      const otherAssignments = prev[otherPhase].assignments;

      let syncedOtherAssignments = otherAssignments;
      if (isPlayer1OnPitch && isPlayer2OnPitch) {
        const slot1 = currentForm.slots.find(s => s.id === assignment1!.slotId);
        const slot2 = currentForm.slots.find(s => s.id === assignment2!.slotId);
        const pos1 = slot1?.position;
        const pos2 = slot2?.position;

        if (pos1 && pos2) {
          const otherSlot1 = otherForm.slots.find(s => s.position === pos1);
          const otherSlot2 = otherForm.slots.find(s => s.position === pos2);

          if (otherSlot1 && otherSlot2) {
            const otherA1 = otherAssignments.find(a => a.slotId === otherSlot1.id);
            const otherA2 = otherAssignments.find(a => a.slotId === otherSlot2.id);
            syncedOtherAssignments = otherAssignments.map(a => {
              if (a.slotId === otherSlot1.id) return { ...a, playerId: otherA2?.playerId || null };
              if (a.slotId === otherSlot2.id) return { ...a, playerId: otherA1?.playerId || null };
              return a;
            });
          }
        }
      }

      return {
        ...prev,
        [phase]: { ...prev[phase], assignments: newAssignments },
        [otherPhase]: { ...prev[otherPhase], assignments: syncedOtherAssignments },
        hasUnsavedChanges: true,
      };
    });
  }

  // Swap two bench players (sub <-> sub, sub <-> reserve, reserve <-> reserve)
  // Reorders the subOrder priority array (max 5 subs)
  function handleSwapBenchPlayers(playerId1: string, playerId2: string) {
    setSubOrder(prev => {
      const newOrder = [...prev];
      const idx1 = newOrder.indexOf(playerId1);
      const idx2 = newOrder.indexOf(playerId2);

      if (idx1 !== -1 && idx2 !== -1) {
        // Both in sub order: swap positions
        [newOrder[idx1], newOrder[idx2]] = [newOrder[idx2], newOrder[idx1]];
      } else if (idx1 !== -1 && idx2 === -1) {
        // playerId1 in sub order, playerId2 not: replace with playerId2
        newOrder[idx1] = playerId2;
      } else if (idx1 === -1 && idx2 !== -1) {
        // playerId2 in sub order, playerId1 not: replace with playerId1
        newOrder[idx2] = playerId1;
      } else {
        // Both not in sub order (both reserves): add first to end (max 5)
        if (newOrder.length < 5) {
          newOrder.push(playerId1);
        }
        return newOrder;
      }
      // Ensure max 5
      return newOrder.slice(0, 5);
    });
  }

  // Handle pool player assignment (drag from squad panel to empty slot)
  function handleAssignPoolPlayer(playerId: string, slotId: string) {
    handleDropPlayerToSlot(playerId, slotId);
  }

  function handleFormationChange(formationId: string, phase: 'ip' | 'oop') {
    setTactics(prev => {
      const newAssignments = defaultAssignmentsForFormation(formationId);
      const oldAssignments = prev[phase].assignments;
      const newForm = getFormation(formationId);
      const oldForm = getFormation(prev[phase].formationId);
      const otherPhase = phase === 'ip' ? 'oop' : 'ip';
      const otherAssignments = prev[otherPhase].assignments;
      const otherForm = getFormation(prev[otherPhase].formationId);

      const usedPlayers = new Set<string>();
      const carried = newAssignments.map(newA => {
        const newSlot = newForm.slots.find(s => s.id === newA.slotId);
        if (!newSlot) return newA;

        // First, try to match by exact slot ID (if slot IDs are consistent across formations)
        let oldMatch = oldAssignments.find(oA => oA.slotId === newA.slotId && oA.playerId && !usedPlayers.has(oA.playerId));

        // If no exact slot match, match by position
        if (!oldMatch) {
          oldMatch = oldAssignments.find(oA => {
            const oSlot = oldForm.slots.find(s => s.id === oA.slotId);
            return oSlot?.position === newSlot.position && oA.playerId && !usedPlayers.has(oA.playerId);
          });
        }

        // If still no match, try to match by position group (DEF/MID/ATT)
        if (!oldMatch) {
          oldMatch = oldAssignments.find(oA => {
            const oSlot = oldForm.slots.find(s => s.id === oA.slotId);
            return oSlot && getPositionGroup(oSlot.position) === getPositionGroup(newSlot.position) && oA.playerId && !usedPlayers.has(oA.playerId);
          });
        }

        // Last resort: any available player
        if (!oldMatch) {
          oldMatch = oldAssignments.find(oA => oA.playerId && !usedPlayers.has(oA.playerId));
        }

        if (oldMatch?.playerId) {
          usedPlayers.add(oldMatch.playerId);
          return {
            ...newA,
            playerId: oldMatch.playerId,
            roleId: newA.roleId,
            duty: newA.duty,
            instructionsIP: newA.instructionsIP,
            instructionsOOP: newA.instructionsOOP,
          };
        }
        return newA;
      });

      // Extract the 11 player IDs from the updated phase (the "squad")
      const squadPlayerIds = carried
        .filter(a => a.playerId)
        .map(a => a.playerId);

      // Sync the other phase to use the SAME 11 players (single squad concept)
      const otherCarried = otherAssignments.map(otherA => {
        const otherSlot = otherForm.slots.find(s => s.id === otherA.slotId);
        if (!otherSlot) return otherA;

        // Find a player from the squad who can play this position
        // Priority: same position -> same group -> any
        let matchPlayerId: string | null = null;

        // 1. Same exact position
        matchPlayerId = squadPlayerIds.find(pid => {
          const assignment = carried.find(a => a.playerId === pid);
          return assignment && assignment.slotId && getFormation(formationId).slots.find(s => s.id === assignment.slotId)?.position === otherSlot.position;
        }) || null;

        // 2. Same position group
        if (!matchPlayerId) {
          matchPlayerId = squadPlayerIds.find(pid => {
            const assignment = carried.find(a => a.playerId === pid);
            const slot = assignment ? getFormation(formationId).slots.find(s => s.id === assignment.slotId) : null;
            return slot && getPositionGroup(slot.position) === getPositionGroup(otherSlot.position);
          }) || null;
        }

        // 3. Any remaining squad player
        if (!matchPlayerId) {
          const usedInOther = otherAssignments.filter(a => a.playerId).map(a => a.playerId);
          matchPlayerId = squadPlayerIds.find(pid => !usedInOther.includes(pid)) || null;
        }

        if (matchPlayerId) {
          const srcAssignment = carried.find(a => a.playerId === matchPlayerId);
          const validRoles = POSITION_ROLES[otherSlot.position] || [];
          const roleId = (srcAssignment && validRoles.includes(srcAssignment.roleId))
            ? srcAssignment.roleId
            : otherA.roleId;
          const roleDef = getRoleDef(roleId);
          const duty = (roleDef && srcAssignment && roleDef.duties.includes(srcAssignment.duty))
            ? srcAssignment.duty
            : otherA.duty;

          return {
            ...otherA,
            playerId: matchPlayerId,
            roleId,
            duty,
            instructionsIP: srcAssignment?.instructionsIP || otherA.instructionsIP,
            instructionsOOP: srcAssignment?.instructionsOOP || otherA.instructionsOOP,
          };
        }
        return otherA;
      });

      return {
        ...prev,
        [phase]: { formationId, assignments: carried },
        [otherPhase]: { ...prev[otherPhase], assignments: otherCarried },
        hasUnsavedChanges: true,
      };
    });
  }

  function handleRoleChange(slotId: string, roleId: string) {
    // Get default instructions for the new role
    const roleDef = getRoleDef(roleId);
    const defaultIPInstructions = roleDef?.defaultInstructionsIP ?? [];
    const defaultOOPInstructions = roleDef?.defaultInstructionsOOP ?? [];

    setTactics(prev => {
      const phase = activePhase === 'oop' ? 'oop' : 'ip';
      const newAssignments = prev[phase].assignments.map(a =>
        a.slotId === slotId ? { ...a, roleId, instructionsIP: defaultIPInstructions, instructionsOOP: defaultOOPInstructions } : a
      );
      const updatedAssignment = newAssignments.find(a => a.slotId === slotId);

      // Sync role to other phase - match by position
      const otherPhase = phase === 'ip' ? 'oop' : 'ip';
      const otherForm = getFormation(prev[otherPhase].formationId);
      const currentForm = getFormation(prev[phase].formationId);

      const targetSlot = currentForm.slots.find(s => s.id === slotId);
      const targetPos = targetSlot?.position;

      let otherAssignments = prev[otherPhase].assignments;
      if (targetPos) {
        const otherTargetSlot = otherForm.slots.find(s => s.position === targetPos);
        if (otherTargetSlot) {
          otherAssignments = otherAssignments.map(a =>
            a.slotId === otherTargetSlot.id ? { ...a, roleId, instructionsIP: defaultIPInstructions, instructionsOOP: defaultOOPInstructions } : a
          );
        }
      }

      return {
        ...prev,
        [phase]: { ...prev[phase], assignments: newAssignments },
        [otherPhase]: { ...prev[otherPhase], assignments: otherAssignments },
        hasUnsavedChanges: true,
      };
    });
    // Update modal state if it's open for this slot
    setRoleInstructionModal(prevModal => {
      if (!prevModal || prevModal.slot.id !== slotId) return prevModal;
      const phase = activePhase === 'oop' ? 'oop' : 'ip';
      const assignment = tactics[phase].assignments.find(a => a.slotId === slotId);
      if (!assignment) return prevModal;
      // Return updated modal with new roleId and default instructions
      return { ...prevModal, assignment: { ...assignment, roleId, instructionsIP: defaultIPInstructions, instructionsOOP: defaultOOPInstructions } };
    });
  }

  function handleDutyChange(slotId: string, duty: Duty) {
    setTactics(prev => {
      const phase = activePhase === 'oop' ? 'oop' : 'ip';
      const newAssignments = prev[phase].assignments.map(a =>
        a.slotId === slotId ? { ...a, duty } : a
      );
      const updatedAssignment = newAssignments.find(a => a.slotId === slotId);

      // Sync duty to other phase - match by position
      const otherPhase = phase === 'ip' ? 'oop' : 'ip';
      const otherForm = getFormation(prev[otherPhase].formationId);
      const currentForm = getFormation(prev[phase].formationId);

      const targetSlot = currentForm.slots.find(s => s.id === slotId);
      const targetPos = targetSlot?.position;

      let otherAssignments = prev[otherPhase].assignments;
      if (targetPos) {
        const otherTargetSlot = otherForm.slots.find(s => s.position === targetPos);
        if (otherTargetSlot) {
          otherAssignments = otherAssignments.map(a =>
            a.slotId === otherTargetSlot.id ? { ...a, duty } : a
          );
        }
      }

      return {
        ...prev,
        [phase]: { ...prev[phase], assignments: newAssignments },
        [otherPhase]: { ...prev[otherPhase], assignments: otherAssignments },
        hasUnsavedChanges: true,
      };
    });
    // Update modal state if it's open for this slot
    setRoleInstructionModal(prevModal => {
      if (!prevModal || prevModal.slot.id !== slotId) return prevModal;
      const phase = activePhase === 'oop' ? 'oop' : 'ip';
      const assignment = tactics[phase].assignments.find(a => a.slotId === slotId);
      if (!assignment) return prevModal;
      return { ...prevModal, assignment: { ...assignment, duty } };
    });
  }

  function handleToggleInstruction(slotId: string, instrId: string, instrPhase: 'ip' | 'oop') {
    const conflictingIds = getConflictsForInstruction(instrId);

    setTactics(prev => {
      const phase = activePhase === 'oop' ? 'oop' : 'ip';
      const newAssignments = prev[phase].assignments.map(a => {
        if (a.slotId !== slotId) return a;
        const key = instrPhase === 'ip' ? 'instructionsIP' : 'instructionsOOP';
        const current = a[key] || [];
        const isTurningOn = !current.includes(instrId);

        let updated: string[];
        if (isTurningOn) {
          // Remove conflicting instructions and add this one
          updated = [...current.filter(id => !conflictingIds.includes(id)), instrId];
        } else {
          updated = current.filter(id => id !== instrId);
        }
        return { ...a, [key]: updated };
      });
      return {
        ...prev,
        [phase]: {
          ...prev[phase],
          assignments: newAssignments,
        },
        hasUnsavedChanges: true,
      };
    });

    // Update modal state if it's open for this slot
    setRoleInstructionModal(prevModal => {
      if (!prevModal || prevModal.slot.id !== slotId || !prevModal.assignment) return prevModal;
      const key = instrPhase === 'ip' ? 'instructionsIP' : 'instructionsOOP';
      const current = prevModal.assignment[key] || [];
      const isTurningOn = !current.includes(instrId);

      let updated: string[];
      if (isTurningOn) {
        updated = [...current.filter(id => !conflictingIds.includes(id)), instrId];
      } else {
        updated = current.filter(id => id !== instrId);
      }
      return { ...prevModal, assignment: { ...prevModal.assignment, [key]: updated } };
    });
  }

  function handleTeamSlider(phase: 'ip' | 'oop' | 'transition', id: string, value: number) {
    setTactics(prev => {
      const ti = prev.teamInstructions;
      let updated = { ...ti };
      if (phase === 'ip') updated = { ...ti, ipSliders: { ...ti.ipSliders, [id]: value } };
      if (phase === 'oop') updated = { ...ti, oopSliders: { ...ti.oopSliders, [id]: value } };
      if (phase === 'transition') updated = { ...ti, transitionSliders: { ...ti.transitionSliders, [id]: value } };
      return { ...prev, teamInstructions: updated, hasUnsavedChanges: true };
    });
  }

  function handleTeamToggle(phase: 'ip' | 'oop' | 'transition', id: string) {
    setTactics(prev => {
      const ti = prev.teamInstructions;
      let updated = { ...ti };
      if (phase === 'ip') updated = { ...ti, ipToggles: { ...ti.ipToggles, [id]: !ti.ipToggles[id] } };
      if (phase === 'oop') updated = { ...ti, oopToggles: { ...ti.oopToggles, [id]: !ti.oopToggles[id] } };
      if (phase === 'transition') updated = { ...ti, transitionToggles: { ...ti.transitionToggles, [id]: !ti.transitionToggles[id] } };
      return { ...prev, teamInstructions: updated, hasUnsavedChanges: true };
    });
  }

  function handleTeamDropdown(phase: 'ip' | 'oop' | 'transition', id: string, value: string) {
    setTactics(prev => {
      const ti = prev.teamInstructions;
      let updated = { ...ti };
      if (phase === 'oop') updated = { ...ti, oopDropdowns: { ...ti.oopDropdowns, [id]: value } };
      if (phase === 'transition') updated = { ...ti, transitionDropdowns: { ...ti.transitionDropdowns, [id]: value } };
      return { ...prev, teamInstructions: updated, hasUnsavedChanges: true };
    });
  }

  function handleMentalityChange(mentality: Mentality) {
    setTactics(prev => ({
      ...prev,
      teamInstructions: { ...prev.teamInstructions, mentality },
      hasUnsavedChanges: true,
    }));
  }

  function handleAutoXI() {
    const ipForm = getFormation(tactics.ip.formationId);
    const oopForm = getFormation(tactics.oop.formationId);
    // Run IP first to get the preferred XI
    const ipResult = autoAssignXI(players, ipForm);
    // Use the same 11 players for OOP
    const oopResult = autoAssignXI(players, oopForm, ipResult.assignedPlayerIds);

    setTactics(prev => ({
      ...prev,
      ip: {
        ...prev.ip,
        assignments: prev.ip.assignments.map(a => ({ ...a, playerId: ipResult.startingXI[a.slotId] || null })),
      },
      oop: {
        ...prev.oop,
        assignments: prev.oop.assignments.map(a => ({ ...a, playerId: oopResult.startingXI[a.slotId] || null })),
      },
      hasUnsavedChanges: true,
    }));
    // Update sub order from IP phase (primary)
    setSubOrder(ipResult.substitutes);
  }

  const { careerId } = useCareerSession();

  async function handleSaveTactics() {
    setTactics(prev => ({ ...prev, hasUnsavedChanges: false }));
    if (careerId) {
      try {
        await api.saveTactics(careerId, tactics);
      } catch {
        // Keep local state if backend is offline
      }
    }
    setSaveToast(true);
    setTimeout(() => setSaveToast(false), 2500);
  }

  function handleSavePreset() {
    if (!presetName.trim()) return;
    const preset: TacticalPreset = {
      id: `preset-${Date.now()}`,
      name: presetName.trim(),
      createdAt: new Date().toISOString(),
      ip: { ...tactics.ip },
      oop: { ...tactics.oop },
      teamInstructions: { ...tactics.teamInstructions },
      setPieces: { ...tactics.setPieces },
    };
    setTactics(prev => ({
      ...prev,
      presets: [...prev.presets, preset],
      hasUnsavedChanges: false,
    }));
    setPresetName('');
    setShowPresetsModal(false);
  }

  function handleLoadPreset(preset: TacticalPreset) {
    setTactics(prev => ({
      ...prev,
      systemName: preset.name,
      ip: { ...preset.ip },
      oop: { ...preset.oop },
      teamInstructions: { ...preset.teamInstructions },
      setPieces: { ...preset.setPieces },
      hasUnsavedChanges: false,
    }));
  }

  function handleDeletePreset(presetId: string) {
    setTactics(prev => ({
      ...prev,
      presets: prev.presets.filter(p => p.id !== presetId),
    }));
  }

  const mentData = MENTALITY_LABELS[tactics.teamInstructions.mentality];

  return (
    <div className="flex flex-col h-[calc(100vh-5rem)] -m-6 overflow-hidden bg-[hsl(222_47%_4%)]">
      
      <header className="flex items-center justify-between px-6 py-2.5 border-b border-white/10 bg-black/40 backdrop-blur-md shrink-0">
        <div className="flex items-center gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-display text-lg font-extrabold tracking-tight text-white flex items-center gap-2">
                {tactics.systemName}
              </h1>
              {tactics.hasUnsavedChanges && (
                <span className="flex h-2 w-2 rounded-full bg-amber-400 ring-4 ring-amber-400/20 animate-pulse" />
              )}
            </div>
            <div className="flex items-center gap-2.5 text-xs text-white/50 mt-0.5">
              <span className="font-medium text-white/80">{club.name}</span>
              <span className="text-white/20">•</span>
              <span className="font-semibold" style={{ color: mentData.color }}>
                {mentData.label}
              </span>
              <span className="text-white/20">•</span>
              <span className="font-mono text-[11px] text-white/60">
                IP: <strong className="text-green-400">{getFormation(tactics.ip.formationId).name}</strong> ➔ OOP:{' '}
                <strong className="text-blue-400">{getFormation(tactics.oop.formationId).name}</strong>
              </span>
            </div>
          </div>
        </div>

        {/* Header Actions */}
        <div className="flex items-center gap-2.5">
          {/* Tactical Familiarity Badge */}
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/[0.04] border border-white/10">
            <Brain className="h-3.5 w-3.5 text-cyan-400" />
            <span className="text-xs text-white/60">Familiarity:</span>
            <span className="text-xs font-bold text-white font-mono">{tactics.tacticalFamiliarity}%</span>
          </div>

          <AiTacticalAdvisor
            onApplyRecommendation={(patch) => {
              if (patch.formation) {
                const match = FORMATIONS.find((f) => f.name === patch.formation || f.id === patch.formation);
                if (match) {
                  setTactics((prev) => ({
                    ...prev,
                    ip: { ...prev.ip, formationId: match.id },
                    oop: { ...prev.oop, formationId: match.id },
                    hasUnsavedChanges: true,
                  }));
                }
              }
            }}
          />

          {/* Presets Menu */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm" className="h-8 border-white/15 bg-white/[0.03] text-white/80 hover:text-white gap-1.5">
                <Layers className="h-3.5 w-3.5 text-primary" />
                Systems
                <ChevronDown className="h-3 w-3 opacity-50" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56 bg-[hsl(222_47%_8%)] border-white/15">
              <DropdownMenuLabel className="text-xs text-white/50">Tactical Presets</DropdownMenuLabel>
              <DropdownMenuItem onClick={() => { setPresetName(''); setShowPresetsModal(true); }}>
                <Plus className="h-4 w-4 mr-2 text-primary" /> Save Current Setup
              </DropdownMenuItem>
              {tactics.presets.length > 0 && <DropdownMenuSeparator className="bg-white/10" />}
              {tactics.presets.map(p => (
                <DropdownMenuItem key={p.id} onClick={() => handleLoadPreset(p)} className="flex items-center justify-between">
                  <span className="truncate">{p.name}</span>
                  <span className="text-[10px] text-white/40 ml-2 font-mono">{p.ip.formationId}</span>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>

          {/* Substitutions Action */}
          <Button
            variant="outline"
            size="sm"
            onClick={() => setSubstitutionsModalOpen(true)}
            className="h-8 border-emerald-500/30 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20 hover:text-emerald-200 gap-1.5 shadow-sm"
          >
            <ArrowLeftRight className="h-3.5 w-3.5 text-emerald-400" />
            Substitutions
          </Button>

          {/* Reset */}
          <Button
            variant="outline"
            size="sm"
            onClick={() => setTactics(defaultTacticsState())}
            className="h-8 border-white/15 bg-white/[0.03] text-white/70 hover:text-white gap-1.5"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </Button>

          {/* Save */}
          <Button
            size="sm"
            onClick={handleSaveTactics}
            className="h-8 bg-primary text-primary-foreground hover:bg-primary/90 font-semibold gap-1.5 shadow-md"
          >
            {saveToast ? <Check className="h-3.5 w-3.5 text-white" /> : <Save className="h-3.5 w-3.5" />}
            {saveToast ? 'Saved!' : 'Save Tactics'}
          </Button>
        </div>
      </header>

      
      <div className="flex flex-1 overflow-hidden">
        {/* Left Sidebar (Formations & Mentality) */}
        <aside className="w-[268px] min-w-[268px] max-w-[268px] shrink-0 border-r border-white/10 bg-black/25 flex flex-col overflow-hidden">
          <ScrollArea className="flex-1 w-full min-w-0 overflow-hidden">
            <div className="p-2.5 space-y-3 w-full min-w-0 overflow-hidden">
              {/* Formation Selector Card */}
              <div className="rounded-xl border border-white/8 bg-white/[0.02] p-2.5 space-y-2 w-full min-w-0 overflow-hidden">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-white/70 uppercase tracking-wider flex items-center gap-1.5">
                    <Target className="h-3.5 w-3.5 text-primary" /> Formation
                  </span>
                  <Badge variant="outline" className="text-[9px] uppercase font-mono border-white/15 text-white/50 px-1.5 py-0.5 font-semibold">
                    {activeFormationTab.toUpperCase()}
                  </Badge>
                </div>

                {/* Switch between editing IP vs OOP formation */}
                <div className="grid grid-cols-2 gap-1 p-0.5 rounded-lg bg-black/40 border border-white/8">
                  <button
                    type="button"
                    onClick={() => setActiveFormationTab('ip')}
                    className={cn(
                      'py-1.5 text-xs font-semibold rounded-md transition-all flex items-center justify-center gap-1.5',
                      activeFormationTab === 'ip'
                        ? 'bg-green-500/20 text-green-300 border border-green-500/40 shadow-sm'
                        : 'text-white/40 hover:text-white/70'
                    )}
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-green-400 shrink-0" />
                    <span>In Poss.</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveFormationTab('oop');
                      if (formationCategory === 'overload') setFormationCategory('all');
                    }}
                    className={cn(
                      'py-1.5 text-xs font-semibold rounded-md transition-all flex items-center justify-center gap-1.5',
                      activeFormationTab === 'oop'
                        ? 'bg-blue-500/20 text-blue-300 border border-blue-500/40 shadow-sm'
                        : 'text-white/40 hover:text-white/70'
                    )}
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-blue-400 shrink-0" />
                    <span>Out Poss.</span>
                  </button>
                </div>

                {/* Currently Selected Formation Display */}
                <div className="p-2 rounded-lg bg-black/45 border border-white/10 flex items-center justify-between gap-1.5 min-w-0">
                  <div className="min-w-0 flex-1">
                    <div className="text-[9px] text-white/40 uppercase tracking-wider font-bold">Active Selection</div>
                    <div className="text-xs font-bold text-white tracking-tight leading-snug break-words">
                      {getFormation(activeFormationTab === 'ip' ? tactics.ip.formationId : tactics.oop.formationId).name}
                    </div>
                  </div>
                  <Badge
                    variant="outline"
                    className={cn(
                      "text-[9px] font-mono shrink-0 px-1.5 py-0.5 font-bold",
                      activeFormationTab === 'ip'
                        ? 'border-green-500/40 text-green-300 bg-green-500/10'
                        : 'border-blue-500/40 text-blue-300 bg-blue-500/10'
                    )}
                  >
                    {getFormation(activeFormationTab === 'ip' ? tactics.ip.formationId : tactics.oop.formationId).slots.filter(s => s.group === 'DEF').length} DEF
                  </Badge>
                </div>

                <div className="w-full flex items-center gap-1 py-0.5 select-none">
                  {[
                    { id: 'all', label: 'All', className: 'flex-none px-2.5' },
                    { id: '4-back', label: '4-Back', className: 'flex-1' },
                    { id: '3-back', label: '3-Back', className: 'flex-1' },
                    { id: '5-back', label: '5-Back', className: 'flex-1' },
                    ...(activeFormationTab === 'ip' ? [{ id: 'overload', label: 'Overload', className: 'flex-[1.35]' }] : []),
                  ].map(cat => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setFormationCategory(cat.id as any)}
                      className={cn(
                        'py-1 text-center text-[9.5px] font-semibold rounded transition-all border whitespace-nowrap',
                        cat.className,
                        formationCategory === cat.id
                          ? 'bg-white/15 border-white/30 text-white shadow-sm font-bold'
                          : 'bg-white/[0.03] border-white/5 text-white/45 hover:bg-white/[0.07] hover:text-white'
                      )}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>

                {/* Search / Filter Input */}
                <div className="relative w-full min-w-0">
                  <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-white/35" />
                  <input
                    type="text"
                    value={formationSearch}
                    onChange={e => setFormationSearch(e.target.value)}
                    placeholder="Search formations..."
                    className="w-full bg-black/40 border border-white/8 rounded-lg pl-8 pr-7 py-1 text-xs text-white placeholder-white/30 focus:outline-none focus:border-white/20 transition-all"
                  />
                  {formationSearch && (
                    <button
                      type="button"
                      onClick={() => setFormationSearch('')}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-white/40 hover:text-white"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </div>

                {/* Formations Single-Column Full-Width List with Custom Scrollbar */}
                <div className="flex flex-col space-y-1 max-h-64 overflow-y-auto custom-scrollbar-sm pr-1 w-full min-w-0">
                  {filteredFormations.length === 0 ? (
                    <div className="text-center py-5 text-xs text-white/35">
                      No formations found
                    </div>
                  ) : (
                    filteredFormations.map(form => {
                      const activeId = activeFormationTab === 'ip' ? tactics.ip.formationId : tactics.oop.formationId;
                      const isSelected = activeId === form.id;
                      return (
                        <button
                          key={form.id}
                          type="button"
                          onClick={() => handleFormationChange(form.id, activeFormationTab)}
                          className={cn(
                            'w-full px-2.5 py-1.5 rounded-lg text-xs transition-all border flex items-center justify-between text-left group',
                            isSelected
                              ? activeFormationTab === 'ip'
                                ? 'bg-green-500/20 border-green-500/50 text-green-300 shadow-sm font-semibold'
                                : 'bg-blue-500/20 border-blue-500/50 text-blue-300 shadow-sm font-semibold'
                              : 'bg-white/[0.02] border-white/6 text-white/75 hover:bg-white/[0.06] hover:text-white font-medium'
                          )}
                          title={form.name}
                        >
                          <div className="flex items-center gap-2 min-w-0 flex-1">
                            <span
                              className={cn(
                                'w-1.5 h-1.5 rounded-full shrink-0 transition-colors',
                                isSelected
                                  ? activeFormationTab === 'ip'
                                    ? 'bg-green-400 shadow-[0_0_6px_rgba(74,222,128,0.7)]'
                                    : 'bg-blue-400 shadow-[0_0_6px_rgba(96,165,250,0.7)]'
                                  : 'bg-white/20 group-hover:bg-white/40'
                              )}
                            />
                            <span className="leading-snug break-words">
                              {form.name}
                            </span>
                          </div>
                          {isSelected && (
                            <Check className={cn('h-3.5 w-3.5 shrink-0 ml-1.5', activeFormationTab === 'ip' ? 'text-green-400' : 'text-blue-400')} />
                          )}
                        </button>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Mentality Quick Selector */}
              <div className="rounded-xl border border-white/8 bg-white/[0.02] p-2.5 space-y-2">
                <span className="text-[11px] font-bold text-white/70 uppercase tracking-wider flex items-center gap-1.5">
                  <Sliders className="h-3.5 w-3.5 text-primary" /> Mentality
                </span>
                <div className="space-y-1">
                  {(Object.entries(MENTALITY_LABELS) as [Mentality, (typeof MENTALITY_LABELS)[Mentality]][]).map(
                    ([key, m]) => {
                      const isCurrent = tactics.teamInstructions.mentality === key;
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => handleMentalityChange(key)}
                          className={cn(
                            'w-full text-left px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all flex items-center justify-between border',
                            isCurrent
                              ? 'border-white/20 bg-white/10 text-white shadow-sm font-semibold'
                              : 'border-transparent text-white/50 hover:bg-white/[0.04] hover:text-white/80'
                          )}
                        >
                          <div className="flex items-center gap-2">
                            <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: m.color }} />
                            <span>{m.label}</span>
                          </div>
                          {isCurrent && <Check className="h-3.5 w-3.5 text-white shrink-0" />}
                        </button>
                      );
                    }
                  )}
                </div>
              </div>

              {/* Panel Quick Switcher */}
              <div className="rounded-xl border border-white/8 bg-white/[0.02] p-2.5 space-y-1">
                <span className="text-[11px] font-bold text-white/70 uppercase tracking-wider mb-2 block">
                  Management Panes
                </span>
                {[
                  { id: 'squad' as const, label: 'Squad & XI', icon: Users },
                  { id: 'player' as const, label: 'Player Details', icon: Target },
                  { id: 'team_instructions' as const, label: 'Instructions', icon: Settings2 },
                  { id: 'analysis' as const, label: 'Analysis & IQ', icon: Brain },
                ].map(({ id, label, icon: Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      if (id === 'team_instructions') {
                        setTeamInstructionsModalOpen(true);
                      } else {
                        setSidePanelView(id);
                        setRightPanelOpen(true);
                      }
                    }}
                    className={cn(
                      'w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-semibold transition-all',
                      sidePanelView === id && rightPanelOpen
                        ? 'bg-primary/20 text-primary border border-primary/30'
                        : 'text-white/60 hover:bg-white/[0.04] hover:text-white'
                    )}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span>{label}</span>
                  </button>
                ))}
              </div>
            </div>
          </ScrollArea>
        </aside>

        {/* Center: Interactive Pitch Area */}
        <main className="flex-1 flex flex-col min-w-0 overflow-hidden bg-[hsl(222_47%_3%)]">
          {/* Phase Control Bar */}
          <div className="flex items-center justify-between px-6 py-2 border-b border-white/8 bg-black/20 shrink-0 gap-3 overflow-x-auto">
            {/* Phase Selector Segmented Control */}
            <div className="flex items-center gap-1 p-1 rounded-xl bg-white/[0.03] border border-white/10 shadow-inner shrink-0">
              {[
                { id: 'ip' as const, label: 'In Possession', icon: Zap, color: '#4ade80' },
                { id: 'oop' as const, label: 'Out of Possession', icon: Shield, color: '#60a5fa' },
              ].map(({ id, label, icon: Icon, color }) => {
                const isActive = activePhase === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setActivePhase(id);
                      // Sync formation tab with phase for IP/OOP
                      if (id === 'ip' || id === 'oop') {
                        setActiveFormationTab(id);
                      }
                    }}
                    className={cn(
                      'flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all duration-200 whitespace-nowrap select-none shrink-0',
                      isActive ? 'text-black shadow-md font-extrabold' : 'text-white/60 hover:text-white hover:bg-white/[0.04]'
                    )}
                    style={isActive ? { backgroundColor: color } : undefined}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>

            {/* Visualization Mode Dropdown - right aligned */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  className="flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-bold text-white/70 hover:text-white hover:bg-white/[0.06] border border-white/10 bg-white/[0.03] transition-all whitespace-nowrap shrink-0 min-w-[150px] justify-between"
                  style={{ pointerEvents: 'auto' }}
                >
                  <div className="flex items-center gap-2">
                    <Eye className="h-3.5 w-3.5 text-primary" />
                    <span className="capitalize">{visualizationModes.find(m => m.id === visualMode)?.label || 'Formation'}</span>
                  </div>
                  <ChevronDown className="h-3 w-3 opacity-50" />
                </motion.button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="w-52 glass-card border border-white/15 bg-black/90 backdrop-blur-2xl shadow-2xl rounded-xl p-1.5" align="end" sideOffset={5}>
                {visualizationModes.map(mode => (
                  <DropdownMenuItem
                    key={mode.id}
                    className={cn(
                      'flex items-center gap-2.5 px-3 py-2 text-xs rounded-lg transition-colors cursor-pointer',
                      visualMode === mode.id
                        ? 'bg-gradient-to-r from-primary/20 to-primary/10 text-white font-semibold'
                        : 'text-white/70 hover:bg-white/10 hover:text-white'
                    )}
                    onClick={() => setVisualMode(mode.id as VisualizationMode)}
                  >
                    <mode.icon className="h-4 w-4 shrink-0 text-white/70" />
                    <span className="capitalize whitespace-nowrap">{mode.label}</span>
                    {visualMode === mode.id && <Check className="h-3.5 w-3.5 text-primary ml-auto shrink-0" />}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          {/* Interactive Tactical Pitch */}
          <div className="flex-1 flex flex-col items-center justify-center p-2 sm:p-3 overflow-hidden relative">
            {/* Floating Glass Dock Toolbar - Top Right of Pitch (Redesigned) */}
            <div className="absolute top-2.5 right-2.5 z-30 pointer-events-none">
              <motion.div
                initial={{ opacity: 0, y: -10, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ type: 'spring', damping: 22, stiffness: 280, delay: 0.1 }}
                className="pointer-events-auto"
              >
                <div className="flex items-center gap-1">
                  {/* Background glass pill */}
                  <div className="absolute inset-0 rounded-full bg-gradient-to-r from-black/40 via-black/30 to-black/40 backdrop-blur-2xl border border-white/10 shadow-[0_4px_24px_-4px_rgba(0,0,0,0.5),0_0_0_1px_rgba(255,255,255,0.05)_inset]"></div>

                  {/* Buttons container */}
                  <div className="relative flex items-center gap-0.5 p-1 rounded-full">
                    {/* Swap Mode Button */}
                    <motion.button
                      whileHover={{ scale: 1.05 }}
                      whileTap={{ scale: 0.95 }}
                      onClick={() => {
                        if (swapMode === 'idle') {
                          setSwapMode('selecting_first');
                          setSidePanelView('squad');
                          setRightPanelOpen(true);
                        } else {
                          setSwapMode('idle');
                          setSwapSelection(null);
                        }
                      }}
                      className={cn(
                        'relative flex items-center justify-center w-9 h-9 rounded-full transition-all duration-300',
                        swapMode !== 'idle'
                          ? 'bg-gradient-to-r from-emerald-500/30 to-emerald-500/10 text-emerald-300 border border-emerald-500/50 shadow-[0_0_16px_-2px_rgba(16,185,129,0.4)] shadow-lg'
                          : 'text-white/60 hover:text-white hover:bg-white/10 border border-white/10'
                      )}
                      title={swapMode === 'idle' ? 'Swap Positions' : 'Cancel Swap'}
                    >
                      <Shuffle className={cn('h-4 w-4 flex-shrink-0', swapMode !== 'idle' && 'animate-pulse')} />
                      {swapMode !== 'idle' && (
                        <motion.span
                          animate={{ opacity: [1, 0.4, 1], scale: [1, 1.2, 1] }}
                          transition={{ duration: 1.2, repeat: Infinity }}
                          className="absolute top-0.5 right-0.5 w-1.5 h-1.5 rounded-full bg-emerald-400"
                        />
                      )}
                    </motion.button>

                    {/* Divider */}
                    <div className="w-px h-7 bg-gradient-to-b from-transparent via-white/20 to-transparent" />

                    {/* Auto Assign - uses lightning bolt Zap icon */}
                    <motion.button
                      whileHover={{ scale: 1.05 }}
                      whileTap={{ scale: 0.95 }}
                      onClick={handleAutoAssign}
                      className="relative flex items-center justify-center w-9 h-9 rounded-full text-white/60 hover:text-white hover:bg-white/10 border border-white/10 transition-all"
                      title="Auto-Assign XI"
                    >
                      <Zap className="h-4 w-4 flex-shrink-0 text-amber-400" />
                    </motion.button>

                    {/* Reset Tactics - Full Reset */}
                    <motion.button
                      whileHover={{ scale: 1.05 }}
                      whileTap={{ scale: 0.95 }}
                      onClick={() => setTactics(defaultTacticsState())}
                      className="relative flex items-center justify-center w-9 h-9 rounded-full text-white/60 hover:text-red-400 hover:bg-red-500/10 border border-white/10 transition-all"
                      title="Reset"
                    >
                      <RotateCcw className="h-4 w-4 flex-shrink-0" />
                    </motion.button>

                    {/* Divider */}
                    <div className="w-px h-7 bg-gradient-to-b from-transparent via-white/20 to-transparent" />

                    {/* Squad Management Panel Button */}
                    <motion.button
                      whileHover={{ scale: 1.05 }}
                      whileTap={{ scale: 0.95 }}
                      onClick={() => {
                        if (sidePanelView === 'squad' && rightPanelOpen) {
                          setRightPanelOpen(false);
                        } else {
                          setSidePanelView('squad');
                          setRightPanelOpen(true);
                        }
                      }}
                      className={cn(
                        'relative flex items-center justify-center w-9 h-9 rounded-full border transition-all',
                        sidePanelView === 'squad' && rightPanelOpen
                          ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40 shadow-sm shadow-emerald-500/20'
                          : 'text-white/60 hover:text-white hover:bg-white/10 border border-white/10'
                      )}
                      title="Squad Management"
                    >
                      <Users className="h-4 w-4 flex-shrink-0" />
                    </motion.button>

                    {/* Substitutions Modal Button */}
                    <motion.button
                      whileHover={{ scale: 1.05 }}
                      whileTap={{ scale: 0.95 }}
                      onClick={() => setSubstitutionsModalOpen(true)}
                      className="relative flex items-center justify-center w-9 h-9 rounded-full text-emerald-400 hover:text-emerald-300 hover:bg-emerald-500/20 border border-emerald-500/30 transition-all shadow-[0_0_12px_rgba(16,185,129,0.25)]"
                      title="Manage Substitutions & Plans"
                    >
                      <ArrowLeftRight className="h-4 w-4 flex-shrink-0" />
                    </motion.button>

                    {/* Team Instructions */}
                    <motion.button
                      whileHover={{ scale: 1.05 }}
                      whileTap={{ scale: 0.95 }}
                      onClick={() => setTeamInstructionsModalOpen(true)}
                      className="relative flex items-center justify-center w-9 h-9 rounded-full text-white/60 hover:text-white hover:bg-white/10 border border-white/10 transition-all"
                      title="Team Instructions"
                    >
                      <Shield className="h-4 w-4 flex-shrink-0" />
                    </motion.button>

                    {/* Analysis Panel */}
                    <motion.button
                      whileHover={{ scale: 1.05 }}
                      whileTap={{ scale: 0.95 }}
                      onClick={() => {
                        if (sidePanelView === 'analysis' && rightPanelOpen) {
                          setRightPanelOpen(false);
                        } else {
                          setSidePanelView('analysis');
                          setRightPanelOpen(true);
                        }
                      }}
                      className={cn(
                        'relative flex items-center justify-center w-9 h-9 rounded-full border transition-all',
                        sidePanelView === 'analysis' && rightPanelOpen
                          ? 'bg-primary/20 text-primary border-primary/40 shadow-sm shadow-primary/20'
                          : 'text-white/60 hover:text-white hover:bg-white/10 border border-white/10'
                      )}
                      title="Tactical Intelligence"
                    >
                      <Activity className="h-4 w-4 flex-shrink-0" />
                    </motion.button>
                  </div>
                </div>
              </motion.div>
            </div>

            <div className="w-full h-full flex items-center justify-center min-h-0 relative">
              <TacticalPitch
                phase={activePhase === 'oop' ? 'oop' : 'ip'}
                formation={currentFormation}
                assignments={currentAssignments}
                players={players}
                selectedSlotId={selectedSlotId}
                onSelectSlot={handleSelectSlot}
                onMovePlayer={handleMovePlayer}
                onDropPlayerToSlot={handleDropPlayerToSlot}
                visualMode={visualMode}
                onSelectVisualMode={setVisualMode}
                clubColors={club.colors}
                // Transition & Tactical Overlays
                ipFormation={getFormation(tactics.ip.formationId)}
                ipAssignments={tactics.ip.assignments}
                oopFormation={getFormation(tactics.oop.formationId)}
                oopAssignments={tactics.oop.assignments}
                teamInstructions={tactics.teamInstructions}
                // Swap mode
                swapMode={swapMode}
                swapSelection={swapSelection}
                onSwapSelect={handleSwapSelect}
                onSwapConfirm={handleSwapConfirm}
                onSwapCancel={handleSwapCancel}
                // Pool players for drag-to-assign
                poolPlayers={players}
                onAssignPoolPlayer={handleAssignPoolPlayer}
              />
            </div>
          </div>

          {/* Bottom Live Bar */}
          <footer className="flex items-center justify-between px-4 py-2 border-t border-white/8 bg-black/30 shrink-0 text-xs whitespace-nowrap overflow-hidden flex-nowrap gap-3">
            <div className="flex items-center gap-3 text-white/50 min-w-0 shrink flex-nowrap whitespace-nowrap">
              <span className="flex items-center gap-1.5 shrink-0 whitespace-nowrap">
                <Zap className="h-3.5 w-3.5 text-green-400 shrink-0" />
                <span className="text-white/60">IP Shape:</span>
                <strong className="text-white font-mono whitespace-nowrap">
                  {getFormation(tactics.ip.formationId).name}
                </strong>
              </span>
              <span className="text-white/20 shrink-0">•</span>
              <span className="flex items-center gap-1.5 shrink-0 whitespace-nowrap">
                <Shield className="h-3.5 w-3.5 text-blue-400 shrink-0" />
                <span className="text-white/60">OOP Block:</span>
                <strong className="text-white font-mono whitespace-nowrap">
                  {getFormation(tactics.oop.formationId).name}
                </strong>
              </span>
            </div>

            <div className="flex items-center gap-3 shrink-0 flex-nowrap whitespace-nowrap">
              <span
                onClick={() => setTacticalAnalysisModalOpen(true)}
                className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-purple-500/20 text-purple-300 border border-purple-500/30 truncate max-w-[190px] whitespace-nowrap shrink-0 cursor-pointer hover:bg-purple-500/30 hover:border-purple-500/50 transition-all"
                title={`${analysis.identity.primary} — Click to open Tactical Report`}
              >
                {analysis.identity.primary}
              </span>
            </div>
          </footer>
        </main>

        {/* Right Panel: Config, Squad, Instructions, Analytics */}
        <AnimatePresence>
          {rightPanelOpen && (
            <motion.aside
              initial={{ width: 0, opacity: 0 }}
              animate={{ width: 360, opacity: 1 }}
              exit={{ width: 0, opacity: 0 }}
              transition={{ duration: 0.22, ease: 'easeInOut' }}
              className="border-l border-white/10 bg-black/30 shrink-0 flex flex-col overflow-hidden"
            >
              <div className="w-[360px] h-full flex flex-col">
                {/* Panel Sub-Header */}
                <div className="flex items-center justify-between px-4 py-2.5 border-b border-white/8 bg-black/20 shrink-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-white uppercase tracking-wider">
                      {sidePanelView === 'squad' && 'Squad Management'}
                      {sidePanelView === 'player' && 'Player Tactical Config'}
                      {sidePanelView === 'team_instructions' && 'Team Directives'}
                      {sidePanelView === 'analysis' && 'Tactical Intelligence'}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => setRightPanelOpen(false)}
                    className="p-1 rounded-md text-white/30 hover:text-white hover:bg-white/5 transition-colors"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>

                {/* Panel Body */}
                <div className="flex-1 overflow-hidden p-3.5">
                  {sidePanelView === 'squad' && (
                    <SquadPanel
                      players={players}
                      assignments={currentAssignments}
                      selectedSlotId={selectedSlotId}
                      formation={currentFormation}
                      onDragStart={playerId => {}}
                      onAssignToSlot={(playerId, slotId) => {
                        if (slotId) handleDropPlayerToSlot(playerId, slotId);
                      }}
                      onAutoSelectXI={handleAutoXI}
                      onSelectSlot={handleSelectSlot}
                      onOpenProfile={(player) => { setProfilePlayer(player); setPlayerProfileModalOpen(true); }}
                      onOpenSubstitutions={() => setSubstitutionsModalOpen(true)}
                      subOrder={subOrder}
                      onSubOrderChange={setSubOrder}
                      swapMode={swapMode}
                      swapSelection={swapSelection}
                      onSwapSelect={handleSwapSelect}
                    />
                  )}

                  {sidePanelView === 'player' && (
                    <PlayerConfigPanel
                      slot={selectedSlot}
                      assignment={selectedAssignment}
                      player={selectedPlayer}
                      allPlayers={players}
                      phase={activePhase === 'oop' ? 'oop' : 'ip'}
                      onRoleChange={handleRoleChange}
                      onDutyChange={handleDutyChange}
                      onToggleInstruction={handleToggleInstruction}
                      onAssignPlayer={(slotId, playerId) => handleDropPlayerToSlot(playerId, slotId)}
                      onRemovePlayer={slotId => {
                        setTactics(prev => {
                          const phase = activePhase === 'oop' ? 'oop' : 'ip';
                          const playerId = prev[phase].assignments.find(a => a.slotId === slotId)?.playerId;
                          const newAssignments = prev[phase].assignments.map(a =>
                            a.slotId === slotId ? { ...a, playerId: null } : a
                          );

                          // Sync to other phase - match by position
                          const otherPhase = phase === 'ip' ? 'oop' : 'ip';
                          const otherForm = getFormation(prev[otherPhase].formationId);
                          const currentForm = getFormation(prev[phase].formationId);
                          const targetSlot = currentForm.slots.find(s => s.id === slotId);
                          const targetPos = targetSlot?.position;

                          let otherAssignments = prev[otherPhase].assignments;
                          if (targetPos && playerId) {
                            const otherTargetSlot = otherForm.slots.find(s => s.position === targetPos);
                            if (otherTargetSlot) {
                              otherAssignments = otherAssignments.map(a => {
                                if (a.slotId === otherTargetSlot.id) return { ...a, playerId: null };
                                if (a.playerId === playerId) return { ...a, playerId: null };
                                return a;
                              });
                            }
                          }

                          return {
                            ...prev,
                            [phase]: { ...prev[phase], assignments: newAssignments },
                            [otherPhase]: { ...prev[otherPhase], assignments: otherAssignments },
                            hasUnsavedChanges: true,
                          };
                        });
                      }}
                      onOpenRoleInstructionModal={() => {
                        const targetSlot = selectedSlot || currentFormation.slots.find(s => s.id === selectedSlotId);
                        if (targetSlot) {
                          setRoleInstructionModal({
                            slot: targetSlot,
                            assignment: selectedAssignment,
                            player: selectedPlayer,
                            phase: activePhase === 'oop' ? 'oop' : 'ip',
                          });
                        }
                      }}
                      onOpenProfile={() => {
                        if (selectedPlayer) {
                          setProfilePlayer(selectedPlayer);
                          setPlayerProfileModalOpen(true);
                        }
                      }}
                      onOpenAssignModal={(slotId, position) => {
                        const currentAssignments = tactics[activePhase === 'oop' ? 'oop' : 'ip'].assignments;
                        const eligible = players
                          .filter(p => !currentAssignments.some(a => a.playerId === p.id))
                          .filter(p => canPlayPosition(p, position).canPlay)
                          .sort((a, b) => (b.overall || 0) - (a.overall || 0));
                        if (eligible.length > 0) {
                          setAssignModal({ slotId, position, eligiblePlayers: eligible });
                        }
                      }}
                    />
                  )}

                  
                  {sidePanelView === 'analysis' && (
                    <TacticalAnalysisPanel
                      analysis={analysis}
                      tacticalFamiliarity={tactics.tacticalFamiliarity}
                      systemName={tactics.systemName}
                      ipFormationId={tactics.ip.formationId}
                      oopFormationId={tactics.oop.formationId}
                      onOpenAnalysisModal={() => setTacticalAnalysisModalOpen(true)}
                    />
                  )}
                </div>
              </div>
            </motion.aside>
          )}
        </AnimatePresence>

        {/* Collapsed Drawer Opener */}
        {!rightPanelOpen && (
          <button
            type="button"
            onClick={() => setRightPanelOpen(true)}
            className="w-7 border-l border-white/8 bg-black/20 flex items-center justify-center text-white/30 hover:text-white hover:bg-white/5 transition-colors"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Save Preset Modal */}
      <AnimatePresence>
        {showPresetsModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
            onClick={e => {
              if (e.target === e.currentTarget) setShowPresetsModal(false);
            }}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0, y: 10 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 10 }}
              className="w-full max-w-md rounded-2xl border border-white/15 bg-[hsl(222_47%_8%)] p-6 shadow-2xl space-y-4"
            >
              <div>
                <h3 className="font-display text-lg font-bold text-white">Save Tactical System</h3>
                <p className="text-xs text-white/50 mt-0.5">
                  Preserve your dual-phase formations, instructions, player roles, and transition directives.
                </p>
              </div>

              <input
                type="text"
                value={presetName}
                onChange={e => setPresetName(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter') handleSavePreset();
                  if (e.key === 'Escape') setShowPresetsModal(false);
                }}
                placeholder="e.g. 4-3-3 Heavy Counter-Press / 5-3-2 Low Block"
                className="w-full bg-white/[0.04] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder:text-white/30 focus:outline-none focus:border-primary/60"
                autoFocus
              />

              <div className="flex gap-2 justify-end pt-2">
                <Button variant="outline" size="sm" onClick={() => setShowPresetsModal(false)} className="border-white/15 text-white/60">
                  Cancel
                </Button>
                <Button size="sm" onClick={handleSavePreset} className="bg-primary text-primary-foreground font-semibold">
                  Save Preset
                </Button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

        {/* Player Role & Instruction Modal */}
        {roleInstructionModal && (
          <PlayerRoleInstructionModal
            isOpen={true}
            onClose={() => setRoleInstructionModal(null)}
            slot={roleInstructionModal.slot}
            assignment={roleInstructionModal.assignment}
            player={roleInstructionModal.player}
            allPlayers={players}
            phase={roleInstructionModal.phase}
            onRoleChange={handleRoleChange}
            onDutyChange={handleDutyChange}
            onToggleInstruction={handleToggleInstruction}
          />
        )}

        {/* Team Instructions Modal */}
        <TeamInstructionsModal
          isOpen={teamInstructionsModalOpen}
          onClose={() => setTeamInstructionsModalOpen(false)}
          teamInstructions={tactics.teamInstructions}
          activePhase={activePhase}
          onUpdateSlider={handleTeamSlider}
          onToggle={handleTeamToggle}
          onDropdownChange={handleTeamDropdown}
          onMentalityChange={handleMentalityChange}
        />

        {/* Tactical Intelligence & Strategic Analysis Modal */}
        <TacticalAnalysisModal
          isOpen={tacticalAnalysisModalOpen}
          onClose={() => setTacticalAnalysisModalOpen(false)}
          analysis={analysis}
          tacticalFamiliarity={tactics.tacticalFamiliarity}
          systemName={tactics.systemName}
          ipFormationId={tactics.ip.formationId}
          oopFormationId={tactics.oop.formationId}
        />

        {/* Player Profile Modal */}
        <PlayerProfileModal
          isOpen={playerProfileModalOpen}
          onClose={() => { setPlayerProfileModalOpen(false); setProfilePlayer(null); }}
          player={profilePlayer}
          club={club}
        />

        {/* Assign Player Modal - shows eligible players for empty slot */}
        {assignModal && (
          <AssignModal
            slotId={assignModal.slotId}
            position={assignModal.position}
            eligiblePlayers={assignModal.eligiblePlayers}
            onAssign={(playerId) => {
              handleDropPlayerToSlot(playerId, assignModal.slotId);
              setAssignModal(null);
            }}
            onClose={() => setAssignModal(null)}
          />
        )}

        {/* Substitutions Modal */}
        <SubstitutionsModal
          isOpen={substitutionsModalOpen}
          onClose={() => setSubstitutionsModalOpen(false)}
          players={players}
          club={club}
          tactics={tactics}
          activePhase={activePhase === 'transition' ? 'ip' : activePhase}
          subOrder={subOrder}
          onSubOrderChange={setSubOrder}
          onApplySubstitutions={(substitutions) => {
            // Apply substitutions to both IP and OOP phases
            setTactics(prev => {
              const newIPAssignments = prev.ip.assignments.map(a => {
                const sub = substitutions.find(s => s.fromPlayerId === a.playerId);
                if (sub) {
                  return {
                    ...a,
                    playerId: sub.toPlayerId,
                    ...(sub.ipRoleId ? { roleId: sub.ipRoleId } : {}),
                    ...(sub.ipDuty ? { duty: sub.ipDuty } : {}),
                  };
                }
                return a;
              });
              const newOOPAssignments = prev.oop.assignments.map(a => {
                const sub = substitutions.find(s => s.fromPlayerId === a.playerId);
                if (sub) {
                  return {
                    ...a,
                    playerId: sub.toPlayerId,
                    ...(sub.oopRoleId ? { roleId: sub.oopRoleId } : {}),
                    ...(sub.oopDuty ? { duty: sub.oopDuty } : {}),
                  };
                }
                return a;
              });
              return {
                ...prev,
                ip: { ...prev.ip, assignments: newIPAssignments },
                oop: { ...prev.oop, assignments: newOOPAssignments },
                hasUnsavedChanges: true,
              };
            });
            // Clear sub order as subs have been used
            setSubOrder([]);
          }}
        />
      </div>
  );
}

// Assign Modal Component
function AssignModal({
  slotId,
  position,
  eligiblePlayers,
  onAssign,
  onClose,
}: {
  slotId: string;
  position: string;
  eligiblePlayers: Player[];
  onAssign: (playerId: string) => void;
  onClose: () => void;
}) {
  const formatSlotLabel = (id: string): string => {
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
      CF: 'Centre Forward',
      ST: 'Striker',
      SS: 'Second Striker',
    };
    return map[id] || id;
  };

  // Suitability styling - gradients and labels
  const getSuitabilityStyle = (suitability: string) => {
    switch (suitability) {
      case 'natural':
        return {
          label: 'Natural',
          gradient: 'linear-gradient(135deg, #4ade80 0%, #22c55e 100%)',
          border: '#4ade80',
          glow: '#4ade80',
          bg: 'linear-gradient(135deg, #4ade80/0.25 0%, #22c55e/0.15 100%)',
        };
      case 'accomplished':
        return {
          label: 'Accomplished',
          gradient: 'linear-gradient(135deg, #60a5fa 0%, #3b82f6 100%)',
          border: '#60a5fa',
          glow: '#60a5fa',
          bg: 'linear-gradient(135deg, #60a5fa/0.25 0%, #3b82f6/0.15 100%)',
        };
      case 'competent':
        return {
          label: 'Competent',
          gradient: 'linear-gradient(135deg, #fbbf24 0%, #f59e0b 100%)',
          border: '#fbbf24',
          glow: '#fbbf24',
          bg: 'linear-gradient(135deg, #fbbf24/0.25 0%, #f59e0b/0.15 100%)',
        };
      case 'awkward':
        return {
          label: 'Awkward',
          gradient: 'linear-gradient(135deg, #f87171 0%, #ef4444 100%)',
          border: '#f87171',
          glow: '#f87171',
          bg: 'linear-gradient(135deg, #f87171/0.25 0%, #ef4444/0.15 100%)',
        };
      default:
        return {
          label: 'Unable',
          gradient: 'linear-gradient(135deg, #9ca3af 0%, #6b7280 100%)',
          border: '#9ca3af',
          glow: '#9ca3af',
          bg: 'linear-gradient(135deg, #9ca3af/0.2 0%, #6b7280/0.1 100%)',
        };
    }
  };

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
        onClick={onClose}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          transition={{ type: 'spring', damping: 25, stiffness: 300 }}
          className="w-full max-w-md max-h-[80vh] glass-card border border-white/15 bg-black/40 backdrop-blur-xl shadow-2xl rounded-2xl overflow-hidden flex flex-col"
          onClick={e => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex items-center justify-between px-5 py-4 border-b border-white/10 bg-gradient-to-r from-white/[0.02] via-white/[0.01] to-white/[0.02] shrink-0">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-sky-500/30 to-sky-500/10 border border-sky-500/30 text-sky-400">
                <Users className="h-5 w-5" />
              </div>
              <div>
                <p className="font-display text-lg font-bold text-white flex items-center gap-2">
                  Assign Player
                  <Badge variant="outline" className="text-[10px] h-4 px-2 border-sky-500/30 bg-sky-500/10 text-sky-400 font-mono">
                    {position}
                  </Badge>
                </p>
                <p className="text-[11px] text-white/50">{formatSlotLabel(slotId)} &middot; {eligiblePlayers.length} eligible</p>
              </div>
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
          <div className="flex-1 h-full min-h-0 overflow-y-auto custom-scrollbar p-4 space-y-2">
                {eligiblePlayers.length === 0 ? (
                  <div className="text-center py-8 text-white/40">
                    <Users className="h-12 w-12 mx-auto mb-3 text-white/20" />
                    <p className="text-sm">No eligible players available</p>
                    <p className="text-xs mt-1">All players are assigned or cannot play this position</p>
                  </div>
                ) : (
                  eligiblePlayers.map((player) => {
                    const posCompat = canPlayPosition(player, position);
                    const style = getSuitabilityStyle(posCompat.suitability);
                    return (
                      <motion.button
                        key={player.id}
                        onClick={() => onAssign(player.id)}
                        whileHover={{ x: 4 }}
                        whileTap={{ scale: 0.98 }}
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ duration: 0.2 }}
                        className="w-full flex items-center gap-3 p-3 rounded-xl transition-all text-left relative overflow-hidden"
                        style={{
                          background: style.bg,
                          border: `1px solid ${style.border}40`,
                          boxShadow: `0 0 0 1px ${style.border}15, inset 0 1px 0 ${style.glow}10`,
                        }}
                      >
                        {/* Left accent bar */}
                        <div
                          className="absolute left-0 top-0 bottom-0 w-1.5"
                          style={{ background: style.gradient }}
                        />
                        <div
                          className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 relative z-10"
                          style={{
                            background: style.bg,
                            border: `1px solid ${style.border}50`,
                            boxShadow: `0 0 20px ${style.glow}20`,
                          }}
                        >
                          <Star className="h-5 w-5" style={{ color: style.glow, filter: 'drop-shadow(0 0 8px currentColor)' }} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-white truncate">
                            {player.shortName ?? player.fullName ?? `${player.firstName} ${player.lastName}`}
                          </p>
                          <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                            <span className="text-[11px] text-white/40">Age {player.age ?? '—'}</span>
                            <span className="text-[11px] font-bold text-white">OVR {player.overall ?? '—'}</span>
                            <span
                              className="text-[10px] px-2 py-0.5 rounded-full font-mono font-semibold text-white uppercase tracking-wider"
                              style={{
                                background: `linear-gradient(135deg, ${style.border}30 0%, ${style.border}10 100%)`,
                                border: `1px solid ${style.border}50`,
                                boxShadow: `0 0 10px ${style.glow}30`,
                              }}
                            >
                              {style.label}
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 text-white/40">
                          <Plus className="h-4 w-4" />
                        </div>
                      </motion.button>
                    );
                  })
                )}
              </div>

          {/* Footer */}
          <div className="flex items-center justify-end gap-3 px-5 py-4 border-t border-white/10 bg-white/[0.02] shrink-0">
            <Button variant="ghost" size="sm" onClick={onClose} className="text-white/60 hover:text-white">
              Cancel
            </Button>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}