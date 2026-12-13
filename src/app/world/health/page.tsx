'use client';

import * as React from 'react';
import { Activity, CheckCircle2, AlertTriangle, Save, RotateCcw, RefreshCw } from 'lucide-react';
import { useGameStore } from '@/store';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { formatDate } from '@/lib/formatters';
import { ClubPageHero, ClubButton } from '@/components/ui/TouchlineShell';

export default function WorldHealthPage() {
  const { careerId: activeCareerId, currentDate, season } = useGameStore();
  const [health, setHealth] = React.useState<any>(null);
  const [checkpoints, setCheckpoints] = React.useState<any[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [message, setMessage] = React.useState<string | null>(null);

  const loadAll = React.useCallback(async () => {
    if (!activeCareerId) return;
    setLoading(true);
    try {
      const [h, cps] = await Promise.all([
        api.getWorldHealth(activeCareerId),
        api.listCheckpoints(activeCareerId),
      ]);
      setHealth(h);
      setCheckpoints(cps.checkpoints || []);
    } catch (e: any) {
      setMessage(e?.message || 'Failed to load world health');
    } finally {
      setLoading(false);
    }
  }, [activeCareerId]);

  React.useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleCreateCheckpoint = async () => {
    if (!activeCareerId) return;
    setBusyId('create');
    setMessage(null);
    try {
      const cp = await api.createCheckpoint(activeCareerId);
      setMessage(`Checkpoint created for ${cp.simDate} (${cp.id}).`);
      await loadAll();
    } catch (e: any) {
      setMessage(e?.message || 'Failed to create checkpoint');
    } finally {
      setBusyId(null);
    }
  };

  const handleRestore = async (cpId: string) => {
    if (!activeCareerId) return;
    setBusyId(cpId);
    setMessage(null);
    try {
      const res = await api.restoreCheckpoint(activeCareerId, cpId);
      setMessage(`Restored career to ${res.currentDate} (${res.currentSeason}).`);
      await loadAll();
    } catch (e: any) {
      setMessage(e?.message || 'Restore failed');
    } finally {
      setBusyId(null);
    }
  };

  if (!activeCareerId) {
    return (
      <div className="p-8 text-center text-muted-foreground">
        Load or create a backend career to inspect world health and checkpoints.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <ClubPageHero
        eyebrow="Simulation Diagnostics"
        title="World Health & Checkpoints"
        subtitle={`${season} • ${formatDate(currentDate)} • Simulation Invariants & Save Recovery`}
        leading={
          <div
            className="flex h-14 w-14 items-center justify-center rounded-2xl border border-white/15"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--club-primary) 18%, transparent)',
              color: 'var(--club-primary)',
            }}
          >
            <Activity className="h-7 w-7" />
          </div>
        }
        actions={
          <>
            <ClubButton variant="glass" size="sm" onClick={loadAll} disabled={loading}>
              <RefreshCw className="h-4 w-4" />
              Refresh
            </ClubButton>
            <ClubButton size="sm" onClick={handleCreateCheckpoint} disabled={busyId === 'create'}>
              <Save className="h-4 w-4" />
              {busyId === 'create' ? 'Saving...' : 'Create Checkpoint'}
            </ClubButton>
          </>
        }
      />

      {message && (
        <div className="rounded-xl border border-primary/30 bg-primary/10 px-4 py-3 text-sm">
          {message}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="glass-card">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Activity className="h-4 w-4 text-primary" />
              World Invariant Status
              {health && (
                <Badge variant={health.valid ? 'default' : 'destructive'} className="ml-auto">
                  {health.valid ? 'Healthy' : 'Issues Detected'}
                </Badge>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {!health ? (
              <p className="text-sm text-muted-foreground">Loading health report...</p>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-3 text-sm">
                  {Object.entries(health.summary || {}).map(([k, v]) => (
                    <div key={k} className="rounded-lg bg-card/50 p-3 border border-border/50">
                      <p className="text-xs text-muted-foreground">{k}</p>
                      <p className="font-bold font-num mt-0.5">{String(v)}</p>
                    </div>
                  ))}
                </div>
                {health.errors?.length > 0 ? (
                  <div className="space-y-2 pt-2">
                    {health.errors.map((err: string, i: number) => (
                      <div key={i} className="flex items-center gap-2 text-xs text-destructive">
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                        <span>{err}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="flex items-center gap-2 text-xs text-emerald-500 pt-2">
                    <CheckCircle2 className="h-4 w-4" />
                    <span>All world, contract, finance, and fixture invariants passed.</span>
                  </div>
                )}
              </>
            )}
          </CardContent>
        </Card>

        <Card className="glass-card">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Save className="h-4 w-4 text-primary" />
              Save Checkpoints ({checkpoints.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            {checkpoints.length === 0 ? (
              <p className="text-sm text-muted-foreground py-6 text-center">
                No checkpoints yet. Create one before major transfer windows or cup finals.
              </p>
            ) : (
              <div className="space-y-2">
                {checkpoints.map((cp) => (
                  <div key={cp.id} className="flex items-center justify-between gap-3 rounded-xl border border-border/50 bg-card/40 p-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium font-num">{cp.sim_date} • {cp.season_id}</p>
                      <p className="text-xs text-muted-foreground truncate">{cp.id}</p>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busyId === cp.id}
                      onClick={() => handleRestore(cp.id)}
                    >
                      <RotateCcw className="h-3.5 w-3.5 mr-1.5" />
                      {busyId === cp.id ? 'Restoring...' : 'Restore'}
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
