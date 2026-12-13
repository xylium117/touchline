'use client';

import * as React from 'react';
import { Sparkles, Check, X, AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { api } from '@/lib/api';
import { useGameStore } from '@/store';

interface AiTacticalAdvisorProps {
  onApplyRecommendation?: (patch: { formation?: string; mentality?: string }) => void;
}

export function AiTacticalAdvisor({ onApplyRecommendation }: AiTacticalAdvisorProps) {
  const { careerId } = useGameStore();
  const [open, setOpen] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [rec, setRec] = React.useState<any>(null);

  const handleFetch = async () => {
    setOpen(true);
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
  };

  return (
    <div className="relative">
      <Button
        variant="outline"
        size="sm"
        onClick={handleFetch}
        className="h-8 border-cyan-500/30 bg-cyan-500/10 text-cyan-300 hover:bg-cyan-500/20 gap-1.5"
      >
        <Sparkles className="h-3.5 w-3.5" />
        AI Advisor
      </Button>

      {open && (
        <div className="absolute right-0 top-10 z-50 w-96 rounded-2xl border border-white/15 bg-slate-950/95 backdrop-blur-xl p-4 shadow-2xl text-white space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-cyan-400" />
              <span className="text-sm font-bold">AI Tactical Advisor</span>
              <Badge variant="outline" className="text-[10px] border-cyan-500/30 text-cyan-300">Advisory</Badge>
            </div>
            <button onClick={() => setOpen(false)} className="text-white/50 hover:text-white">
              <X className="h-4 w-4" />
            </button>
          </div>

          {!careerId ? (
            <p className="text-xs text-white/60">Load a backend career to compute neural &amp; squad-fit tactical recommendations.</p>
          ) : loading ? (
            <p className="text-xs text-white/60">Evaluating squad positional depth &amp; tactical coherence...</p>
          ) : !rec ? (
            <p className="text-xs text-white/60">Unable to load tactical recommendation.</p>
          ) : (
            <div className="space-y-3 text-xs">
              <div className="flex items-center justify-between rounded-lg bg-white/5 px-3 py-2">
                <span className="text-white/70">Current Suitability</span>
                <span className="font-bold font-mono text-cyan-300">{rec.currentSuitability}/100</span>
              </div>
              <div className="space-y-1">
                <p className="font-semibold text-white/80">Recommended Setup: {rec.recommendedPatch?.formation}</p>
                {rec.reasons?.map((r: string, i: number) => (
                  <p key={i} className="text-white/70">• {r}</p>
                ))}
                {rec.risks?.map((r: string, i: number) => (
                  <p key={i} className="text-amber-300 flex items-center gap-1">
                    <AlertTriangle className="h-3 w-3 shrink-0" />
                    {r}
                  </p>
                ))}
              </div>
              {onApplyRecommendation && (
                <div className="flex justify-end gap-2 pt-1">
                  <Button size="sm" variant="ghost" onClick={() => setOpen(false)}>Dismiss</Button>
                  <Button
                    size="sm"
                    onClick={() => {
                      onApplyRecommendation({
                        formation: rec.recommendedPatch?.formation,
                        mentality: rec.recommendedPatch?.teamInstructions?.mentality,
                      });
                      setOpen(false);
                    }}
                  >
                    <Check className="h-3.5 w-3.5 mr-1" />
                    Apply Recommendation
                  </Button>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
