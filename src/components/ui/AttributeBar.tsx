'use client';

import * as React from 'react';
import { motion } from 'framer-motion';
import { Lock, Unlock, Minus, Plus } from 'lucide-react';
import { cn } from '@/lib/utils';

interface AttributeBarProps {
  attribute: {
    id: string;
    name: string;
    icon: React.ComponentType<{ className?: string }>;
    category: 'coaching' | 'mental';
    color: string;
    bgColor: string;
  };
  value: number;
  maxValue: number;
  locked: boolean;
  isCoachingCategory: boolean;
  onChange: (newValue: number) => void;
  onLockToggle: () => void;
  totalAllocated: number;
  totalPoints: number;
}

export function AttributeBar({
  attribute,
  value,
  maxValue,
  locked,
  isCoachingCategory,
  onChange,
  onLockToggle,
  totalAllocated,
  totalPoints,
}: AttributeBarProps) {
  const percentage = (value / maxValue) * 100;
  const isOverBudget = totalAllocated > totalPoints;
  const canIncrease = value < maxValue && !locked && totalAllocated < totalPoints;
  const canDecrease = value > 1 && !locked;

  const Icon = attribute.icon;
  const categoryColor = attribute.color;
  const categoryBgColor = attribute.bgColor;

  return (
    <motion.div
      layout
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      className="group relative p-4 glass-card transition-all"
    >
      <div className="flex items-center gap-3">
        {/* Lock Toggle */}
        <motion.button
          onClick={onLockToggle}
          whileTap={{ scale: 0.9 }}
          className={cn(
            'flex h-10 w-10 items-center justify-center rounded-lg transition-all',
            locked ? 'bg-primary/20 text-primary' : 'bg-muted/50 text-muted-foreground hover:bg-muted'
          )}
          aria-label={locked ? 'Unlock attribute' : 'Lock attribute'}
        >
          {locked ? <Lock className="h-5 w-5" /> : <Unlock className="h-5 w-5" />}
        </motion.button>

        {/* Attribute Info */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className={cn('flex h-8 w-8 items-center justify-center rounded-lg shrink-0', categoryBgColor)}>
                <Icon className={cn('h-4 w-4', categoryColor)} />
              </div>
              <span className="font-medium truncate">{attribute.name}</span>
            </div>
            <span className={cn(
              'font-display text-lg font-mono shrink-0',
              locked ? 'text-primary' : isOverBudget ? 'text-destructive' : 'text-foreground'
            )}>
              {value}
            </span>
          </div>

          {/* Bar */}
          <div className="relative mt-2 h-3 w-full overflow-hidden rounded-full bg-muted">
            <motion.div
              layout
              className="h-full rounded-full transition-all duration-300"
              style={{
                width: `${percentage}%`,
                background: isCoachingCategory
                  ? 'linear-gradient(90deg, hsl(var(--primary)) 0%, hsl(var(--primary)/0.7) 100%)'
                  : 'linear-gradient(90deg, hsl(var(--secondary)) 0%, hsl(var(--secondary)/0.7) 100%)',
              }}
            />
            {/* Tick marks */}
            <div className="absolute inset-0 flex justify-between px-1 pointer-events-none">
              {Array.from({ length: maxValue - 1 }, (_, i) => (
                <div
                  key={i}
                  className="h-full w-px bg-background/50"
                  style={{ left: `${((i + 1) / maxValue) * 100}%` }}
                />
              ))}
            </div>
          </div>

          {/* Increment/Decrement buttons on hover */}
          <div className="opacity-0 group-hover:opacity-100 transition-opacity mt-2 flex items-center justify-end gap-1">
            <motion.button
              disabled={!canDecrease}
              whileTap={{ scale: 0.9 }}
              onClick={() => onChange(value - 1)}
              className={cn(
                'flex h-7 w-7 items-center justify-center rounded-lg text-sm transition-colors',
                canDecrease ? 'bg-muted hover:bg-muted/80 text-foreground' : 'opacity-30 cursor-not-allowed'
              )}
            >
              <Minus className="h-3 w-3" />
            </motion.button>
            <motion.button
              disabled={!canIncrease}
              whileTap={{ scale: 0.9 }}
              onClick={() => onChange(value + 1)}
              className={cn(
                'flex h-7 w-7 items-center justify-center rounded-lg text-sm transition-colors',
                canIncrease ? 'bg-primary/20 hover:bg-primary/30 text-primary' : 'opacity-30 cursor-not-allowed'
              )}
            >
              <Plus className="h-3 w-3" />
            </motion.button>
          </div>
        </div>
      </div>
    </motion.div>
  );
}