'use client';

import * as React from 'react';
import { motion } from 'framer-motion';
import {
  Swords,
  Shield,
  Zap,
  Save,
  Sliders,
  BarChart3,
  Users,
  ArrowLeftRight,
  Sparkles,
  Check,
} from 'lucide-react';
import { useGameStore, type Player } from '@/store';
import { AiTacticalAdvisor } from '@/components/tactics/AiTacticalAdvisor';
import { api } from '@/lib/api';
import { useCareerSession } from '@/lib/useCareer';
import { Badge } from '@/components/ui/Badge';
import { ClubLogo } from '@/components/club/ClubLogo';
import {
  ClubPageHero,
  GlassPanel,
  GlassTabBar,
  ClubButton,
} from '@/components/ui/TouchlineShell';
import {
  FORMATIONS,
  getFormation,
  getFormationSlotDefaults,
  defaultTacticsState,
  analyzeTactics,
  canPlayPosition,
  type TacticsState,
  type FormationDefinition,
  type Duty,
  type TeamInstructionState,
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
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/Dialog';

type ActivePhase = 'ip' | 'oop';
type SideTab = 'squad' | 'player' | 'analysis' | 'ai';

function autoAssignXI(players: Player[], formation: FormationDefinition, preferredIds?: string[]) {
  const pool = preferredIds?.length
    ? players.filter((p) => preferredIds.includes(p.id))
    : [...players];
  const used = new Set<string>();
  const startingXI: Record<string, string> = {};

  for (const slot of formation.slots) {
    let best: Player | null = null;
    let bestScore = -1;
    for (const p of pool) {
      if (used.has(p.id)) continue;
      const compat = canPlayPosition(p, slot.position);
      const fit = compat.canPlay ? 100 : 30;
      const score = fit * 2 + (p.overall || 65);
      if (score > bestScore) {
        bestScore = score;
        best = p;
      }
    }
    if (best) {
      startingXI[slot.id] = best.id;
      used.add(best.id);
    }
  }

  const substitutes = players
    .filter((p) => !used.has(p.id))
    .sort((a, b) => (b.overall || 0) - (a.overall || 0))
    .slice(0, 7)
    .map((p) => p.id);

  return { startingXI, assignedPlayerIds: Array.from(used), substitutes };
}

export default function TacticsPage() {
  const { players, club, _hasHydrated, isLoadingDatabase } = useGameStore();
  const { careerId } = useCareerSession();
  const [mounted, setMounted] = React.useState(false);

  const [tactics, setTactics] = React.useState<TacticsState>(() => defaultTacticsState());
  const [activePhase, setActivePhase] = React.useState<ActivePhase>('ip');
  const [sideTab, setSideTab] = React.useState<SideTab>('squad');
  const [activeOverlays, setActiveOverlays] = React.useState<string[]>(['passing_lanes']);
  const [selectedSlotId, setSelectedSlotId] = React.useState<string | null>(null);
  const [subOrder, setSubOrder] = React.useState<string[]>([]);
  const [saveToast, setSaveToast] = React.useState(false);

  const [teamInstructionsOpen, setTeamInstructionsOpen] = React.useState(false);
  const [analysisModalOpen, setAnalysisModalOpen] = React.useState(false);
  const [subsModalOpen, setSubsModalOpen] = React.useState(false);
  const [roleModalSlotId, setRoleModalSlotId] = React.useState<string | null>(null);
  const [profilePlayer, setProfilePlayer] = React.useState<Player | null>(null);
  const [assignModal, setAssignModal] = React.useState<{
    slotId: string;
    position: string;
    eligiblePlayers: Player[];
  } | null>(null);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  React.useEffect(() => {
    if (!players.length) return;
    const ipHasAssignments = tactics.ip.assignments.some((a) => a.playerId);
    if (!ipHasAssignments) {
      const ipForm = getFormation(tactics.ip.formationId);
      const oopForm = getFormation(tactics.oop.formationId);
      const ipRes = autoAssignXI(players, ipForm);
      const oopRes = autoAssignXI(players, oopForm, ipRes.assignedPlayerIds);
      setTactics((prev) => ({
        ...prev,
        ip: {
          ...prev.ip,
          assignments: prev.ip.assignments.map((a) => ({
            ...a,
            playerId: ipRes.startingXI[a.slotId] || null,
          })),
        },
        oop: {
          ...prev.oop,
          assignments: prev.oop.assignments.map((a) => ({
            ...a,
            playerId: oopRes.startingXI[a.slotId] || null,
          })),
        },
      }));
      setSubOrder(ipRes.substitutes);
    }
  }, [players.length]);

  if (!mounted || !_hasHydrated || isLoadingDatabase || !club) {
    return (
      <div className="flex h-[70vh] items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <motion.div
            className="h-10 w-10 rounded-full border-4 border-t-transparent"
            style={{ borderColor: 'var(--club-primary)', borderTopColor: 'transparent' }}
            animate={{ rotate: 360 }}
            transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
          />
          <p className="text-sm text-muted-foreground">Loading Tactical Board...</p>
        </div>
      </div>
    );
  }

  const currentPhaseConfig = activePhase === 'oop' ? tactics.oop : tactics.ip;
  const currentFormation = getFormation(currentPhaseConfig.formationId);
  const currentAssignments = currentPhaseConfig.assignments;
  const analysis = analyzeTactics(tactics);

  const selectedSlot = selectedSlotId
    ? currentFormation.slots.find((s) => s.id === selectedSlotId) || null
    : null;
  const selectedAssignment = selectedSlotId
    ? currentAssignments.find((a) => a.slotId === selectedSlotId) || null
    : null;
  const selectedPlayer = selectedAssignment?.playerId
    ? players.find((p) => p.id === selectedAssignment.playerId) || null
    : null;

  const handleAutoAssign = () => {
    if (!players.length) return;
    const ipForm = getFormation(tactics.ip.formationId);
    const oopForm = getFormation(tactics.oop.formationId);
    const ipRes = autoAssignXI(players, ipForm);
    const oopRes = autoAssignXI(players, oopForm, ipRes.assignedPlayerIds);
    setTactics((prev) => ({
      ...prev,
      ip: {
        ...prev.ip,
        assignments: prev.ip.assignments.map((a) => ({ ...a, playerId: ipRes.startingXI[a.slotId] || null })),
      },
      oop: {
        ...prev.oop,
        assignments: prev.oop.assignments.map((a) => ({ ...a, playerId: oopRes.startingXI[a.slotId] || null })),
      },
      hasUnsavedChanges: true,
    }));
    setSubOrder(ipRes.substitutes);
  };

  const handleSaveTactics = async () => {
    setTactics((prev) => ({ ...prev, hasUnsavedChanges: false }));
    if (careerId) {
      await api.saveTactics(careerId, tactics).catch(() => {});
    }
    setSaveToast(true);
    setTimeout(() => setSaveToast(false), 2200);
  };

  const handleFormationChange = (formationId: string) => {
    const form = getFormation(formationId);
    const phaseKey = activePhase;
    const assigned = autoAssignXI(players, form);
    setTactics((prev) => ({
      ...prev,
      [phaseKey]: {
        ...prev[phaseKey],
        formationId,
        assignments: form.slots.map((s) => {
          const defaults = getFormationSlotDefaults(formationId, s);
          return {
            slotId: s.id,
            playerId: assigned.startingXI[s.id] || null,
            roleId: defaults.roleId,
            duty: defaults.duty,
            instructionsIP: [],
            instructionsOOP: [],
          };
        }),
      },
      hasUnsavedChanges: true,
    }));
    setSelectedSlotId(null);
  };

  const handleSelectSlot = (slotId: string) => {
    const assignment = currentAssignments.find((a) => a.slotId === slotId);
    const player = assignment?.playerId ? players.find((p) => p.id === assignment.playerId) : null;
    if (!player) {
      const slot = currentFormation.slots.find((s) => s.id === slotId);
      if (slot) {
        const eligible = players
          .filter((p) => !currentAssignments.some((a) => a.playerId === p.id))
          .filter((p) => canPlayPosition(p, slot.position).canPlay)
          .sort((a, b) => (b.overall || 0) - (a.overall || 0));
        if (eligible.length > 0) {
          setAssignModal({ slotId, position: slot.position, eligiblePlayers: eligible });
          return;
        }
      }
    }
    setSelectedSlotId((prev) => (prev === slotId ? null : slotId));
    setSideTab('player');
  };

  const handleSwapSlots = (fromSlotId: string, toSlotId: string) => {
    if (fromSlotId === toSlotId) return;
    setTactics((prev) => {
      const list = prev[activePhase].assignments;
      const fromAsgn = list.find((a) => a.slotId === fromSlotId);
      const toAsgn = list.find((a) => a.slotId === toSlotId);
      if (!fromAsgn || !toAsgn) return prev;
      return {
        ...prev,
        [activePhase]: {
          ...prev[activePhase],
          assignments: list.map((a) => {
            if (a.slotId === fromSlotId) return { ...a, playerId: toAsgn.playerId };
            if (a.slotId === toSlotId) return { ...a, playerId: fromAsgn.playerId };
            return a;
          }),
        },
        hasUnsavedChanges: true,
      };
    });
  };

  const handleAssignPlayer = (slotId: string, playerId: string | null) => {
    setTactics((prev) => ({
      ...prev,
      [activePhase]: {
        ...prev[activePhase],
        assignments: prev[activePhase].assignments.map((a) =>
          a.slotId === slotId ? { ...a, playerId } : a.playerId === playerId ? { ...a, playerId: null } : a
        ),
      },
      hasUnsavedChanges: true,
    }));
    setAssignModal(null);
  };

  const handleRoleChange = (slotId: string, roleId: string) => {
    setTactics((prev) => ({
      ...prev,
      [activePhase]: {
        ...prev[activePhase],
        assignments: prev[activePhase].assignments.map((a) => (a.slotId === slotId ? { ...a, roleId } : a)),
      },
      hasUnsavedChanges: true,
    }));
  };

  const handleDutyChange = (slotId: string, duty: Duty) => {
    setTactics((prev) => ({
      ...prev,
      [activePhase]: {
        ...prev[activePhase],
        assignments: prev[activePhase].assignments.map((a) => (a.slotId === slotId ? { ...a, duty } : a)),
      },
      hasUnsavedChanges: true,
    }));
  };

  const handleToggleInstruction = (slotId: string, instructionId: string, phase: 'ip' | 'oop') => {
    setTactics((prev) => ({
      ...prev,
      [phase]: {
        ...prev[phase],
        assignments: prev[phase].assignments.map((a) => {
          if (a.slotId !== slotId) return a;
          const cur = (a as any).instructions || { ip: [], oop: [] };
          const list: string[] = Array.isArray(cur[phase]) ? cur[phase] : [];
          const nextList = list.includes(instructionId)
            ? list.filter((x) => x !== instructionId)
            : [...list, instructionId];
          return { ...a, instructions: { ...cur, [phase]: nextList } };
        }),
      },
      hasUnsavedChanges: true,
    }));
  };

  const overallFit = Math.round((analysis as any).overallRating ?? (analysis as any).balanceScore ?? 78);

  const roleSlot = roleModalSlotId ? currentFormation.slots.find((s) => s.id === roleModalSlotId) || null : null;
  const roleAsgn = roleModalSlotId ? currentAssignments.find((a) => a.slotId === roleModalSlotId) || null : null;
  const rolePlayer = roleAsgn?.playerId ? players.find((p) => p.id === roleAsgn.playerId) || null : null;

  return (
    <div className="space-y-6">
      <ClubPageHero
        eyebrow={`Tactical Command • ${currentFormation.name}`}
        title="Tactics & Matchday Shape"
        subtitle={`${club.name} — In-Possession & Out-of-Possession spatial setup`}
        leading={
          <ClubLogo
            uniqueId={club.uniqueId}
            shortName={club.shortName}
            name={club.name}
            colors={club.colors}
            className="h-14 w-14 rounded-2xl bg-white p-1.5 shadow-lg"
            textClassName="text-lg"
          />
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ClubButton variant="glass" size="sm" onClick={handleAutoAssign}>
              <Zap className="h-3.5 w-3.5 text-amber-400" /> Auto-Pick XI
            </ClubButton>
            <ClubButton variant="glass" size="sm" onClick={() => setTeamInstructionsOpen(true)}>
              <Sliders className="h-3.5 w-3.5" /> Team Instructions
            </ClubButton>
            <ClubButton variant="glass" size="sm" onClick={() => setSubsModalOpen(true)}>
              <ArrowLeftRight className="h-3.5 w-3.5" /> Matchday Bench
            </ClubButton>
            <ClubButton size="sm" onClick={handleSaveTactics}>
              {saveToast ? <Check className="h-3.5 w-3.5" /> : <Save className="h-3.5 w-3.5" />}
              {saveToast ? 'Saved' : 'Save Tactics'}
            </ClubButton>
          </div>
        }
        footer={
          <div className="flex flex-wrap items-center justify-between gap-3">
            <GlassTabBar
              layoutId="tactics-phase-pill"
              active={activePhase}
              onChange={setActivePhase}
              tabs={[
                { id: 'ip', label: 'In Possession (IP)', icon: <Swords className="h-3.5 w-3.5" /> },
                { id: 'oop', label: 'Out of Possession (OP)', icon: <Shield className="h-3.5 w-3.5" /> },
              ]}
            />

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-muted-foreground">Formation:</span>
              <select
                value={currentPhaseConfig.formationId}
                onChange={(e) => handleFormationChange(e.target.value)}
                className="h-9 rounded-xl border border-white/15 bg-card/80 px-3 text-xs font-semibold backdrop-blur-md"
              >
                {FORMATIONS.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
              <Badge variant="outline" className="font-num border-white/15">
                Fit {overallFit}/100
              </Badge>
            </div>
          </div>
        }
      />

      {/* Main Split Workspace: Interactive Pitch + Right Command Panel */}
      <div className="grid gap-6 lg:grid-cols-12 items-start">
        <GlassPanel
          className="lg:col-span-7"
          title={`${activePhase === 'oop' ? 'Out of Possession' : 'In Possession'} Pitch`}
          subtitle="Click any player node to inspect, swap, or assign"
          icon={<Swords className="h-4 w-4" />}
          action={
            <ClubButton variant="ghost" size="sm" onClick={() => setAnalysisModalOpen(true)}>
              <BarChart3 className="h-3.5 w-3.5" /> Full Analysis
            </ClubButton>
          }
        >
          <div className="flex flex-wrap items-center gap-1.5 mb-3">
            {[
              { id: 'passing_lanes', label: 'Passing Lanes' },
              { id: 'pressing_zones', label: 'Pressing Zones' },
              { id: 'compactness', label: 'Width & Compactness' },
              { id: 'movement', label: 'Movement & Runs' },
              { id: 'coverage', label: 'Coverage & Channels' },
            ].map((ov) => {
              const active = activeOverlays.includes(ov.id);
              return (
                <button
                  key={ov.id}
                  type="button"
                  onClick={() =>
                    setActiveOverlays((prev) =>
                      prev.includes(ov.id) ? prev.filter((x) => x !== ov.id) : [...prev, ov.id]
                    )
                  }
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-medium border transition-colors cursor-pointer ${
                    active
                      ? 'border-white/25 bg-white/15 text-foreground'
                      : 'border-white/10 bg-white/[0.03] text-muted-foreground hover:bg-white/[0.07]'
                  }`}
                >
                  {ov.label}
                </button>
              );
            })}
            {activeOverlays.length > 0 && (
              <button
                type="button"
                onClick={() => setActiveOverlays([])}
                className="rounded-lg px-2 py-1 text-[11px] text-muted-foreground hover:text-foreground cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>
          <TacticalPitch
            formation={currentFormation}
            assignments={currentAssignments}
            players={players}
            phase={activePhase}
            selectedSlotId={selectedSlotId}
            visualMode="formation"
            showOverlays={activeOverlays}
            teamInstructions={tactics.teamInstructions}
            onSelectSlot={handleSelectSlot}
            onAssignPoolPlayer={(slotId: string, pid: string) => handleAssignPlayer(slotId, pid)}
            onMovePlayer={handleSwapSlots}
            onDropPlayerToSlot={(pid: string, slotId: string) => handleAssignPlayer(slotId, pid)}
          />
        </GlassPanel>

        <div className="lg:col-span-5 space-y-4">
          <GlassTabBar
            layoutId="tactics-side-pill"
            active={sideTab}
            onChange={setSideTab}
            className="w-full"
            tabs={[
              { id: 'squad', label: 'Squad', icon: <Users className="h-3.5 w-3.5" /> },
              { id: 'player', label: 'Role', icon: <Sliders className="h-3.5 w-3.5" /> },
              { id: 'analysis', label: 'Shape', icon: <BarChart3 className="h-3.5 w-3.5" /> },
              { id: 'ai', label: 'AI', icon: <Sparkles className="h-3.5 w-3.5" /> },
            ]}
          />

          <GlassPanel contentClassName="p-4 max-h-[640px] overflow-y-auto custom-scrollbar">
            {sideTab === 'squad' && (
              <SquadPanel
                players={players}
                assignments={currentAssignments}
                formation={currentFormation}
                selectedSlotId={selectedSlotId}
                onSelectSlot={handleSelectSlot}
                onOpenProfile={(p: Player) => setProfilePlayer(p)}
                onDragStart={() => {}}
                onAssignToSlot={(playerId: string, slotId: string | null) => {
                  if (slotId) handleAssignPlayer(slotId, playerId);
                }}
                onAutoSelectXI={handleAutoAssign}
              />
            )}

            {sideTab === 'player' && (
              <PlayerConfigPanel
                slot={selectedSlot}
                assignment={selectedAssignment}
                player={selectedPlayer}
                allPlayers={players}
                phase={activePhase}
                onRoleChange={handleRoleChange}
                onDutyChange={handleDutyChange}
                onToggleInstruction={handleToggleInstruction}
                onAssignPlayer={(slotId, pid) => handleAssignPlayer(slotId, pid)}
                onRemovePlayer={(slotId) => handleAssignPlayer(slotId, null)}
                onOpenProfile={() => selectedPlayer && setProfilePlayer(selectedPlayer)}
                onOpenRoleInstructionModal={() => selectedSlotId && setRoleModalSlotId(selectedSlotId)}
                onOpenAssignModal={(slotId, pos) => {
                  const eligible = players
                    .filter((p) => !currentAssignments.some((a) => a.playerId === p.id))
                    .filter((p) => canPlayPosition(p, pos).canPlay);
                  setAssignModal({ slotId, position: pos, eligiblePlayers: eligible });
                }}
              />
            )}

            {sideTab === 'analysis' && (
              <TacticalAnalysisPanel
                analysis={analysis}
                tacticalFamiliarity={tactics.tacticalFamiliarity || 80}
                systemName={tactics.systemName || currentFormation.name}
                ipFormationId={tactics.ip.formationId}
                oopFormationId={tactics.oop.formationId}
              />
            )}

            {sideTab === 'ai' && (
              <AiTacticalAdvisor
                activePhase={activePhase}
                tactics={tactics}
                onApplyRecommendation={(patch) => {
                  if (patch?.formation) {
                    const found = FORMATIONS.find((f) => f.name === patch.formation || f.id === patch.formation);
                    if (found) handleFormationChange(found.id);
                  }
                  if (patch?.teamInstructions || patch?.mentality) {
                    setTactics((prev) => ({
                      ...prev,
                      teamInstructions: {
                        ...prev.teamInstructions,
                        ...(patch.teamInstructions || {}),
                        ...(patch.mentality ? { mentality: patch.mentality as any } : {}),
                      },
                      hasUnsavedChanges: true,
                    }));
                  }
                  if (patch?.roles?.length) {
                    setTactics((prev) => ({
                      ...prev,
                      [activePhase]: {
                        ...prev[activePhase],
                        assignments: prev[activePhase].assignments.map((a) => {
                          const r = patch.roles?.find((x) => x.slotId === a.slotId);
                          return r ? { ...a, roleId: r.roleId, duty: (r.duty as any) || a.duty } : a;
                        }),
                      },
                      hasUnsavedChanges: true,
                    }));
                  }
                }}
              />
            )}
          </GlassPanel>
        </div>
      </div>

      {/* Assign Player Dialog */}
      <Dialog open={!!assignModal} onOpenChange={(o) => !o && setAssignModal(null)}>
        <DialogContent className="max-w-md max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Assign {assignModal?.position} Slot</DialogTitle>
          </DialogHeader>
          <div className="space-y-2 mt-2">
            {assignModal?.eligiblePlayers.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => handleAssignPlayer(assignModal.slotId, p.id)}
                className="w-full flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.03] hover:bg-white/[0.08] px-3.5 py-2.5 text-sm cursor-pointer"
              >
                <span className="font-medium">{p.shortName || `${p.firstName} ${p.lastName}`}</span>
                <Badge variant="outline" className="font-num">{p.overall} OVR</Badge>
              </button>
            ))}
          </div>
        </DialogContent>
      </Dialog>

      <TeamInstructionsModal
        isOpen={teamInstructionsOpen}
        onClose={() => setTeamInstructionsOpen(false)}
        teamInstructions={tactics.teamInstructions}
        activePhase={activePhase}
        onUpdateSlider={(phase, id, value) =>
          setTactics((prev) => {
            const key = phase === 'oop' ? 'oopSliders' : phase === 'transition' ? 'transitionSliders' : 'ipSliders';
            const currentMap = (prev.teamInstructions as any)[key] || {};
            return {
              ...prev,
              teamInstructions: {
                ...prev.teamInstructions,
                [key]: { ...currentMap, [id]: value },
              },
              hasUnsavedChanges: true,
            };
          })
        }
        onToggle={(phase, id) =>
          setTactics((prev) => {
            const key = phase === 'oop' ? 'oopToggles' : phase === 'transition' ? 'transitionToggles' : 'ipToggles';
            const currentMap = (prev.teamInstructions as any)[key] || {};
            return {
              ...prev,
              teamInstructions: {
                ...prev.teamInstructions,
                [key]: { ...currentMap, [id]: !currentMap[id] },
              },
              hasUnsavedChanges: true,
            };
          })
        }
        onDropdownChange={(phase, id, value) =>
          setTactics((prev) => {
            const key = phase === 'transition' ? 'transitionDropdowns' : 'oopDropdowns';
            const currentMap = (prev.teamInstructions as any)[key] || {};
            return {
              ...prev,
              teamInstructions: {
                ...prev.teamInstructions,
                [key]: { ...currentMap, [id]: value },
              },
              hasUnsavedChanges: true,
            };
          })
        }
        onMentalityChange={(mentality) =>
          setTactics((prev) => ({
            ...prev,
            teamInstructions: { ...prev.teamInstructions, mentality },
            hasUnsavedChanges: true,
          }))
        }
      />

      <TacticalAnalysisModal
        isOpen={analysisModalOpen}
        onClose={() => setAnalysisModalOpen(false)}
        analysis={analysis}
        tacticalFamiliarity={tactics.tacticalFamiliarity || 80}
        systemName={tactics.systemName || currentFormation.name}
        ipFormationId={tactics.ip.formationId}
        oopFormationId={tactics.oop.formationId}
      />

      <SubstitutionsModal
        {...({
          isOpen: subsModalOpen,
          onClose: () => setSubsModalOpen(false),
          players,
          tactics,
          activePhase,
          assignments: currentAssignments,
          subOrder,
          onUpdateSubOrder: setSubOrder,
        } as any)}
      />

      {roleSlot && (
        <PlayerRoleInstructionModal
          isOpen={!!roleModalSlotId}
          onClose={() => setRoleModalSlotId(null)}
          slot={roleSlot}
          assignment={roleAsgn}
          player={rolePlayer}
          allPlayers={players}
          phase={activePhase}
          onRoleChange={handleRoleChange}
          onDutyChange={handleDutyChange}
          onToggleInstruction={handleToggleInstruction}
        />
      )}

      <PlayerProfileModal
        player={profilePlayer}
        club={club}
        isOpen={!!profilePlayer}
        onClose={() => setProfilePlayer(null)}
      />
    </div>
  );
}
