'use client';

import * as React from 'react';
import { Brain, Cpu, Users, ShieldCheck, TrendingUp, RefreshCw, Play, AlertTriangle } from 'lucide-react';
import { useGameStore } from '@/store';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { formatCurrency } from '@/lib/formatters';
import { ClubPageHero, ClubButton, GlassEmptyState } from '@/components/ui/TouchlineShell';

export default function IntelligenceCenterPage() {
  const { careerId } = useGameStore();
  const [status, setStatus] = React.useState<any>(null);
  const [agentsData, setAgentsData] = React.useState<any>(null);
  const [clubEval, setClubEval] = React.useState<any>(null);
  const [recruitment, setRecruitment] = React.useState<any>(null);
  const [forecast, setForecast] = React.useState<any>(null);
  const [drift, setDrift] = React.useState<any>(null);
  const [busy, setBusy] = React.useState(false);
  const [banner, setBanner] = React.useState<string | null>(null);

  const loadAll = React.useCallback(async () => {
    if (!careerId) return;
    try {
      const [st, ag, ce, rec, fc, dr] = await Promise.all([
        api.getIntelligenceStatus(careerId),
        api.getIntelligenceAgents(careerId, false),
        api.getIntelligenceClubEval(careerId),
        api.getIntelligenceRecruitment(careerId, 'all'),
        api.getIntelligenceCompetitionForecast(careerId, 'eng_1'),
        api.getIntelligenceEvaluationReports(careerId),
      ]);
      setStatus(st);
      setAgentsData(ag);
      setClubEval(ce);
      setRecruitment(rec);
      setForecast(fc);
      setDrift(dr);
    } catch (e: any) {
      setBanner(e?.message || 'Failed to load AI Intelligence Center');
    }
  }, [careerId]);

  React.useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleRunCouncil = async () => {
    if (!careerId) return;
    setBusy(true);
    setBanner(null);
    try {
      const ag = await api.getIntelligenceAgents(careerId, true);
      setAgentsData(ag);
      setBanner('7-Agent Club Council executed and persisted explainable decisions.');
    } catch (e: any) {
      setBanner(e?.message || 'Council run failed');
    } finally {
      setBusy(false);
    }
  };

  const handleTrainModels = async () => {
    if (!careerId) return;
    setBusy(true);
    setBanner(null);
    try {
      const res = await api.triggerIntelligenceTraining(careerId);
      setBanner(`Trained & benchmarked on ${res.samples} players in ${res.durationMs}ms (Role Acc ${(res.roleAccuracy * 100).toFixed(1)}%).`);
      await loadAll();
    } catch (e: any) {
      setBanner(e?.message || 'Training failed');
    } finally {
      setBusy(false);
    }
  };

  if (!careerId) {
    return (
      <div className="py-12">
        <GlassEmptyState
          icon={<Brain className="h-6 w-6" />}
          title="AI Intelligence Center Unavailable"
          description="Create or load a live backend career to access neural networks, passing GNN, and the 7-agent club council."
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <ClubPageHero
        eyebrow="Neural & Autonomous Systems"
        title="AI Intelligence Center"
        subtitle="Neural Networks, Passing Graph GNN, 7-Agent Club Council, MILP Recruitment & Drift Monitoring"
        leading={
          <div
            className="flex h-14 w-14 items-center justify-center rounded-2xl border border-white/15"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--club-primary) 18%, transparent)',
              color: 'var(--club-primary)',
            }}
          >
            <Brain className="h-7 w-7" />
          </div>
        }
        actions={
          <>
            <ClubButton variant="glass" size="sm" onClick={loadAll} disabled={busy}>
              <RefreshCw className="h-4 w-4" />
              Refresh
            </ClubButton>
            <ClubButton variant="glass" size="sm" onClick={handleTrainModels} disabled={busy}>
              <Cpu className="h-4 w-4" />
              Train &amp; Benchmark
            </ClubButton>
            <ClubButton size="sm" onClick={handleRunCouncil} disabled={busy}>
              <Play className="h-4 w-4" />
              Run 7-Agent Council
            </ClubButton>
          </>
        }
      />

      {banner && (
        <div
          className="rounded-2xl border px-4 py-3 text-sm backdrop-blur-xl"
          style={{
            backgroundColor: 'color-mix(in srgb, var(--club-primary) 12%, transparent)',
            borderColor: 'color-mix(in srgb, var(--club-primary) 35%, transparent)',
          }}
        >
          {banner}
        </div>
      )}

      {/* Top KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="glass-card">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground uppercase">Registered Models</p>
            <p className="text-2xl font-bold font-num mt-1">{status?.modelsCount ?? 0}</p>
            <p className="text-xs text-muted-foreground mt-1">
              Backend: {status?.hardware?.cudaAvailable ? 'CUDA GPU' : `CPU (${status?.hardware?.cpuCores || 1} cores)`}
            </p>
          </CardContent>
        </Card>
        <Card className="glass-card">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground uppercase">Club GNN Cohesion (Est.)</p>
            <p className="text-2xl font-bold font-num mt-1">{clubEval?.cohesionScore ?? '—'}</p>
            <p className="text-xs text-muted-foreground mt-1">
              Strength: {clubEval?.strengthScore ?? '—'} • {clubEval?.passingEdgesObserved ?? 0} pass edges
            </p>
          </CardContent>
        </Card>
        <Card className="glass-card">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground uppercase">Tracked Predictions</p>
            <p className="text-2xl font-bold font-num mt-1">{status?.predictionsTracked ?? 0}</p>
            <p className="text-xs text-muted-foreground mt-1">
              Drift Status: {drift?.latest?.status || 'healthy'} (PSI {drift?.latest?.psi ?? 0})
            </p>
          </CardContent>
        </Card>
        <Card className="glass-card">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground uppercase">Agent Decisions Logged</p>
            <p className="text-2xl font-bold font-num mt-1">{status?.agentDecisionsLogged ?? 0}</p>
            <p className="text-xs text-muted-foreground mt-1">7-Agent Coordinated Council</p>
          </CardContent>
        </Card>
      </div>

      {/* Models + Council */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="glass-card">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Cpu className="h-4 w-4 text-primary" />
              Model Registry &amp; Benchmarks
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {(status?.models || []).map((m: any) => {
              let metrics: Record<string, any> = {};
              try { metrics = JSON.parse(m.metrics_json || '{}'); } catch {}
              return (
                <div key={m.model_id} className="rounded-xl border border-border/50 bg-card/40 p-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold">{m.name} <span className="text-xs text-muted-foreground font-mono">v{m.version}</span></p>
                    <p className="text-xs text-muted-foreground">{m.architecture}</p>
                    {Object.keys(metrics).length > 0 && (
                      <p className="text-xs font-mono text-primary mt-1">
                        {Object.entries(metrics).slice(0, 4).map(([k, v]) => `${k}: ${v}`).join(' • ')}
                      </p>
                    )}
                  </div>
                  <Badge variant={m.status === 'ready' ? 'default' : 'secondary'}>{m.status}</Badge>
                </div>
              );
            })}
          </CardContent>
        </Card>

        <Card className="glass-card">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Users className="h-4 w-4 text-primary" />
              Multi-Agent Council &amp; Club Personality
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {agentsData?.clubPersonality && (
              <div className="grid grid-cols-3 gap-2 text-xs">
                <div className="rounded-lg bg-card/50 p-2.5 border border-border/40">
                  <span className="text-muted-foreground">Risk Tolerance</span>
                  <p className="font-bold font-num">{agentsData.clubPersonality.risk_tolerance}</p>
                </div>
                <div className="rounded-lg bg-card/50 p-2.5 border border-border/40">
                  <span className="text-muted-foreground">Youth Focus</span>
                  <p className="font-bold font-num">{agentsData.clubPersonality.youth_preference}</p>
                </div>
                <div className="rounded-lg bg-card/50 p-2.5 border border-border/40">
                  <span className="text-muted-foreground">Wage Discipline</span>
                  <p className="font-bold font-num">{agentsData.clubPersonality.wage_discipline}</p>
                </div>
              </div>
            )}
            <div className="space-y-2">
              {(agentsData?.councilRun?.decisions || []).map((d: any, i: number) => (
                <div key={i} className="rounded-xl border border-border/50 bg-card/40 p-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider">{d.agent.replace(/_/g, ' ')}</span>
                    <Badge variant={d.approved ? 'outline' : 'destructive'} className="text-[10px]">
                      Conf {(d.confidence * 100).toFixed(0)}%
                    </Badge>
                  </div>
                  {d.reasons?.[0] && <p className="text-xs text-muted-foreground mt-1">{d.reasons[0]}</p>}
                  {d.risks?.[0] && (
                    <p className="text-xs text-amber-400 mt-1 flex items-center gap-1">
                      <AlertTriangle className="h-3 w-3 shrink-0" />
                      {d.risks[0]}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* MILP Recruitment + League Forecast */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="glass-card">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-primary" />
              MILP Recruitment Recommendations <Badge variant="outline" className="ml-auto text-[10px]">Estimated Fit</Badge>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {(recruitment?.candidates || []).length === 0 ? (
              <p className="text-sm text-muted-foreground">No candidates selected within current budget constraints.</p>
            ) : (
              recruitment.candidates.map((p: any) => (
                <div key={p.id} className="flex items-center justify-between rounded-xl border border-border/50 bg-card/40 p-3">
                  <div>
                    <p className="text-sm font-semibold">{p.full_name} <span className="text-xs text-muted-foreground">({p.position}, {p.age}y)</span></p>
                    <p className="text-xs text-muted-foreground">OVR {p.overall} • POT {p.potential}</p>
                  </div>
                  <div className="text-right font-num">
                    <p className="text-sm font-bold">{formatCurrency(p.value)}</p>
                    <p className="text-xs text-muted-foreground">{formatCurrency(p.wage)}/wk</p>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card className="glass-card">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-primary" />
              League Monte Carlo Forecast (Top 6) <Badge variant="outline" className="ml-auto text-[10px]">Probabilistic</Badge>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {(forecast?.forecasts || []).slice(0, 6).map((row: any, idx: number) => (
              <div key={row.clubId} className="flex items-center justify-between text-sm rounded-lg border border-border/40 bg-card/30 px-3 py-2">
                <span className="font-medium">{idx + 1}. {row.clubName}</span>
                <div className="flex items-center gap-4 font-num text-xs">
                  <span>Proj: <strong>{row.projectedPoints}</strong> pts</span>
                  <span className="text-emerald-400">Title {(row.titleProb * 100).toFixed(0)}%</span>
                  <span className="text-blue-400">Top4 {(row.top4Prob * 100).toFixed(0)}%</span>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
