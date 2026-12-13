'use client';

import * as React from 'react';
import { Briefcase, CheckCircle } from 'lucide-react';
import { api } from '@/lib/api';
import { useCareerSession } from '@/lib/useCareer';
import { formatCurrency } from '@/lib/formatters';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';

export default function JobOffersPage() {
  const { careerId, resolving } = useCareerSession();
  const [vacancies, setVacancies] = React.useState<any[]>([]);
  const [rep, setRep] = React.useState(60);
  const [loading, setLoading] = React.useState(true);
  const [msg, setMsg] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    if (!careerId) return;
    setLoading(true);
    try {
      const res = await api.getJobOffers(careerId);
      setVacancies(res.vacancies || []);
      setRep(res.managerReputation || 60);
    } finally {
      setLoading(false);
    }
  }, [careerId]);

  React.useEffect(() => {
    load();
  }, [load]);

  const handleApply = async (v: any) => {
    if (!careerId) return;
    try {
      const res = await api.applyForJob(careerId, v.id);
      setMsg(`Appointed as manager of ${res.club_name}!`);
      load();
    } catch (e: any) {
      setMsg(e?.message || 'Application rejected');
    }
  };

  if (resolving || loading) return <div className="p-6 text-muted-foreground">Loading job market...</div>;

  return (
    <div className="space-y-6 p-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Job Market & Offers</h1>
          <p className="text-muted-foreground">Apply for managerial vacancies across the football world</p>
        </div>
        <Badge className="text-sm">Your Reputation: {rep}</Badge>
      </div>

      {msg && <Card className="border-primary/40 bg-primary/5"><CardContent className="py-3 text-sm">{msg}</CardContent></Card>}

      <div className="grid gap-4 md:grid-cols-2">
        {vacancies.map((v) => (
          <Card key={v.id}>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <div>
                <CardTitle className="text-lg">{v.club_name}</CardTitle>
                <p className="text-xs text-muted-foreground">{v.league_name || v.nation} · Rep {v.club_reputation}</p>
              </div>
              <Badge variant="outline">Min Rep: {v.reputation_required}</Badge>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div>Expectations: <span className="font-medium">{v.expectations}</span></div>
              <div>Wage Offer: <span className="font-medium">{formatCurrency(v.wage_offer)}/wk</span></div>
              <Button className="w-full" onClick={() => handleApply(v)}>
                <CheckCircle className="mr-2 h-4 w-4" /> Apply & Accept Offer
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
