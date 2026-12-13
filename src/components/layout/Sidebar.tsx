'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '@/lib/utils';
import {
  LayoutDashboard, Users, Trophy, Calendar, ShoppingBag, Briefcase, Settings,
  ChevronLeft, ChevronRight, ChevronDown, Target, Building2, History, Award,
  FileText, Globe, Warehouse, Volume2, Bell, Database, Info, Star, Shield,
  Dumbbell, Euro, Newspaper, Landmark, BarChart3, Brain, Activity
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { ScrollArea } from '@/components/ui/ScrollArea';
import { Separator } from '@/components/ui/Separator';
import { Badge } from '@/components/ui/Badge';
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
    label: 'Club',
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

import { User } from 'lucide-react';

function formatCurrency(value: number): string {
  if (value >= 1e9) return (value / 1e9).toFixed(1) + 'B';
  if (value >= 1e6) return (value / 1e6).toFixed(1) + 'M';
  if (value >= 1e3) return (value / 1e3).toFixed(1) + 'K';
  return value.toString();
}

export function Sidebar({ isOpen, onToggle }: SidebarProps) {
  const pathname = usePathname();
  const club = useGameStore((state) => state.club);
  const [expandedSections, setExpandedSections] = React.useState<Record<string, boolean>>({
    club: true,
    career: true,
    world: false,
    settings: pathname.startsWith('/settings'),
  });

  const toggleSection = (sectionId: string) => {
    setExpandedSections(prev => ({ ...prev, [sectionId]: !prev[sectionId] }));
  };

  const isActive = (href: string) => {
    if (pathname === href) return true;
    if (href === '/settings/preferences' && pathname === '/settings') return true;
    if (href !== '/' && pathname.startsWith(href + '/')) return true;
    return false;
  };

  React.useEffect(() => {
    const activeSection = SIDEBAR_SECTIONS.find(sec => sec.items.some(item => isActive(item.href)));
    if (activeSection && !expandedSections[activeSection.id]) {
      setExpandedSections(prev => ({ ...prev, [activeSection.id]: true }));
    }
  }, [pathname]);

  return (
    <aside
      className={cn(
        'fixed left-0 top-0 z-40 h-screen border-r border-border/60 glass-elevated transition-all duration-300 ease-in-out',
        isOpen ? 'w-64' : 'w-20'
      )}
      style={club?.colors?.primary ? { borderTop: `2px solid ${club.colors.primary}` } : undefined}
    >
      <div className="flex h-full flex-col">
        {/* Header */}
        <div className="flex h-16 items-center justify-between border-b px-4">
          {isOpen && (
            <Link href="/" className="flex items-center gap-2">
              <TouchlineLogo size={28} />
              <span className="font-display font-bold text-lg">Touchline</span>
            </Link>
          )}
          <Button
            variant="ghost"
            size="icon"
            onClick={onToggle}
            className={cn('h-8 w-8', !isOpen && 'mx-auto')}
            aria-label={isOpen ? 'Collapse sidebar' : 'Expand sidebar'}
          >
            {isOpen ? <ChevronLeft className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
          </Button>
        </div>

        {/* Navigation */}
        <ScrollArea className="flex-1">
          <nav className="flex-1 p-2 space-y-2" aria-label="Main navigation">
            {SIDEBAR_SECTIONS.map((section) => {
              const isExpanded = expandedSections[section.id];
              const SectionIcon = section.icon;
              const hasActiveItem = section.items.some(item => isActive(item.href));

              return (
                <AnimatePresence key={section.id}>
                  <div className="space-y-1">
                    {/* Section Header */}
                    {isOpen && (
                      <button
                        onClick={() => toggleSection(section.id)}
                        className={cn(
                          'w-full flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold uppercase tracking-wider transition-colors',
                          'text-muted-foreground hover:text-foreground hover:bg-accent',
                          hasActiveItem && 'text-primary'
                        )}
                        style={{ letterSpacing: '0.05em' }}
                      >
                        <SectionIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span className="flex-1 text-left">{section.label}</span>
                        <motion.div
                          initial={{ rotate: isExpanded ? 0 : -90 }}
                          animate={{ rotate: isExpanded ? 0 : -90 }}
                          transition={{ duration: 0.2 }}
                          className="text-muted-foreground/60"
                        >
                          <ChevronDown className="h-4 w-4" />
                        </motion.div>
                      </button>
                    )}

                    {/* Section Items */}
                    <motion.div
                      initial={false}
                      animate={{ height: isExpanded ? 'auto' : 0, opacity: isExpanded ? 1 : 0 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.25, ease: 'easeInOut' }}
                      className="overflow-hidden"
                    >
                      <div className={cn('space-y-0.5 pl-2', isOpen ? 'pr-2' : '')}>
                        {section.items.map((item) => {
                          const active = isActive(item.href);
                          const Icon = item.icon;
                          return (
                            <Link
                              key={item.name}
                              href={item.href}
                              className={cn(
                                'relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-all duration-200',
                                active
                                  ? (club?.colors?.primary ? 'font-semibold bg-accent/70' : 'bg-primary/15 text-primary font-semibold')
                                  : 'text-muted-foreground hover:bg-accent/50 hover:text-accent-foreground',
                                !isOpen && 'justify-center'
                              )}
                              style={active && club?.colors?.primary ? {
                                backgroundColor: `${club.colors.primary}20`,
                                color: club.colors.primary,
                                borderLeft: `3px solid ${club.colors.primary}`,
                              } : undefined}
                              title={isOpen ? undefined : item.name}
                            >
                              <Icon className="h-5 w-5 shrink-0" aria-hidden="true" style={active && club?.colors?.primary ? { color: club.colors.primary } : undefined} />
                              {isOpen && <span>{item.name}</span>}
                              {active && isOpen && (
                                <motion.div
                                  initial={{ scale: 0 }}
                                  animate={{ scale: 1 }}
                                  className="ml-auto flex h-5 w-5 items-center justify-center rounded-full text-white"
                                  style={{ backgroundColor: club?.colors?.primary || 'hsl(var(--primary))' }}
                                >
                                  <Shield className="h-3 w-3" />
                                </motion.div>
                              )}
                            </Link>
                          );
                        })}
                      </div>
                    </motion.div>

                    {/* Collapsed section indicator */}
                    {!isOpen && (
                      <div className="flex items-center justify-center py-1">
                        <SectionIcon className={cn(
                          'h-5 w-5 shrink-0 transition-colors',
                          hasActiveItem ? 'text-primary' : 'text-muted-foreground/60'
                        )} aria-hidden="true" />
                      </div>
                    )}
                  </div>
                </AnimatePresence>
              );
            })}
          </nav>
        </ScrollArea>

        {/* Club Info Footer */}
        <div className="border-t p-4">
          {isOpen && club && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-3"
            >
              <div
                className="flex items-center gap-3 rounded-lg p-3 transition-colors border"
                style={{
                  backgroundColor: club.colors?.primary ? `${club.colors.primary}18` : 'hsl(var(--primary) / 0.1)',
                  borderColor: club.colors?.primary ? `${club.colors.primary}30` : 'transparent',
                }}
              >
                <ClubLogo
                  uniqueId={club.uniqueId}
                  shortName={club.shortName}
                  name={club.name}
                  colors={club.colors}
                  className="h-10 w-10 rounded-lg bg-white p-1"
                  textClassName="text-lg"
                />
                <div className="flex-1 min-w-0">
                  <p className="font-medium truncate">{club.name}</p>
                  <p className="text-xs text-muted-foreground">{club.nation}</p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="rounded-lg bg-muted/50 p-2 text-center">
                  <p className="text-muted-foreground">Reputation</p>
                  <p className="font-semibold">{club.reputation}</p>
                </div>
                <div className="rounded-lg bg-muted/50 p-2 text-center">
                  <p className="text-muted-foreground">Balance</p>
                  <p className="font-semibold">€{formatCurrency(club.finances?.balance || 0)}</p>
                </div>
              </div>
              {club.league && (
                <Badge variant="outline" className="w-full text-xs justify-center">
                  {club.league}
                </Badge>
              )}
            </motion.div>
          )}
        </div>
      </div>
    </aside>
  );
}