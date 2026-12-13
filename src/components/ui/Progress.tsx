'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

interface ProgressProps extends React.HTMLAttributes<HTMLDivElement> {
  value: number;
  max?: number;
  className?: string;
}

export function Progress({ value, max = 100, className, ...props }: ProgressProps) {
  const percentage = Math.min(Math.max((value / max) * 100, 0), 100);

  return (
    <div
      className={cn(
        'relative h-2 w-full overflow-hidden rounded-full bg-white/10 border border-white/5',
        className
      )}
      {...props}
    >
      <div
        className="h-full rounded-full transition-all duration-500 ease-out"
        style={{
          width: `${percentage}%`,
          background:
            'linear-gradient(90deg, var(--club-primary), color-mix(in srgb, var(--club-secondary) 75%, var(--club-primary)))',
          boxShadow: '0 0 12px color-mix(in srgb, var(--club-primary) 55%, transparent)',
        }}
      />
    </div>
  );
}
