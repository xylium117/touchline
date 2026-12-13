'use client';

import * as React from 'react';
import { Briefcase, Trash2, UserPlus } from 'lucide-react';
import { api } from '@/lib/api';
import { useCareerSession } from '@/lib/useCareer';
import { formatCurrency } from '@/lib/formatters';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/Tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/Select';

const ROLES = [
  { id: 'all', label: 'All Roles' },
  { id: 'assistant', label: 'Assistant Manager' },
  { id: 'coach', label: 'First Team Coach' },
  { id: 'gk_coach', label: 'Goalkeeping Coach' },
  { id: 'fitness', label: 'Fitness Coach' },
  { id: 'medical', label: 'Medical / Physio' },
  { id: 'scout', label: 'Scout' },
  { id: 'chief_scout', label: 'Chief Scout' },
  { id: 'analyst', label: 'Analyst' },
  { id: 'youth', label: 'Youth Development' },
];

export default function StaffPage() {
  const { careerId, resolving, error: sessionError } = useCareerSession();
  const [roleFilter, setRoleFilter] = React.useState('all');
  const [currentStaff, setCurrentStaff] = React.useState<any[]>([]);
  const [availableStaff, setAvailableStaff] = React.useState<any[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [msg, setMsg] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    if (!careerId) return;
    setLoading(true);
    try {
      const res = await api.getStaffOverview(careerId, roleFilter);
      setCurrentStaff(res.currentStaff || []);
      setAvailableStaff(res.availableStaff || []);
    } catch (e: any) {
      setMsg(e?.message || 'Failed to load staff');
    } finally {
      setLoading(false);
    }
  }, [careerId, roleFilter]);

  React.useEffect(() => {
    load();
  }, [load]);

  const handleHire = async (member: any) => {
    if (!careerId) return;
    try {
      await api.hireStaff(careerId, member.id, member.wage || 12000, 3);
      setMsg(`Hired ${member.full_name} (${member.role})`);
      load();
    } catch (e: any) {
      setMsg(e?.message || 'Failed to hire staff');
    }
  };

  const handleRelease = async (member: any) => {
    if (!careerId) return;
    await api.releaseStaff(careerId, member.id);
    setMsg(`Released ${member.full_name}`);
    load();
  };

  if (resolving || loading) {
    return <div className="p-6 text-muted-foreground">Loading staff directory...</div>;
  }

  return (
    <div className="space-y-6 p-6 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight">Backroom Staff</h1>
          <p className="text-muted-foreground mt-1">Manage coaches, scouts, medical personnel, and analysts</p>
        </div>
        <Select value={roleFilter} onValueChange={setRoleFilter}>
          <SelectTrigger className="w-[220px] glass-subtle">
            <SelectValue placeholder="Filter by role" />
          </SelectTrigger>
          <SelectContent>
            {ROLES.map((r) => (
              <SelectItem key={r.id} value={r.id}>{r.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="glass-elevated rounded-xl p-4 border border-border/50">
          <p className="text-[11px] uppercase tracking-wider text-muted-foreground">Contracted Staff</p>
          <p className="text-2xl font-display font-bold font-num mt-1">{currentStaff.length}</p>
        </div>
        <div className="glass-elevated rounded-xl p-4 border border-border/50">
          <p className="text-[11px] uppercase tracking-wider text-muted-foreground">Weekly Staff Wages</p>
          <p className="text-2xl font-display font-bold font-num mt-1">
            {formatCurrency(currentStaff.reduce((s, m) => s + Number(m.wage || 0), 0))}<span className="text-xs font-normal text-muted-foreground">/wk</span>
          </p>
        </div>
        <div className="glass-elevated rounded-xl p-4 border border-border/50">
          <p className="text-[11px] uppercase tracking-wider text-muted-foreground">Available Candidates</p>
          <p className="text-2xl font-display font-bold font-num mt-1">{availableStaff.length}</p>
        </div>
      </div>

      {(sessionError || msg) && (
        <Card className="border-primary/40 bg-primary/5">
          <CardContent className="py-3 text-sm">{sessionError || msg}</CardContent>
        </Card>
      )}

      <Tabs defaultValue="current" className="space-y-4">
        <TabsList>
          <TabsTrigger value="current">Club Staff ({currentStaff.length})</TabsTrigger>
          <TabsTrigger value="market">Available Staff ({availableStaff.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="current" className="grid gap-4 md:grid-cols-2">
          {currentStaff.length === 0 ? (
            <Card className="md:col-span-2"><CardContent className="py-8 text-center text-muted-foreground">No staff currently contracted. Hire from Available Staff.</CardContent></Card>
          ) : currentStaff.map((s) => (
            <Card key={s.id}>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <div>
                  <CardTitle className="text-base">{s.full_name}</CardTitle>
                  <p className="text-xs text-muted-foreground">{s.nationality} · Age {s.age}</p>
                </div>
                <Badge>{s.role}</Badge>
              </CardHeader>
              <CardContent className="flex items-center justify-between text-sm">
                <div>
                  <div>Reputation: <span className="font-semibold">{s.reputation}</span></div>
                  <div className="text-muted-foreground">{formatCurrency(s.wage)}/wk · Until {s.contract_until}</div>
                </div>
                <Button size="sm" variant="destructive" onClick={() => handleRelease(s)}>
                  <Trash2 className="mr-1 h-4 w-4" /> Release
                </Button>
              </CardContent>
            </Card>
          ))}
        </TabsContent>

        <TabsContent value="market" className="grid gap-4 md:grid-cols-2">
          {availableStaff.map((s) => (
            <Card key={s.id}>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <div>
                  <CardTitle className="text-base">{s.full_name}</CardTitle>
                  <p className="text-xs text-muted-foreground">{s.nationality} · Age {s.age}</p>
                </div>
                <Badge variant="outline">{s.role}</Badge>
              </CardHeader>
              <CardContent className="flex items-center justify-between text-sm">
                <div>
                  <div>Reputation: <span className="font-semibold">{s.reputation}</span></div>
                  <div className="text-muted-foreground">Demand: {formatCurrency(s.wage)}/wk</div>
                </div>
                <Button size="sm" onClick={() => handleHire(s)}>
                  <UserPlus className="mr-1 h-4 w-4" /> Hire
                </Button>
              </CardContent>
            </Card>
          ))}
        </TabsContent>
      </Tabs>
    </div>
  );
}
