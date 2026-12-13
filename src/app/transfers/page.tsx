'use client';

import * as React from 'react';
import Link from 'next/link';
import { ArrowUpRight, Clock, Euro, Search, Trash2, UserPlus } from 'lucide-react';
import { api } from '@/lib/api';
import { useCareerSession } from '@/lib/useCareer';
import { formatCurrency } from '@/lib/formatters';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/Tabs';
import { Input } from '@/components/ui/Input';
import { TransferNegotiationModal } from '@/components/negotiations/TransferNegotiationModal';

export default function TransfersPage() {
  const { careerId, resolving, error: sessionError } = useCareerSession();
  const [data, setData] = React.useState<any>(null);
  const [loading, setLoading] = React.useState(true);
  const [actionMsg, setActionMsg] = React.useState<string | null>(null);
  const [query, setQuery] = React.useState('');
  const [negotiatingPlayer, setNegotiatingPlayer] = React.useState<any>(null);

  const load = React.useCallback(async () => {
    if (!careerId) return;
    setLoading(true);
    try {
      const res = await api.getTransfersOverview(careerId);
      setData(res);
    } catch (e: any) {
      setActionMsg(e?.message || 'Failed to load transfers');
    } finally {
      setLoading(false);
    }
  }, [careerId]);

  React.useEffect(() => {
    load();
  }, [load]);

  const handleRemoveShortlist = async (playerId: string) => {
    if (!careerId) return;
    await api.removeFromShortlist(careerId, playerId);
    load();
  };

  if (resolving || loading) {
    return <div className="p-6 text-muted-foreground">Loading transfer hub...</div>;
  }

  const finances = data?.finances || { transfer_budget: 0, wage_budget: 0, balance: 0 };
  const transfers = (data?.transfers || []).filter((t: any) =>
    !query || t.player_name?.toLowerCase().includes(query.toLowerCase())
  );
  const shortlist = data?.shortlist || [];
  const freeAgents = (data?.freeAgents || []).filter((p: any) =>
    !query || p.full_name?.toLowerCase().includes(query.toLowerCase())
  );
  const expiring = data?.expiringContracts || [];

  return (
    <div className="space-y-6 p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="page-title">Transfers</h1>
          <p className="text-muted-foreground">Manage budgets, negotiations, shortlists, and free agents</p>
        </div>
        <Link href="/world/transfers">
          <Button>
            <Search className="mr-2 h-4 w-4" />
            Open Transfer Market
            <ArrowUpRight className="ml-2 h-4 w-4" />
          </Button>
        </Link>
      </div>

      {(sessionError || actionMsg) && (
        <Card className="border-primary/40 bg-primary/5">
          <CardContent className="py-3 text-sm">{sessionError || actionMsg}</CardContent>
        </Card>
      )}

      <div className="grid gap-4 md:grid-cols-3">
        <Card className="glass-elevated">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs uppercase tracking-wider text-muted-foreground">Transfer Budget</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="metric-value font-num">{formatCurrency(finances.transfer_budget || 0)}</div>
          </CardContent>
        </Card>
        <Card className="glass-elevated">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs uppercase tracking-wider text-muted-foreground">Wage Budget</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="metric-value font-num">{formatCurrency(finances.wage_budget || 0)}<span className="text-xs font-normal text-muted-foreground">/wk</span></div>
          </CardContent>
        </Card>
        <Card className="glass-elevated">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs uppercase tracking-wider text-muted-foreground">Club Balance</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="metric-value font-num">{formatCurrency(finances.balance || 0)}</div>
          </CardContent>
        </Card>
      </div>

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Filter players..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="pl-9"
        />
      </div>

      <Tabs defaultValue="shortlist" className="space-y-4">
        <TabsList>
          <TabsTrigger value="shortlist">Shortlist ({shortlist.length})</TabsTrigger>
          <TabsTrigger value="free">Free Agents ({freeAgents.length})</TabsTrigger>
          <TabsTrigger value="history">Deals & Activity ({transfers.length})</TabsTrigger>
          <TabsTrigger value="expiring">Expiring Squad Contracts ({expiring.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="shortlist" className="space-y-3">
          {shortlist.length === 0 ? (
            <Card><CardContent className="py-8 text-center text-muted-foreground">Your shortlist is empty. Add players from the Transfer Market.</CardContent></Card>
          ) : shortlist.map((p: any) => (
            <Card key={p.player_id}>
              <CardContent className="flex flex-wrap items-center justify-between gap-4 py-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold">{p.full_name}</span>
                    <Badge variant="outline">{p.position}</Badge>
                    <Badge className="font-num">{p.overall} OVR</Badge>
                  </div>
                  <div className="text-sm text-muted-foreground font-num">
                    {p.club_name || 'Free Agent'} · Age {p.age} · Value {formatCurrency(p.value || 0)}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Button size="sm" onClick={() => setNegotiatingPlayer({ ...p, id: p.player_id })}>
                    <Euro className="mr-1 h-4 w-4" /> Negotiate Transfer
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => handleRemoveShortlist(p.player_id)}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </TabsContent>

        <TabsContent value="free" className="space-y-3">
          {freeAgents.map((p: any) => (
            <Card key={p.id}>
              <CardContent className="flex flex-wrap items-center justify-between gap-4 py-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold">{p.full_name}</span>
                    <Badge variant="outline">{p.position}</Badge>
                    <Badge className="font-num">{p.overall} OVR</Badge>
                  </div>
                  <div className="text-sm text-muted-foreground font-num">
                    {p.nationality} · Age {p.age} · Est. Wage {formatCurrency(p.wage || 0)}/wk
                  </div>
                </div>
                <Button size="sm" onClick={() => setNegotiatingPlayer(p)}>
                  <UserPlus className="mr-1 h-4 w-4" /> Negotiate Signing
                </Button>
              </CardContent>
            </Card>
          ))}
        </TabsContent>

        <TabsContent value="history" className="space-y-3">
          {transfers.length === 0 ? (
            <Card><CardContent className="py-8 text-center text-muted-foreground">No transfer activity recorded yet.</CardContent></Card>
          ) : transfers.map((t: any) => (
            <Card key={t.id}>
              <CardContent className="flex flex-wrap items-center justify-between gap-4 py-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold">{t.player_name}</span>
                    <Badge variant="outline">{t.position}</Badge>
                    <Badge variant={t.status === 'completed' ? 'default' : 'secondary'}>{t.status}</Badge>
                  </div>
                  <div className="text-sm text-muted-foreground">
                    {t.from_club_name || 'Free Agent'} → {t.to_club_name} · {t.created_date}
                  </div>
                </div>
                <div className="text-right font-num">
                  <div className="font-semibold">{t.fee > 0 ? formatCurrency(t.fee) : 'Free'}</div>
                  <div className="text-xs text-muted-foreground">{formatCurrency(t.wage_offer)}/wk</div>
                </div>
              </CardContent>
            </Card>
          ))}
        </TabsContent>

        <TabsContent value="expiring" className="space-y-3">
          {expiring.map((p: any) => (
            <Card key={p.id}>
              <CardContent className="flex items-center justify-between py-4">
                <div>
                  <div className="font-semibold">{p.full_name} <Badge variant="outline" className="ml-2">{p.position}</Badge></div>
                  <div className="text-sm text-muted-foreground font-num">Age {p.age} · OVR {p.overall} · {formatCurrency(p.wage)}/wk</div>
                </div>
                <div className="flex items-center gap-2 text-sm font-num">
                  <Clock className="h-4 w-4 text-muted-foreground" />
                  <span>Expires {p.contract_until}</span>
                </div>
              </CardContent>
            </Card>
          ))}
        </TabsContent>
      </Tabs>

      {careerId && (
        <TransferNegotiationModal
          open={Boolean(negotiatingPlayer)}
          onOpenChange={(o) => !o && setNegotiatingPlayer(null)}
          careerId={careerId}
          player={negotiatingPlayer}
          transferBudget={finances.transfer_budget || 0}
          onCompleted={() => {
            setActionMsg(`Transfer completed for ${negotiatingPlayer?.full_name}`);
            load();
          }}
        />
      )}
    </div>
  );
}
