'use client';

import * as React from 'react';
import * as ScrollAreaPrimitive from '@radix-ui/react-scroll-area';
import { cn } from '@/lib/utils';

const ScrollArea = React.forwardRef<
  React.ElementRef<typeof ScrollAreaPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof ScrollAreaPrimitive.Root> & { native?: boolean }
>(({ className, children, native, ...props }, ref) => (
  <ScrollAreaPrimitive.Root
    ref={ref}
    className={cn('relative flex-1 min-h-0', native ? 'overflow-auto custom-scrollbar' : 'overflow-hidden', className)}
    style={{ overflow: native ? 'auto' : 'hidden' }}
    {...props}
  >
    <ScrollAreaPrimitive.Viewport className={cn("h-full w-full min-h-0 rounded-[inherit]", native ? 'overflow-auto custom-scrollbar' : 'overflow-hidden')}>
      {children}
    </ScrollAreaPrimitive.Viewport>
    {!native && (
      <>
        <ScrollAreaPrimitive.ScrollAreaScrollbar orientation="vertical" className="flex h-full w-2.5 items-center justify-center" />
        <ScrollAreaPrimitive.ScrollAreaScrollbar orientation="horizontal" className="flex h-2.5 w-full items-center justify-center" />
        <ScrollAreaPrimitive.Corner />
      </>
    )}
  </ScrollAreaPrimitive.Root>
));
ScrollArea.displayName = ScrollAreaPrimitive.Root.displayName;

const ScrollBar = React.forwardRef<
  React.ElementRef<typeof ScrollAreaPrimitive.ScrollAreaScrollbar>,
  React.ComponentPropsWithoutRef<typeof ScrollAreaPrimitive.ScrollAreaScrollbar>
>(({ className, orientation, ...props }, ref) => (
  <ScrollAreaPrimitive.ScrollAreaScrollbar
    ref={ref}
    orientation={orientation}
    className={cn(
      'flex touch-none select-none transition-colors',
      orientation === 'vertical' && 'h-full w-2.5 border-l border-l-transparent p-[1px]',
      orientation === 'horizontal' && 'h-2.5 flex-col border-t border-t-transparent p-[1px]',
      className
    )}
    {...props}
  >
    <ScrollAreaPrimitive.ScrollAreaThumb className="relative flex-1 rounded-full bg-gradient-to-b from-primary/85 via-primary/45 to-primary/30 hover:from-primary hover:via-primary/55 hover:to-primary/40 border-3 border-transparent bg-clip-padding" />
  </ScrollAreaPrimitive.ScrollAreaScrollbar>
));
ScrollBar.displayName = ScrollAreaPrimitive.ScrollAreaScrollbar.displayName;

export { ScrollArea, ScrollBar };