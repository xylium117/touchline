'use client';

import * as React from 'react';
import { motion } from 'framer-motion';
import { ArrowLeftRight, Euro, TrendingDown, TrendingUp, Wallet, Banknote, Building2 } from 'lucide-react';
import { api } from '@/lib/api';
import { useCareerSession } from '@/lib/useCareer';
import { formatCurrency } from '@/lib/formatters';
import { Badge } from '@/components/ui/Badge';
import { ClubPageHero, GlassMetricTile, GlassPanel, ClubButton, GlassEmptyState } from '@/components/ui/TouchlineShell';

export default function FinancesPage() {
  const { careerId, resolving } = useCareerSession();
  const [data, setData] = React.useState<any>(null);
  const [loading, setLoading] = React.useState(true);
  const [msg, setMsg] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    if (!careerId) return;
    setLoading(true);
    try {
      setData(await api.getFinances(careerId));
    } finally {
      setLoading(false);
    }
  }, [careerId]);

  React.useEffect(() => {
    load();
  }, [load]);

  const handleBudgetShift = async (delta: number) => {
    if (!careerId) return;
    try {
      await api.adjustBudgetSplit(careerId, delta);
      setMsg(
        delta > 0
          ? 'Shifted €1M from Transfer Budget to Wage Budget.'
          : 'Shifted €1M from Wage Budget to Transfer Budget.'
      );
      load();
    } catch (e: any) {
      setMsg(e?.message || 'Budget adjustment failed');
    }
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

  const txs = data?.transactions || [];
  const netOperational = (data?.totalRevenue || 0) - (data?.totalExpenses || 0);

  return (
    <div className="space-y-6">
      <ClubPageHero
        eyebrow="Financial Operations"
        title="Club Finances"
        subtitle="Budgets, cash flow projections, and auditable double-entry financial ledger"
        leading={
          <div
            className="flex h-14 w-14 items-center justify-center rounded-2xl border border-white/15"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--club-primary) 18%, transparent)',
              color: 'var(--club-primary)',
            }}
          >
            <Euro className="h-7 w-7" />
          </div>
        }
        actions={
          <>
            <ClubButton variant="glass" size="sm" onClick={() => handleBudgetShift(1_000_000)}>
              <ArrowLeftRight className="h-3.5 w-3.5" /> €1M Transfer → Wage
            </ClubButton>
            <ClubButton size="sm" onClick={() => handleBudgetShift(-1_000_000)}>
              <ArrowLeftRight className="h-3.5 w-3.5" /> €1M Wage → Transfer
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

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <GlassMetricTile label="Club Balance" value={formatCurrency(data?.balance || 0)} icon={<Building2 className="h-5 w-5" />} delay={0.04} />
        <GlassMetricTile label="Transfer Budget" value={formatCurrency(data?.transferBudget || 0)} icon={<Banknote className="h-5 w-5" />} delay={0.08} />
        <GlassMetricTile
          label="Wage Budget"
          value={
            <>
              {formatCurrency(data?.wageBudget || 0)}
              <span className="text-xs font-normal text-muted-foreground">/wk</span>
            </>
          }
          icon={<Wallet className="h-5 w-5" />}
          delay={0.12}
        />
        <GlassMetricTile
          label="Net Operational"
          value={formatCurrency(netOperational)}
          icon={netOperational >= 0 ? <TrendingUp className="h-5 w-5" /> : <TrendingDown className="h-5 w-5" />}
          delay={0.16}
        />
      </div>

      <GlassPanel
        title={`Transaction Ledger (${txs.length})`}
        subtitle="Gate receipts, broadcast payouts, wages, and transfer fees"
        icon={<Euro className="h-4 w-4" />}
      >
        {txs.length === 0 ? (
          <GlassEmptyState icon={<Euro className="h-6 w-6" />} title="No transactions recorded yet" />
        ) : (
          <div className="space-y-2">
            {txs.map((tx: any) => (
              <div
                key={tx.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-white/[0.07] bg-white/[0.02] px-4 py-3 text-sm"
              >
                <div className="flex items-center gap-3">
                  {tx.amount >= 0 ? (
                    <TrendingUp className="h-4 w-4 text-emerald-400 shrink-0" />
                  ) : (
                    <TrendingDown className="h-4 w-4 text-rose-400 shrink-0" />
                  )}
                  <div>
                    <div className="font-medium">{tx.description}</div>
                    <div className="text-xs text-muted-foreground flex items-center gap-2 mt-0.5">
                      <span className="font-num">{tx.date}</span>
                      <Badge variant="outline" className="text-[10px] border-white/15">
                        {tx.category}
                      </Badge>
                    </div>
                  </div>
                </div>
                <span className={`font-display font-bold font-num ${tx.amount >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                  {tx.amount >= 0 ? '+' : ''}
                  {formatCurrency(tx.amount)}
                </span>
              </div>
            ))}
          </div>
        )}
      </GlassPanel>
    </div>
  );
}
