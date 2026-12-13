'use client';

import * as React from 'react';
import { motion } from 'framer-motion';
import { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

interface StatCardProps {
  title: string;
  value: string;
  icon: LucideIcon;
  iconColor?: string;
  bgColor?: string;
  trend?: {
    value: string;
    positive: boolean;
  };
  className?: string;
}

export function StatCard({
  title,
  value,
  icon: Icon,
  trend,
  className,
}: StatCardProps) {
  return (
    <motion.div
      whileHover={{ y: -2 }}
      className={cn(
        'relative overflow-hidden rounded-2xl border border-white/10 bg-card/55 backdrop-blur-xl p-5 shadow-lg transition-colors hover:border-white/20',
        className
      )}
    >
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-[1.5px] opacity-70"
        style={{
          background: 'linear-gradient(90deg, var(--club-primary), transparent 80%)',
        }}
      />
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            {title}
          </p>
          <p className="mt-1.5 font-display text-2xl sm:text-3xl font-bold tracking-tight font-num">
            {value}
          </p>
          {trend && (
            <p className="mt-1 text-xs text-muted-foreground truncate">{trend.value}</p>
          )}
        </div>
        <div
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 shrink-0"
          style={{
            backgroundColor: 'color-mix(in srgb, var(--club-primary) 16%, transparent)',
            color: 'var(--club-primary)',
          }}
        >
          <Icon className="h-5 w-5" />
        </div>
      </div>
    </motion.div>
  );
}
