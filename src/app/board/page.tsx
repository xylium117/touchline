'use client';

import * as React from 'react';
import { motion } from 'framer-motion';
import { Landmark, Target, Banknote, Wallet } from 'lucide-react';
import { api } from '@/lib/api';
import { useCareerSession } from '@/lib/useCareer';
import { Badge } from '@/components/ui/Badge';
import { Progress } from '@/components/ui/Progress';
import { ClubPageHero, GlassPanel, ClubButton, GlassEmptyState } from '@/components/ui/TouchlineShell';

export default function BoardPage() {
  const { careerId, resolving } = useCareerSession();
  const [data, setData] = React.useState<any>(null);
  const [loading, setLoading] = React.useState(true);
  const [msg, setMsg] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    if (!careerId) return;
    setLoading(true);
    try {
      setData(await api.getBoard(careerId));
    } finally {
      setLoading(false);
    }
  }, [careerId]);

  React.useEffect(() => {
    load();
  }, [load]);

  const handleRequest = async (requestType: string) => {
    if (!careerId) return;
    const res = await api.requestBoardAction(careerId, requestType);
    setMsg(res.approved ? res.message : res.reason);
    load();
  };

  if (resolving || loading) {
    return (
      <div className="flex h-[55vh] items-center justify-center">
        <motion.div
          className="h-10 w-10 rounded-full border-4 border-t-transparent"
          style={{ borderColor: 'var(--club-primary)', borderTopColor: 'transparent' }}
          animate={{ rotate: 360 }}
          transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
        />
      </div>
    );
  }

  const state = data?.state || {
    confidence: 70,
    ownership_type: 'Board Consortium',
    transfer_philosophy: 'Balanced',
    youth_philosophy: 'Develop Youth',
  };
  const objectives = data?.objectives || [];

  return (
    <div className="space-y-6">
      <ClubPageHero
        eyebrow="Executive Boardroom"
        title="Board & Ownership"
        subtitle="Ownership confidence, long-term vision, seasonal mandates, and executive budget requests"
        leading={
          <div
            className="flex h-14 w-14 items-center justify-center rounded-2xl border border-white/15"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--club-primary) 18%, transparent)',
              color: 'var(--club-primary)',
            }}
          >
            <Landmark className="h-7 w-7" />
          </div>
        }
        actions={
          <>
            <ClubButton onClick={() => handleRequest('increase_transfer_budget')}>
              <Banknote className="h-4 w-4" /> Request Transfer Funds
            </ClubButton>
            <ClubButton variant="glass" onClick={() => handleRequest('increase_wage_budget')}>
              <Wallet className="h-4 w-4" /> Request Wage Boost
            </ClubButton>
          </>
        }
      />

      {msg && (
        <div
          className="rounded-2xl border px-4 py-3 text-sm backdrop-blur-xl"
          style={{
            backgroundColor: 'color-mix(in srgb, var(--club-primary) 12%, transparent)',
            borderColor: 'color-mix(in srgb, var(--club-primary) 35%, transparent)',
          }}
        >
          {msg}
        </div>
      )}

      <div className="grid gap-5 md:grid-cols-2">
        <GlassPanel title="Board Confidence" subtitle={state.ownership_type} icon={<Landmark className="h-4 w-4" />}>
          <div className="space-y-4">
            <div className="flex items-end justify-between">
              <span className="text-xs uppercase tracking-wider text-muted-foreground">Job Security Rating</span>
              <span className="font-display text-4xl font-bold font-num">{state.confidence}%</span>
            </div>
            <Progress value={state.confidence} />
            <div className="flex flex-wrap gap-2">
              <Badge variant="outline" className="border-white/15">{state.transfer_philosophy}</Badge>
              <Badge variant="outline" className="border-white/15">{state.youth_philosophy}</Badge>
            </div>
          </div>
        </GlassPanel>

        <GlassPanel title="Seasonal Objectives" icon={<Target className="h-4 w-4" />}>
          {objectives.length === 0 ? (
            <GlassEmptyState icon={<Target className="h-6 w-6" />} title="No objectives assigned" />
          ) : (
            <div className="space-y-2.5">
              {objectives.map((o: any) => (
                <div
                  key={o.id}
                  className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 text-sm"
                >
                  <div>
                    <div className="font-semibold">{o.title}</div>
                    <div className="text-xs text-muted-foreground mt-0.5">
                      Priority: {o.priority} · {o.category}
                    </div>
                  </div>
                  <Badge variant="outline" className="border-white/15 capitalize">
                    {o.status}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </GlassPanel>
      </div>
    </div>
  );
}
