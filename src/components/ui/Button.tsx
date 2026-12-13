'use client';

import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-medium ring-offset-background transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 active:scale-[0.98] cursor-pointer',
  {
    variants: {
      variant: {
        default:
          'text-white font-semibold shadow-lg hover:brightness-110 bg-primary',
        destructive:
          'bg-rose-600/90 text-white hover:bg-rose-500 shadow-lg shadow-rose-950/30',
        outline:
          'border border-white/15 bg-white/[0.04] backdrop-blur-md hover:bg-white/10 hover:border-white/25 text-foreground',
        secondary:
          'border border-white/10 bg-secondary/80 text-secondary-foreground hover:bg-secondary backdrop-blur-md',
        ghost: 'hover:bg-white/10 hover:text-foreground',
        link: 'text-primary underline-offset-4 hover:underline',
        success:
          'bg-emerald-600/90 text-white hover:bg-emerald-500 shadow-lg shadow-emerald-950/30',
      },
      size: {
        default: 'h-10 px-4 py-2',
        sm: 'h-8.5 rounded-xl px-3 text-xs',
        lg: 'h-11 rounded-2xl px-7',
        xl: 'h-12 rounded-2xl px-9 text-base',
        icon: 'h-9 w-9 rounded-xl',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, style, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button';
    const isDefault = !variant || variant === 'default';
    const clubStyle: React.CSSProperties | undefined = isDefault
      ? {
          background:
            'linear-gradient(135deg, var(--club-primary), color-mix(in srgb, var(--club-secondary) 60%, var(--club-primary)))',
          boxShadow:
            '0 10px 26px -10px color-mix(in srgb, var(--club-primary) 75%, transparent)',
          ...style,
        }
      : style;
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        style={clubStyle}
        ref={ref}
        {...props}
      />
    );
  }
);
Button.displayName = 'Button';

export { Button, buttonVariants };
