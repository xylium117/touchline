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
    'left-auto right-0 top-0 bottom-0 translate-x-0 translate-y-0 h-screen max-w-lg w-full rounded-none sm:rounded-l-2xl flex flex-col p-0 overflow-hidden',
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
            <DialogHeader className="border-b border-border/40 px-6 py-4 text-left">
              <div className="flex flex-wrap items-center justify-between gap-3 pr-6">
                <div>
                  <DialogTitle className="font-display text-xl">{title}</DialogTitle>
                  {description && <DialogDescription className="mt-1">{description}</DialogDescription>}
                </div>
                {headerExtra}
              </div>
            </DialogHeader>
            <div className="flex-1 overflow-y-auto custom-scrollbar px-6 py-5">{children}</div>
            {footer && (
              <DialogFooter className="border-t border-border/40 bg-card/40 px-6 py-4">
                {footer}
              </DialogFooter>
            )}
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle className="font-display text-xl">{title}</DialogTitle>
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
