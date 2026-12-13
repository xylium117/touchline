'use client';

import * as React from 'react';
import { Landmark, Target } from 'lucide-react';
import { api } from '@/lib/api';
import { useCareerSession } from '@/lib/useCareer';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Progress } from '@/components/ui/Progress';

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

  if (resolving || loading) return <div className="p-6 text-muted-foreground">Loading boardroom...</div>;

  const state = data?.state || { confidence: 70, ownership_type: 'Board Consortium', transfer_philosophy: 'Balanced', youth_philosophy: 'Develop Youth' };
  const objectives = data?.objectives || [];

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Board & Ownership</h1>
        <p className="text-muted-foreground">Board confidence, seasonal expectations, and executive requests</p>
      </div>

      {msg && <Card className="border-primary/40 bg-primary/5"><CardContent className="py-3 text-sm">{msg}</CardContent></Card>}

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><Landmark className="h-5 w-5" /> Board Confidence</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">{state.ownership_type}</span>
              <span className="text-2xl font-bold">{state.confidence}%</span>
            </div>
            <Progress value={state.confidence} />
            <div className="flex gap-2 text-xs text-muted-foreground">
              <Badge variant="outline">{state.transfer_philosophy}</Badge>
              <Badge variant="outline">{state.youth_philosophy}</Badge>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Board Requests</CardTitle></CardHeader>
          <CardContent className="flex flex-wrap gap-3">
            <Button onClick={() => handleRequest('increase_transfer_budget')}>Request Transfer Funds</Button>
            <Button variant="outline" onClick={() => handleRequest('increase_wage_budget')}>Request Wage Budget Boost</Button>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><Target className="h-5 w-5" /> Seasonal Objectives</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          {objectives.map((o: any) => (
            <div key={o.id} className="flex items-center justify-between rounded-lg border p-3 text-sm">
              <div>
                <div className="font-semibold">{o.title}</div>
                <div className="text-xs text-muted-foreground">Priority: {o.priority} · Category: {o.category}</div>
              </div>
              <Badge>{o.status}</Badge>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
