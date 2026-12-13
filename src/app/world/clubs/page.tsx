'use client';

import * as React from 'react';
import { Building2, Search } from 'lucide-react';
import { api } from '@/lib/api';
import { useCareerSession } from '@/lib/useCareer';
import { formatCurrency } from '@/lib/formatters';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Input } from '@/components/ui/Input';
import { ClubPageHero } from '@/components/ui/TouchlineShell';

export default function WorldClubsPage() {
  const { careerId, resolving } = useCareerSession();
  const [clubs, setClubs] = React.useState<any[]>([]);
  const [total, setTotal] = React.useState(0);
  const [page, setPage] = React.useState(1);
  const [q, setQ] = React.useState('');
  const [selected, setSelected] = React.useState<any>(null);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    if (!careerId) return;
    setLoading(true);
    api.getWorldClubs(careerId, { q, page: String(page), pageSize: '18' })
      .then((r) => {
        setClubs(r.items || []);
        setTotal(r.total || 0);
      })
      .finally(() => setLoading(false));
  }, [careerId, q, page]);

  const openClub = async (clubId: string) => {
    if (!careerId) return;
    const detail = await api.getWorldClubDetail(careerId, clubId);
    setSelected(detail);
  };

  if (resolving) return <div className="p-6 text-muted-foreground">Loading clubs...</div>;

  return (
    <div className="space-y-6">
      <ClubPageHero
        eyebrow="Club Directory"
        title="World Clubs"
        subtitle={`Explore ${total.toLocaleString()} simulated clubs across global leagues`}
        leading={
          <div
            className="flex h-14 w-14 items-center justify-center rounded-2xl border border-white/15"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--club-primary) 18%, transparent)',
              color: 'var(--club-primary)',
            }}
          >
            <Building2 className="h-7 w-7" />
          </div>
        }
        actions={
          <div className="relative w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search clubs..."
              value={q}
              onChange={(e) => { setQ(e.target.value); setPage(1); }}
              className="pl-9 rounded-xl bg-white/5 border-white/15"
            />
          </div>
        }
      />

      {selected && (
        <Card className="border-primary/40">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>{selected.club.name}</CardTitle>
              <p className="text-sm text-muted-foreground">{selected.club.league_name} · {selected.club.nation} · {selected.club.stadium_name}</p>
            </div>
            <Button variant="ghost" size="sm" onClick={() => setSelected(null)}>Close</Button>
          </CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-3 text-sm">
            <div>Balance: <strong>{formatCurrency(selected.club.balance)}</strong></div>
            <div>Squad Size: <strong>{selected.squad?.length || 0}</strong></div>
            <div>Elo Rating: <strong>{Math.round(selected.club.elo)}</strong></div>
          </CardContent>
        </Card>
      )}

      {loading ? (
        <div className="text-muted-foreground">Loading...</div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {clubs.map((c) => (
            <Card key={c.id} className="cursor-pointer transition hover:border-primary/50" onClick={() => openClub(c.id)}>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Building2 className="h-4 w-4 text-primary" />
                  {c.name}
                </CardTitle>
                <Badge>{c.reputation} REP</Badge>
              </CardHeader>
              <CardContent className="text-sm text-muted-foreground">
                <div>{c.league_name || 'Independent'} · {c.nation}</div>
                <div>Stadium: {c.stadium_name} ({c.stadium_capacity?.toLocaleString()})</div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <div className="flex items-center justify-between">
        <Button variant="outline" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</Button>
        <span className="text-sm text-muted-foreground">Page {page}</span>
        <Button variant="outline" disabled={page * 18 >= total} onClick={() => setPage((p) => p + 1)}>Next</Button>
      </div>
    </div>
  );
}
