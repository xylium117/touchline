'use client';

import * as React from 'react';
import { Euro, Search, Star } from 'lucide-react';
import { api } from '@/lib/api';
import { useCareerSession } from '@/lib/useCareer';
import { formatCurrency } from '@/lib/formatters';
import { Button } from '@/components/ui/Button';
import { Card, CardContent } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Input } from '@/components/ui/Input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/Select';
import { TransferNegotiationModal } from '@/components/negotiations/TransferNegotiationModal';
import { ClubPageHero } from '@/components/ui/TouchlineShell';

const POSITIONS = ['all', 'GK', 'CB', 'LB', 'RB', 'CDM', 'CM', 'CAM', 'LW', 'RW', 'ST'];

export default function TransferMarketPage() {
  const { careerId, resolving } = useCareerSession();
  const [players, setPlayers] = React.useState<any[]>([]);
  const [total, setTotal] = React.useState(0);
  const [page, setPage] = React.useState(1);
  const [q, setQ] = React.useState('');
  const [position, setPosition] = React.useState('all');
  const [minOverall, setMinOverall] = React.useState('65');
  const [loading, setLoading] = React.useState(true);
  const [msg, setMsg] = React.useState<string | null>(null);
  const [negotiatingPlayer, setNegotiatingPlayer] = React.useState<any>(null);
  const [transferBudget, setTransferBudget] = React.useState(0);

  const loadPlayers = React.useCallback(() => {
    if (!careerId) return;
    setLoading(true);
    api.searchMarketPlayers(careerId, {
      q,
      position,
      minOverall,
      page: String(page),
      pageSize: '20',
    })
      .then((r) => {
        setPlayers(r.items || []);
        setTotal(r.total || 0);
      })
      .finally(() => setLoading(false));
  }, [careerId, q, position, minOverall, page]);

  React.useEffect(() => {
    loadPlayers();
  }, [loadPlayers]);

  React.useEffect(() => {
    if (!careerId) return;
    api.getFinances(careerId).then((f) => setTransferBudget(f?.transferBudget || 0)).catch(() => {});
  }, [careerId]);

  const handleShortlist = async (playerId: string, name: string) => {
    if (!careerId) return;
    await api.addToShortlist(careerId, playerId, 'high');
    setMsg(`Added ${name} to shortlist.`);
  };

  if (resolving) return <div className="p-6 text-muted-foreground">Loading transfer market...</div>;

  return (
    <div className="space-y-6">
      <ClubPageHero
        eyebrow="Global Scouting Database"
        title="Global Transfer Market"
        subtitle={`Server-side searchable market (${total.toLocaleString()} matching players)`}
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
      />

      {msg && <Card className="border-primary/40 bg-primary/5"><CardContent className="py-3 text-sm">{msg}</CardContent></Card>}

      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Search player or club..." value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} className="pl-9" />
        </div>
        <Select value={position} onValueChange={(v) => { setPosition(v); setPage(1); }}>
          <SelectTrigger className="w-[140px]"><SelectValue placeholder="Position" /></SelectTrigger>
          <SelectContent>
            {POSITIONS.map((pos) => <SelectItem key={pos} value={pos}>{pos === 'all' ? 'All Positions' : pos}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={minOverall} onValueChange={(v) => { setMinOverall(v); setPage(1); }}>
          <SelectTrigger className="w-[140px]"><SelectValue placeholder="Min OVR" /></SelectTrigger>
          <SelectContent>
            {['50', '65', '75', '80', '85'].map((ovr) => <SelectItem key={ovr} value={ovr}>OVR {ovr}+</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {loading ? (
        <div className="text-muted-foreground">Searching database...</div>
      ) : (
        <div className="space-y-2">
          {players.map((p) => (
            <Card key={p.id}>
              <CardContent className="flex flex-wrap items-center justify-between gap-4 py-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold">{p.full_name}</span>
                    <Badge variant="outline">{p.position}</Badge>
                    <Badge className="font-num">{p.overall} OVR</Badge>
                    <Badge variant="secondary" className="font-num">POT {p.potential}</Badge>
                  </div>
                  <div className="text-xs text-muted-foreground font-num">
                    {p.club_name || 'Free Agent'} · {p.nationality} · Age {p.age} · Value {formatCurrency(p.value)} · Wage {formatCurrency(p.wage)}/wk
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Button size="sm" variant="outline" onClick={() => handleShortlist(p.id, p.full_name)}>
                    <Star className="mr-1 h-4 w-4" /> Shortlist
                  </Button>
                  <Button size="sm" onClick={() => setNegotiatingPlayer(p)}>
                    <Euro className="mr-1 h-4 w-4" /> Negotiate
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <div className="flex items-center justify-between">
        <Button variant="outline" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</Button>
        <span className="text-sm text-muted-foreground font-num">Page {page}</span>
        <Button variant="outline" disabled={page * 20 >= total} onClick={() => setPage((p) => p + 1)}>Next</Button>
      </div>

      {careerId && (
        <TransferNegotiationModal
          open={Boolean(negotiatingPlayer)}
          onOpenChange={(o) => !o && setNegotiatingPlayer(null)}
          careerId={careerId}
          player={negotiatingPlayer}
          transferBudget={transferBudget}
          onCompleted={() => {
            setMsg(`Transfer completed for ${negotiatingPlayer?.full_name}`);
            loadPlayers();
          }}
        />
      )}
    </div>
  );
}
