'use client';

import * as React from 'react';
import { FileText, RefreshCw } from 'lucide-react';
import { api } from '@/lib/api';
import { useCareerSession } from '@/lib/useCareer';
import { formatCurrency } from '@/lib/formatters';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/Tabs';
import { ContractNegotiationModal } from '@/components/negotiations/ContractNegotiationModal';
import { ClubPageHero } from '@/components/ui/TouchlineShell';

export default function ContractPage() {
  const { careerId, resolving } = useCareerSession();
  const [data, setData] = React.useState<any>(null);
  const [loading, setLoading] = React.useState(true);
  const [msg, setMsg] = React.useState<string | null>(null);
  const [editingContract, setEditingContract] = React.useState<{ contract: any; entityType: 'player' | 'staff' } | null>(null);

  const load = React.useCallback(async () => {
    if (!careerId) return;
    setLoading(true);
    try {
      setData(await api.getContracts(careerId));
    } finally {
      setLoading(false);
    }
  }, [careerId]);

  React.useEffect(() => {
    load();
  }, [load]);

  if (resolving || loading) return <div className="p-6 text-muted-foreground">Loading contracts...</div>;

  const mgr = data?.managerContract;
  const players = data?.playerContracts || [];
  const staff = data?.staffContracts || [];

  return (
    <div className="space-y-6">
      <ClubPageHero
        eyebrow="Payroll & Agreements"
        title="Contracts & Wages"
        subtitle="Manage player renewals, backroom staff terms, and your managerial contract"
        leading={
          <div
            className="flex h-14 w-14 items-center justify-center rounded-2xl border border-white/15"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--club-primary) 18%, transparent)',
              color: 'var(--club-primary)',
            }}
          >
            <FileText className="h-7 w-7" />
          </div>
        }
      />

      {msg && <Card className="border-primary/40 bg-primary/5"><CardContent className="py-3 text-sm">{msg}</CardContent></Card>}

      {mgr && (
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><FileText className="h-5 w-5" /> Your Manager Contract</CardTitle></CardHeader>
          <CardContent className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="font-semibold">{mgr.entity_name}</div>
              <div className="text-sm text-muted-foreground font-num">Expires {mgr.end_date} · {formatCurrency(mgr.weekly_wage)}/wk</div>
            </div>
            <Badge>Active</Badge>
          </CardContent>
        </Card>
      )}

      <Tabs defaultValue="players" className="space-y-4">
        <TabsList>
          <TabsTrigger value="players">Player Contracts ({players.length})</TabsTrigger>
          <TabsTrigger value="staff">Staff Contracts ({staff.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="players" className="space-y-2">
          {players.map((c: any) => (
            <Card key={c.id}>
              <CardContent className="flex flex-wrap items-center justify-between gap-4 py-3">
                <div>
                  <div className="font-semibold">{c.entity_name} <Badge variant="outline" className="ml-2">{c.position}</Badge></div>
                  <div className="text-xs text-muted-foreground font-num">OVR {c.overall} · Age {c.age} · Expires {c.end_date}</div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-semibold font-num">{formatCurrency(c.weekly_wage)}/wk</span>
                  <Button size="sm" variant="outline" onClick={() => setEditingContract({ contract: c, entityType: 'player' })}>
                    <RefreshCw className="mr-1 h-3 w-3" /> Negotiate Renewal
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </TabsContent>

        <TabsContent value="staff" className="space-y-2">
          {staff.map((c: any) => (
            <Card key={c.id}>
              <CardContent className="flex flex-wrap items-center justify-between gap-4 py-3">
                <div>
                  <div className="font-semibold">{c.entity_name} <Badge variant="outline" className="ml-2">{c.role}</Badge></div>
                  <div className="text-xs text-muted-foreground font-num">Expires {c.end_date}</div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-semibold font-num">{formatCurrency(c.weekly_wage)}/wk</span>
                  <Button size="sm" variant="outline" onClick={() => setEditingContract({ contract: c, entityType: 'staff' })}>
                    <RefreshCw className="mr-1 h-3 w-3" /> Negotiate
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </TabsContent>
      </Tabs>

      {careerId && (
        <ContractNegotiationModal
          open={Boolean(editingContract)}
          onOpenChange={(o) => !o && setEditingContract(null)}
          careerId={careerId}
          contract={editingContract?.contract}
          entityType={editingContract?.entityType}
          onCompleted={() => {
            setMsg(`Contract renewed for ${editingContract?.contract?.entity_name}.`);
            load();
          }}
        />
      )}
    </div>
  );
}
