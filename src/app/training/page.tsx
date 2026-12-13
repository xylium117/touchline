'use client';

import * as React from 'react';
import { Calendar, Dumbbell, TrendingUp } from 'lucide-react';
import { api } from '@/lib/api';
import { useCareerSession } from '@/lib/useCareer';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/Select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/Tabs';

const CATEGORIES = ['technical', 'tactical', 'physical', 'mental', 'goalkeeping', 'match_prep', 'recovery', 'rest'];
const INTENSITIES = ['light', 'medium', 'heavy'];
const FOCUSES = ['balanced', 'attacking', 'defending', 'tactical', 'physical', 'technical', 'goalkeeping'];

export default function TrainingPage() {
  const { careerId, resolving } = useCareerSession();
  const [schedule, setSchedule] = React.useState<any[]>([]);
  const [reports, setReports] = React.useState<any[]>([]);
  const [focus, setFocus] = React.useState('balanced');
  const [intensity, setIntensity] = React.useState('medium');
  const [loading, setLoading] = React.useState(true);
  const [msg, setMsg] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    if (!careerId) return;
    setLoading(true);
    try {
      const [schedRes, repRes] = await Promise.all([
        api.getTrainingSchedule(careerId),
        api.getDevelopmentReports(careerId),
      ]);
      setSchedule(schedRes.schedule || []);
      const teamPlan = (schedRes.plans || []).find((p: any) => !p.player_id);
      if (teamPlan) {
        setFocus(teamPlan.focus);
        setIntensity(teamPlan.intensity);
      }
      setReports(repRes.reports || []);
    } finally {
      setLoading(false);
    }
  }, [careerId]);

  React.useEffect(() => {
    load();
  }, [load]);

  const handleSaveTeamPlan = async () => {
    if (!careerId) return;
    await api.updateTraining(careerId, { focus, intensity });
    setMsg(`Updated team training plan: ${focus} (${intensity})`);
  };

  const handleSlotChange = async (dayOfWeek: string, category: string, slotIntensity: string) => {
    if (!careerId) return;
    await api.updateTrainingSlot(careerId, { dayOfWeek, category, intensity: slotIntensity });
    setMsg(`Updated ${dayOfWeek} session to ${category} (${slotIntensity})`);
    load();
  };

  if (resolving || loading) return <div className="p-6 text-muted-foreground">Loading training center...</div>;

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Training & Development</h1>
        <p className="text-muted-foreground">Configure weekly training schedules, intensity, and track player progression</p>
      </div>

      {msg && <Card className="border-primary/40 bg-primary/5"><CardContent className="py-3 text-sm">{msg}</CardContent></Card>}

      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><Dumbbell className="h-5 w-5" /> Team Training Focus</CardTitle></CardHeader>
        <CardContent className="flex flex-wrap items-center gap-4">
          <Select value={focus} onValueChange={setFocus}>
            <SelectTrigger className="w-[180px]"><SelectValue placeholder="Focus" /></SelectTrigger>
            <SelectContent>{FOCUSES.map((f) => <SelectItem key={f} value={f} className="capitalize">{f}</SelectItem>)}</SelectContent>
          </Select>
          <Select value={intensity} onValueChange={setIntensity}>
            <SelectTrigger className="w-[160px]"><SelectValue placeholder="Intensity" /></SelectTrigger>
            <SelectContent>{INTENSITIES.map((i) => <SelectItem key={i} value={i} className="capitalize">{i}</SelectItem>)}</SelectContent>
          </Select>
          <Button onClick={handleSaveTeamPlan}>Save Team Plan</Button>
        </CardContent>
      </Card>

      <Tabs defaultValue="schedule" className="space-y-4">
        <TabsList>
          <TabsTrigger value="schedule">Weekly Calendar ({schedule.length})</TabsTrigger>
          <TabsTrigger value="reports">Development Reports ({reports.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="schedule" className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {schedule.map((slot) => (
            <Card key={slot.id}>
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center justify-between text-base">
                  <span className="flex items-center gap-2"><Calendar className="h-4 w-4 text-primary" /> {slot.day_of_week}</span>
                  <Badge variant="outline">{slot.intensity}</Badge>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <Select value={slot.category} onValueChange={(cat) => handleSlotChange(slot.day_of_week, cat, slot.intensity)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{CATEGORIES.map((c) => <SelectItem key={c} value={c}>{c.replace('_', ' ')}</SelectItem>)}</SelectContent>
                </Select>
                <Select value={slot.intensity} onValueChange={(inten) => handleSlotChange(slot.day_of_week, slot.category, inten)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{INTENSITIES.map((i) => <SelectItem key={i} value={i}>{i}</SelectItem>)}</SelectContent>
                </Select>
                <div className="text-xs text-muted-foreground">
                  Workload: {slot.workload}x · Injury Risk Mod: {slot.injury_risk_mod}x
                </div>
              </CardContent>
            </Card>
          ))}
        </TabsContent>

        <TabsContent value="reports" className="space-y-2">
          {reports.length === 0 ? (
            <Card><CardContent className="py-8 text-center text-muted-foreground">Advance a week to generate player development reports.</CardContent></Card>
          ) : reports.map((r) => (
            <Card key={r.id}>
              <CardContent className="flex flex-wrap items-center justify-between gap-4 py-3">
                <div>
                  <div className="flex items-center gap-2 font-semibold">
                    <TrendingUp className="h-4 w-4 text-primary" />
                    {r.player_name} <Badge variant="outline">{r.position}</Badge>
                  </div>
                  <div className="text-xs text-muted-foreground">{r.date} · {r.explanation}</div>
                </div>
                <Badge variant={r.overall_after > r.overall_before ? 'default' : 'destructive'}>
                  {r.overall_before} → {r.overall_after} OVR
                </Badge>
              </CardContent>
            </Card>
          ))}
        </TabsContent>
      </Tabs>
    </div>
  );
}
