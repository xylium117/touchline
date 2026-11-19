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
} from 'lucide-react';

import { useGameStore } from '@/store';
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
} from '@/lib/tactics';

import TacticalPitch from '@/components/tactics/TacticalPitch';
import PlayerConfigPanel from '@/components/tactics/PlayerConfigPanel';
import TeamInstructionsPanel from '@/components/tactics/TeamInstructionsPanel';
import SquadPanel from '@/components/tactics/SquadPanel';
import TacticalAnalysisPanel from '@/components/tactics/TacticalAnalysisPanel';

type SidePanelView = 'squad' | 'player' | 'team_instructions' | 'analysis' | 'setpieces' | 'presets';
type ActivePhase = 'ip' | 'oop' | 'transition';

function computeOverall(player: any): number {
  if (player?.overall && player.overall > 0) return player.overall;
  const attrs = player?.attributes;
  if (!attrs) return 60;
  return Math.round(((attrs.technical || 10) + (attrs.mental || 10) + (attrs.physical || 10)) / 3);
}

function autoAssignXI(players: any[], formation: FormationDefinition): Record<string, string> {
  const slots = formation.slots;
  const result: Record<string, string> = {};
  const usedIds = new Set<string>();

  const sorted = [...players].sort((a, b) => computeOverall(b) - computeOverall(a));

  for (const slot of slots) {
    const candidate = sorted.find(p => {
      if (usedIds.has(p.id)) return false;
      const pos = (p.position || '').toUpperCase();
      if (slot.position === 'GK') return pos === 'GK';
      if (['CB', 'RB', 'LB', 'RWB', 'LWB'].includes(slot.position)) {
        return ['CB', 'RB', 'LB', 'RWB', 'LWB'].includes(pos);
      }
      if (['CDM', 'CM', 'CAM', 'RM', 'LM'].includes(slot.position)) {
        return ['CDM', 'CM', 'CAM', 'RM', 'LM'].includes(pos);
      }
      if (['ST', 'CF', 'RW', 'LW'].includes(slot.position)) {
        return ['ST', 'CF', 'RW', 'LW'].includes(pos);
      }
      return false;
    });

    if (candidate) {
      result[slot.id] = candidate.id;
      usedIds.add(candidate.id);
    }
  }

  return result;
}

export default function TacticsPage() {
  const { players, club, _hasHydrated, isLoadingDatabase } = useGameStore();
  const [mounted, setMounted] = React.useState(false);

  // ── Core Tactical State ──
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
      const ipMap = autoAssignXI(players, ipForm);
      const oopMap = autoAssignXI(players, oopForm);

      setTactics(prev => ({
        ...prev,
        ip: {
          ...prev.ip,
          assignments: prev.ip.assignments.map(a => ({
            ...a,
            playerId: ipMap[a.slotId] || null,
          })),
        },
        oop: {
          ...prev.oop,
          assignments: prev.oop.assignments.map(a => ({
            ...a,
            playerId: oopMap[a.slotId] || null,
          })),
        },
      }));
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

  // ── Derived state ──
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

  // ── Handlers ──

  function handleSelectSlot(slotId: string) {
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

      return {
        ...prev,
        [phase]: { ...prev[phase], assignments: newAssignments },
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
      return {
        ...prev,
        [phase]: { ...prev[phase], assignments: newAssignments },
        hasUnsavedChanges: true,
      };
    });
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
        const oldMatch = oldAssignments.find(oA => {
          const oSlot = oldForm.slots.find(s => s.id === oA.slotId);
          return oSlot?.position === newSlot.position && oA.playerId && !usedPlayers.has(oA.playerId);
        });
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
    const ipMap = autoAssignXI(players, ipForm);
    const oopMap = autoAssignXI(players, oopForm);

    setTactics(prev => ({
      ...prev,
      ip: {
        ...prev.ip,
        assignments: prev.ip.assignments.map(a => ({ ...a, playerId: ipMap[a.slotId] || null })),
      },
      oop: {
        ...prev.oop,
        assignments: prev.oop.assignments.map(a => ({ ...a, playerId: oopMap[a.slotId] || null })),
      },
      hasUnsavedChanges: true,
    }));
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
      {/* ── 1. Top Tactical Management Header ── */}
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

      {/* ── 2. Main Workspace ── */}
      <div className="flex flex-1 overflow-hidden">
        {/* ── Left Sidebar (Formations & Mentality) ── */}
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
                      setSidePanelView(id);
                      setRightPanelOpen(true);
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

        {/* ── Center: Interactive Pitch Area ── */}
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
                    onClick={() => setActivePhase(id)}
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

            {/* Overlays Dropdown Menu (Space-Saving) */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 text-xs border-white/15 bg-white/[0.03] text-white/80 hover:text-white gap-1.5 px-3 shrink-0"
                >
                  <Eye className="h-3.5 w-3.5 text-primary shrink-0" />
                  <span className="font-semibold whitespace-nowrap">
                    Overlay: {
                      visualMode === 'passing_lanes' ? 'Passing' :
                      visualMode === 'pressing_zones' ? 'Press' :
                      visualMode === 'movement' ? 'Runs' :
                      visualMode === 'coverage' ? 'Zones' : 'Off'
                    }
                  </span>
                  <ChevronDown className="h-3 w-3 opacity-50 shrink-0" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48 bg-[hsl(222_47%_8%)] border-white/15">
                <DropdownMenuLabel className="text-[10px] text-white/40 uppercase font-semibold">
                  Tactical Overlays
                </DropdownMenuLabel>
                <DropdownMenuSeparator className="bg-white/10" />
                {[
                  { id: 'formation' as const, label: 'Off', desc: 'Standard player view' },
                  { id: 'passing_lanes' as const, label: 'Passing Lanes', desc: 'Proximity passing network' },
                  { id: 'pressing_zones' as const, label: 'Pressing Zones', desc: 'Defensive pressure radii' },
                  { id: 'movement' as const, label: 'Attacking Runs', desc: 'Offensive trajectory curves' },
                  { id: 'coverage' as const, label: 'Coverage Zones', desc: 'Zonal spatial occupation' },
                ].map(opt => (
                  <DropdownMenuItem
                    key={opt.id}
                    onClick={() => setVisualMode(opt.id)}
                    className="text-xs flex items-center justify-between cursor-pointer py-1.5"
                  >
                    <div>
                      <div className="font-medium text-white">{opt.label}</div>
                      <div className="text-[10px] text-white/40">{opt.desc}</div>
                    </div>
                    {visualMode === opt.id && <Check className="h-3.5 w-3.5 text-primary shrink-0 ml-2" />}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          {/* Interactive Tactical Pitch */}
          <div className="flex-1 flex items-center justify-center p-4 overflow-hidden relative">
            <div className="w-full h-full max-w-2xl flex items-center justify-center">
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

        {/* ── Right Panel: Config, Squad, Instructions, Analytics ── */}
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
                          return {
                            ...prev,
                            [phase]: {
                              ...prev[phase],
                              assignments: prev[phase].assignments.map(a =>
                                a.slotId === slotId ? { ...a, playerId: null } : a
                              ),
                            },
                            hasUnsavedChanges: true,
                          };
                        });
                      }}
                    />
                  )}

                  {sidePanelView === 'team_instructions' && (
                    <TeamInstructionsPanel
                      teamInstructions={tactics.teamInstructions}
                      activePhase={activePhase}
                      onUpdateSlider={handleTeamSlider}
                      onToggle={handleTeamToggle}
                      onDropdownChange={handleTeamDropdown}
                      onMentalityChange={handleMentalityChange}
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

      {/* ── Save Preset Modal ── */}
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
    </div>
  );
}
