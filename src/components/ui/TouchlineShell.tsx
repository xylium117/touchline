'use client';

import * as React from 'react';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';

interface ClubPageHeroProps {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  leading?: React.ReactNode;
  actions?: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
}

export function ClubPageHero({
  eyebrow,
  title,
  subtitle,
  leading,
  actions,
  footer,
  className,
}: ClubPageHeroProps) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
      className={cn(
        'relative overflow-hidden rounded-3xl border border-white/10 bg-card/60 backdrop-blur-2xl p-6 sm:p-7 shadow-2xl',
        className
      )}
      style={{
        backgroundImage:
          'radial-gradient(ellipse 80% 100% at 92% -10%, color-mix(in srgb, var(--club-primary) 26%, transparent), transparent 65%), radial-gradient(ellipse 65% 85% at 5% 110%, color-mix(in srgb, var(--club-secondary) 20%, transparent), transparent 65%)',
        boxShadow: '0 20px 50px -24px color-mix(in srgb, var(--club-primary) 35%, transparent)',
      }}
    >
      {/* Top club-colored specular hairline */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-[2px] opacity-80"
        style={{
          background: 'linear-gradient(90deg, transparent, var(--club-primary), var(--club-secondary), transparent)',
        }}
      />

      {/* Subtle architectural pitch grid */}
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.04]"
        style={{
          backgroundImage:
            'linear-gradient(to right, currentColor 1px, transparent 1px), linear-gradient(to bottom, currentColor 1px, transparent 1px)',
          backgroundSize: '36px 36px',
        }}
      />

      <div className="relative flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
        <div className="flex items-center gap-4 min-w-0">
          {leading && <div className="shrink-0">{leading}</div>}
          <div className="min-w-0">
            {eyebrow && (
              <span
                className="inline-flex items-center gap-1.5 rounded-full px-3 py-0.5 text-[11px] font-semibold uppercase tracking-wider border mb-2"
                style={{
                  backgroundColor: 'color-mix(in srgb, var(--club-primary) 16%, transparent)',
                  borderColor: 'color-mix(in srgb, var(--club-primary) 38%, transparent)',
                  color: 'var(--club-primary)',
                }}
              >
                {eyebrow}
              </span>
            )}
            <h1 className="font-display text-2xl sm:text-4xl font-bold tracking-tight truncate">
              {title}
            </h1>
            {subtitle && (
              <p className="text-sm text-muted-foreground mt-1 truncate">{subtitle}</p>
            )}
          </div>
        </div>

        {actions && (
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">{actions}</div>
        )}
      </div>

      {footer && (
        <div className="relative mt-5 pt-4 border-t border-white/10">{footer}</div>
      )}
    </motion.section>
  );
}

interface GlassMetricTileProps {
  label: string;
  value: React.ReactNode;
  subtext?: React.ReactNode;
  icon?: React.ReactNode;
  delay?: number;
  className?: string;
}

export function GlassMetricTile({
  label,
  value,
  subtext,
  icon,
  delay = 0,
  className,
}: GlassMetricTileProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.32, delay, ease: [0.22, 1, 0.36, 1] }}
      whileHover={{ y: -2 }}
      className={cn(
        'relative overflow-hidden rounded-2xl border border-white/10 bg-card/55 backdrop-blur-xl p-4 sm:p-5 transition-colors hover:border-white/20',
        className
      )}
    >
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-[1.5px] opacity-60"
        style={{
          background: 'linear-gradient(90deg, var(--club-primary), transparent 80%)',
        }}
      />
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            {label}
          </p>
          <div className="mt-1.5 font-display text-2xl sm:text-3xl font-bold tracking-tight font-num">
            {value}
          </div>
          {subtext && (
            <p className="mt-1 text-xs text-muted-foreground truncate">{subtext}</p>
          )}
        </div>
        {icon && (
          <div
            className="flex h-10 w-10 items-center justify-center rounded-xl shrink-0 border border-white/10"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--club-primary) 16%, transparent)',
              color: 'var(--club-primary)',
            }}
          >
            {icon}
          </div>
        )}
      </div>
    </motion.div>
  );
}

interface GlassPanelProps {
  title?: string;
  subtitle?: string;
  icon?: React.ReactNode;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  contentClassName?: string;
}

export function GlassPanel({
  title,
  subtitle,
  icon,
  action,
  children,
  className,
  contentClassName,
}: GlassPanelProps) {
  return (
    <div
      className={cn(
        'relative overflow-hidden rounded-2xl border border-white/10 bg-card/55 backdrop-blur-xl shadow-lg',
        className
      )}
    >
      {(title || action) && (
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-white/10">
          <div className="flex items-center gap-2.5 min-w-0">
            {icon && <span style={{ color: 'var(--club-primary)' }}>{icon}</span>}
            <div className="min-w-0">
              {title && <h2 className="font-display text-base font-semibold tracking-tight truncate">{title}</h2>}
              {subtitle && <p className="text-xs text-muted-foreground truncate">{subtitle}</p>}
            </div>
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </div>
      )}
      <div className={cn('p-5', contentClassName)}>{children}</div>
    </div>
  );
}

interface GlassTabItem<T extends string> {
  id: T;
  label: string;
  icon?: React.ReactNode;
  badge?: React.ReactNode;
}

interface GlassTabBarProps<T extends string> {
  tabs: GlassTabItem<T>[];
  active: T;
  onChange: (id: T) => void;
  layoutId?: string;
  className?: string;
}

export function GlassTabBar<T extends string>({
  tabs,
  active,
  onChange,
  layoutId = 'touchline-tab-pill',
  className,
}: GlassTabBarProps<T>) {
  return (
    <div
      className={cn(
        'inline-flex flex-wrap items-center gap-1 rounded-2xl border border-white/10 bg-card/55 backdrop-blur-xl p-1.5 shadow-lg',
        className
      )}
    >
      {tabs.map((tab) => {
        const isActive = tab.id === active;
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onChange(tab.id)}
            className={cn(
              'relative flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-medium transition-colors',
              isActive ? 'text-white' : 'text-muted-foreground hover:text-foreground'
            )}
          >
            {isActive && (
              <motion.span
                layoutId={layoutId}
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                className="absolute inset-0 rounded-xl shadow-md"
                style={{
                  background: 'linear-gradient(135deg, var(--club-primary), color-mix(in srgb, var(--club-secondary) 75%, var(--club-primary)))',
                }}
              />
            )}
            <span className="relative z-10 flex items-center gap-2">
              {tab.icon}
              <span>{tab.label}</span>
              {tab.badge !== undefined && tab.badge !== null && (
                <span
                  className={cn(
                    'rounded-full px-1.5 py-0.5 text-[10px] font-bold font-num',
                    isActive ? 'bg-white/20 text-white' : 'bg-white/10 text-muted-foreground'
                  )}
                >
                  {tab.badge}
                </span>
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}

interface ClubButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'glass' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
}

export function ClubButton({
  variant = 'primary',
  size = 'md',
  className,
  style,
  children,
  ...props
}: ClubButtonProps) {
  const sizeClass =
    size === 'sm'
      ? 'h-8 px-3 text-xs rounded-xl gap-1.5'
      : size === 'lg'
        ? 'h-11 px-5 text-sm rounded-2xl gap-2'
        : 'h-9 px-4 text-xs sm:text-sm rounded-xl gap-2';

  const variantClass =
    variant === 'primary'
      ? 'text-white font-semibold shadow-lg hover:brightness-110 active:scale-[0.98] disabled:opacity-50'
      : variant === 'glass'
        ? 'border border-white/15 bg-white/5 hover:bg-white/10 text-foreground backdrop-blur-md font-medium active:scale-[0.98] disabled:opacity-50'
        : 'text-muted-foreground hover:text-foreground hover:bg-white/5 font-medium disabled:opacity-50';

  const variantStyle: React.CSSProperties =
    variant === 'primary'
      ? {
          background: 'linear-gradient(135deg, var(--club-primary), color-mix(in srgb, var(--club-secondary) 65%, var(--club-primary)))',
          boxShadow: '0 10px 28px -10px color-mix(in srgb, var(--club-primary) 70%, transparent)',
          ...style,
        }
      : { ...style };

  return (
    <button
      className={cn('inline-flex items-center justify-center transition-all cursor-pointer', sizeClass, variantClass, className)}
      style={variantStyle}
      {...props}
    >
      {children}
    </button>
  );
}

interface GlassEmptyStateProps {
  icon: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}

export function GlassEmptyState({
  icon,
  title,
  description,
  action,
  className,
}: GlassEmptyStateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center text-center rounded-2xl border border-dashed border-white/15 bg-card/40 backdrop-blur-xl py-12 px-6',
        className
      )}
    >
      <div
        className="flex h-12 w-12 items-center justify-center rounded-2xl border border-white/15 mb-3"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--club-primary) 16%, transparent)',
          color: 'var(--club-primary)',
        }}
      >
        {icon}
      </div>
      <h3 className="font-display text-base font-semibold">{title}</h3>
      {description && <p className="text-xs text-muted-foreground mt-1 max-w-md">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
