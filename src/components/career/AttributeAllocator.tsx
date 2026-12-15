'use client';

import * as React from 'react';
import { motion } from 'framer-motion';
import {
  Lock,
  Unlock,
  Minus,
  Plus,
  Sparkles,
  Brain,
  Zap,
  Target,
  Users,
  Heart,
  Shield,
  ArrowLeftRight,
  RotateCcw,
  Award,
  Flame,
  Eye,
  Compass,
} from 'lucide-react';
import { useGameStore } from '@/store';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { cn } from '@/lib/utils';

export type Specialization =
  | 'attacking'
  | 'defending'
  | 'possession'
  | 'transition'
  | 'setpieces'
  | 'youth'
  | 'balanced';

export const SPECIALIZATION_PERKS: Record<Specialization, { name: string; description: string }[]> = {
  attacking: [
    { name: 'Final Third Overload', description: '+8% chance creation & shot quality in attacking phases' },
    { name: 'Striker Sharpness', description: 'Forwards develop finishing and movement faster' },
  ],
  defending: [
    { name: 'Compact Low Block', description: '+8% defensive organization & interception efficiency' },
    { name: 'Clean Sheet Mentality', description: 'Defenders maintain higher composure under late pressure' },
  ],
  possession: [
    { name: 'Tiki-Taka Circuits', description: '+8% short passing accuracy & press resistance' },
    { name: 'Tempo Control', description: 'Midfielders dictate match rhythm and retain possession' },
  ],
  transition: [
    { name: 'Counter-Press Trigger', description: '+10% ball recovery speed within 5 seconds of turnover' },
    { name: 'Vertical Break', description: 'Faster attacking transitions after winning possession' },
  ],
  setpieces: [
    { name: 'Dead-Ball Routines', description: '+12% corner & free-kick xG conversion' },
    { name: 'Zonal Marking', description: 'Reduced goals conceded from opponent set pieces' },
  ],
  youth: [
    { name: 'Academy Pathway', description: '+15% youth player development XP & intake potential' },
    { name: 'Mentorship Culture', description: 'Youngsters adapt faster to first-team tactical roles' },
  ],
  balanced: [
    { name: 'Adaptive Blueprint', description: 'Balanced tactical flexibility across all match phases' },
    { name: 'Squad Harmony', description: 'Steady dressing-room morale and consistent preparation' },
  ],
};

interface AttributeAllocatorProps {
  totalPoints: number;
  coachingPoints: number;
  experiencePoints: number;
}

interface AttributeDef {
  id: string;
  name: string;
  category: 'coaching' | 'mental';
  icon: React.ComponentType<{ className?: string }>;
  color: string;
  description: string;
  affinity?: string;
}

const ATTRIBUTES: AttributeDef[] = [
  // Coaching (11)
  { id: 'attacking', name: 'Attacking', category: 'coaching', icon: Zap, color: '#f43f5e', description: 'Final-third patterns & finishing drills', affinity: 'continental' },
  { id: 'defending', name: 'Defending', category: 'coaching', icon: Shield, color: '#3b82f6', description: 'Defensive shape & pressing structure', affinity: 'both' },
  { id: 'tactical', name: 'Tactical', category: 'coaching', icon: Brain, color: '#a855f7', description: 'In-match adjustments & system mastery', affinity: 'continental' },
  { id: 'technical', name: 'Technical', category: 'coaching', icon: Sparkles, color: '#06b6d4', description: 'First touch, passing & ball mastery', affinity: 'continental' },
  { id: 'fitness', name: 'Fitness', category: 'coaching', icon: Heart, color: '#10b981', description: 'Conditioning & injury prevention', affinity: 'national' },
  { id: 'mental', name: 'Mentality', category: 'coaching', icon: Flame, color: '#ec4899', description: 'Composure & big-match resilience', affinity: 'both' },
  { id: 'setPieces', name: 'Set Pieces', category: 'coaching', icon: Target, color: '#f59e0b', description: 'Corners, free kicks & dead-ball routines', affinity: 'continental' },
  { id: 'workingWithYoungsters', name: 'Youth Coaching', category: 'coaching', icon: Users, color: '#22c55e', description: 'Developing U21 & academy talent', affinity: 'national' },
  { id: 'gkShotStopping', name: 'GK Shot Stopping', category: 'coaching', icon: Shield, color: '#fb923c', description: 'Goalkeeper reflexes & positioning' },
  { id: 'gkHandling', name: 'GK Handling', category: 'coaching', icon: Award, color: '#fbbf24', description: 'Cross claiming & ball security' },
  { id: 'gkDistribution', name: 'GK Distribution', category: 'coaching', icon: Compass, color: '#38bdf8', description: 'Playing out from the back' },
  // Mental & Leadership (7)
  { id: 'determination', name: 'Determination', category: 'mental', icon: Flame, color: '#f97316', description: 'Drive to overcome setbacks' },
  { id: 'peopleManagement', name: 'Man Management', category: 'mental', icon: Users, color: '#10b981', description: 'Player morale & dressing-room harmony' },
  { id: 'motivating', name: 'Motivating', category: 'mental', icon: Zap, color: '#eab308', description: 'Team talks & touchline inspiration' },
  { id: 'levelOfDiscipline', name: 'Discipline', category: 'mental', icon: Shield, color: '#6366f1', description: 'Standards & squad accountability' },
  { id: 'adaptability', name: 'Adaptability', category: 'mental', icon: Compass, color: '#14b8a6', description: 'Settling into new leagues & cultures' },
  { id: 'playerKnowledge', name: 'Player Knowledge', category: 'mental', icon: Eye, color: '#8b5cf6', description: 'Judging current ability accurately' },
  { id: 'youngsterKnowledge', name: 'Youth Knowledge', category: 'mental', icon: Sparkles, color: '#34d399', description: 'Spotting high-potential wonderkids' },
];

const LICENSE_META: Record<string, { tier: number; type: string; name: string }> = {
  none: { tier: 1, type: 'none', name: 'None' },
  'national-c': { tier: 2, type: 'national', name: 'National C' },
  'national-b': { tier: 3, type: 'national', name: 'National B' },
  'national-a': { tier: 4, type: 'national', name: 'National A' },
  'continental-c': { tier: 5, type: 'continental', name: 'Continental C' },
  'continental-b': { tier: 6, type: 'continental', name: 'Continental B' },
  'continental-a': { tier: 7, type: 'continental', name: 'Continental A' },
  pro: { tier: 8, type: 'continental', name: 'UEFA Pro' },
};

const EXP_META: Record<string, { tier: number; name: string }> = {
  none: { tier: 1, name: 'None' },
  sunday: { tier: 2, name: 'Sunday League' },
  'semi-pro': { tier: 3, name: 'Semi-Pro' },
  'pro-local': { tier: 4, name: 'Pro (Local)' },
  'pro-regional': { tier: 5, name: 'Pro (Regional)' },
  'pro-national': { tier: 6, name: 'Pro (National)' },
  'intl-continental': { tier: 7, name: 'Intl (Continental)' },
  'intl-global': { tier: 8, name: 'Intl (Global)' },
};

const SPEC_BONUS_ATTRS: Record<Specialization, Record<string, number>> = {
  attacking: { attacking: 2, technical: 1 },
  defending: { defending: 2, levelOfDiscipline: 1 },
  possession: { tactical: 2, technical: 1 },
  transition: { fitness: 2, tactical: 1 },
  setpieces: { setPieces: 2, defending: 1 },
  youth: { workingWithYoungsters: 2, youngsterKnowledge: 1 },
  balanced: { peopleManagement: 1, tactical: 1 },
};

const ARCHETYPE_PRESETS: Array<{ id: string; label: string; spec: Specialization; weights: Record<string, number> }> = [
  { id: 'tactician', label: 'Tactician', spec: 'possession', weights: { tactical: 17, technical: 15, attacking: 14, defending: 14, playerKnowledge: 14 } },
  { id: 'manManager', label: 'Man Manager', spec: 'balanced', weights: { peopleManagement: 18, motivating: 17, determination: 15, adaptability: 14, mental: 14 } },
  { id: 'developer', label: 'Youth Guru', spec: 'youth', weights: { workingWithYoungsters: 18, youngsterKnowledge: 17, technical: 15, fitness: 14, peopleManagement: 14 } },
  { id: 'attacking', label: 'Attacking', spec: 'attacking', weights: { attacking: 18, technical: 16, tactical: 14, motivating: 14, determination: 14 } },
  { id: 'defensive', label: 'Defensive', spec: 'defending', weights: { defending: 18, levelOfDiscipline: 16, fitness: 15, tactical: 14, setPieces: 13 } },
];

function stepCost(val: number, hasDiscount: boolean): number {
  let base = 1;
  if (val >= 18) base = 9;
  else if (val >= 16) base = 6;
  else if (val >= 13) base = 4;
  else if (val >= 9) base = 2;
  return hasDiscount && base >= 2 ? Math.max(1, Math.round(base * 0.7)) : base;
}

function attrTotalCost(val: number, hasDiscount: boolean): number {
  let c = 0;
  for (let i = 0; i < val; i += 1) c += stepCost(i, hasDiscount);
  return c;
}

export function getManagerAttributeSpend(
  attributes: Record<string, number>,
  licenseId?: string,
  _experienceId?: string,
  _styleId?: string
): number {
  const lic = LICENSE_META[licenseId || 'pro'] || LICENSE_META.pro;
  return ATTRIBUTES.reduce((sum, attr) => {
    const v = Number(attributes?.[attr.id] || 0);
    const disc = attr.category === 'coaching' && (attr.affinity === lic.type || attr.affinity === 'both');
    return sum + attrTotalCost(v, disc);
  }, 0);
}

export function AttributeAllocator({ totalPoints, coachingPoints, experiencePoints }: AttributeAllocatorProps) {
  const {
    managerAttributes,
    lockedAttributes,
    coachingFocus,
    managementStyle,
    actions,
    managerProfile,
  } = useGameStore();

  const lic = LICENSE_META[managerProfile.coachingLicense || 'pro'] || LICENSE_META.pro;
  const exp = EXP_META[managerProfile.playingExperience || 'pro-national'] || EXP_META['pro-national'];
  const maxCoachingVal = Math.min(20, lic.tier * 2 + 4);
  const maxMentalVal = Math.min(20, exp.tier * 2 + 4);

  const [spec, setSpec] = React.useState<Specialization>(
    ((managerProfile.tacticalSpecialization as Specialization) || 'balanced')
  );
  const [focus, setFocus] = React.useState<number>(coachingFocus || 55);
  const [localAttrs, setLocalAttrs] = React.useState<Record<string, number>>(() => {
    const init: Record<string, number> = {};
    ATTRIBUTES.forEach((a) => {
      const cap = a.category === 'coaching' ? maxCoachingVal : maxMentalVal;
      const existing = managerAttributes[a.id];
      init[a.id] = Math.min(cap, existing !== undefined ? existing : Math.min(cap, 8));
    });
    return init;
  });

  // Sync to Zustand store
  React.useEffect(() => {
    Object.entries(localAttrs).forEach(([k, v]) => actions.setManagerAttribute(k, v));
  }, [localAttrs, actions]);

  const hasDiscount = (a: AttributeDef) =>
    a.category === 'coaching' && (a.affinity === lic.type || a.affinity === 'both');

  const coachingAttrs = ATTRIBUTES.filter((a) => a.category === 'coaching');
  const mentalAttrs = ATTRIBUTES.filter((a) => a.category === 'mental');

  const coachingSpent = coachingAttrs.reduce((s, a) => s + attrTotalCost(localAttrs[a.id] || 0, hasDiscount(a)), 0);
  const mentalSpent = mentalAttrs.reduce((s, a) => s + attrTotalCost(localAttrs[a.id] || 0, false), 0);
  const totalSpent = coachingSpent + mentalSpent;
  const remaining = totalPoints - totalSpent;

  const coachingBudget = Math.round((totalPoints * focus) / 100);
  const mentalBudget = totalPoints - coachingBudget;

  const updateAttr = (attr: AttributeDef, nextVal: number) => {
    if (lockedAttributes.includes(attr.id)) return;
    const cap = attr.category === 'coaching' ? maxCoachingVal : maxMentalVal;
    const clamped = Math.max(1, Math.min(cap, nextVal));
    const cur = localAttrs[attr.id] || 0;
    if (clamped === cur) return;
    const disc = hasDiscount(attr);
    const deltaCost = attrTotalCost(clamped, disc) - attrTotalCost(cur, disc);
    const catBudget = attr.category === 'coaching' ? coachingBudget : mentalBudget;
    const catSpent = attr.category === 'coaching' ? coachingSpent : mentalSpent;
    if (deltaCost > remaining || catSpent + deltaCost > catBudget) return;
    setLocalAttrs((prev) => ({ ...prev, [attr.id]: clamped }));
  };

  const distributeCategory = (
    list: AttributeDef[],
    budget: number,
    cap: number,
    weights: Record<string, number>,
    baseAttrs: Record<string, number>
  ): Record<string, number> => {
    const result: Record<string, number> = {};
    list.forEach((a) => {
      result[a.id] = lockedAttributes.includes(a.id) ? (baseAttrs[a.id] || 1) : 1;
    });
    const unlocked = list.filter((a) => !lockedAttributes.includes(a.id));
    if (unlocked.length === 0) return result;

    let spent = list.reduce((s, a) => s + attrTotalCost(result[a.id], hasDiscount(a)), 0);
    // Weighted greedy distribution: pick the unlocked attr with highest (weight / currentValue) that fits budget
    let guard = 0;
    while (guard < 500) {
      guard += 1;
      let bestAttr: AttributeDef | null = null;
      let bestScore = -1;
      for (const a of unlocked) {
        const cur = result[a.id];
        if (cur >= cap) continue;
        const disc = hasDiscount(a);
        const stepCost = attrTotalCost(cur + 1, disc) - attrTotalCost(cur, disc);
        if (spent + stepCost > budget) continue;
        const w = weights[a.id] ?? 1;
        const score = w / cur;
        if (score > bestScore) {
          bestScore = score;
          bestAttr = a;
        }
      }
      if (!bestAttr) break;
      const disc = hasDiscount(bestAttr);
      const stepCost = attrTotalCost(result[bestAttr.id] + 1, disc) - attrTotalCost(result[bestAttr.id], disc);
      result[bestAttr.id] += 1;
      spent += stepCost;
    }
    return result;
  };

  const handleAutoBalance = () => {
    const equalWeights: Record<string, number> = {};
    ATTRIBUTES.forEach((a) => { equalWeights[a.id] = 1; });
    const cNext = distributeCategory(coachingAttrs, coachingBudget, maxCoachingVal, equalWeights, localAttrs);
    const mNext = distributeCategory(mentalAttrs, mentalBudget, maxMentalVal, equalWeights, localAttrs);
    setLocalAttrs({ ...cNext, ...mNext });
  };

  const handleReset = () => {
    const next: Record<string, number> = {};
    ATTRIBUTES.forEach((a) => {
      next[a.id] = lockedAttributes.includes(a.id) ? (localAttrs[a.id] || 1) : 4;
    });
    setLocalAttrs(next);
  };

  const applyPreset = (preset: (typeof ARCHETYPE_PRESETS)[number]) => {
    setSpec(preset.spec);
    actions.setManagementStyle(preset.id);
    actions.setManagerProfileField('tacticalSpecialization', preset.spec);
    const weights: Record<string, number> = {};
    ATTRIBUTES.forEach((a) => {
      // Scale preset emphasis: key stats get strong weight, others get baseline 1
      weights[a.id] = preset.weights[a.id] ? preset.weights[a.id] / 4 : 1;
    });
    const cNext = distributeCategory(coachingAttrs, coachingBudget, maxCoachingVal, weights, localAttrs);
    const mNext = distributeCategory(mentalAttrs, mentalBudget, maxMentalVal, weights, localAttrs);
    setLocalAttrs({ ...cNext, ...mNext });
  };

  const bonuses = SPEC_BONUS_ATTRS[spec] || {};

  const renderSection = (title: string, subtitle: string, list: AttributeDef[], spent: number, budget: number, cap: number, accent: string) => (
    <div className="rounded-3xl border border-white/10 bg-card/55 backdrop-blur-xl p-5 space-y-3.5 shadow-xl">
      <div className="flex items-center justify-between border-b border-white/10 pb-3">
        <div>
          <h3 className="font-display text-lg font-bold tracking-tight">{title}</h3>
          <p className="text-xs text-muted-foreground">{subtitle} · Cap {cap}/20</p>
        </div>
        <Badge variant="outline" className="font-num border-white/15 px-3 py-1" style={{ color: accent }}>
          {spent} / {budget} pts
        </Badge>
      </div>

      <div className="space-y-2">
        {list.map((attr) => {
          const val = localAttrs[attr.id] || 0;
          const bonus = bonuses[attr.id] || 0;
          const locked = lockedAttributes.includes(attr.id);
          const disc = hasDiscount(attr);
          const nextCost = stepCost(val, disc);
          const Icon = attr.icon;

          return (
            <div
              key={attr.id}
              className="group rounded-2xl border border-white/[0.08] bg-white/[0.025] hover:bg-white/[0.05] px-3.5 py-2.5 transition-colors"
            >
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <button
                    type="button"
                    onClick={() => actions.toggleAttributeLock(attr.id)}
                    className={cn(
                      'flex h-7 w-7 items-center justify-center rounded-lg border transition-colors shrink-0 cursor-pointer',
                      locked
                        ? 'border-amber-500/40 bg-amber-500/15 text-amber-400'
                        : 'border-white/10 bg-white/5 text-muted-foreground hover:text-foreground'
                    )}
                    title={locked ? 'Unlock attribute' : 'Lock attribute'}
                  >
                    {locked ? <Lock className="h-3.5 w-3.5" /> : <Unlock className="h-3.5 w-3.5" />}
                  </button>
                  <span style={{ color: attr.color }} className="shrink-0">
                    <Icon className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs sm:text-sm font-semibold truncate">{attr.name}</span>
                      {disc && (
                        <span className="rounded bg-emerald-500/15 px-1.5 py-0.2 text-[9px] font-bold text-emerald-400">
                          -30%
                        </span>
                      )}
                      {bonus > 0 && (
                        <span className="rounded bg-sky-500/15 px-1.5 py-0.2 text-[9px] font-bold text-sky-400">
                          +{bonus}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={locked || val <= 1}
                    onClick={() => updateAttr(attr, val - 1)}
                    className="flex h-6 w-6 items-center justify-center rounded-lg border border-white/10 bg-white/5 hover:bg-white/15 disabled:opacity-35 cursor-pointer"
                  >
                    <Minus className="h-3 w-3" />
                  </button>
                  <span className="w-8 text-center font-display font-bold text-sm font-num">
                    {Math.min(20, val + bonus)}
                  </span>
                  <button
                    type="button"
                    disabled={locked || val >= cap || nextCost > remaining}
                    onClick={() => updateAttr(attr, val + 1)}
                    className="flex h-6 w-6 items-center justify-center rounded-lg border border-white/10 bg-white/5 hover:bg-white/15 disabled:opacity-35 cursor-pointer"
                  >
                    <Plus className="h-3 w-3" />
                  </button>
                </div>
              </div>

              {/* Interactive 0-20 bar */}
              <div className="relative h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                <div
                  className="absolute inset-y-0 left-0 rounded-full transition-all duration-200"
                  style={{
                    width: `${(Math.min(20, val + bonus) / 20) * 100}%`,
                    backgroundColor: attr.color,
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="h-full min-h-0 overflow-y-auto custom-scrollbar px-4 sm:px-6 py-4 space-y-5 max-w-6xl mx-auto w-full">
      {/* Sticky Command HUD */}
      <motion.div
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        className="sticky top-0 z-20 rounded-3xl border border-white/15 bg-card/85 backdrop-blur-2xl p-4 sm:p-5 shadow-2xl space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <div className="rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-2">
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">Available Points</p>
              <p className={cn('font-display text-2xl font-bold font-num', remaining < 0 ? 'text-rose-400' : 'text-emerald-400')}>
                {remaining} <span className="text-xs font-normal text-muted-foreground">/ {totalPoints}</span>
              </p>
            </div>
            <div className="text-xs space-y-0.5">
              <p><span className="text-muted-foreground">License:</span> <span className="font-semibold">{lic.name}</span></p>
              <p><span className="text-muted-foreground">Experience:</span> <span className="font-semibold">{exp.name}</span></p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant="outline" onClick={handleAutoBalance}>
              <ArrowLeftRight className="h-3.5 w-3.5" /> Auto-Balance
            </Button>
            <Button size="sm" variant="ghost" onClick={handleReset}>
              <RotateCcw className="h-3.5 w-3.5" /> Reset
            </Button>
          </div>
        </div>

        {/* Coaching / Mental Split + Archetypes */}
        <div className="grid gap-4 md:grid-cols-12 items-center pt-3 border-t border-white/10">
          <div className="md:col-span-5 space-y-1">
            <div className="flex justify-between text-xs font-medium">
              <span className="text-emerald-400">Coaching {focus}%</span>
              <span className="text-sky-400">Mental {100 - focus}%</span>
            </div>
            <input
              type="range"
              min={25}
              max={75}
              value={focus}
              onChange={(e) => {
                const v = Number(e.target.value);
                setFocus(v);
                actions.setCoachingFocus(v);
              }}
              className="w-full accent-emerald-500 cursor-pointer"
            />
          </div>

          <div className="md:col-span-7 flex flex-wrap items-center gap-1.5 md:justify-end">
            <span className="text-[10px] uppercase tracking-wider text-muted-foreground mr-1">Archetype:</span>
            {ARCHETYPE_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => applyPreset(p)}
                className={cn(
                  'rounded-full px-3 py-1 text-xs font-medium border transition-all cursor-pointer',
                  managementStyle === p.id
                    ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-300'
                    : 'border-white/10 bg-white/[0.03] text-muted-foreground hover:text-foreground hover:bg-white/[0.08]'
                )}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>
      </motion.div>

      {/* Two-Column Attribute Studio */}
      <div className="grid gap-5 lg:grid-cols-2">
        {renderSection('Coaching Attributes', 'Training & tactical execution', coachingAttrs, coachingSpent, coachingBudget, maxCoachingVal, '#10b981')}
        {renderSection('Mental & Leadership', 'Dressing room & scouting', mentalAttrs, mentalSpent, mentalBudget, maxMentalVal, '#38bdf8')}
      </div>
    </div>
  );
}
