'use client';

import * as React from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/Dialog';
import { cn } from '@/lib/utils';

export type GlassModalVariant = 'compact' | 'standard' | 'workspace' | 'split' | 'side-panel';

interface GlassModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: React.ReactNode;
  description?: React.ReactNode;
  variant?: GlassModalVariant;
  headerExtra?: React.ReactNode;
  footer?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}

const VARIANT_CLASSES: Record<GlassModalVariant, string> = {
  compact: 'max-w-md',
  standard: 'max-w-xl',
  workspace: 'max-w-4xl max-h-[90vh] flex flex-col p-0 overflow-hidden',
  split: 'max-w-5xl max-h-[90vh] flex flex-col p-0 overflow-hidden',
  'side-panel':
    'left-auto right-0 top-0 bottom-0 translate-x-0 translate-y-0 h-screen max-w-lg w-full rounded-none sm:rounded-l-3xl flex flex-col p-0 overflow-hidden',
};

export function GlassModal({
  open,
  onOpenChange,
  title,
  description,
  variant = 'standard',
  headerExtra,
  footer,
  children,
  className,
}: GlassModalProps) {
  const isStructured = variant === 'workspace' || variant === 'split' || variant === 'side-panel';

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={cn(VARIANT_CLASSES[variant], className)}>
        {isStructured ? (
          <>
            <DialogHeader
              className="relative border-b border-white/10 px-6 py-5 text-left"
              style={{
                backgroundImage:
                  'radial-gradient(ellipse 80% 120% at 90% 0%, color-mix(in srgb, var(--club-primary) 18%, transparent), transparent 70%)',
              }}
            >
              <div className="flex flex-wrap items-center justify-between gap-3 pr-9">
                <div>
                  <DialogTitle className="font-display text-xl font-bold tracking-tight">
                    {title}
                  </DialogTitle>
                  {description && (
                    <DialogDescription className="mt-1 text-xs sm:text-sm">
                      {description}
                    </DialogDescription>
                  )}
                </div>
                {headerExtra}
              </div>
            </DialogHeader>
            <div className="flex-1 overflow-y-auto custom-scrollbar px-6 py-5">{children}</div>
            {footer && (
              <DialogFooter className="border-t border-white/10 bg-white/[0.02] px-6 py-4">
                {footer}
              </DialogFooter>
            )}
          </>
        ) : (
          <>
            <DialogHeader className="pr-8">
              <DialogTitle className="font-display text-xl font-bold tracking-tight">
                {title}
              </DialogTitle>
              {description && <DialogDescription>{description}</DialogDescription>}
            </DialogHeader>
            <div className="py-2">{children}</div>
            {footer && <DialogFooter>{footer}</DialogFooter>}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
