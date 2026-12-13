'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import {
  LayoutDashboard, Users, Trophy, Calendar, ShoppingBag, Briefcase, Settings,
  ChevronLeft, ChevronRight, ChevronDown, Target, Building2, History, Award,
  FileText, Globe, Warehouse, Volume2, Bell, Database, Info, Star,
  Dumbbell, Euro, Newspaper, Landmark, BarChart3, Brain, Activity, User
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { ScrollArea } from '@/components/ui/ScrollArea';
import { useGameStore } from '@/store';
import { ClubLogo } from '@/components/club/ClubLogo';
import { TouchlineLogo } from '@/components/ui/TouchlineLogo';

interface SidebarProps {
  isOpen: boolean;
  onToggle: () => void;
}

const SIDEBAR_SECTIONS = [
  {
    id: 'club',
    label: 'Club Ops',
    icon: Building2,
    items: [
      { name: 'Overview', href: '/', icon: LayoutDashboard },
      { name: 'Squad', href: '/squad', icon: Users },
      { name: 'Tactics', href: '/tactics', icon: Target },
      { name: 'Matches', href: '/matches', icon: Calendar },
      { name: 'Analytics', href: '/analytics', icon: BarChart3 },
      { name: 'AI Intelligence', href: '/intelligence', icon: Brain },
      { name: 'Transfers', href: '/transfers', icon: ShoppingBag },
      { name: 'Training', href: '/training', icon: Dumbbell },
      { name: 'Staff', href: '/staff', icon: Briefcase },
      { name: 'Facilities', href: '/facilities', icon: Warehouse },
      { name: 'Finances', href: '/finances', icon: Euro },
      { name: 'Board', href: '/board', icon: Landmark },
      { name: 'News & Media', href: '/news', icon: Newspaper },
    ],
  },
  {
    id: 'career',
    label: 'Career',
    icon: Award,
    items: [
      { name: 'Manager Profile', href: '/career/profile', icon: User },
      { name: 'History', href: '/career/history', icon: History },
      { name: 'Achievements', href: '/career/achievements', icon: Trophy },
      { name: 'Contract', href: '/career/contract', icon: FileText },
      { name: 'Job Offers', href: '/career/offers', icon: Briefcase },
    ],
  },
  {
    id: 'world',
    label: 'World',
    icon: Globe,
    items: [
      { name: 'Leagues', href: '/world/leagues', icon: Trophy },
      { name: 'Competitions', href: '/world/competitions', icon: Award },
      { name: 'Clubs', href: '/world/clubs', icon: Building2 },
      { name: 'Nations', href: '/world/nations', icon: Globe },
      { name: 'Transfer Market', href: '/world/transfers', icon: ShoppingBag },
      { name: 'Hall of Fame', href: '/world/hall-of-fame', icon: Star },
      { name: 'World Health', href: '/world/health', icon: Activity },
    ],
  },
  {
    id: 'settings',
    label: 'Settings',
    icon: Settings,
    items: [
      { name: 'Preferences', href: '/settings/preferences', icon: Settings },
      { name: 'Audio', href: '/settings/audio', icon: Volume2 },
      { name: 'Notifications', href: '/settings/notifications', icon: Bell },
      { name: 'Data', href: '/settings/data', icon: Database },
      { name: 'About', href: '/settings/about', icon: Info },
    ],
  },
] as const;

function formatCompactCurrency(value: number): string {
  if (Math.abs(value) >= 1e9) return `€${(value / 1e9).toFixed(1)}B`;
  if (Math.abs(value) >= 1e6) return `€${(value / 1e6).toFixed(1)}M`;
  if (Math.abs(value) >= 1e3) return `€${(value / 1e3).toFixed(0)}K`;
  return `€${value}`;
}

export function Sidebar({ isOpen, onToggle }: SidebarProps) {
  const pathname = usePathname();
  const club = useGameStore((state) => state.club);
  const [expandedSections, setExpandedSections] = React.useState<Record<string, boolean>>({
    club: true,
    career: false,
    world: false,
    settings: pathname.startsWith('/settings'),
  });

  const isActive = (href: string) => {
    if (pathname === href) return true;
    if (href === '/settings/preferences' && pathname === '/settings') return true;
    if (href !== '/' && pathname.startsWith(href + '/')) return true;
    return false;
  };

  React.useEffect(() => {
    const activeSection = SIDEBAR_SECTIONS.find((sec) => sec.items.some((item) => isActive(item.href)));
    if (activeSection && !expandedSections[activeSection.id]) {
      setExpandedSections((prev) => ({ ...prev, [activeSection.id]: true }));
    }
  }, [pathname]);

  const toggleSection = (sectionId: string) => {
    setExpandedSections((prev) => ({ ...prev, [sectionId]: !prev[sectionId] }));
  };

  return (
    <aside
      className={cn(
        'fixed left-3 top-3 bottom-3 z-40 rounded-3xl border border-white/10 bg-card/65 backdrop-blur-2xl shadow-2xl transition-all duration-300 ease-out flex flex-col overflow-hidden',
        isOpen ? 'w-[252px]' : 'w-[74px]'
      )}
      style={{
        boxShadow: '0 24px 48px -20px rgba(0,0,0,0.55), inset 0 1px 0 rgba(255,255,255,0.08)',
      }}
    >
      {/* Top Club Color Glow Hairline */}
      <div
        className="h-[2px] w-full shrink-0"
        style={{
          background: 'linear-gradient(90deg, var(--club-primary), var(--club-secondary))',
        }}
      />

      {/* Brand + Collapse */}
      <div className="flex h-16 items-center justify-between px-4 border-b border-white/10 shrink-0">
        {isOpen && (
          <Link href="/" className="flex items-center gap-2.5 group">
            <TouchlineLogo size={28} />
            <div className="leading-none">
              <span className="font-display font-bold text-base tracking-tight block">Touchline</span>
              <span className="text-[10px] uppercase tracking-widest text-muted-foreground">Football Ops</span>
            </div>
          </Link>
        )}
        <Button
          variant="ghost"
          size="icon"
          onClick={onToggle}
          className={cn('h-8 w-8 rounded-xl hover:bg-white/10', !isOpen && 'mx-auto')}
          aria-label={isOpen ? 'Collapse sidebar' : 'Expand sidebar'}
        >
          {isOpen ? <ChevronLeft className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
        </Button>
      </div>

      {/* Navigation */}
      <ScrollArea className="flex-1 px-2.5 py-3">
        <nav className="space-y-3" aria-label="Main navigation">
          {SIDEBAR_SECTIONS.map((section) => {
            const isExpanded = expandedSections[section.id];
            const SectionIcon = section.icon;
            const hasActiveItem = section.items.some((item) => isActive(item.href));

            return (
              <div key={section.id} className="space-y-1">
                {isOpen && (
                  <button
                    onClick={() => toggleSection(section.id)}
                    className={cn(
                      'w-full flex items-center gap-2 rounded-xl px-3 py-1.5 text-[11px] font-bold uppercase tracking-widest transition-colors',
                      hasActiveItem ? 'text-foreground' : 'text-muted-foreground hover:text-foreground'
                    )}
                  >
                    <SectionIcon className="h-3.5 w-3.5 shrink-0" style={hasActiveItem ? { color: 'var(--club-primary)' } : undefined} />
                    <span className="flex-1 text-left">{section.label}</span>
                    <ChevronDown
                      className={cn('h-3.5 w-3.5 transition-transform duration-200', !isExpanded && '-rotate-90')}
                    />
                  </button>
                )}

                <motion.div
                  initial={false}
                  animate={{ height: isOpen ? (isExpanded ? 'auto' : 0) : 'auto', opacity: isOpen ? (isExpanded ? 1 : 0) : 1 }}
                  transition={{ duration: 0.22, ease: 'easeInOut' }}
                  className="overflow-hidden"
                >
                  <div className="space-y-0.5">
                    {section.items.map((item) => {
                      const active = isActive(item.href);
                      const Icon = item.icon;
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          title={isOpen ? undefined : item.name}
                          className={cn(
                            'relative flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-all duration-200',
                            active
                              ? 'text-foreground font-semibold'
                              : 'text-muted-foreground hover:text-foreground hover:bg-white/[0.06]',
                            !isOpen && 'justify-center px-0'
                          )}
                        >
                          {active && (
                            <motion.div
                              layoutId="touchline-sidebar-active"
                              className="absolute inset-0 rounded-xl border"
                              style={{
                                backgroundColor: 'color-mix(in srgb, var(--club-primary) 18%, transparent)',
                                borderColor: 'color-mix(in srgb, var(--club-primary) 42%, transparent)',
                                boxShadow: '0 4px 20px -6px color-mix(in srgb, var(--club-primary) 55%, transparent)',
                              }}
                              transition={{ type: 'spring', stiffness: 360, damping: 32 }}
                            />
                          )}
                          <Icon
                            className="relative z-10 h-4 w-4 shrink-0"
                            style={active ? { color: 'var(--club-primary)' } : undefined}
                          />
                          {isOpen && <span className="relative z-10 truncate">{item.name}</span>}
                        </Link>
                      );
                    })}
                  </div>
                </motion.div>
              </div>
            );
          })}
        </nav>
      </ScrollArea>

      {/* Club Identity Dock Footer */}
      {club && (
        <div className="p-3 border-t border-white/10 shrink-0">
          <div
            className={cn(
              'rounded-2xl border border-white/10 p-2.5 flex items-center gap-2.5 backdrop-blur-md',
              !isOpen && 'justify-center p-1.5'
            )}
            style={{
              background: 'linear-gradient(135deg, color-mix(in srgb, var(--club-primary) 16%, transparent), transparent)',
            }}
          >
            <ClubLogo
              uniqueId={club.uniqueId}
              shortName={club.shortName}
              name={club.name}
              colors={club.colors}
              className="h-9 w-9 rounded-xl bg-white p-0.5 shrink-0 shadow-sm"
              textClassName="text-xs"
            />
            {isOpen && (
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold truncate">{club.name}</p>
                <p className="text-[11px] text-muted-foreground font-num truncate">
                  {formatCompactCurrency(club.finances?.balance ?? 0)} · Rep {club.reputation}
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </aside>
  );
}
