'use client';

import * as React from 'react';
import { Sparkles, Check, RefreshCw, AlertTriangle, Layers, Sliders, Users } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { api } from '@/lib/api';
import { useGameStore } from '@/store';
import { TacticsState } from '@/lib/tactics';

interface AiTacticalAdvisorProps {
  activePhase?: 'ip' | 'oop';
  tactics?: TacticsState;
  onApplyRecommendation?: (patch: {
    formation?: string;
    mentality?: string;
    teamInstructions?: Record<string, any>;
    roles?: Array<{ slotId: string; roleId: string; duty?: string }>;
  }) => void;
}

export function AiTacticalAdvisor({
  activePhase = 'ip',
  tactics,
  onApplyRecommendation,
}: AiTacticalAdvisorProps) {
  const { careerId } = useGameStore();
  const [loading, setLoading] = React.useState(false);
  const [rec, setRec] = React.useState<any>(null);

  const handleFetch = React.useCallback(async () => {
    if (!careerId) return;
    setLoading(true);
    try {
      const res = await api.recommendIntelligenceTactics(careerId);
      setRec(res);
    } catch {
      setRec(null);
    } finally {
      setLoading(false);
    }
  }, [careerId]);

  React.useEffect(() => {
    handleFetch();
  }, [handleFetch]);

  const phaseLabel = activePhase === 'oop' ? 'Out of Possession (OOP)' : 'In Possession (IP)';
  const recommendedFormation = rec?.recommendedPatch?.formation;
  const recommendedInstructions = rec?.recommendedPatch?.teamInstructions || {};
  const recommendedRoles: Array<{ slotId: string; roleId: string; duty?: string }> =
    rec?.recommendedPatch?.roles || [];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-cyan-500/15 border border-cyan-500/30 text-cyan-400">
            <Sparkles className="h-3.5 w-3.5" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-foreground leading-none">AI Tactical Advisor</h3>
            <p className="text-[11px] text-muted-foreground mt-0.5">{phaseLabel}</p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <Badge variant="outline" className="text-[10px] border-cyan-500/30 text-cyan-400 bg-cyan-500/10">
            {activePhase.toUpperCase()}
          </Badge>
          {careerId && (
            <Button
              size="icon"
              variant="ghost"
              onClick={handleFetch}
              disabled={loading}
              className="h-7 w-7 text-muted-foreground hover:text-foreground"
              title="Refresh recommendation"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            </Button>
          )}
        </div>
      </div>

      {!careerId ? (
        <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4 text-xs text-muted-foreground">
          Load a backend career to compute neural &amp; squad-fit tactical recommendations.
        </div>
      ) : loading ? (
        <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4 text-xs text-muted-foreground flex items-center gap-2">
          <RefreshCw className="h-3.5 w-3.5 animate-spin text-cyan-400" />
          Evaluating {phaseLabel} shape, roles, and team instructions...
        </div>
      ) : !rec ? (
        <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4 text-xs text-muted-foreground">
          Unable to load tactical recommendation right now.
        </div>
      ) : (
        <div className="space-y-3 text-xs">
          <div className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2.5">
            <span className="text-muted-foreground font-medium">Current Suitability</span>
            <span className="font-bold font-num text-sm text-cyan-400">{rec.currentSuitability}/100</span>
          </div>

          {/* 1. Formation Suggestion */}
          {recommendedFormation && (
            <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  <Layers className="h-3.5 w-3.5 text-cyan-400" />
                  {activePhase.toUpperCase()} Formation
                </span>
                {onApplyRecommendation && (
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-6 px-2 text-[11px] text-cyan-300 hover:text-cyan-200"
                    onClick={() => onApplyRecommendation({ formation: recommendedFormation })}
                  >
                    Apply
                  </Button>
                )}
              </div>
              <div className="flex items-center justify-between">
                <span className="text-foreground/80">Recommended Shape</span>
                <Badge className="bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 font-num">
                  {recommendedFormation}
                </Badge>
              </div>
            </div>
          )}

          {/* 2. Team Instructions Suggestion */}
          <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                <Sliders className="h-3.5 w-3.5 text-emerald-400" />
                Team Instructions
              </span>
              {onApplyRecommendation && (
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-6 px-2 text-[11px] text-emerald-300 hover:text-emerald-200"
                  onClick={() =>
                    onApplyRecommendation({
                      mentality: recommendedInstructions.mentality,
                      teamInstructions: recommendedInstructions,
                    })
                  }
                >
                  Apply
                </Button>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5">
              <Badge variant="outline" className="text-[10px] border-white/15 capitalize">
                Mentality: {(recommendedInstructions.mentality || tactics?.teamInstructions?.mentality || 'balanced').replace(/_/g, ' ')}
              </Badge>
              {activePhase === 'ip' ? (
                <Badge variant="outline" className="text-[10px] border-white/15">
                  Tempo &amp; Width tuned for {recommendedFormation || 'shape'}
                </Badge>
              ) : (
                <Badge variant="outline" className="text-[10px] border-white/15">
                  Pressing &amp; Line Height tuned for OOP
                </Badge>
              )}
            </div>
          </div>

          {/* 3. Roles & Reasons */}
          <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                <Users className="h-3.5 w-3.5 text-amber-400" />
                Roles &amp; Tactical Notes
              </span>
              {onApplyRecommendation && recommendedRoles.length > 0 && (
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-6 px-2 text-[11px] text-amber-300 hover:text-amber-200"
                  onClick={() => onApplyRecommendation({ roles: recommendedRoles })}
                >
                  Apply
                </Button>
              )}
            </div>
            <div className="space-y-1.5">
              {rec.reasons?.map((r: string, i: number) => (
                <p key={i} className="text-foreground/80 leading-relaxed">• {r}</p>
              ))}
              {rec.risks?.map((r: string, i: number) => (
                <p key={i} className="text-amber-400 flex items-start gap-1.5 leading-relaxed">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                  <span>{r}</span>
                </p>
              ))}
            </div>
          </div>

          {onApplyRecommendation && (
            <Button
              size="sm"
              className="w-full gap-1.5"
              onClick={() =>
                onApplyRecommendation({
                  formation: recommendedFormation,
                  mentality: recommendedInstructions.mentality,
                  teamInstructions: recommendedInstructions,
                  roles: recommendedRoles,
                })
              }
            >
              <Check className="h-3.5 w-3.5" />
              Apply All Suggestions ({activePhase.toUpperCase()})
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
