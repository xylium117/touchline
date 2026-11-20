'use client';

import * as React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, ChevronRight, HelpCircle, Flame, Shield, Repeat, Compass, Sparkles, Activity, ArrowRightLeft, Layers, SlidersHorizontal } from 'lucide-react';

import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/Button';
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

export interface TeamInstructionsModalProps {
  isOpen: boolean;
  onClose: () => void;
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

export default function TeamInstructionsModal({
  isOpen,
  onClose,
  teamInstructions,
  activePhase,
  onUpdateSlider,
  onToggle,
  onDropdownChange,
  onMentalityChange,
}: TeamInstructionsModalProps) {
  const [currentPhase, setCurrentPhase] = React.useState<'ip' | 'oop' | 'transition'>(activePhase);

  // Keep internal tab in sync if parent changes activePhase
  React.useEffect(() => {
    setCurrentPhase(activePhase);
  }, [activePhase]);

  const currentMentalityMeta = MENTALITY_LABELS[teamInstructions.mentality] || MENTALITY_LABELS.balanced;

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
        onClick={onClose}
        aria-hidden="true"
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          transition={{ type: 'spring', damping: 25, stiffness: 300 }}
          className="w-full max-w-3xl max-h-[90vh] glass-card border border-white/15 bg-black/40 backdrop-blur-xl shadow-2xl rounded-2xl overflow-hidden flex flex-col"
          onClick={e => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-white/10 bg-gradient-to-r from-white/[0.02] via-white/[0.01] to-white/[0.02] shrink-0">
            <div className="flex items-center gap-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/20 border border-emerald-500/30 text-emerald-400">
                <SlidersHorizontal className="h-5 w-5" />
              </div>
              <div>
                <p className="font-display text-xl font-bold text-white">Team Instructions</p>
                <p className="text-[11px] text-white/50">
                  {currentPhase === 'ip' && 'In Possession — Possession & Attack'}
                  {currentPhase === 'oop' && 'Out of Possession — Defense & Pressing'}
                  {currentPhase === 'transition' && 'Transitions — Counter & Recovery'}
                </p>
              </div>
            </div>

            {/* Phase Tabs */}
            <div className="flex items-center gap-1 p-1 rounded-lg bg-white/5 border border-white/10">
              {([
                { id: 'ip' as const, label: 'IP', icon: Flame, color: '#4ade80' },
                { id: 'oop' as const, label: 'OOP', icon: Shield, color: '#60a5fa' },
                { id: 'transition' as const, label: 'TRAN', icon: Repeat, color: '#fbbf24' },
              ] as const).map(tab => (
                <button
                  key={tab.id}
                  onClick={() => setCurrentPhase(tab.id)}
                  className={cn(
                    'flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-all',
                    currentPhase === tab.id
                      ? 'bg-gradient-to-r from-primary/30 to-primary/10 text-primary-foreground shadow-sm shadow-primary/10'
                      : 'text-white/50 hover:text-white hover:bg-white/5'
                  )}
                  style={currentPhase === tab.id ? { boxShadow: `0 0 12px -2px ${tab.color}40` } : undefined}
                >
                  <tab.icon className="h-3.5 w-3.5 shrink-0" style={{ color: tab.color }} />
                  <span>{tab.label}</span>
                </button>
              ))}
            </div>

            {/* Mentality Selector */}
            <div className="flex items-center gap-2">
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

              <button
                onClick={onClose}
                className="p-2 rounded-lg text-white/40 hover:text-white hover:bg-white/10 transition-colors"
                aria-label="Close modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>

          {/* Mentality Selector Row */}
          <div className="px-6 py-3 border-b border-white/10 bg-black/20 shrink-0">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-white/70">
                Tactical Mentality
              </span>
              <span className="text-[11px] text-white/40 italic">
                {currentMentalityMeta.desc}
              </span>
            </div>
            <div className="grid grid-cols-7 gap-1.5 rounded-lg bg-black/40 p-1 border border-white/5">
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
                        ? 'bg-white/10 text-white shadow-md'
                        : 'text-white/40 hover:bg-white/5 hover:text-white/70'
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

          {/* Scrollable Body for Phase Instructions */}
          <div className="flex-1 h-full min-h-0 overflow-y-auto custom-scrollbar px-6 pt-4 pb-2">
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
          </div>

          {/* Footer */}
          <div className="flex items-center justify-end gap-3 px-6 py-3 border-t border-white/10 bg-white/[0.02] shrink-0 rounded-b-2xl -mx-6 -mb-6">
            <Button variant="ghost" size="sm" onClick={onClose} className="text-white/60 hover:text-white">
              Done
            </Button>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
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
    <div className="rounded-lg border border-white/5 bg-black/40 p-3 shadow-sm transition-colors hover:border-white/10">
      <div className="mb-2 flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <Label className="text-xs font-medium text-white">{slider.label}</Label>
          <button
            type="button"
            title={slider.tooltip}
            className="text-white/40 hover:text-white/70 focus:outline-none flex items-center justify-center rounded-full hover:bg-white/10 transition-colors"
            aria-label={slider.tooltip}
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

      <div className="flex items-center justify-between text-[10px] text-white/50">
        <span>{slider.leftLabel}</span>
        <span className="text-white/30 font-mono text-[9px]">{slider.min} - {slider.max}</span>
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
    if (!checked) return 'border-white/5 bg-black/40 text-white/60 hover:border-white/10 hover:bg-white/5';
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
          <span className="text-xs font-medium leading-snug text-white/90 group-hover:text-white">
            {toggle.label}
          </span>
          <button
            type="button"
            title={toggle.tooltip}
            className="text-white/40 hover:text-white/70 flex items-center justify-center rounded-full hover:bg-white/10 transition-colors"
            aria-label={toggle.tooltip}
          >
            <HelpCircle className="h-3 w-3" />
          </button>
        </div>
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
    <div className="rounded-lg border border-white/5 bg-black/40 p-3 shadow-sm hover:border-white/10 transition-colors">
      <div className="mb-2 flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <Label className="text-xs font-medium text-white">{dropdown.label}</Label>
          <button
            type="button"
            title={dropdown.tooltip}
            className="text-white/40 hover:text-white/70 flex items-center justify-center rounded-full hover:bg-white/10 transition-colors"
            aria-label={dropdown.tooltip}
          >
            <HelpCircle className="h-3 w-3" />
          </button>
        </div>
      </div>

      <Select value={value} onValueChange={onChange}>
        <SelectTrigger className="h-9 w-full border-white/10 bg-black/40 text-xs text-white focus:ring-emerald-500/50">
          <SelectValue placeholder="Select an option..." />
        </SelectTrigger>
        <SelectContent className="border-white/10 bg-black/80 backdrop-blur-2xl text-xs text-white">
          {dropdown.options.map((option) => (
            <SelectItem key={option.value} value={option.value} className="focus:bg-white/10 focus:text-white">
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}