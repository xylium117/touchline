'use client';

import * as React from 'react';
import { Sparkles, RefreshCw } from 'lucide-react';
import { api } from '@/lib/api';
import { useCareerSession } from '@/lib/useCareer';
import { GlassPanel, ClubButton } from '@/components/ui/TouchlineShell';
import { Badge } from '@/components/ui/Badge';

interface AiSuggestionsCardProps {
  context: 'overview' | 'transfers' | 'training';
  title?: string;
}

export function AiSuggestionsCard({ context, title }: AiSuggestionsCardProps) {
  const { careerId } = useCareerSession();
  const [items, setItems] = React.useState<Array<{ badge: string; headline: string; detail: string }>>([]);
  const [loading, setLoading] = React.useState(false);

  const load = React.useCallback(async () => {
    if (!careerId) return;
    setLoading(true);
    try {
      if (context === 'transfers') {
        const rec = await api.getIntelligenceRecruitment(careerId, 'all');
        const list = (rec?.targets || rec?.recommendations || []).slice(0, 3).map((t: any) => ({
          badge: t.position || 'Target',
          headline: `${t.full_name || t.name} (${t.overall || 75} OVR)`,
          detail: t.rationale || `Fit score ${Math.round((t.fit_score || t.score || 0.8) * 100)}% — fits squad gap`,
        }));
        setItems(list);
      } else {
        const ag = await api.getIntelligenceAgents(careerId, false);
        const decisions = ag?.decisions || ag?.council || [];
        const filtered =
          context === 'training'
            ? decisions.filter((d: any) => /coach|dev|train|fitness|youth/i.test(String(d.agent || d.role || d.summary || '')))
            : decisions;
        const picked = (filtered.length > 0 ? filtered : decisions).slice(0, 3).map((d: any) => ({
          badge: String(d.agent || d.role || 'Assistant').replace(/_/g, ' '),
          headline: d.recommendation || d.action || d.title || 'Tactical & Squad Briefing',
          detail: d.rationale || d.explanation || d.summary || 'Derived from club evaluation model.',
        }));
        setItems(picked);
      }
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [careerId, context]);

  React.useEffect(() => {
    load();
  }, [load]);

  if (!careerId) return null;

  return (
    <GlassPanel
      title={title || (context === 'transfers' ? 'AI Recruitment Shortlist' : context === 'training' ? 'AI Coaching Focus' : 'Backroom AI Briefing')}
      subtitle="Live model-backed recommendations"
      icon={<Sparkles className="h-4 w-4" />}
      action={
        <ClubButton variant="ghost" size="sm" onClick={load} disabled={loading}>
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
        </ClubButton>
      }
    >
      {items.length === 0 ? (
        <p className="text-xs text-muted-foreground">
          {loading ? 'Analyzing squad & match data...' : 'Advance a week or simulate a match to generate contextual AI advice.'}
        </p>
      ) : (
        <div className="space-y-2.5">
          {items.map((it, idx) => (
            <div
              key={idx}
              className="rounded-xl border border-white/10 bg-white/[0.03] p-3 text-xs space-y-1"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-foreground">{it.headline}</span>
                <Badge variant="outline" className="text-[10px] capitalize border-white/15 shrink-0">
                  {it.badge}
                </Badge>
              </div>
              <p className="text-muted-foreground leading-relaxed">{it.detail}</p>
            </div>
          ))}
        </div>
      )}
    </GlassPanel>
  );
}
