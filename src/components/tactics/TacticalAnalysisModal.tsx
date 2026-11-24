'use client';

import * as React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Brain,
  Zap,
  Shield,
  CheckCircle2,
  AlertTriangle,
  Info,
  Scale,
  Sparkles,
  X,
  Gauge,
  Activity,
  ArrowRightLeft,
  Flame,
} from 'lucide-react';

import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';

import {
  TacticalAnalysisResult,
  TacticalObservation,
  getFormation,
} from '@/lib/tactics';

export interface TacticalAnalysisModalProps {
  isOpen: boolean;
  onClose: () => void;
  analysis: TacticalAnalysisResult;
  tacticalFamiliarity: number;
  systemName: string;
  ipFormationId: string;
  oopFormationId: string;
}

export default function TacticalAnalysisModal({
  isOpen,
  onClose,
  analysis,
  tacticalFamiliarity,
  systemName,
  ipFormationId,
  oopFormationId,
}: TacticalAnalysisModalProps) {
  const [filterType, setFilterType] = React.useState<'all' | 'tradeoff' | 'strength' | 'weakness'>('all');

  const ipForm = React.useMemo(() => getFormation(ipFormationId), [ipFormationId]);
  const oopForm = React.useMemo(() => getFormation(oopFormationId), [oopFormationId]);

  const ipAttackers = ipForm.slots.filter(s => s.group === 'ATT').length;
  const oopDefenders = oopForm.slots.filter(s => s.group === 'DEF').length;

  const filteredObservations = React.useMemo(() => {
    if (filterType === 'all') return analysis.observations;
    return analysis.observations.filter(o => o.type === filterType);
  }, [analysis.observations, filterType]);

  const tradeoffsCount = analysis.tradeoffsCount ?? analysis.observations.filter(o => o.type === 'tradeoff').length;
  const strengthsCount = analysis.strengthsCount ?? analysis.observations.filter(o => o.type === 'strength').length;
  const weaknessesCount = analysis.weaknessesCount ?? analysis.observations.filter(o => o.type === 'weakness').length;

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-4"
        onClick={onClose}
        aria-hidden="true"
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 15 }}
          transition={{ type: 'spring', damping: 25, stiffness: 300 }}
          className="w-full max-w-4xl max-h-[92vh] glass-card border border-white/15 bg-black/70 backdrop-blur-2xl shadow-2xl rounded-2xl overflow-hidden flex flex-col"
          onClick={e => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-white/10 bg-white/[0.02] shrink-0">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-purple-500/20 border border-purple-500/40 text-purple-400">
                <Brain className="h-5 w-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="font-display text-lg font-bold text-white">Tactical Report</h2>
                  <Badge variant="outline" className="border-purple-500/30 text-purple-300 bg-purple-500/10 text-[10px] px-2 py-0.5">
                    Live Analysis
                  </Badge>
                </div>
                <p className="text-xs text-white/50">
                  How your shape, roles, and instructions work on the pitch.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg text-white/40 hover:text-white hover:bg-white/10 transition-colors"
              aria-label="Close modal"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Modal Body with smooth scrolling */}
          <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-6 space-y-6">
            {/* ── 1. Tactical Identity Banner ── */}
            <div className="relative overflow-hidden rounded-2xl border border-purple-500/30 bg-gradient-to-br from-purple-900/30 via-black/50 to-blue-950/30 p-5 shadow-lg">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-bold tracking-wider uppercase text-purple-400 flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5" /> Playing Style
                </span>
                <span className="text-xs text-white/40 font-mono">
                  Preset: <strong className="text-white">{systemName || 'Custom'}</strong>
                </span>
              </div>

              <h3
                className="text-2xl font-display font-extrabold tracking-tight text-white mb-1.5"
                style={{
                  background: 'linear-gradient(135deg, #c084fc 0%, #a855f7 50%, #60a5fa 100%)',
                  WebkitBackgroundClip: 'text',
                  WebkitTextFillColor: 'transparent',
                }}
              >
                {analysis.identity.primary}
              </h3>
              <p className="text-sm text-white/70 mb-4 leading-relaxed max-w-2xl">
                {analysis.identity.secondary}
              </p>

              <div className="flex flex-wrap gap-2 pt-1 border-t border-white/10">
                {analysis.identity.tags.map(tag => (
                  <span
                    key={tag}
                    className="px-2.5 py-1 rounded-full text-xs font-medium bg-purple-500/15 border border-purple-500/30 text-purple-200"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>

            {/* ── 2. Dual Phase Shape Comparison ── */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="rounded-xl border border-green-500/25 bg-green-950/20 p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-xs font-bold text-green-400 uppercase tracking-wider">
                    <Zap className="h-3.5 w-3.5" /> In Possession
                  </span>
                  <span className="text-[11px] text-green-300/80 bg-green-500/15 px-2 py-0.5 rounded-full border border-green-500/30">
                    {ipAttackers} Attackers
                  </span>
                </div>
                <div className="text-lg font-bold text-white tracking-tight">
                  {ipForm.name}
                </div>
                <p className="text-xs text-white/50 leading-relaxed">
                  Attackers push forward into channels to create overloads and scoring chances.
                </p>
              </div>

              <div className="rounded-xl border border-blue-500/25 bg-blue-950/20 p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-xs font-bold text-blue-400 uppercase tracking-wider">
                    <Shield className="h-3.5 w-3.5" /> Out of Possession
                  </span>
                  <span className="text-[11px] text-blue-300/80 bg-blue-500/15 px-2 py-0.5 rounded-full border border-blue-500/30">
                    {oopDefenders} Defenders
                  </span>
                </div>
                <div className="text-lg font-bold text-white tracking-tight">
                  {oopForm.name}
                </div>
                <p className="text-xs text-white/50 leading-relaxed">
                  Team drops back into shape to deny central space and protect the box.
                </p>
              </div>
            </div>

            {/* ── 3. Formational Matchup Intelligence ── */}
            <div className="space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 pt-1">
                <h4 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
                  <ArrowRightLeft className="h-4 w-4 text-purple-400" />
                  Matchup Guide
                </h4>
                <span className="text-[11px] text-white/40">
                  How this tactic fares against common setups
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {/* Most Effective Against */}
                <div className="rounded-xl border border-green-500/25 bg-green-950/20 p-4 space-y-3">
                  <div className="flex items-center justify-between pb-2 border-b border-green-500/20">
                    <span className="text-xs font-bold text-green-400 uppercase tracking-wider flex items-center gap-1.5">
                      <CheckCircle2 className="h-4 w-4" /> Strong Matchups
                    </span>
                    <Badge variant="outline" className="bg-green-500/15 text-green-300 border-green-500/30 text-[10px] px-2 py-0.5">
                      Tactical Edge
                    </Badge>
                  </div>

                  <div className="space-y-2.5">
                    {analysis.effectiveAgainst?.map((matchup, idx) => (
                      <div key={matchup.formationId || idx} className="p-3.5 rounded-lg bg-black/40 border border-green-500/20 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-white flex items-center gap-1.5">
                            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-green-500/20 text-green-300 text-[10px] font-mono font-bold">
                              {idx + 1}
                            </span>
                            {matchup.formationName}
                          </span>
                          <span className={cn(
                            "text-[9px] uppercase font-bold px-1.5 py-0.5 rounded border",
                            matchup.verdict === 'dominant'
                              ? "bg-emerald-500/20 border-emerald-500/40 text-emerald-300"
                              : "bg-green-500/15 border-green-500/30 text-green-300"
                          )}>
                            {matchup.verdict === 'dominant' ? 'Dominant' : 'Favorable'}
                          </span>
                        </div>

                        <div className="text-[11px] font-semibold text-green-300/90 flex items-center gap-1">
                          <Sparkles className="h-3 w-3 text-green-400 shrink-0" />
                          {matchup.title}
                        </div>

                        <p className="text-xs text-white/70 leading-relaxed">
                          {matchup.explanation}
                        </p>

                        <div className="pt-1 flex items-center gap-1.5 text-[10px] text-white/40">
                          <span className="text-white/30 uppercase tracking-wider">Key reason:</span>
                          <span className="text-green-300 font-mono bg-green-500/10 px-1.5 py-0.5 rounded border border-green-500/20">
                            {matchup.keyTacticalVector}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Most Vulnerable / Exploited Against */}
                <div className="rounded-xl border border-red-500/25 bg-red-950/20 p-4 space-y-3">
                  <div className="flex items-center justify-between pb-2 border-b border-red-500/20">
                    <span className="text-xs font-bold text-red-400 uppercase tracking-wider flex items-center gap-1.5">
                      <AlertTriangle className="h-4 w-4" /> Tough Matchups
                    </span>
                    <Badge variant="outline" className="bg-red-500/15 text-red-300 border-red-500/30 text-[10px] px-2 py-0.5">
                      Watch Out
                    </Badge>
                  </div>

                  <div className="space-y-2.5">
                    {analysis.vulnerableAgainst?.map((matchup, idx) => (
                      <div key={matchup.formationId || idx} className="p-3.5 rounded-lg bg-black/40 border border-red-500/20 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-white flex items-center gap-1.5">
                            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-red-500/20 text-red-300 text-[10px] font-mono font-bold">
                              {idx + 1}
                            </span>
                            {matchup.formationName}
                          </span>
                          <span className={cn(
                            "text-[9px] uppercase font-bold px-1.5 py-0.5 rounded border",
                            matchup.verdict === 'critical'
                              ? "bg-red-500/25 border-red-500/50 text-red-300"
                              : "bg-amber-500/15 border-amber-500/30 text-amber-300"
                          )}>
                            {matchup.verdict === 'critical' ? 'Vulnerable' : 'Tricky'}
                          </span>
                        </div>

                        <div className="text-[11px] font-semibold text-red-300/90 flex items-center gap-1">
                          <AlertTriangle className="h-3 w-3 text-red-400 shrink-0" />
                          {matchup.title}
                        </div>

                        <p className="text-xs text-white/70 leading-relaxed">
                          {matchup.explanation}
                        </p>

                        <div className="pt-1 flex items-center gap-1.5 text-[10px] text-white/40">
                          <span className="text-white/30 uppercase tracking-wider">Key danger:</span>
                          <span className="text-red-300 font-mono bg-red-500/10 px-1.5 py-0.5 rounded border border-red-500/20">
                            {matchup.keyTacticalVector}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* ── 4. Strategic Observations with Filters ── */}
            <div className="space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2">
                  <h4 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
                    <Gauge className="h-4 w-4 text-purple-400" />
                    Tactical Breakdown ({analysis.observations.length})
                  </h4>

                  {/* Filter Pills */}
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => setFilterType('all')}
                      className={cn(
                        'px-2.5 py-1 rounded-lg text-xs font-semibold transition-all border',
                        filterType === 'all'
                          ? 'bg-white/15 border-white/30 text-white shadow-sm'
                          : 'bg-white/5 border-transparent text-white/50 hover:text-white'
                      )}
                    >
                      All ({analysis.observations.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setFilterType('tradeoff')}
                      className={cn(
                        'px-2.5 py-1 rounded-lg text-xs font-semibold transition-all border flex items-center gap-1.5',
                        filterType === 'tradeoff'
                          ? 'bg-amber-500/20 border-amber-500/40 text-amber-300 shadow-sm'
                          : 'bg-white/5 border-transparent text-white/50 hover:text-amber-300'
                      )}
                    >
                      <Scale className="h-3 w-3" />
                      Trade-offs ({tradeoffsCount})
                    </button>
                    <button
                      type="button"
                      onClick={() => setFilterType('strength')}
                      className={cn(
                        'px-2.5 py-1 rounded-lg text-xs font-semibold transition-all border flex items-center gap-1.5',
                        filterType === 'strength'
                          ? 'bg-green-500/20 border-green-500/40 text-green-300 shadow-sm'
                          : 'bg-white/5 border-transparent text-white/50 hover:text-green-300'
                      )}
                    >
                      <CheckCircle2 className="h-3 w-3" />
                      Strengths ({strengthsCount})
                    </button>
                    <button
                      type="button"
                      onClick={() => setFilterType('weakness')}
                      className={cn(
                        'px-2.5 py-1 rounded-lg text-xs font-semibold transition-all border flex items-center gap-1.5',
                        filterType === 'weakness'
                          ? 'bg-red-500/20 border-red-500/40 text-red-300 shadow-sm'
                          : 'bg-white/5 border-transparent text-white/50 hover:text-red-300'
                      )}
                    >
                      <AlertTriangle className="h-3 w-3" />
                      Flaws ({weaknessesCount})
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                  {filteredObservations.map((obs, idx) => {
                    const isStrength = obs.type === 'strength';
                    const isWeakness = obs.type === 'weakness';
                    const isTradeoff = obs.type === 'tradeoff';

                    return (
                      <div
                        key={idx}
                        className={cn(
                          'p-4 rounded-xl border transition-all flex flex-col justify-between gap-3',
                          isTradeoff
                            ? 'bg-amber-500/[0.08] border-amber-500/30 text-amber-100 shadow-sm'
                            : isStrength
                            ? 'bg-green-500/[0.06] border-green-500/25 text-green-100'
                            : isWeakness
                            ? 'bg-red-500/[0.06] border-red-500/25 text-red-100'
                            : 'bg-blue-500/[0.06] border-blue-500/25 text-blue-100'
                        )}
                      >
                        <div className="space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-2">
                              {isTradeoff ? (
                                <Scale className="h-4 w-4 text-amber-400 shrink-0" />
                              ) : isStrength ? (
                                <CheckCircle2 className="h-4 w-4 text-green-400 shrink-0" />
                              ) : isWeakness ? (
                                <AlertTriangle className="h-4 w-4 text-red-400 shrink-0" />
                              ) : (
                                <Info className="h-4 w-4 text-blue-400 shrink-0" />
                              )}
                              <span className="text-xs font-bold text-white tracking-tight">
                                {obs.title}
                              </span>
                            </div>

                            <span
                              className={cn(
                                'text-[9px] uppercase font-bold px-1.5 py-0.5 rounded shrink-0 border',
                                obs.phase === 'ip'
                                    ? 'border-green-500/30 text-green-400 bg-green-500/10'
                                    : obs.phase === 'oop'
                                    ? 'border-blue-500/30 text-blue-400 bg-blue-500/10'
                                    : obs.phase === 'transition'
                                    ? 'border-purple-500/30 text-purple-400 bg-purple-500/10'
                                    : 'border-white/20 text-white/50 bg-white/5'
                              )}
                            >
                              {obs.phase === 'ip' ? 'Attack' : obs.phase === 'oop' ? 'Defend' : obs.phase === 'transition' ? 'Transition' : 'Both'}
                            </span>
                          </div>

                          <p className="text-xs text-white/70 leading-relaxed">
                            {obs.detail}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
          </div>

          {/* Footer */}
          <div className="px-6 py-3 border-t border-white/10 bg-white/[0.02] flex items-center justify-between shrink-0">
            <span className="text-xs text-white/40">
              Updates automatically as you tweak your tactics and roles.
            </span>
            <Button size="sm" onClick={onClose} className="bg-primary text-primary-foreground font-semibold px-5">
              Done
            </Button>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
