'use client';

import * as React from 'react';
import { motion } from 'framer-motion';
import { ChevronRight, Loader2, Play, Check } from 'lucide-react';
import { cn } from '@/lib/utils';

type NextButtonVariant = 'primary' | 'secondary' | 'continue' | 'start' | 'confirm';

// Use ComponentPropsWithoutRef to get button props without ref, then omit problematic framer-motion conflicts
type NativeButtonProps = React.ComponentPropsWithoutRef<'button'>;
type SafeButtonProps = Omit<NativeButtonProps, 'style' | 'onDrag' | 'onDragStart' | 'onDragEnd' | 'onDragEnter' | 'onDragLeave' | 'onDragOver' | 'onDrop' | 'onAnimationStart' | 'onAnimationEnd' | 'onAnimationIteration'>;

interface NextButtonProps extends SafeButtonProps {
  variant?: NextButtonVariant;
  loading?: boolean;
  children?: React.ReactNode;
  icon?: React.ReactNode;
  iconPosition?: 'left' | 'right';
  style?: any;
}

const variantStyles: Record<NextButtonVariant, string> = {
  primary: 'text-white font-semibold shadow-lg hover:brightness-110 bg-primary',
  secondary: 'border border-white/15 bg-white/[0.04] backdrop-blur-md text-foreground hover:bg-white/10',
  continue: 'border border-white/15 bg-white/[0.06] backdrop-blur-md text-foreground hover:bg-white/15',
  start: 'bg-emerald-600/90 text-white font-semibold hover:bg-emerald-500 shadow-lg shadow-emerald-950/40',
  confirm: 'bg-amber-500/90 text-slate-950 font-semibold hover:bg-amber-400 shadow-lg shadow-amber-950/40',
};

const defaultLabels: Record<NextButtonVariant, string> = {
  primary: 'Continue',
  secondary: 'Back',
  continue: 'Next',
  start: 'Start Career',
  confirm: 'Confirm',
};

const variantIcons: Record<NextButtonVariant, React.ReactNode> = {
  primary: null,
  secondary: null,
  continue: null,
  start: <Play className="h-4 w-4" />,
  confirm: <Check className="h-4 w-4" />,
};

export function NextButton({
  variant = 'primary',
  loading = false,
  children,
  icon,
  iconPosition = 'right',
  className,
  disabled,
  ...props
}: NextButtonProps) {
  const label = children || defaultLabels[variant];
  const showIcon = icon || variantIcons[variant];
  const isDisabled = disabled || loading;

  return (
    <motion.button
      whileTap={{ scale: loading ? 1 : 0.98 }}
      disabled={isDisabled}
      className={cn(
        'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-medium ring-offset-background transition-all duration-200',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
        'disabled:pointer-events-none disabled:opacity-50',
        'h-10 px-4 py-2',
        variantStyles[variant],
        className
      )}
      {...props}
    >
      {loading ? (
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
          className="h-4 w-4"
        >
          <Loader2 className="h-4 w-4 animate-spin" />
        </motion.div>
      ) : iconPosition === 'left' && showIcon ? (
        <motion.span>{showIcon}</motion.span>
      ) : null}

      <span className={cn('transition-opacity', loading && 'opacity-0')}>
        {label}
      </span>

      {!loading && iconPosition === 'right' && showIcon && (
        <motion.span>{showIcon}</motion.span>
      )}
    </motion.button>
  );
}

// Export a convenience component for the final "Start Career" button
export function StartCareerButton(props: Omit<NextButtonProps, 'variant'>) {
  return <NextButton variant="start" {...props} />;
}

// Export a convenience component for "Continue" in wizards
export function ContinueButton(props: Omit<NextButtonProps, 'variant'>) {
  return <NextButton variant="continue" {...props} />;
}

// Export a convenience component for primary actions
export function PrimaryButton(props: Omit<NextButtonProps, 'variant'>) {
  return <NextButton variant="primary" {...props} />;
}

// Export a convenience component for secondary actions
export function SecondaryButton(props: Omit<NextButtonProps, 'variant'>) {
  return <NextButton variant="secondary" {...props} />;
}

// Export a convenience component for confirmations
export function ConfirmButton(props: Omit<NextButtonProps, 'variant'>) {
  return <NextButton variant="confirm" {...props} />;
}