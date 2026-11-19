'use client';

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  SlidersHorizontal,
  Flame,
  Shield,
  Repeat,
  HelpCircle,
  Sparkles,
  Compass,
  ArrowRightLeft,
  Activity,
  Layers,
} from 'lucide-react';

import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/Badge';
import { ScrollArea } from '@/components/ui/ScrollArea';
import { Separator } from '@/components/ui/Separator';
import { Slider } from '@/components/ui/Slider';
import { Switch } from '@/components/ui/Switch';
import { Label } from '@/components/ui/Label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/Select';
import {
  TacticalPhase,
  Mentality,
  TeamInstructionState,
  MENTALITY_LABELS,
  TEAM_INSTRUCTIONS_IP_SLIDERS,
  TEAM_INSTRUCTIONS_IP_TOGGLES,
  TEAM_INSTRUCTIONS_OOP_SLIDERS,
  TEAM_INSTRUCTIONS_OOP_TOGGLES,
  TEAM_INSTRUCTIONS_OOP_DROPDOWNS,
  TEAM_INSTRUCTIONS_TRANSITION_SLIDERS,
  TEAM_INSTRUCTIONS_TRANSITION_TOGGLES,
  TEAM_INSTRUCTIONS_TRANSITION_DROPDOWNS,
  SliderInstruction,
  ToggleInstruction,
  DropdownInstruction,
} from '@/lib/tactics';

export interface TeamInstructionsPanelProps {
  teamInstructions: TeamInstructionState;
  activePhase: 'ip' | 'oop' | 'transition';
  onUpdateSlider: (phase: 'ip' | 'oop' | 'transition', id: string, value: number) => void;
  onToggle: (phase: 'ip' | 'oop' | 'transition', id: string) => void;
  onDropdownChange: (phase: 'ip' | 'oop' | 'transition', id: string, value: string) => void;
  onMentalityChange: (mentality: Mentality) => void;
}

const MENTALITY_KEYS: Mentality[] = [
  'very_defensive',
  'defensive',
  'cautious',
  'balanced',
  'positive',
  'attacking',
  'very_attacking',
];

export default function TeamInstructionsPanel({
  teamInstructions,
  activePhase,
  onUpdateSlider,
  onToggle,
  onDropdownChange,
  onMentalityChange,
}: TeamInstructionsPanelProps) {
  const [currentPhase, setCurrentPhase] = useState<'ip' | 'oop' | 'transition'>(activePhase);

  // Keep internal tab in sync if parent changes activePhase
  useEffect(() => {
    setCurrentPhase(activePhase);
  }, [activePhase]);

  const currentMentalityMeta = MENTALITY_LABELS[teamInstructions.mentality] || MENTALITY_LABELS.balanced;

  return (
    <div className="flex h-full flex-col overflow-hidden rounded-xl border border-white/10 bg-slate-950/80 backdrop-blur-md shadow-2xl">
      {/* ── Top Header & Mentality Selector ── */}
      <div className="border-b border-white/10 bg-gradient-to-r from-slate-900/90 via-slate-900/60 to-slate-900/90 p-4">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-400">
              <SlidersHorizontal className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold tracking-wide text-white">Team Instructions</h2>
              <p className="text-xs text-slate-400">Define macro tactical behaviors and philosophies</p>
            </div>
          </div>

          <Badge
            variant="outline"
            className="border-white/10 bg-black/30 px-2.5 py-1 text-[11px] font-medium"
            style={{ color: currentMentalityMeta.color }}
          >
            <span
              className="mr-1.5 inline-block h-2 w-2 rounded-full"
              style={{ backgroundColor: currentMentalityMeta.color }}
            />
            {currentMentalityMeta.label}
          </Badge>
        </div>

        {/* Mentality Selector Row */}
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Tactical Mentality
            </span>
            <span className="text-[11px] text-slate-400 italic">
              {currentMentalityMeta.desc}
            </span>
          </div>
          <div className="grid grid-cols-7 gap-1.5 rounded-lg bg-slate-900/80 p-1 border border-white/5">
            {MENTALITY_KEYS.map((key) => {
              const meta = MENTALITY_LABELS[key];
              const isSelected = teamInstructions.mentality === key;
              return (
                <button
                  key={key}
                  type="button"
                  title={`${meta.label}: ${meta.desc}`}
                  onClick={() => onMentalityChange(key)}
                  className={cn(
                    'group relative flex flex-col items-center justify-center rounded-md py-1.5 px-1 text-center transition-all duration-200',
                    isSelected
                      ? 'bg-slate-800 text-white shadow-md'
                      : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-200'
                  )}
                  style={
                    isSelected
                      ? {
                          borderColor: meta.color,
                          boxShadow: `0 0 10px -2px ${meta.color}40`,
                          borderWidth: '1px',
                        }
                      : {}
                  }
                >
                  <span
                    className={cn(
                      'text-[10px] font-medium leading-tight truncate w-full',
                      isSelected ? 'font-bold' : ''
                    )}
                    style={isSelected ? { color: meta.color } : {}}
                  >
                    {meta.label}
                  </span>
                  <span
                    className="mt-1 h-1 w-3 rounded-full transition-all"
                    style={{
                      backgroundColor: meta.color,
                      opacity: isSelected ? 1 : 0.25,
                    }}
                  />
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* ── Phase Tabs ── */}
      <div className="border-b border-white/10 bg-slate-950/60 px-4 pt-3 pb-2">
        <div className="flex gap-2 rounded-lg bg-slate-900/90 p-1 border border-white/5">
          <button
            type="button"
            onClick={() => setCurrentPhase('ip')}
            className={cn(
              'flex flex-1 items-center justify-center gap-2 rounded-md py-2 px-3 text-xs font-medium transition-all duration-200',
              currentPhase === 'ip'
                ? 'bg-emerald-600/20 text-emerald-300 border border-emerald-500/40 shadow-sm'
                : 'text-slate-400 hover:bg-slate-800/40 hover:text-slate-200'
            )}
          >
            <Flame className="h-3.5 w-3.5 text-emerald-400" />
            <span>In Possession</span>
          </button>

          <button
            type="button"
            onClick={() => setCurrentPhase('oop')}
            className={cn(
              'flex flex-1 items-center justify-center gap-2 rounded-md py-2 px-3 text-xs font-medium transition-all duration-200',
              currentPhase === 'oop'
                ? 'bg-blue-600/20 text-blue-300 border border-blue-500/40 shadow-sm'
                : 'text-slate-400 hover:bg-slate-800/40 hover:text-slate-200'
            )}
          >
            <Shield className="h-3.5 w-3.5 text-blue-400" />
            <span>Out of Possession</span>
          </button>

          <button
            type="button"
            onClick={() => setCurrentPhase('transition')}
            className={cn(
              'flex flex-1 items-center justify-center gap-2 rounded-md py-2 px-3 text-xs font-medium transition-all duration-200',
              currentPhase === 'transition'
                ? 'bg-purple-600/20 text-purple-300 border border-purple-500/40 shadow-sm'
                : 'text-slate-400 hover:bg-slate-800/40 hover:text-slate-200'
            )}
          >
            <Repeat className="h-3.5 w-3.5 text-purple-400" />
            <span>Transitions</span>
          </button>
        </div>
      </div>

      {/* ── Scrollable Body for Phase Instructions ── */}
      <ScrollArea className="flex-1 p-4">
        <AnimatePresence mode="wait">
          {currentPhase === 'ip' && (
            <motion.div
              key="phase-ip"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.15 }}
              className="space-y-6 pb-6"
            >
              {/* Sliders Section */}
              <section className="space-y-3">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-400">
                  <Flame className="h-3.5 w-3.5" />
                  <span>Possession & Attack Sliders</span>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {TEAM_INSTRUCTIONS_IP_SLIDERS.map((slider) => (
                    <SliderControl
                      key={slider.id}
                      slider={slider}
                      value={teamInstructions.ipSliders[slider.id] ?? slider.default}
                      onChange={(val) => onUpdateSlider('ip', slider.id, val)}
                      accentColor="emerald"
                    />
                  ))}
                </div>
              </section>

              <Separator className="bg-white/10" />

              {/* Toggles Section */}
              <section className="space-y-3">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-400">
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Attacking Directives</span>
                </div>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                  {TEAM_INSTRUCTIONS_IP_TOGGLES.map((toggle) => (
                    <ToggleCard
                      key={toggle.id}
                      toggle={toggle}
                      checked={!!teamInstructions.ipToggles[toggle.id]}
                      onToggle={() => onToggle('ip', toggle.id)}
                      accentColor="emerald"
                    />
                  ))}
                </div>
              </section>
            </motion.div>
          )}

          {currentPhase === 'oop' && (
            <motion.div
              key="phase-oop"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.15 }}
              className="space-y-6 pb-6"
            >
              {/* Sliders Section */}
              <section className="space-y-3">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-blue-400">
                  <Shield className="h-3.5 w-3.5" />
                  <span>Defensive Shape & Line Sliders</span>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {TEAM_INSTRUCTIONS_OOP_SLIDERS.map((slider) => (
                    <SliderControl
                      key={slider.id}
                      slider={slider}
                      value={teamInstructions.oopSliders[slider.id] ?? slider.default}
                      onChange={(val) => onUpdateSlider('oop', slider.id, val)}
                      accentColor="blue"
                    />
                  ))}
                </div>
              </section>

              <Separator className="bg-white/10" />

              {/* Dropdowns Section */}
              <section className="space-y-3">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-blue-400">
                  <Compass className="h-3.5 w-3.5" />
                  <span>Defensive Approach & Marking</span>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {TEAM_INSTRUCTIONS_OOP_DROPDOWNS.map((dropdown) => (
                    <DropdownControl
                      key={dropdown.id}
                      dropdown={dropdown}
                      value={teamInstructions.oopDropdowns[dropdown.id] ?? dropdown.default}
                      onChange={(val) => onDropdownChange('oop', dropdown.id, val)}
                    />
                  ))}
                </div>
              </section>

              <Separator className="bg-white/10" />

              {/* Toggles Section */}
              <section className="space-y-3">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-blue-400">
                  <Activity className="h-3.5 w-3.5" />
                  <span>Defensive Triggers & Rules</span>
                </div>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                  {TEAM_INSTRUCTIONS_OOP_TOGGLES.map((toggle) => (
                    <ToggleCard
                      key={toggle.id}
                      toggle={toggle}
                      checked={!!teamInstructions.oopToggles[toggle.id]}
                      onToggle={() => onToggle('oop', toggle.id)}
                      accentColor="blue"
                    />
                  ))}
                </div>
              </section>
            </motion.div>
          )}

          {currentPhase === 'transition' && (
            <motion.div
              key="phase-transition"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.15 }}
              className="space-y-6 pb-6"
            >
              {/* Sliders Section */}
              <section className="space-y-3">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-purple-400">
                  <ArrowRightLeft className="h-3.5 w-3.5" />
                  <span>Transition Speed & Recovery</span>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {TEAM_INSTRUCTIONS_TRANSITION_SLIDERS.map((slider) => (
                    <SliderControl
                      key={slider.id}
                      slider={slider}
                      value={teamInstructions.transitionSliders[slider.id] ?? slider.default}
                      onChange={(val) => onUpdateSlider('transition', slider.id, val)}
                      accentColor="purple"
                    />
                  ))}
                </div>
              </section>

              <Separator className="bg-white/10" />

              {/* Dropdowns Section */}
              <section className="space-y-3">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-purple-400">
                  <Layers className="h-3.5 w-3.5" />
                  <span>Goalkeeper Distribution</span>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {TEAM_INSTRUCTIONS_TRANSITION_DROPDOWNS.map((dropdown) => (
                    <DropdownControl
                      key={dropdown.id}
                      dropdown={dropdown}
                      value={teamInstructions.transitionDropdowns[dropdown.id] ?? dropdown.default}
                      onChange={(val) => onDropdownChange('transition', dropdown.id, val)}
                    />
                  ))}
                </div>
              </section>

              <Separator className="bg-white/10" />

              {/* Toggles Section */}
              <section className="space-y-3">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-purple-400">
                  <Repeat className="h-3.5 w-3.5" />
                  <span>Transition Philosophies</span>
                </div>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-2">
                  {TEAM_INSTRUCTIONS_TRANSITION_TOGGLES.map((toggle) => (
                    <ToggleCard
                      key={toggle.id}
                      toggle={toggle}
                      checked={!!teamInstructions.transitionToggles[toggle.id]}
                      onToggle={() => onToggle('transition', toggle.id)}
                      accentColor="purple"
                    />
                  ))}
                </div>
              </section>
            </motion.div>
          )}
        </AnimatePresence>
      </ScrollArea>
    </div>
  );
}

// ─── Subcomponent: Slider Control ─────────────────────────────

interface SliderControlProps {
  slider: SliderInstruction;
  value: number;
  onChange: (value: number) => void;
  accentColor?: 'emerald' | 'blue' | 'purple';
}

function SliderControl({ slider, value, onChange, accentColor = 'emerald' }: SliderControlProps) {
  const getBadgeColor = () => {
    if (accentColor === 'emerald') return 'text-emerald-400 border-emerald-500/30 bg-emerald-500/10';
    if (accentColor === 'blue') return 'text-blue-400 border-blue-500/30 bg-blue-500/10';
    return 'text-purple-400 border-purple-500/30 bg-purple-500/10';
  };

  return (
    <div className="rounded-lg border border-white/5 bg-slate-900/60 p-3 shadow-sm transition-colors hover:border-white/10">
      <div className="mb-2 flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <Label className="text-xs font-medium text-slate-200">{slider.label}</Label>
          <button
            type="button"
            title={slider.tooltip}
            className="text-slate-400 hover:text-slate-300 focus:outline-none"
          >
            <HelpCircle className="h-3 w-3" />
          </button>
        </div>
        <Badge variant="outline" className={cn('h-5 px-1.5 text-[11px] font-bold font-mono', getBadgeColor())}>
          {value}
        </Badge>
      </div>

      <div className="px-1 py-1">
        <Slider
          min={slider.min}
          max={slider.max}
          step={1}
          value={[value]}
          onValueChange={([val]) => onChange(val)}
          className="my-1.5 cursor-pointer"
        />
      </div>

      <div className="flex items-center justify-between text-[10px] text-slate-400">
        <span>{slider.leftLabel}</span>
        <span className="text-slate-400/60 font-mono text-[9px]">{slider.min} - {slider.max}</span>
        <span>{slider.rightLabel}</span>
      </div>
    </div>
  );
}

// ─── Subcomponent: Toggle Card ────────────────────────────────

interface ToggleCardProps {
  toggle: ToggleInstruction;
  checked: boolean;
  onToggle: () => void;
  accentColor?: 'emerald' | 'blue' | 'purple';
}

function ToggleCard({ toggle, checked, onToggle, accentColor = 'emerald' }: ToggleCardProps) {
  const getActiveClass = () => {
    if (!checked) return 'border-white/5 bg-slate-900/40 text-slate-400 hover:border-white/10 hover:bg-slate-900/70';
    if (accentColor === 'emerald') return 'border-emerald-500/40 bg-emerald-950/20 text-emerald-200 shadow-sm';
    if (accentColor === 'blue') return 'border-blue-500/40 bg-blue-950/20 text-blue-200 shadow-sm';
    return 'border-purple-500/40 bg-purple-950/20 text-purple-200 shadow-sm';
  };

  return (
    <div
      onClick={onToggle}
      className={cn(
        'group flex cursor-pointer items-start justify-between gap-3 rounded-lg border p-3 transition-all duration-200',
        getActiveClass()
      )}
    >
      <div className="flex-1 pr-1">
        <div className="flex items-center gap-1.5">
          <span className="text-xs font-medium leading-snug text-slate-200 group-hover:text-white">
            {toggle.label}
          </span>
          <span title={toggle.tooltip} className="text-slate-400 hover:text-slate-300">
            <HelpCircle className="h-3 w-3 inline" />
          </span>
        </div>
        <p className="mt-1 line-clamp-2 text-[10px] leading-relaxed text-slate-400">
          {toggle.tooltip}
        </p>
      </div>

      <div className="pt-0.5" onClick={(e) => e.stopPropagation()}>
        <Switch
          checked={checked}
          onCheckedChange={onToggle}
          className="scale-90 data-[state=checked]:bg-emerald-500"
        />
      </div>
    </div>
  );
}

// ─── Subcomponent: Dropdown Control ───────────────────────────

interface DropdownControlProps {
  dropdown: DropdownInstruction;
  value: string;
  onChange: (value: string) => void;
}

function DropdownControl({ dropdown, value, onChange }: DropdownControlProps) {
  return (
    <div className="rounded-lg border border-white/5 bg-slate-900/60 p-3 shadow-sm hover:border-white/10 transition-colors">
      <div className="mb-2 flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <Label className="text-xs font-medium text-slate-200">{dropdown.label}</Label>
          <span title={dropdown.tooltip} className="text-slate-400 hover:text-slate-300 cursor-help">
            <HelpCircle className="h-3 w-3" />
          </span>
        </div>
      </div>

      <Select value={value} onValueChange={onChange}>
        <SelectTrigger className="h-9 w-full border-white/10 bg-slate-950 text-xs text-slate-200 focus:ring-emerald-500/50">
          <SelectValue placeholder="Select an option..." />
        </SelectTrigger>
        <SelectContent className="border-white/10 bg-slate-900 text-xs text-slate-200">
          {dropdown.options.map((option) => (
            <SelectItem key={option.value} value={option.value} className="focus:bg-slate-800 focus:text-white">
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
