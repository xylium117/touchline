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
  Layers,
  ChevronDown,
  Sparkles,
  TrendingUp,
  Activity,
  Gauge,
} from 'lucide-react';

import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/Badge';
import { ScrollArea } from '@/components/ui/ScrollArea';
import { Separator } from '@/components/ui/Separator';
import { Button } from '@/components/ui/Button';

import {
  TacticalAnalysisResult,
  TacticalObservation,
  getFormation,
} from '@/lib/tactics';

export interface TacticalAnalysisPanelProps {
  analysis: TacticalAnalysisResult;
  tacticalFamiliarity: number;
  systemName: string;
  ipFormationId: string;
  oopFormationId: string;
}

export default function TacticalAnalysisPanel({
  analysis,
  tacticalFamiliarity,
  systemName,
  ipFormationId,
  oopFormationId,
}: TacticalAnalysisPanelProps) {
  const [showAllObservations, setShowAllObservations] = React.useState(false);

  const ipForm = React.useMemo(() => getFormation(ipFormationId), [ipFormationId]);
  const oopForm = React.useMemo(() => getFormation(oopFormationId), [oopFormationId]);

  const ipAttackers = ipForm.slots.filter(s => s.group === 'ATT').length;
  const oopDefenders = oopForm.slots.filter(s => s.group === 'DEF').length;

  const observations = showAllObservations
    ? analysis.observations
    : analysis.observations.slice(0, 5);

  return (
    <div className="flex flex-col h-full space-y-4">
      {/* ── 1. Tactical Identity Card ── */}
      <div className="relative overflow-hidden rounded-2xl border border-purple-500/30 bg-gradient-to-br from-purple-900/20 via-black/40 to-blue-950/20 p-4 shadow-lg backdrop-blur-sm">
        <div className="flex items-center justify-between mb-2">
          <span className="text-[10px] font-bold tracking-wider uppercase text-purple-400 flex items-center gap-1.5">
            <Sparkles className="h-3 w-3" /> Tactical Identity
          </span>
          <Badge
            variant="outline"
            className="text-[10px] font-semibold border-purple-500/30 text-purple-300 bg-purple-500/10 px-2 py-0.5"
          >
            System Inferred
          </Badge>
        </div>

        <h3
          className="text-xl font-display font-extrabold tracking-tight text-white mb-1"
          style={{
            background: 'linear-gradient(135deg, #c084fc 0%, #a855f7 50%, #60a5fa 100%)',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
          }}
        >
          {analysis.identity.primary}
        </h3>
        <p className="text-xs text-white/60 mb-3 leading-relaxed">
          {analysis.identity.secondary}
        </p>

        {/* Identity tags */}
        <div className="flex flex-wrap gap-1.5 pt-1">
          {analysis.identity.tags.map(tag => (
            <span
              key={tag}
              className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-purple-500/15 border border-purple-500/25 text-purple-200"
            >
              {tag}
            </span>
          ))}
        </div>
      </div>

      {/* ── 2. Dual Phase Shape Comparison ── */}
      <div className="grid grid-cols-2 gap-2">
        {/* In Possession */}
        <div className="rounded-xl border border-green-500/20 bg-green-950/15 p-3 space-y-1">
          <div className="flex items-center gap-1 text-[10px] font-bold text-green-400 uppercase tracking-wider">
            <Zap className="h-3 w-3" /> In Possession
          </div>
          <div className="text-sm font-bold text-white tracking-tight">
            {ipForm.name}
          </div>
          <div className="text-[10px] text-white/50">
            {ipAttackers} Primary Attackers
          </div>
        </div>

        {/* Out of Possession */}
        <div className="rounded-xl border border-blue-500/20 bg-blue-950/15 p-3 space-y-1">
          <div className="flex items-center gap-1 text-[10px] font-bold text-blue-400 uppercase tracking-wider">
            <Shield className="h-3 w-3" /> Out of Poss.
          </div>
          <div className="text-sm font-bold text-white tracking-tight">
            {oopForm.name}
          </div>
          <div className="text-[10px] text-white/50">
            {oopDefenders} Primary Defenders
          </div>
        </div>
      </div>

      <ScrollArea className="flex-1 pr-1">
        <div className="space-y-4">
          {/* ── 3. Performance Metrics / Readiness ── */}
          <div className="rounded-xl border border-white/8 bg-white/[0.02] p-3.5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-white/60 uppercase tracking-wider flex items-center gap-1.5">
                <Activity className="h-3.5 w-3.5 text-primary" /> Projected Tactical Indices
              </span>
              <span className="text-[10px] text-white/35 font-mono">0-100</span>
            </div>

            <div className="space-y-2.5">
              {[
                { label: 'Attacking Threat', value: analysis.ipScore, color: '#4ade80' },
                { label: 'Defensive Solidity', value: analysis.oopScore, color: '#60a5fa' },
                { label: 'Tactical Balance', value: analysis.balanceScore, color: '#c084fc' },
              ].map(({ label, value, color }) => (
                <div key={label} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-white/70 font-medium">{label}</span>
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

          {/* ── 4. Tactical Familiarity ── */}
          <div className="rounded-xl border border-white/8 bg-white/[0.02] p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-white/60 uppercase tracking-wider flex items-center gap-1.5">
                <Brain className="h-3.5 w-3.5 text-cyan-400" /> Team Familiarity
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

          {/* ── 5. Observations & Strategic Intelligence ── */}
          <div className="space-y-2">
            <div className="flex items-center justify-between px-1">
              <span className="text-[10px] font-bold text-white/40 uppercase tracking-wider flex items-center gap-1.5">
                <Gauge className="h-3 w-3 text-amber-400" /> Tactical Intelligence ({analysis.observations.length})
              </span>
            </div>

            <div className="space-y-2">
              {observations.map((obs, idx) => {
                const isStrength = obs.type === 'strength';
                const isWeakness = obs.type === 'weakness';

                return (
                  <div
                    key={idx}
                    className={cn(
                      'p-3 rounded-xl border transition-all',
                      isStrength
                        ? 'bg-green-500/[0.06] border-green-500/25 text-green-200'
                        : isWeakness
                        ? 'bg-red-500/[0.06] border-red-500/25 text-red-200'
                        : 'bg-blue-500/[0.06] border-blue-500/25 text-blue-200'
                    )}
                  >
                    <div className="flex items-start gap-2.5">
                      {isStrength ? (
                        <CheckCircle2 className="h-4 w-4 text-green-400 mt-0.5 shrink-0" />
                      ) : isWeakness ? (
                        <AlertTriangle className="h-4 w-4 text-red-400 mt-0.5 shrink-0" />
                      ) : (
                        <Info className="h-4 w-4 text-blue-400 mt-0.5 shrink-0" />
                      )}

                      <div className="space-y-0.5">
                        <div className="text-xs font-bold text-white tracking-tight">
                          {obs.title}
                        </div>
                        <p className="text-[11px] text-white/60 leading-relaxed">
                          {obs.detail}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {analysis.observations.length > 5 && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowAllObservations(prev => !prev)}
                className="w-full text-xs text-white/50 hover:text-white h-7 mt-1"
              >
                {showAllObservations
                  ? 'Show fewer insights'
                  : `Show all ${analysis.observations.length} insights`}
              </Button>
            )}
          </div>
        </div>
      </ScrollArea>
    </div>
  );
}
