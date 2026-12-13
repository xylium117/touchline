'use client';

import * as React from 'react';
import { motion } from 'framer-motion';
import { Calendar, Dumbbell, TrendingUp } from 'lucide-react';
import { api } from '@/lib/api';
import { useCareerSession } from '@/lib/useCareer';
import { Badge } from '@/components/ui/Badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/Select';
import {
  ClubPageHero,
  GlassPanel,
  GlassTabBar,
  ClubButton,
  GlassEmptyState,
} from '@/components/ui/TouchlineShell';
import { AiSuggestionsCard } from '@/components/intelligence/AiSuggestionsCard';

const CATEGORIES = ['technical', 'tactical', 'physical', 'mental', 'goalkeeping', 'match_prep', 'recovery', 'rest'];
const INTENSITIES = ['light', 'medium', 'heavy'];
const FOCUSES = ['balanced', 'attacking', 'defending', 'tactical', 'physical', 'technical', 'goalkeeping'];

export default function TrainingPage() {
  const { careerId, resolving } = useCareerSession();
  const [schedule, setSchedule] = React.useState<any[]>([]);
  const [reports, setReports] = React.useState<any[]>([]);
  const [focus, setFocus] = React.useState('balanced');
  const [intensity, setIntensity] = React.useState('medium');
  const [activeTab, setActiveTab] = React.useState<'schedule' | 'reports'>('schedule');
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

  if (resolving || loading) {
    return (
      <div className="flex h-[55vh] items-center justify-center">
        <motion.div
          className="h-10 w-10 rounded-full border-4 border-t-transparent"
          style={{ borderColor: 'var(--club-primary)', borderTopColor: 'transparent' }}
          animate={{ rotate: 360 }}
          transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <ClubPageHero
        eyebrow="Performance & Development"
        title="Training Ground"
        subtitle="Configure weekly training blocks, workload intensity, and monitor player progression"
        leading={
          <div
            className="flex h-14 w-14 items-center justify-center rounded-2xl border border-white/15"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--club-primary) 18%, transparent)',
              color: 'var(--club-primary)',
            }}
          >
            <Dumbbell className="h-7 w-7" />
          </div>
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Select value={focus} onValueChange={setFocus}>
              <SelectTrigger className="w-[160px] rounded-xl border-white/15 bg-white/5">
                <SelectValue placeholder="Focus" />
              </SelectTrigger>
              <SelectContent className="glass-popover border-white/15">
                {FOCUSES.map((f) => (
                  <SelectItem key={f} value={f} className="capitalize">
                    {f}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={intensity} onValueChange={setIntensity}>
              <SelectTrigger className="w-[130px] rounded-xl border-white/15 bg-white/5">
                <SelectValue placeholder="Intensity" />
              </SelectTrigger>
              <SelectContent className="glass-popover border-white/15">
                {INTENSITIES.map((i) => (
                  <SelectItem key={i} value={i} className="capitalize">
                    {i}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <ClubButton onClick={handleSaveTeamPlan}>Save Plan</ClubButton>
          </div>
        }
      />

      {msg && (
        <div
          className="rounded-2xl border px-4 py-3 text-sm backdrop-blur-xl"
          style={{
            backgroundColor: 'color-mix(in srgb, var(--club-primary) 12%, transparent)',
            borderColor: 'color-mix(in srgb, var(--club-primary) 35%, transparent)',
          }}
        >
          {msg}
        </div>
      )}

      <AiSuggestionsCard context="training" />

      <GlassTabBar
        layoutId="training-tab-pill"
        active={activeTab}
        onChange={setActiveTab}
        tabs={[
          { id: 'schedule', label: 'Weekly Calendar', badge: schedule.length },
          { id: 'reports', label: 'Development Reports', badge: reports.length },
        ]}
      />

      {activeTab === 'schedule' ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {schedule.map((slot) => (
            <GlassPanel
              key={slot.id}
              title={slot.day_of_week}
              icon={<Calendar className="h-4 w-4" />}
              action={<Badge variant="outline" className="capitalize border-white/15">{slot.intensity}</Badge>}
            >
              <div className="space-y-3 text-sm">
                <Select value={slot.category} onValueChange={(cat) => handleSlotChange(slot.day_of_week, cat, slot.intensity)}>
                  <SelectTrigger className="rounded-xl bg-white/5 border-white/10">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="glass-popover border-white/15">
                    {CATEGORIES.map((c) => (
                      <SelectItem key={c} value={c} className="capitalize">
                        {c.replace('_', ' ')}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select value={slot.intensity} onValueChange={(inten) => handleSlotChange(slot.day_of_week, slot.category, inten)}>
                  <SelectTrigger className="rounded-xl bg-white/5 border-white/10">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="glass-popover border-white/15">
                    {INTENSITIES.map((i) => (
                      <SelectItem key={i} value={i} className="capitalize">
                        {i}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <div className="text-xs text-muted-foreground font-num">
                  Workload: {slot.workload}x · Injury Risk Mod: {slot.injury_risk_mod}x
                </div>
              </div>
            </GlassPanel>
          ))}
        </div>
      ) : reports.length === 0 ? (
        <GlassEmptyState
          icon={<TrendingUp className="h-6 w-6" />}
          title="No development reports yet"
          description="Advance a week from the Overview hub to generate weekly attribute progression reports."
        />
      ) : (
        <div className="space-y-3">
          {reports.map((r) => (
            <GlassPanel key={r.id} contentClassName="p-4 flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 font-display font-semibold">
                  <TrendingUp className="h-4 w-4" style={{ color: 'var(--club-primary)' }} />
                  {r.player_name}
                  <Badge variant="outline" className="border-white/15">{r.position}</Badge>
                </div>
                <div className="text-xs text-muted-foreground mt-0.5">
                  {r.date} · {r.explanation}
                </div>
              </div>
              <Badge variant={r.overall_after > r.overall_before ? 'default' : 'destructive'} className="font-num">
                {r.overall_before} → {r.overall_after} OVR
              </Badge>
            </GlassPanel>
          ))}
        </div>
      )}
    </div>
  );
}
