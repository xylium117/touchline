'use client';

import * as React from 'react';
import { ArrowLeftRight, Euro, TrendingDown, TrendingUp } from 'lucide-react';
import { api } from '@/lib/api';
import { useCareerSession } from '@/lib/useCareer';
import { formatCurrency } from '@/lib/formatters';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';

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
      setMsg(delta > 0 ? 'Shifted 1M from Transfer Budget to Wage Budget.' : 'Shifted 1M from Wage Budget to Transfer Budget.');
      load();
    } catch (e: any) {
      setMsg(e?.message || 'Budget adjustment failed');
    }
  };

  if (resolving || loading) return <div className="p-6 text-muted-foreground">Loading club finances...</div>;

  const txs = data?.transactions || [];

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Club Finances</h1>
        <p className="text-muted-foreground">Budgets, cash flow, and auditable financial ledger</p>
      </div>

      {msg && <Card className="border-primary/40 bg-primary/5"><CardContent className="py-3 text-sm">{msg}</CardContent></Card>}

      <div className="grid gap-4 md:grid-cols-4">
        <Card><CardHeader className="pb-2"><CardTitle className="text-sm text-muted-foreground">Club Balance</CardTitle></CardHeader><CardContent className="text-2xl font-bold">{formatCurrency(data?.balance || 0)}</CardContent></Card>
        <Card><CardHeader className="pb-2"><CardTitle className="text-sm text-muted-foreground">Transfer Budget</CardTitle></CardHeader><CardContent className="text-2xl font-bold">{formatCurrency(data?.transferBudget || 0)}</CardContent></Card>
        <Card><CardHeader className="pb-2"><CardTitle className="text-sm text-muted-foreground">Wage Budget</CardTitle></CardHeader><CardContent className="text-2xl font-bold">{formatCurrency(data?.wageBudget || 0)}/wk</CardContent></Card>
        <Card><CardHeader className="pb-2"><CardTitle className="text-sm text-muted-foreground">Net Operational</CardTitle></CardHeader><CardContent className="text-2xl font-bold">{formatCurrency((data?.totalRevenue || 0) - (data?.totalExpenses || 0))}</CardContent></Card>
      </div>

      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><ArrowLeftRight className="h-5 w-5" /> Budget Allocation Split</CardTitle></CardHeader>
        <CardContent className="flex flex-wrap items-center gap-3">
          <Button variant="outline" onClick={() => handleBudgetShift(1_000_000)}>Move 1M Transfer → Wage</Button>
          <Button variant="outline" onClick={() => handleBudgetShift(-1_000_000)}>Move 1M Wage → Transfer</Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><Euro className="h-5 w-5" /> Transaction Ledger ({txs.length})</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {txs.map((tx: any) => (
            <div key={tx.id} className="flex flex-wrap items-center justify-between gap-4 border-b pb-2 text-sm last:border-0">
              <div className="flex items-center gap-2">
                {tx.amount >= 0 ? <TrendingUp className="h-4 w-4 text-green-500" /> : <TrendingDown className="h-4 w-4 text-red-500" />}
                <div>
                  <div className="font-medium">{tx.description}</div>
                  <div className="text-xs text-muted-foreground">{tx.date} · <Badge variant="outline">{tx.category}</Badge></div>
                </div>
              </div>
              <span className={tx.amount >= 0 ? 'font-bold text-green-500' : 'font-bold text-red-500'}>
                {tx.amount >= 0 ? '+' : ''}{formatCurrency(tx.amount)}
              </span>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
