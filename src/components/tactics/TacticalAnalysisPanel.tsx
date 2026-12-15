'use client';

import * as React from 'react';
import {
  Brain,
  Activity,
  ChevronRight,
  CheckCircle2,
  AlertTriangle,
  ArrowRightLeft,
} from 'lucide-react';

import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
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

  const a = analysis as any;
  const metrics = [
    { label: 'Overall Score', value: a.overallScore ?? 75 },
    { label: 'Attack', value: a.attackRating ?? a.overallScore ?? 75 },
    { label: 'Midfield', value: a.midfieldRating ?? a.overallScore ?? 75 },
    { label: 'Defense', value: a.defenseRating ?? a.overallScore ?? 75 },
  ];
  const positives: string[] = a.positives || a.strengths || [];
  const warnings: Array<string | { message: string }> = a.issues || a.warnings || [];

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div
            className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/15"
            style={{ background: 'color-mix(in srgb, var(--club-primary) 18%, transparent)' }}
          >
            <Brain className="h-3.5 w-3.5" style={{ color: 'var(--club-primary)' }} />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-foreground leading-none">{systemName}</h3>
            <p className="text-[11px] text-muted-foreground mt-0.5">Tactical Coherence &amp; Balance</p>
          </div>
        </div>
        {onOpenAnalysisModal && (
          <Button size="sm" variant="ghost" onClick={onOpenAnalysisModal} className="h-7 px-2 text-xs gap-1">
            Full Report
            <ChevronRight className="h-3.5 w-3.5" />
          </Button>
        )}
      </div>

      {/* Familiarity & Phase Formations */}
      <div className="grid grid-cols-2 gap-2.5">
        <div className="rounded-xl border border-white/10 bg-white/[0.04] p-3 space-y-1.5">
          <div className="flex items-center justify-between text-[11px] text-muted-foreground">
            <span>Familiarity</span>
            <Activity className="h-3 w-3" style={{ color: 'var(--club-primary)' }} />
          </div>
          <div className="text-lg font-bold font-num text-foreground">{Math.round(tacticalFamiliarity)}%</div>
          <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full rounded-full"
              style={{ width: `${Math.min(100, tacticalFamiliarity)}%`, background: 'var(--club-primary)' }}
            />
          </div>
        </div>

        <div className="rounded-xl border border-white/10 bg-white/[0.04] p-3 space-y-1.5">
          <div className="flex items-center justify-between text-[11px] text-muted-foreground">
            <span>IP / OOP</span>
            <ArrowRightLeft className="h-3 w-3 text-muted-foreground" />
          </div>
          <div className="text-sm font-bold font-num text-foreground truncate">
            {ipForm.name} / {oopForm.name}
          </div>
          <Badge variant="outline" className="text-[10px] border-white/15 bg-white/[0.03]">
            {ipForm.id === oopForm.id ? 'Symmetric' : 'Hybrid Shape'}
          </Badge>
        </div>
      </div>

      {/* Sector Ratings */}
      <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3.5 space-y-2.5">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          Sector Ratings
        </span>
        <div className="space-y-2">
          {metrics.map((m) => (
            <div key={m.label} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="text-foreground/80">{m.label}</span>
                <span className="font-num font-semibold text-foreground">{Math.round(m.value)}</span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full rounded-full transition-all"
                  style={{
                    width: `${Math.min(100, Math.max(0, m.value))}%`,
                    background: 'var(--club-primary)',
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Strengths & Warnings */}
      {(positives.length > 0 || warnings.length > 0) && (
        <div className="space-y-2 text-xs">
          {positives.slice(0, 3).map((s, i) => (
            <div key={`s-${i}`} className="flex items-start gap-2 rounded-lg border border-emerald-500/20 bg-emerald-500/10 px-2.5 py-2 text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 mt-0.5" />
              <span>{s}</span>
            </div>
          ))}
          {warnings.slice(0, 3).map((w, i) => (
            <div key={`w-${i}`} className="flex items-start gap-2 rounded-lg border border-amber-500/20 bg-amber-500/10 px-2.5 py-2 text-amber-300">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
              <span>{typeof w === 'string' ? w : w.message}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
