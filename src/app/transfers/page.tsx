'use client';

import * as React from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  ArrowLeftRight,
  ArrowUpRight,
  Clock,
  Euro,
  Search,
  Trash2,
  UserPlus,
  Wallet,
  Banknote,
  Building2,
} from 'lucide-react';
import { api } from '@/lib/api';
import { useCareerSession } from '@/lib/useCareer';
import { formatCurrency } from '@/lib/formatters';
import { Badge } from '@/components/ui/Badge';
import { Input } from '@/components/ui/Input';
import { TransferNegotiationModal } from '@/components/negotiations/TransferNegotiationModal';
import { AiSuggestionsCard } from '@/components/intelligence/AiSuggestionsCard';
import {
  ClubPageHero,
  GlassMetricTile,
  GlassPanel,
  GlassTabBar,
  ClubButton,
  GlassEmptyState,
} from '@/components/ui/TouchlineShell';

export default function TransfersPage() {
  const { careerId, resolving, error: sessionError } = useCareerSession();
  const [data, setData] = React.useState<any>(null);
  const [loading, setLoading] = React.useState(true);
  const [actionMsg, setActionMsg] = React.useState<string | null>(null);
  const [query, setQuery] = React.useState('');
  const [activeTab, setActiveTab] = React.useState<'shortlist' | 'scouting' | 'free' | 'history' | 'expiring'>('shortlist');
  const [negotiatingPlayer, setNegotiatingPlayer] = React.useState<any>(null);
  const [scoutingData, setScoutingData] = React.useState<{ scouts: any[]; assignments: any[] }>({ scouts: [], assignments: [] });
  const [scoutForm, setScoutForm] = React.useState({ scoutId: '', position: 'all', maxAge: '24', minOvr: '72', nationality: '' });

  const load = React.useCallback(async () => {
    if (!careerId) return;
    setLoading(true);
    try {
      const [res, sc] = await Promise.all([
        api.getTransfersOverview(careerId),
        api.getScoutingAssignments(careerId).catch(() => ({ scouts: [], assignments: [] })),
      ]);
      setData(res);
      setScoutingData(sc);
      if (sc.scouts?.length && !scoutForm.scoutId) {
        setScoutForm((prev) => ({ ...prev, scoutId: sc.scouts[0].id }));
      }
    } catch (e: any) {
      setActionMsg(e?.message || 'Failed to load transfers');
    } finally {
      setLoading(false);
    }
  }, [careerId]);

  React.useEffect(() => {
    load();
  }, [load]);

  const handleCreateScoutAssignment = async () => {
    if (!careerId || !scoutForm.scoutId) return;
    try {
      await api.createScoutingAssignment(careerId, {
        scoutId: scoutForm.scoutId,
        position: scoutForm.position,
        maxAge: scoutForm.maxAge ? Number(scoutForm.maxAge) : undefined,
        minOvr: scoutForm.minOvr ? Number(scoutForm.minOvr) : undefined,
        nationality: scoutForm.nationality || undefined,
      });
      setActionMsg('Scout dispatched with your recruitment brief!');
      load();
    } catch (e: any) {
      setActionMsg(e?.message || 'Failed to dispatch scout');
    }
  };

  const handleRemoveShortlist = async (playerId: string) => {
    if (!careerId) return;
    await api.removeFromShortlist(careerId, playerId);
    load();
  };

  if (resolving || loading) {
    return (
      <div className="flex h-[55vh] items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <motion.div
            className="h-10 w-10 rounded-full border-4 border-t-transparent"
            style={{ borderColor: 'var(--club-primary)', borderTopColor: 'transparent' }}
            animate={{ rotate: 360 }}
            transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
          />
          <p className="text-sm text-muted-foreground">Loading Transfer Room...</p>
        </div>
      </div>
    );
  }

  const finances = data?.finances || { transfer_budget: 0, wage_budget: 0, balance: 0 };
  const transfers = (data?.transfers || []).filter(
    (t: any) => !query || t.player_name?.toLowerCase().includes(query.toLowerCase())
  );
  const shortlist = (data?.shortlist || []).filter(
    (p: any) => !query || p.full_name?.toLowerCase().includes(query.toLowerCase())
  );
  const freeAgents = (data?.freeAgents || []).filter(
    (p: any) => !query || p.full_name?.toLowerCase().includes(query.toLowerCase())
  );
  const expiring = data?.expiringContracts || [];

  return (
    <div className="space-y-6">
      <ClubPageHero
        eyebrow="Recruitment & Negotiations"
        title="Transfer Room"
        subtitle="Manage club budgets, live transfer negotiations, shortlists, free agents, and contract expiries"
        leading={
          <div
            className="flex h-14 w-14 items-center justify-center rounded-2xl border border-white/15"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--club-primary) 18%, transparent)',
              color: 'var(--club-primary)',
            }}
          >
            <ArrowLeftRight className="h-7 w-7" />
          </div>
        }
        actions={
          <Link href="/world/transfers">
            <ClubButton>
              <Search className="h-4 w-4" />
              Open Global Market
              <ArrowUpRight className="h-4 w-4" />
            </ClubButton>
          </Link>
        }
      />

      {(sessionError || actionMsg) && (
        <div
          className="rounded-2xl border px-4 py-3 text-sm backdrop-blur-xl"
          style={{
            backgroundColor: 'color-mix(in srgb, var(--club-primary) 12%, transparent)',
            borderColor: 'color-mix(in srgb, var(--club-primary) 35%, transparent)',
          }}
        >
          {sessionError || actionMsg}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <GlassMetricTile
          label="Transfer Budget"
          value={formatCurrency(finances.transfer_budget || 0)}
          subtext="Available for fees & bonuses"
          icon={<Banknote className="h-5 w-5" />}
          delay={0.04}
        />
        <GlassMetricTile
          label="Wage Budget"
          value={
            <>
              {formatCurrency(finances.wage_budget || 0)}
              <span className="text-xs font-normal text-muted-foreground">/wk</span>
            </>
          }
          subtext="Weekly salary cap"
          icon={<Wallet className="h-5 w-5" />}
          delay={0.08}
        />
        <GlassMetricTile
          label="Club Balance"
          value={formatCurrency(finances.balance || 0)}
          subtext="Current cash reserve"
          icon={<Building2 className="h-5 w-5" />}
          delay={0.12}
        />
      </div>

      <AiSuggestionsCard context="transfers" />

      <div className="flex flex-wrap items-center justify-between gap-4">
        <GlassTabBar
          layoutId="transfers-tab-pill"
          active={activeTab}
          onChange={setActiveTab}
          tabs={[
            { id: 'shortlist', label: 'Shortlist', badge: shortlist.length },
            { id: 'scouting', label: 'Scouting Network', badge: scoutingData.assignments.length },
            { id: 'free', label: 'Free Agents', badge: freeAgents.length },
            { id: 'history', label: 'Deals & Activity', badge: transfers.length },
            { id: 'expiring', label: 'Expiring Contracts', badge: expiring.length },
          ]}
        />
        <div className="relative w-64">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
          <Input
            placeholder="Filter players..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="pl-9 h-9 rounded-xl bg-white/5 border-white/10 text-xs"
          />
        </div>
      </div>

      {activeTab === 'scouting' && (
        <div className="space-y-4">
          <GlassPanel title="Dispatch Scout Assignment" subtitle="Assign a club scout to search for players matching your criteria">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6 items-end">
              <div>
                <label className="text-[11px] text-muted-foreground block mb-1">Scout</label>
                <select
                  value={scoutForm.scoutId}
                  onChange={(e) => setScoutForm({ ...scoutForm, scoutId: e.target.value })}
                  className="h-9 w-full rounded-xl border border-white/15 bg-card/80 px-2.5 text-xs"
                >
                  {scoutingData.scouts.map((s: any) => (
                    <option key={s.id} value={s.id}>{s.full_name} (Scout {s.attributes?.scouting ?? 12})</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[11px] text-muted-foreground block mb-1">Position</label>
                <select
                  value={scoutForm.position}
                  onChange={(e) => setScoutForm({ ...scoutForm, position: e.target.value })}
                  className="h-9 w-full rounded-xl border border-white/15 bg-card/80 px-2.5 text-xs"
                >
                  {['all', 'GK', 'CB', 'LB', 'RB', 'CDM', 'CM', 'CAM', 'LW', 'RW', 'ST'].map((pos) => (
                    <option key={pos} value={pos}>{pos === 'all' ? 'Any Pos' : pos}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[11px] text-muted-foreground block mb-1">Max Age</label>
                <Input type="number" value={scoutForm.maxAge} onChange={(e) => setScoutForm({ ...scoutForm, maxAge: e.target.value })} className="h-9 text-xs font-num" />
              </div>
              <div>
                <label className="text-[11px] text-muted-foreground block mb-1">Min OVR</label>
                <Input type="number" value={scoutForm.minOvr} onChange={(e) => setScoutForm({ ...scoutForm, minOvr: e.target.value })} className="h-9 text-xs font-num" />
              </div>
              <div>
                <label className="text-[11px] text-muted-foreground block mb-1">Nation (opt.)</label>
                <Input placeholder="e.g. Brazil" value={scoutForm.nationality} onChange={(e) => setScoutForm({ ...scoutForm, nationality: e.target.value })} className="h-9 text-xs" />
              </div>
              <ClubButton size="sm" onClick={handleCreateScoutAssignment} disabled={!scoutForm.scoutId}>
                Dispatch Scout
              </ClubButton>
            </div>
          </GlassPanel>

          <div className="space-y-3">
            {scoutingData.assignments.map((a: any) => (
              <GlassPanel key={a.id} contentClassName="p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display font-semibold text-sm">{a.report?.summary || `Assignment (${a.scope})`}</span>
                  <Badge variant="outline" className="capitalize border-white/15 font-num">
                    {a.status} · {Math.round(a.progress || 0)}%
                  </Badge>
                </div>
                {a.report?.candidates?.length > 0 && (
                  <div className="grid gap-2 sm:grid-cols-2 pt-2">
                    {a.report.candidates.slice(0, 6).map((c: any) => (
                      <div key={c.id} className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-xs">
                        <div>
                          <span className="font-semibold">{c.full_name}</span>{' '}
                          <span className="text-muted-foreground">({c.position}, {c.age}y, {c.overall} OVR)</span>
                        </div>
                        <ClubButton size="sm" variant="glass" onClick={() => setNegotiatingPlayer(c)}>
                          Bid
                        </ClubButton>
                      </div>
                    ))}
                  </div>
                )}
              </GlassPanel>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'shortlist' && (
        <div className="space-y-3">
          {shortlist.length === 0 ? (
            <GlassEmptyState
              icon={<Search className="h-6 w-6" />}
              title="Your shortlist is empty"
              description="Scout and shortlist targets from the Global Transfer Market."
              action={
                <Link href="/world/transfers">
                  <ClubButton>Browse Global Market</ClubButton>
                </Link>
              }
            />
          ) : (
            shortlist.map((p: any) => (
              <GlassPanel key={p.player_id} contentClassName="p-4 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-display font-semibold">{p.full_name}</span>
                    <Badge variant="outline" className="border-white/15">{p.position}</Badge>
                    <Badge className="font-num">{p.overall} OVR</Badge>
                  </div>
                  <div className="text-xs text-muted-foreground font-num mt-1">
                    {p.club_name || 'Free Agent'} · Age {p.age} · Value {formatCurrency(p.value || 0)}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <ClubButton size="sm" onClick={() => setNegotiatingPlayer({ ...p, id: p.player_id })}>
                    <Euro className="h-3.5 w-3.5" /> Negotiate Transfer
                  </ClubButton>
                  <ClubButton variant="ghost" size="sm" onClick={() => handleRemoveShortlist(p.player_id)}>
                    <Trash2 className="h-4 w-4 text-rose-400" />
                  </ClubButton>
                </div>
              </GlassPanel>
            ))
          )}
        </div>
      )}

      {activeTab === 'free' && (
        <div className="space-y-3">
          {freeAgents.length === 0 ? (
            <GlassEmptyState icon={<UserPlus className="h-6 w-6" />} title="No free agents match your filter" />
          ) : (
            freeAgents.map((p: any) => (
              <GlassPanel key={p.id} contentClassName="p-4 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-display font-semibold">{p.full_name}</span>
                    <Badge variant="outline" className="border-white/15">{p.position}</Badge>
                    <Badge className="font-num">{p.overall} OVR</Badge>
                  </div>
                  <div className="text-xs text-muted-foreground font-num mt-1">
                    {p.nationality} · Age {p.age} · Est. Wage {formatCurrency(p.wage || 0)}/wk
                  </div>
                </div>
                <ClubButton size="sm" onClick={() => setNegotiatingPlayer(p)}>
                  <UserPlus className="h-3.5 w-3.5" /> Negotiate Signing
                </ClubButton>
              </GlassPanel>
            ))
          )}
        </div>
      )}

      {activeTab === 'history' && (
        <div className="space-y-3">
          {transfers.length === 0 ? (
            <GlassEmptyState
              icon={<ArrowLeftRight className="h-6 w-6" />}
              title="No transfer activity recorded yet"
              description="Completed and pending deals will appear here."
            />
          ) : (
            transfers.map((t: any) => (
              <GlassPanel key={t.id} contentClassName="p-4 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-display font-semibold">{t.player_name}</span>
                    <Badge variant="outline" className="border-white/15">{t.position}</Badge>
                    <Badge variant={t.status === 'completed' ? 'default' : 'secondary'}>{t.status}</Badge>
                  </div>
                  <div className="text-xs text-muted-foreground mt-1">
                    {t.from_club_name || 'Free Agent'} → {t.to_club_name} · {t.created_date}
                  </div>
                </div>
                <div className="text-right font-num">
                  <div className="font-semibold text-sm">{t.fee > 0 ? formatCurrency(t.fee) : 'Free'}</div>
                  <div className="text-xs text-muted-foreground">{formatCurrency(t.wage_offer)}/wk</div>
                </div>
              </GlassPanel>
            ))
          )}
        </div>
      )}

      {activeTab === 'expiring' && (
        <div className="space-y-3">
          {expiring.length === 0 ? (
            <GlassEmptyState icon={<Clock className="h-6 w-6" />} title="No expiring contracts" />
          ) : (
            expiring.map((p: any) => (
              <GlassPanel key={p.id} contentClassName="p-4 flex items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-display font-semibold">{p.full_name}</span>
                    <Badge variant="outline" className="border-white/15">{p.position}</Badge>
                  </div>
                  <div className="text-xs text-muted-foreground font-num mt-1">
                    Age {p.age} · OVR {p.overall} · {formatCurrency(p.wage)}/wk
                  </div>
                </div>
                <div className="flex items-center gap-1.5 text-xs font-num text-amber-400">
                  <Clock className="h-3.5 w-3.5" />
                  <span>Expires {p.contract_until}</span>
                </div>
              </GlassPanel>
            ))
          )}
        </div>
      )}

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
