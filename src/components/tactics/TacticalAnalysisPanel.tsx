'use client';

import * as React from 'react';
import { motion } from 'framer-motion';
import {
  Brain,
  Activity,
  Sparkles,
  ChevronRight,
  ShieldAlert,
  Flame,
  Scale,
  CheckCircle2,
  AlertTriangle,
  ArrowRightLeft,
} from 'lucide-react';

import { cn } from '@/lib/utils';
import { ScrollArea } from '@/components/ui/ScrollArea';
import { Button } from '@/components/ui/Button';

import {
  TacticalAnalysisResult,
  getFormation,
} from '@/lib/tactics';

export interface TacticalAnalysisPanelProps {
  analysis: TacticalAnalysisResult;
  tacticalFamiliarity: number;
  systemName: string;
  ipFormationId: string;
  oopFormationId: string;
  onOpenAnalysisModal?: () => void;
}

export default function TacticalAnalysisPanel({
  analysis,
  tacticalFamiliarity,
  systemName,
  ipFormationId,
  oopFormationId,
  onOpenAnalysisModal,
}: TacticalAnalysisPanelProps) {
  const ipForm = React.useMemo(() => getFormation(ipFormationId), [ipFormationId]);
  const oopForm = React.useMemo(() => getFormation(oopFormationId), [oopFormationId]);

  return (
    <div className="flex flex-col h-full space-y-4">
      {/* ── System Philosophy Pill Banner ── */}
      <div
        className="rounded-2xl border backdrop-blur-xl p-3.5 space-y-1.5"
        style={{
          borderColor: 'color-mix(in srgb, var(--club-primary) 32%, transparent)',
          backgroundColor: 'color-mix(in srgb, var(--club-primary) 10%, transparent)',
        }}
      >
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-bold tracking-wider uppercase text-purple-400 flex items-center gap-1.5">
            <Sparkles className="h-3 w-3" /> Playing Style
          </span>
          <span className="text-[10px] text-white/40 font-mono">
            {systemName || 'Custom'}
          </span>
        </div>
        <div className="text-sm font-bold text-white tracking-tight truncate">
          {analysis.identity.primary}
        </div>
        <p className="text-[11px] text-white/50 leading-relaxed line-clamp-2">
          {analysis.identity.secondary}
        </p>
      </div>

      <ScrollArea className="flex-1 pr-1 custom-scrollbar-sm overflow-y-auto">
        <div className="space-y-4">
          {/* ── 1. Tactical Ratings (The Percentage Sliders) ── */}
          <div className="rounded-2xl border border-white/10 bg-white/[0.03] backdrop-blur-md p-3.5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-white/70 uppercase tracking-wider flex items-center gap-1.5">
                <Activity className="h-3.5 w-3.5 text-primary" /> Tactical Ratings
              </span>
              <span className="text-[10px] text-white/35 font-mono">0-100</span>
            </div>

            <div className="space-y-3">
              {[
                { label: 'Attacking Threat', value: analysis.ipScore, color: '#4ade80' },
                { label: 'Defensive Solidity', value: analysis.oopScore, color: '#60a5fa' },
                { label: 'Tactical Balance', value: analysis.balanceScore, color: '#c084fc' },
                { label: 'Physical Strain Risk', value: analysis.fatigueRisk, color: analysis.fatigueRisk > 70 ? '#f87171' : '#fbbf24' },
                { label: 'Transition Vulnerability', value: analysis.transitionRisk, color: analysis.transitionRisk > 65 ? '#f87171' : '#38bdf8' },
              ].map(({ label, value, color }) => (
                <div key={label} className="space-y-1">
                  <div className="flex justify-between items-baseline text-xs">
                    <span className="text-white/80 font-medium">
                      {label}
                    </span>
                    <span className="font-bold text-white font-mono">{value}%</span>
                  </div>
                  <div className="h-2 rounded-full bg-white/8 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-700"
                      style={{ width: `${value}%`, backgroundColor: color }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* ── 2. Team Familiarity (Percentage Bars) ── */}
          <div className="rounded-2xl border border-white/10 bg-white/[0.03] backdrop-blur-md p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-white/70 uppercase tracking-wider flex items-center gap-1.5">
                <Brain className="h-3.5 w-3.5 text-cyan-400" /> Tactic Familiarity
              </span>
              <span className="text-xs font-bold text-cyan-300 font-mono">
                {tacticalFamiliarity}%
              </span>
            </div>

            <div className="h-2.5 rounded-full bg-white/8 overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-700"
                style={{
                  width: `${tacticalFamiliarity}%`,
                  background: 'linear-gradient(90deg, #38bdf8 0%, #4ade80 100%)',
                }}
              />
            </div>

            <div className="grid grid-cols-3 gap-1.5 pt-1 text-center">
              {[
                { label: 'Formation', val: Math.max(10, tacticalFamiliarity - 4) },
                { label: 'Roles', val: Math.max(10, tacticalFamiliarity - 8) },
                { label: 'Directives', val: Math.max(10, tacticalFamiliarity + 2) },
              ].map(({ label, val }) => (
                <div key={label} className="p-1.5 rounded-lg bg-black/30 border border-white/5">
                  <div className="text-xs font-bold text-white font-mono">{val}%</div>
                  <div className="text-[9px] text-white/35 uppercase">{label}</div>
                </div>
              ))}
            </div>
          </div>

          {/* ── 3. Quick Matchup Guide ── */}
          {analysis.effectiveAgainst?.[0] && analysis.vulnerableAgainst?.[0] && (
            <div className="rounded-2xl border border-white/10 bg-white/[0.03] backdrop-blur-md p-3.5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold text-white/60 uppercase tracking-wider flex items-center gap-1.5">
                  <ArrowRightLeft className="h-3 w-3 text-purple-400" /> Matchup Guide
                </span>
                <span className="text-[10px] text-purple-300 font-mono">Head-to-Head</span>
              </div>

              <div className="space-y-1.5 text-xs">
                <div className="flex items-center justify-between p-2 rounded-lg bg-green-500/10 border border-green-500/20">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <CheckCircle2 className="h-3.5 w-3.5 text-green-400 shrink-0" />
                    <span className="text-white/80 font-medium truncate">Strong vs</span>
                  </div>
                  <span className="font-bold text-green-300 text-xs truncate max-w-[130px]">
                    {analysis.effectiveAgainst[0].formationName}
                  </span>
                </div>

                <div className="flex items-center justify-between p-2 rounded-lg bg-red-500/10 border border-red-500/20">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <AlertTriangle className="h-3.5 w-3.5 text-red-400 shrink-0" />
                    <span className="text-white/80 font-medium truncate">Weak vs</span>
                  </div>
                  <span className="font-bold text-red-300 text-xs truncate max-w-[130px]">
                    {analysis.vulnerableAgainst[0].formationName}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* ── 4. Open Full Tactical Analysis Modal Button ── */}
          {onOpenAnalysisModal && (
            <motion.button
              type="button"
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.99 }}
              onClick={onOpenAnalysisModal}
              className="w-full flex items-center justify-between p-3.5 rounded-xl border border-purple-500/30 bg-gradient-to-r from-purple-500/15 via-purple-500/5 to-transparent text-purple-200 hover:border-purple-500/50 hover:bg-purple-500/20 transition-all cursor-pointer shadow-sm group"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-purple-500/20 border border-purple-500/30 text-purple-300 shrink-0">
                  <Brain className="h-4 w-4" />
                </div>
                <div className="text-left min-w-0">
                  <div className="text-xs font-bold text-white tracking-tight flex items-center gap-1.5">
                    Full Tactical Report
                  </div>
                  <div className="text-[10px] text-white/50 truncate">
                    {analysis.observations.length} insights • Strengths & Flaws
                  </div>
                </div>
              </div>

              <ChevronRight className="h-4 w-4 text-purple-400 group-hover:translate-x-0.5 transition-transform shrink-0" />
            </motion.button>
          )}
        </div>
      </ScrollArea>
    </div>
  );
}
