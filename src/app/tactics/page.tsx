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
} from 'lucide-react';

import { useGameStore, type Player } from '@/store';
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
} from '@/lib/tactics';

import TacticalPitch from '@/components/tactics/TacticalPitch';
import PlayerConfigPanel from '@/components/tactics/PlayerConfigPanel';
import SquadPanel from '@/components/tactics/SquadPanel';
import TacticalAnalysisPanel from '@/components/tactics/TacticalAnalysisPanel';
import PlayerRoleInstructionModal from '@/components/tactics/PlayerRoleInstructionModal';
import TeamInstructionsModal from '@/components/tactics/TeamInstructionsModal';
import { PlayerProfileModal } from '@/components/player/PlayerProfileModal';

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
  preferredXI?: string[] // Optional: preferred player IDs to keep in XI
): AutoAssignResult {
  // If we have a preferred XI, filter to those players first, then fill from pool
  let availablePlayers = players;

  if (preferredXI && preferredXI.length > 0) {
    // Start with preferred players, then add remaining pool
    const preferredPlayers = players.filter(p => preferredXI.includes(p.id));
    const otherPlayers = players.filter(p => !preferredXI.includes(p.id));
    availablePlayers = [...preferredPlayers, ...otherPlayers];
  }

  // Use Hungarian algorithm for optimal assignment
  const optimalAssignment = findOptimalAssignment(availablePlayers, formation.slots);

  const startingXI: Record<string, string> = {};
  const assignedPlayers = new Set<string>();

  // Convert Map to Record
  optimalAssignment.forEach((playerId, slotId) => {
    startingXI[slotId] = playerId;
    assignedPlayers.add(playerId);
  });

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

  return { startingXI, substitutes, assignedPlayerIds: Array.from(assignedPlayers) };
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
  const [saveToast, setSaveToast] = React.useState(false);
  const [recommendedSubs, setRecommendedSubs] = React.useState<string[]>([]);
  const [roleInstructionModal, setRoleInstructionModal] = React.useState<{ slot: FormationSlot; assignment: PlayerAssignment; player: Player; phase: 'ip' | 'oop' } | null>(null);
  const [teamInstructionsModalOpen, setTeamInstructionsModalOpen] = React.useState(false);
  const [playerProfileModalOpen, setPlayerProfileModalOpen] = React.useState(false);
  // Assign modal state - shows eligible players for empty slot
  const [assignModal, setAssignModal] = React.useState<{ slotId: string; position: string; eligiblePlayers: Player[] } | null>(null);
  // Swap mode state
  const [swapMode, setSwapMode] = React.useState<'idle' | 'selecting_first' | 'selecting_second'>('idle');
  const [swapSelection, setSwapSelection] = React.useState<string | null>(null);

  // Visualization modes for toolbar dropdown
  const visualizationModes = React.useMemo(() => [
    { id: 'formation', label: 'Formation', icon: Users },
    { id: 'passing_lanes', label: 'Passing Lanes', icon: ArrowLeftRight },
    { id: 'pressing_zones', label: 'Pressing Zones', icon: Target },
    { id: 'coverage', label: 'Coverage', icon: Shield },
    { id: 'movement', label: 'Movement', icon: Zap },
    { id: 'transition', label: 'Transition', icon: RotateCcw },
  ], []);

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
    setRecommendedSubs(ipResult.substitutes);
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
      // Set recommended subs from IP phase (primary)
      setRecommendedSubs(ipResult.substitutes);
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
  function handleSwapSelect(slotId: string) {
    if (swapMode === 'selecting_first') {
      // First click: select a player to move
      setSwapSelection(slotId);
      setSwapMode('selecting_second');
    } else if (swapMode === 'selecting_second' && swapSelection !== null && slotId !== swapSelection) {
      // Second click: confirm swap
      handleMovePlayer(swapSelection, slotId);
      setSwapMode('idle');
      setSwapSelection(null);
    }
  }

  function handleSwapConfirm(firstSlotId: string, secondSlotId: string) {
    handleMovePlayer(firstSlotId, secondSlotId);
    setSwapMode('idle');
    setSwapSelection(null);
  }

  function handleSwapCancel() {
    setSwapMode('idle');
    setSwapSelection(null);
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
            roleId: oldMatch.roleId,
            duty: oldMatch.duty,
          };
        }
        return newA;
      });

      return {
        ...prev,
        [phase]: { formationId, assignments: carried },
        hasUnsavedChanges: true,
      };
    });
  }

  function handleRoleChange(slotId: string, roleId: string) {
    setTactics(prev => {
      const phase = activePhase === 'oop' ? 'oop' : 'ip';
      return {
        ...prev,
        [phase]: {
          ...prev[phase],
          assignments: prev[phase].assignments.map(a =>
            a.slotId === slotId ? { ...a, roleId } : a
          ),
        },
        hasUnsavedChanges: true,
      };
    });
  }

  function handleDutyChange(slotId: string, duty: Duty) {
    setTactics(prev => {
      const phase = activePhase === 'oop' ? 'oop' : 'ip';
      return {
        ...prev,
        [phase]: {
          ...prev[phase],
          assignments: prev[phase].assignments.map(a =>
            a.slotId === slotId ? { ...a, duty } : a
          ),
        },
        hasUnsavedChanges: true,
      };
    });
  }

  function handleToggleInstruction(slotId: string, instrId: string, instrPhase: 'ip' | 'oop') {
    setTactics(prev => {
      const phase = activePhase === 'oop' ? 'oop' : 'ip';
      return {
        ...prev,
        [phase]: {
          ...prev[phase],
          assignments: prev[phase].assignments.map(a => {
            if (a.slotId !== slotId) return a;
            const key = instrPhase === 'ip' ? 'instructionsIP' : 'instructionsOOP';
            const current = a[key];
            const updated = current.includes(instrId)
              ? current.filter(id => id !== instrId)
              : [...current, instrId];
            return { ...a, [key]: updated };
          }),
        },
        hasUnsavedChanges: true,
      };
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
    // Update recommended subs from IP phase (primary)
    setRecommendedSubs(ipResult.substitutes);
  }

  function handleSaveTactics() {
    setTactics(prev => ({ ...prev, hasUnsavedChanges: false }));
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
      {/* 1. Top Tactical Management Header */}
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
                IP: <strong className="text-green-400">{tactics.ip.formationId}</strong> ➔ OOP:{' '}
                <strong className="text-blue-400">{tactics.oop.formationId}</strong>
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

      {/* 2. Main Workspace */}
      <div className="flex flex-1 overflow-hidden">
        {/* Left Sidebar (Formations & Mentality) */}
        <aside className="w-60 shrink-0 border-r border-white/10 bg-black/25 flex flex-col">
          <ScrollArea className="flex-1">
            <div className="p-3.5 space-y-4">
              {/* Formation Selector Card */}
              <div className="rounded-xl border border-white/8 bg-white/[0.02] p-3 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-white/70 uppercase tracking-wider flex items-center gap-1.5">
                    <Target className="h-3.5 w-3.5 text-primary" /> Formation
                  </span>
                  <Badge variant="outline" className="text-[10px] uppercase font-mono border-white/15 text-white/50 px-1.5">
                    {activeFormationTab.toUpperCase()}
                  </Badge>
                </div>

                {/* Switch between editing IP vs OOP formation */}
                <div className="grid grid-cols-2 gap-1 p-0.5 rounded-lg bg-black/40 border border-white/8">
                  <button
                    type="button"
                    onClick={() => setActiveFormationTab('ip')}
                    className={cn(
                      'py-1 text-xs font-semibold rounded-md transition-all',
                      activeFormationTab === 'ip'
                        ? 'bg-green-500/20 text-green-300 border border-green-500/40 shadow-sm'
                        : 'text-white/40 hover:text-white/70'
                    )}
                  >
                    In Poss.
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveFormationTab('oop')}
                    className={cn(
                      'py-1 text-xs font-semibold rounded-md transition-all',
                      activeFormationTab === 'oop'
                        ? 'bg-blue-500/20 text-blue-300 border border-blue-500/40 shadow-sm'
                        : 'text-white/40 hover:text-white/70'
                    )}
                  >
                    Out Poss.
                  </button>
                </div>

                {/* Formations Grid */}
                <div className="grid grid-cols-2 gap-1.5 max-h-56 overflow-y-auto pr-0.5">
                  {FORMATIONS.filter(f => !f.id.includes('3-2-5') && !f.id.includes('2-3-5')).map(form => {
                    const activeId = activeFormationTab === 'ip' ? tactics.ip.formationId : tactics.oop.formationId;
                    const isSelected = activeId === form.id;
                    return (
                      <button
                        key={form.id}
                        type="button"
                        onClick={() => handleFormationChange(form.id, activeFormationTab)}
                        className={cn(
                          'p-2 rounded-lg text-xs font-bold transition-all border text-center',
                          isSelected
                            ? activeFormationTab === 'ip'
                              ? 'bg-green-500/20 border-green-500/50 text-green-300 shadow-sm'
                              : 'bg-blue-500/20 border-blue-500/50 text-blue-300 shadow-sm'
                            : 'bg-white/[0.02] border-white/5 text-white/50 hover:bg-white/[0.05] hover:text-white/80'
                        )}
                      >
                        {form.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Mentality Quick Selector */}
              <div className="rounded-xl border border-white/8 bg-white/[0.02] p-3 space-y-2">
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
                              ? 'border-white/20 bg-white/10 text-white shadow-sm'
                              : 'border-transparent text-white/40 hover:bg-white/[0.04] hover:text-white/70'
                          )}
                        >
                          <div className="flex items-center gap-2">
                            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: m.color }} />
                            <span>{m.label}</span>
                          </div>
                          {isCurrent && <Check className="h-3 w-3 text-white" />}
                        </button>
                      );
                    }
                  )}
                </div>
              </div>

              {/* Panel Quick Switcher */}
              <div className="rounded-xl border border-white/8 bg-white/[0.02] p-3 space-y-1">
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
                        : 'text-white/50 hover:bg-white/[0.04] hover:text-white/80'
                    )}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{label}</span>
                  </button>
                ))}
              </div>
            </div>
          </ScrollArea>
        </aside>

        {/* Center: Interactive Pitch Area */}
        <main className="flex-1 flex flex-col min-w-0 bg-[hsl(222_47%_3%)]">
          {/* Phase Control Bar */}
          <div className="flex items-center justify-between px-6 py-2 border-b border-white/8 bg-black/20 shrink-0 gap-3 overflow-x-auto">
            {/* Phase Selector Segmented Control */}
            <div className="flex items-center gap-1 p-1 rounded-xl bg-white/[0.03] border border-white/10 shadow-inner shrink-0">
              {[
                { id: 'ip' as const, label: 'In Possession', icon: Zap, color: '#4ade80' },
                { id: 'oop' as const, label: 'Out of Possession', icon: Shield, color: '#60a5fa' },
                { id: 'transition' as const, label: 'Transitions', icon: ArrowLeftRight, color: '#fbbf24' },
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
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-white/60 hover:text-white hover:bg-white/[0.04] border border-white/10 bg-white/[0.03] transition-all whitespace-nowrap shrink-0"
                  style={{ pointerEvents: 'auto' }}
                >
                  <div className="flex items-center gap-1">
                    <Eye className="h-3.5 w-3.5" />
                    <span className="capitalize">{visualizationModes.find(m => m.id === visualMode)?.label || 'Formation'}</span>
                  </div>
                  <ChevronDown className="h-3 w-3 opacity-50" />
                </motion.button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="w-40 glass-card border border-white/15 bg-black/80 backdrop-blur-2xl shadow-2xl rounded-xl p-1" align="end" sideOffset={5}>
                {visualizationModes.map(mode => (
                  <DropdownMenuItem
                    key={mode.id}
                    className={cn(
                      'flex items-center gap-1.5 px-2 py-1 text-xs rounded transition-colors',
                      visualMode === mode.id
                        ? 'bg-gradient-to-r from-primary/20 to-primary/10 text-primary-foreground'
                        : 'text-white/70 hover:bg-white/10 hover:text-white'
                    )}
                    onClick={() => setVisualMode(mode.id as VisualizationMode)}
                  >
                    <mode.icon className="h-3.5 w-3.5 shrink-0" />
                    <span className="capitalize font-medium">{mode.label}</span>
                    {visualMode === mode.id && <Check className="h-3.5 w-3.5 text-primary ml-auto" />}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          {/* Interactive Tactical Pitch */}
          <div className="flex-1 flex flex-col items-center justify-center p-4 overflow-hidden relative pt-12">
            {/* Floating Glass Dock Toolbar - Top Right of Pitch (Redesigned) */}
            <div className="absolute top-2 right-2 z-30 pointer-events-none">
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
                      onClick={() => setSwapMode(swapMode === 'idle' ? 'selecting_first' : 'idle')}
                      className={cn(
                        'relative flex items-center justify-center w-9 h-9 rounded-full transition-all duration-300',
                        swapMode !== 'idle'
                          ? 'bg-gradient-to-r from-emerald-500/30 to-emerald-500/10 text-emerald-300 border border-emerald-500/50 shadow-[0_0_16px_-2px_rgba(16,185,129,0.4)] shadow-lg'
                          : 'text-white/60 hover:text-white hover:bg-white/10 border border-white/10'
                      )}
                      title={swapMode === 'idle' ? 'Swap' : 'Cancel'}
                    >
                      <ArrowLeftRight className={cn('h-4 w-4 flex-shrink-0', swapMode !== 'idle' && 'animate-pulse')} />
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

                    {/* Auto Assign - uses Users icon for XI */}
                    <motion.button
                      whileHover={{ scale: 1.05 }}
                      whileTap={{ scale: 0.95 }}
                      onClick={handleAutoAssign}
                      className="relative flex items-center justify-center w-9 h-9 rounded-full text-white/60 hover:text-white hover:bg-white/10 border border-white/10 transition-all"
                      title="Auto-Assign XI"
                    >
                      <Users className="h-4 w-4 flex-shrink-0" />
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
                      onClick={() => setSidePanelView('analysis')}
                      className="relative flex items-center justify-center w-9 h-9 rounded-full text-white/60 hover:text-white hover:bg-white/10 border border-white/10 transition-all"
                      title="Analysis"
                    >
                      <Activity className="h-4 w-4 flex-shrink-0" />
                    </motion.button>
                  </div>
                </div>
              </motion.div>
            </div>

            <div className="w-full max-w-2xl h-full flex items-center justify-center min-h-0">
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
                clubColors={club.colors}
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
          <footer className="flex items-center justify-between px-6 py-2 border-t border-white/8 bg-black/30 shrink-0 text-xs">
            <div className="flex items-center gap-4 text-white/50">
              <span className="flex items-center gap-1.5">
                <Zap className="h-3.5 w-3.5 text-green-400" />
                IP Shape: <strong className="text-white font-mono">{tactics.ip.formationId}</strong>
              </span>
              <span className="text-white/20">•</span>
              <span className="flex items-center gap-1.5">
                <Shield className="h-3.5 w-3.5 text-blue-400" />
                OOP Block: <strong className="text-white font-mono">{tactics.oop.formationId}</strong>
              </span>
            </div>

            <div className="flex items-center gap-3">
              <span className="text-[11px] text-white/40 font-mono">
                Threat: <span className="text-green-400 font-bold">{analysis.ipScore}</span> | Defense:{' '}
                <span className="text-blue-400 font-bold">{analysis.oopScore}</span>
              </span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-500/20 text-purple-300 border border-purple-500/30">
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
                      recommendedSubs={new Set(recommendedSubs)}
                      recommendedSubsOrder={recommendedSubs}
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
                        const ipForm = getFormation(tactics.ip.formationId);
                        const slot = ipForm.slots.find(s => s.id === selectedSlotId);
                        const assignment = tactics[activePhase === 'oop' ? 'oop' : 'ip'].assignments.find(a => a.slotId === selectedSlotId);
                        const player = selectedSlotId ? players.find(p => p.id === assignment?.playerId) : null;
                        if (slot && assignment && player) {
                          setRoleInstructionModal({ slot, assignment, player, phase: activePhase === 'oop' ? 'oop' : 'ip' });
                        }
                      }}
                      onOpenProfile={() => setPlayerProfileModalOpen(true)}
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

        {/* Player Profile Modal */}
        <PlayerProfileModal
          isOpen={playerProfileModalOpen}
          onClose={() => setPlayerProfileModalOpen(false)}
          player={selectedPlayer}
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
                  eligiblePlayers.map((player) => (
                    <motion.button
                      key={player.id}
                      onClick={() => onAssign(player.id)}
                      whileHover={{ x: 4 }}
                      whileTap={{ scale: 0.98 }}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ duration: 0.2 }}
                      className="w-full flex items-center gap-3 p-3 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 hover:border-white/20 transition-all text-left"
                    >
                      <div
                        className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
                        style={{
                          background: `linear-gradient(135deg, #22c55e/0.3 0%, #22c55e/0.1 100%)`,
                          border: '1px solid #22c55e/30'
                        }}
                      >
                        <Star className="h-5 w-5 text-emerald-400" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-white truncate">
                          {player.shortName ?? player.fullName ?? `${player.firstName} ${player.lastName}`}
                        </p>
                        <div className="flex items-center gap-2 mt-0.5">
                          <span className="text-[11px] text-white/40">Age {player.age ?? '—'}</span>
                          <span className="text-[11px] font-bold text-white">OVR {player.overall ?? '—'}</span>
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-400 border border-sky-500/30 font-mono">
                            {canPlayPosition(player, position).suitability}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 text-white/40">
                        <Plus className="h-4 w-4" />
                      </div>
                    </motion.button>
                  ))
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