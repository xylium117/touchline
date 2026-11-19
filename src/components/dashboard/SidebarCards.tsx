'use client';

import * as React from 'react';
import { motion } from 'framer-motion';
import { Target, AlertCircle, Users, Calendar, ShoppingBag, Trophy } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { formatCurrency } from '@/lib/formatters';
import { ClubLogo } from '@/components/club/ClubLogo';

interface ClubOverviewCardProps {
  club: any;
}

export function ClubOverviewCard({ club }: ClubOverviewCardProps) {
  const primaryColor = club?.colors?.primary;
  const secondaryColor = club?.colors?.secondary || primaryColor;

  return (
    <Card
      className="glass-hover relative overflow-hidden transition-all duration-300"
      style={primaryColor ? {
        borderLeft: `4px solid ${primaryColor}`,
        boxShadow: `0 8px 30px ${primaryColor}12`,
      } : undefined}
    >
      <div
        className="absolute inset-0 opacity-15 pointer-events-none"
        style={primaryColor ? {
          background: `linear-gradient(135deg, ${primaryColor}20 0%, ${secondaryColor}10 60%, transparent 100%)`,
        } : undefined}
      />
      <CardHeader className="relative">
        <div className="flex items-center gap-2">
          <div
            className="flex h-8 w-8 items-center justify-center rounded-lg text-white"
            style={{ backgroundColor: primaryColor || 'hsl(var(--primary))' }}
          >
            <Target className="h-4 w-4" />
          </div>
          <CardTitle>Club Overview</CardTitle>
        </div>
      </CardHeader>
      <CardContent className="relative space-y-4">
        <div className="flex items-center gap-4">
          <ClubLogo
            uniqueId={club.uniqueId}
            shortName={club.shortName}
            name={club.name}
            colors={club.colors}
            className="h-16 w-16 rounded-xl bg-white p-1"
            textClassName="text-2xl"
          />
          <div className="flex-1 min-w-0">
            <p className="font-semibold truncate">{club.name}</p>
            <p className="text-sm text-muted-foreground">{club.city}, {club.nation}</p>
          </div>
        </div>
        <div className="border-t border-border/30 pt-4 space-y-3">
          <StatMini label="Stadium" value={club.stadium.name} />
          <StatMini label="Capacity" value={formatCurrency(club.stadium.capacity)} />
          <StatMini label="Reputation" value={`${club.reputation}/100`} />
          <StatMini label="Wage Budget" value={`€${formatCurrency(club.finances.wageBudget)}/yr`} />
        </div>
      </CardContent>
    </Card>
  );
}

interface NotificationsCardProps {
  notifications: any[];
  unreadCount: number;
}

export function NotificationsCard({ notifications, unreadCount }: NotificationsCardProps) {
  return (
    <Card className="glass-hover">
      <CardHeader className="flex flex-row items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-400/20 text-blue-400">
            <AlertCircle className="h-4 w-4" />
          </div>
          <CardTitle>Notifications</CardTitle>
        </div>
        {unreadCount > 0 && <Badge variant="info">{unreadCount} unread</Badge>}
      </CardHeader>
      <CardContent>
        <div className="space-y-2 max-h-64 overflow-y-auto scrollbar-thin">
          {notifications.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-8 text-center">
              <AlertCircle className="h-8 w-8 text-muted-foreground/50 mb-2" />
              <p className="text-muted-foreground">No notifications</p>
            </div>
          ) : (
            notifications.slice(0, 5).map((notification) => (
              <motion.div
                key={notification.id}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.3 }}
                className={cn(
                  'flex items-start gap-3 p-3 rounded-lg transition-colors',
                  !notification.isRead ? 'bg-accent/50 border-l-2 border-l-primary' : 'hover:bg-accent/30'
                )}
              >
                <div className="flex-shrink-0 mt-0.5">
                  <div className="h-2 w-2 rounded-full bg-primary" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium">{notification.title}</p>
                  <p className="text-xs text-muted-foreground line-clamp-1">{notification.message}</p>
                  <p className="text-[10px] text-muted-foreground/70 mt-1">{notification.date}</p>
                </div>
              </motion.div>
            ))
          )}
        </div>
      </CardContent>
    </Card>
  );
}

interface QuickActionsCardProps {}

export function QuickActionsCard() {
  const actions = [
    { icon: Users, label: 'Squad', href: '/squad' },
    { icon: Target, label: 'Tactics', href: '/tactics' },
    { icon: Calendar, label: 'Matches', href: '/matches' },
    { icon: ShoppingBag, label: 'Transfers', href: '/transfers' },
    { icon: Trophy, label: 'Career', href: '/career' },
    { icon: Target, label: 'Staff', href: '/staff' },
  ];

  return (
    <Card className="glass-hover">
      <CardHeader>
        <CardTitle>Quick Actions</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-2 gap-3">
          {actions.map((action) => (
            <QuickActionButton key={action.label} icon={action.icon} label={action.label} href={action.href} />
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

function StatMini({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium">{value}</span>
    </div>
  );
}

function QuickActionButton({ icon: Icon, label, href }: { icon: React.ComponentType<{ className?: string }>; label: string; href: string }) {
  return (
    <a href={href} className="group flex flex-col items-center gap-2 rounded-lg bg-muted/50 p-4 text-center transition-all duration-200 hover:bg-accent/50 hover:shadow-[0_0_20px_rgba(var(--primary),0.1)]">
      <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary group-hover:bg-primary/20 group-hover:scale-110 transition-all duration-200">
        <Icon className="h-5 w-5" />
      </div>
      <span className="text-xs font-medium">{label}</span>
    </a>
  );
}