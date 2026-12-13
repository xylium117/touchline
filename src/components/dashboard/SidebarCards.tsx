'use client';

import * as React from 'react';
import { motion } from 'framer-motion';
import { Target, AlertCircle, Users, Calendar, ShoppingBag, Trophy, Sparkles } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { Badge } from '@/components/ui/Badge';
import { formatCurrency } from '@/lib/formatters';
import { ClubLogo } from '@/components/club/ClubLogo';
import { GlassPanel } from '@/components/ui/TouchlineShell';

interface ClubOverviewCardProps {
  club: any;
}

export function ClubOverviewCard({ club }: ClubOverviewCardProps) {
  return (
    <GlassPanel title="Club Profile" icon={<Target className="h-4 w-4" />}>
      <div className="space-y-4">
        <div className="flex items-center gap-3.5">
          <ClubLogo
            uniqueId={club.uniqueId}
            shortName={club.shortName}
            name={club.name}
            colors={club.colors}
            className="h-14 w-14 rounded-2xl bg-white p-1.5 shadow-md shrink-0"
            textClassName="text-lg"
          />
          <div className="min-w-0">
            <p className="font-display font-bold text-base truncate">{club.name}</p>
            <p className="text-xs text-muted-foreground truncate">
              {club.city}, {club.nation}
            </p>
          </div>
        </div>
        <div className="border-t border-white/10 pt-3.5 space-y-2.5 text-xs">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Stadium</span>
            <span className="font-semibold truncate max-w-[170px]">{club.stadium?.name}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Capacity</span>
            <span className="font-semibold font-num">{club.stadium?.capacity?.toLocaleString()}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Reputation</span>
            <span className="font-semibold font-num">{club.reputation}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Wage Budget</span>
            <span className="font-semibold font-num">{formatCurrency(club.finances?.wageBudget || 0)}</span>
          </div>
        </div>
      </div>
    </GlassPanel>
  );
}

interface NotificationsCardProps {
  notifications: any[];
  unreadCount: number;
}

export function NotificationsCard({ notifications, unreadCount }: NotificationsCardProps) {
  return (
    <GlassPanel
      title="Club Inbox"
      icon={<AlertCircle className="h-4 w-4" />}
      action={
        unreadCount > 0 ? (
          <Badge
            className="font-num border"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--club-primary) 18%, transparent)',
              borderColor: 'color-mix(in srgb, var(--club-primary) 40%, transparent)',
              color: 'var(--club-primary)',
            }}
          >
            {unreadCount} new
          </Badge>
        ) : undefined
      }
    >
      <div className="space-y-2 max-h-60 overflow-y-auto scrollbar-thin">
        {notifications.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-6 text-center">
            <AlertCircle className="h-7 w-7 text-muted-foreground/40 mb-2" />
            <p className="text-xs text-muted-foreground">All caught up</p>
          </div>
        ) : (
          notifications.slice(0, 5).map((notification) => (
            <motion.div
              key={notification.id}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              className="rounded-xl border border-white/10 bg-white/[0.03] p-3 text-xs"
            >
              <p className="font-semibold">{notification.title}</p>
              <p className="text-muted-foreground mt-0.5 line-clamp-2">{notification.message}</p>
            </motion.div>
          ))
        )}
      </div>
    </GlassPanel>
  );
}

export function QuickActionsCard() {
  const router = useRouter();
  const actions = [
    { label: 'Squad Roster', href: '/squad', icon: Users },
    { label: 'Matchday Hub', href: '/matches', icon: Calendar },
    { label: 'Transfer Room', href: '/transfers', icon: ShoppingBag },
    { label: 'World Leagues', href: '/world/leagues', icon: Trophy },
  ];

  return (
    <GlassPanel title="Quick Shortcuts" icon={<Sparkles className="h-4 w-4" />}>
      <div className="grid grid-cols-2 gap-2.5">
        {actions.map((a) => {
          const Icon = a.icon;
          return (
            <button
              key={a.href}
              type="button"
              onClick={() => router.push(a.href)}
              className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] hover:bg-white/[0.08] px-3 py-2.5 text-xs font-medium transition-all hover:-translate-y-0.5 cursor-pointer"
            >
              <Icon className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--club-primary)' }} />
              <span className="truncate">{a.label}</span>
            </button>
          );
        })}
      </div>
    </GlassPanel>
  );
}
