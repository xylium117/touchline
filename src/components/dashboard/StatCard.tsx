'use client';

import * as React from 'react';
import { motion } from 'framer-motion';
import { ArrowUpRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Card, CardContent } from '@/components/ui/Card';

interface StatCardProps {
  title: string;
  value: string;
  icon: React.ComponentType<{ className?: string }>;
  iconColor: string;
  bgColor: string;
  trend?: { value: string; positive: boolean };
}

export function StatCard({ title, value, icon: Icon, iconColor, bgColor, trend }: StatCardProps) {
  return (
    <Card className="glass-hover relative overflow-hidden group">
      <motion.div
        className="absolute inset-0 bg-gradient-to-br from-transparent to-primary/5 opacity-0 group-hover:opacity-100 transition-opacity duration-300"
      />
      <CardContent className="relative p-6">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-sm text-muted-foreground">{title}</p>
            <motion.p
              className="mt-1 font-display text-2xl font-bold"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
            >
              {value}
            </motion.p>
            {trend && (
              <motion.div
                className="mt-2 flex items-center gap-1"
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.3 }}
              >
                <ArrowUpRight className={cn('h-3 w-3', trend.positive ? 'text-green-400' : 'text-red-400')} />
                <span className={cn('text-xs font-medium', trend.positive ? 'text-green-400' : 'text-red-400')}>
                  {trend.value}
                </span>
              </motion.div>
            )}
          </div>
          <motion.div
            className={cn('flex h-12 w-12 shrink-0 items-center justify-center rounded-xl', bgColor, iconColor)}
            initial={{ scale: 0, rotate: -180 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ type: 'spring', stiffness: 200, delay: 0.1 }}
            whileHover={{ scale: 1.1, rotate: 10 }}
          >
            <Icon className="h-6 w-6" />
          </motion.div>
        </div>
      </CardContent>
    </Card>
  );
}