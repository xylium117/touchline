'use client';

import * as React from 'react';
import { motion } from 'framer-motion';
import { ChevronLeft, Check, Globe, User, Shield, Sparkles } from 'lucide-react';
import { cn } from '@/lib/utils';

const WIZARD_STEPS = [
  { id: 'leagues', label: 'Leagues', icon: Globe },
  { id: 'manager', label: 'Manager', icon: User },
  { id: 'club', label: 'Club', icon: Shield },
  { id: 'confirm', label: 'Confirm', icon: Sparkles },
] as const;

export type WizardStepId = (typeof WIZARD_STEPS)[number]['id'];

interface CareerWizardHeaderProps {
  step: WizardStepId;
  title: string;
  subtitle: string;
  onBack?: () => void;
  backLabel?: string;
  rightSlot?: React.ReactNode;
  accentColor?: string;
}

export function CareerWizardHeader({
  step,
  title,
  subtitle,
  onBack,
  backLabel = 'Back',
  rightSlot,
  accentColor,
}: CareerWizardHeaderProps) {
  const activeIndex = WIZARD_STEPS.findIndex((s) => s.id === step);
  const accent = accentColor || 'var(--club-primary)';

  return (
    <motion.div
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.32 }}
      className="relative overflow-hidden rounded-3xl border border-white/15 bg-card/65 backdrop-blur-2xl p-5 sm:p-6 shadow-2xl mb-6"
      style={{
        backgroundImage: `radial-gradient(ellipse 70% 100% at 90% 0%, color-mix(in srgb, ${accent} 22%, transparent), transparent 65%)`,
      }}
    >
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-[2px] opacity-85"
        style={{
          background: `linear-gradient(90deg, transparent, ${accent}, var(--club-secondary), transparent)`,
        }}
      />

      {/* Stepper Pill Row */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
        {onBack ? (
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 hover:bg-white/10 px-3 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            {backLabel}
          </button>
        ) : (
          <div />
        )}

        <div className="flex items-center gap-1.5 sm:gap-2">
          {WIZARD_STEPS.map((s, idx) => {
            const Icon = s.icon;
            const done = idx < activeIndex;
            const current = idx === activeIndex;
            return (
              <div
                key={s.id}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold border transition-all',
                  current
                    ? 'text-white border-white/25 shadow-md'
                    : done
                      ? 'border-emerald-500/30 bg-emerald-500/15 text-emerald-400'
                      : 'border-white/10 bg-white/[0.03] text-muted-foreground'
                )}
                style={
                  current
                    ? {
                        background: `linear-gradient(135deg, ${accent}, color-mix(in srgb, var(--club-secondary) 60%, ${accent}))`,
                      }
                    : undefined
                }
              >
                {done ? <Check className="h-3 w-3" /> : <Icon className="h-3 w-3" />}
                <span className="hidden sm:inline">{s.label}</span>
              </div>
            );
          })}
        </div>

        {rightSlot ? <div>{rightSlot}</div> : <div className="hidden sm:block w-16" />}
      </div>

      {/* Title */}
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">{title}</h1>
        <p className="text-xs sm:text-sm text-muted-foreground mt-1">{subtitle}</p>
      </div>
    </motion.div>
  );
}
