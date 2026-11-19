'use client';

import * as React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Sparkles, Check, Brain, Users, Shield, Zap, Target, Settings, Heart, Lightbulb, Lock } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card, CardContent } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { cn } from '@/lib/utils';

interface ManagementStyle {
  id: string;
  name: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  color: string;
  bgColor: string;
  attributes: Record<string, number | undefined>;
}

interface ManagementStylePresetsProps {
  styles: ManagementStyle[];
  onApply: (styleId: string) => void;
  activeStyle: string;
  lockedAttributes: string[];
}

export function ManagementStylePresets({
  styles,
  onApply,
  activeStyle,
  lockedAttributes,
}: ManagementStylePresetsProps) {
  const [hoveredStyle, setHoveredStyle] = React.useState<string | null>(null);

  const getLockedCount = (style: ManagementStyle) => {
    return Object.keys(style.attributes).filter(attr => lockedAttributes.includes(attr)).length;
  };

  const isDisabled = (style: ManagementStyle) => {
    const lockedCount = getLockedCount(style);
    return lockedCount === Object.keys(style.attributes).length;
  };

  return (
    <Card className="glass-card">
      <CardContent className="pt-6">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="font-display text-lg font-bold flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-yellow-400" />
            Management Style
          </h3>
          <Badge variant="outline" className="text-xs">
            Click to apply • Locked attributes preserved
          </Badge>
        </div>
        <p className="text-sm text-muted-foreground mb-4">
          Applying a style fills your pool with a bias toward its focus areas. Locked attributes keep
          their points. Hover a style to see what it implies.
        </p>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {styles.map((style, index) => {
            const lockedCount = getLockedCount(style);
            const totalAttrs = Object.keys(style.attributes).length;
            const isActive = activeStyle === style.id;
            const disabled = isDisabled(style);

            const Icon = style.icon;

            return (
              <motion.button
                key={style.id}
                layout
                initial={{ opacity: 0, y: 20, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ delay: index * 0.05, duration: 0.3 }}
                whileHover={{ y: -4, scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => !disabled && onApply(style.id)}
                disabled={disabled}
                className={cn(
                  'relative p-4 glass-card transition-all text-left group',
                  'hover:border-primary/30 hover:shadow-[0_0_30px_rgba(var(--primary),0.1)]',
                  isActive
                    ? 'border-2 border-primary bg-primary/5 shadow-[0_0_30px_rgba(var(--primary),0.15)]'
                    : 'border border-border/50',
                  disabled && 'opacity-50 cursor-not-allowed'
                )}
                onMouseEnter={() => setHoveredStyle(style.id)}
                onMouseLeave={() => setHoveredStyle(null)}
              >
                <div className="flex items-start gap-3">
                  <div className={cn(
                    'flex h-12 w-12 items-center justify-center rounded-xl shrink-0',
                    style.bgColor
                  )}>
                    <Icon className={cn('h-6 w-6', style.color)} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="font-medium truncate">{style.name}</h4>
                      {isActive && (
                        <motion.div
                          initial={{ scale: 0 }}
                          animate={{ scale: 1 }}
                          className="flex h-5 w-5 items-center justify-center rounded-full bg-primary text-primary-foreground"
                        >
                          <Check className="h-3 w-3" />
                        </motion.div>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{style.description}</p>

                    <div className="mt-2 flex items-center gap-1.5 text-[11px] text-muted-foreground">
                      <Target className="h-3 w-3" />
                      <span>{totalAttrs} focus areas</span>
                      {lockedCount > 0 && (
                        <>
                          <span>•</span>
                          <Lock className="h-3 w-3" />
                          <span>{lockedCount} locked</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {/* Hover overlay explains the preset instead of listing numbers */}
                <AnimatePresence>
                  {hoveredStyle === style.id && !disabled && (
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                      className="absolute inset-0 z-10 flex flex-col overflow-hidden rounded-xl border border-primary/20 bg-background/95 p-3 shadow-xl backdrop-blur-sm"
                    >
                      <div className="flex items-center justify-between">
                        <h4 className="font-medium">{style.name}</h4>
                        <Sparkles className="h-3.5 w-3.5 text-yellow-400" />
                      </div>
                      <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{style.description}</p>

                      <p className="mt-1.5 text-[10px] leading-snug text-muted-foreground">
                        Fills the pool toward these areas, strongest first. Locks and tier caps are respected.
                      </p>

                      <ul className="mt-1.5 min-h-0 flex-1 space-y-0.5 overflow-y-auto pr-1">
                        {Object.entries(style.attributes).map(([attr, value]) => (
                          <li key={attr} className="flex items-center justify-between gap-2 text-xs">
                            <span
                              className={cn(
                                'truncate',
                                lockedAttributes.includes(attr) ? 'text-muted-foreground' : 'font-medium'
                              )}
                            >
                              {lockedAttributes.includes(attr) && <Lock className="mr-1 inline h-3 w-3" />}
                              {attr.replace(/([A-Z])/g, ' $1').trim()}
                            </span>
                            <span
                              className={cn(
                                'flex-shrink-0 text-[10px] uppercase tracking-wide',
                                (value ?? 0) >= 15
                                  ? 'text-primary'
                                  : (value ?? 0) >= 12
                                  ? 'text-secondary-foreground'
                                  : 'text-muted-foreground'
                              )}
                            >
                              {(value ?? 0) >= 15 ? 'primary' : (value ?? 0) >= 12 ? 'secondary' : 'support'}
                            </span>
                          </li>
                        ))}
                      </ul>

                      <Button size="sm" onClick={() => onApply(style.id)} className="mt-1.5 w-full shrink-0">
                        Apply {style.name}
                      </Button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.button>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}