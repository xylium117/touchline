'use client';

import * as React from 'react';
import { motion } from 'framer-motion';
import { Briefcase, Trash2, UserPlus, Users, Wallet, Sparkles } from 'lucide-react';
import { api } from '@/lib/api';
import { useCareerSession } from '@/lib/useCareer';
import { formatCurrency } from '@/lib/formatters';
import { Badge } from '@/components/ui/Badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/Select';
import {
  ClubPageHero,
  GlassMetricTile,
  GlassPanel,
  GlassTabBar,
  ClubButton,
  GlassEmptyState,
} from '@/components/ui/TouchlineShell';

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
  const [activeTab, setActiveTab] = React.useState<'current' | 'market'>('current');
  const [currentStaff, setCurrentStaff] = React.useState<any[]>([]);
  const [availableStaff, setAvailableStaff] = React.useState<any[]>([]);
  const [clubRatings, setClubRatings] = React.useState<{ coaching: number; scouting: number; medical: number }>({ coaching: 60, scouting: 60, medical: 60 });
  const [offeredRoles, setOfferedRoles] = React.useState<Record<string, string>>({});
  const [loading, setLoading] = React.useState(true);
  const [msg, setMsg] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    if (!careerId) return;
    setLoading(true);
    try {
      const res: any = await api.getStaffOverview(careerId, roleFilter);
      setCurrentStaff(res.currentStaff || []);
      setAvailableStaff(res.availableStaff || []);
      if (res.clubRatings) setClubRatings(res.clubRatings);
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
    const roleToOffer = offeredRoles[member.id] || member.role;
    try {
      await api.hireStaff(careerId, member.id, member.wage || 12000, 3, roleToOffer);
      setMsg(`Hired ${member.full_name} as ${roleToOffer}`);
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
    return (
      <div className="flex h-[55vh] items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <motion.div
            className="h-10 w-10 rounded-full border-4 border-t-transparent"
            style={{ borderColor: 'var(--club-primary)', borderTopColor: 'transparent' }}
            animate={{ rotate: 360 }}
            transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
          />
          <p className="text-sm text-muted-foreground">Loading backroom staff...</p>
        </div>
      </div>
    );
  }

  const weeklyStaffWages = currentStaff.reduce((s, m) => s + Number(m.wage || 0), 0);

  return (
    <div className="space-y-6">
      <ClubPageHero
        eyebrow="Backroom Operations"
        title="Backroom Staff"
        subtitle="Manage first-team coaches, scouts, medical specialists, and performance analysts"
        leading={
          <div
            className="flex h-14 w-14 items-center justify-center rounded-2xl border border-white/15"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--club-primary) 18%, transparent)',
              color: 'var(--club-primary)',
            }}
          >
            <Briefcase className="h-7 w-7" />
          </div>
        }
        actions={
          <Select value={roleFilter} onValueChange={setRoleFilter}>
            <SelectTrigger className="w-[220px] rounded-xl border-white/15 bg-white/5 backdrop-blur-md">
              <SelectValue placeholder="Filter by role" />
            </SelectTrigger>
            <SelectContent className="glass-popover border-white/15">
              {ROLES.map((r) => (
                <SelectItem key={r.id} value={r.id}>
                  {r.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <GlassMetricTile
          label="Coaching Dept"
          value={`${clubRatings.coaching}/100`}
          subtext="Drives player development"
          icon={<Users className="h-5 w-5" />}
          delay={0.04}
        />
        <GlassMetricTile
          label="Scouting Dept"
          value={`${clubRatings.scouting}/100`}
          subtext="Drives scouting accuracy"
          icon={<Sparkles className="h-5 w-5" />}
          delay={0.08}
        />
        <GlassMetricTile
          label="Medical Dept"
          value={`${clubRatings.medical}/100`}
          subtext="Drives fatigue recovery"
          icon={<Briefcase className="h-5 w-5" />}
          delay={0.12}
        />
        <GlassMetricTile
          label="Weekly Staff Wages"
          value={
            <>
              {formatCurrency(weeklyStaffWages)}
              <span className="text-xs font-normal text-muted-foreground">/wk</span>
            </>
          }
          subtext={`${currentStaff.length} contracted`}
          icon={<Wallet className="h-5 w-5" />}
          delay={0.16}
        />
      </div>

      {(sessionError || msg) && (
        <div
          className="rounded-2xl border px-4 py-3 text-sm backdrop-blur-xl"
          style={{
            backgroundColor: 'color-mix(in srgb, var(--club-primary) 12%, transparent)',
            borderColor: 'color-mix(in srgb, var(--club-primary) 35%, transparent)',
          }}
        >
          {sessionError || msg}
        </div>
      )}

      <GlassTabBar
        layoutId="staff-tab-pill"
        active={activeTab}
        onChange={setActiveTab}
        tabs={[
          { id: 'current', label: 'Club Staff', badge: currentStaff.length },
          { id: 'market', label: 'Available Staff', badge: availableStaff.length },
        ]}
      />

      {activeTab === 'current' ? (
        currentStaff.length === 0 ? (
          <GlassEmptyState
            icon={<Briefcase className="h-6 w-6" />}
            title="No staff currently contracted"
            description="Switch to Available Staff to recruit coaches, scouts, and medical personnel."
            action={
              <ClubButton onClick={() => setActiveTab('market')}>Browse Available Staff</ClubButton>
            }
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {currentStaff.map((s) => (
              <GlassPanel key={s.id} contentClassName="p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-display text-base font-semibold">{s.full_name}</h3>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {s.nationality} · Age {s.age}
                    </p>
                  </div>
                  <Badge
                    className="border"
                    style={{
                      backgroundColor: 'color-mix(in srgb, var(--club-primary) 18%, transparent)',
                      borderColor: 'color-mix(in srgb, var(--club-primary) 40%, transparent)',
                      color: 'var(--club-primary)',
                    }}
                  >
                    {s.role}
                  </Badge>
                </div>
                <div className="mt-4 pt-3 border-t border-white/10 flex items-center justify-between gap-3 text-xs">
                  <div>
                    <div>
                      Reputation: <span className="font-semibold font-num">{s.reputation}</span>
                    </div>
                    <div className="text-muted-foreground font-num mt-0.5">
                      {formatCurrency(s.wage)}/wk · Until {s.contract_until}
                    </div>
                  </div>
                  <ClubButton
                    variant="glass"
                    size="sm"
                    onClick={() => handleRelease(s)}
                    className="text-rose-400 hover:bg-rose-500/15 border-rose-500/30"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Release
                  </ClubButton>
                </div>
              </GlassPanel>
            ))}
          </div>
        )
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {availableStaff.map((s) => (
            <GlassPanel key={s.id} contentClassName="p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-display text-base font-semibold">{s.full_name}</h3>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {s.nationality} · Age {s.age}
                  </p>
                </div>
                <Badge variant="outline" className="border-white/15">
                  {s.role}
                </Badge>
              </div>
                <div className="mt-4 pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div>
                    <div>
                      Rep: <span className="font-semibold font-num">{s.reputation}</span> · Coach <span className="font-num">{s.attributes?.coaching ?? '-'}</span> · Scout <span className="font-num">{s.attributes?.scouting ?? '-'}</span> · Med <span className="font-num">{s.attributes?.medical ?? '-'}</span>
                    </div>
                    <div className="text-muted-foreground font-num mt-0.5">
                      Demand: {formatCurrency(s.wage)}/wk · Roles: {(s.capable_roles || [s.role]).join(', ')}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      value={offeredRoles[s.id] || s.role}
                      onChange={(e) => setOfferedRoles((prev) => ({ ...prev, [s.id]: e.target.value }))}
                      className="h-8 rounded-lg border border-white/15 bg-card/80 px-2 text-xs"
                    >
                      {(s.capable_roles || [s.role]).map((r: string) => (
                        <option key={r} value={r}>{r}</option>
                      ))}
                    </select>
                    <ClubButton size="sm" onClick={() => handleHire(s)}>
                      <UserPlus className="h-3.5 w-3.5" /> Offer Role
                    </ClubButton>
                  </div>
                </div>
            </GlassPanel>
          ))}
        </div>
      )}
    </div>
  );
}
