'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import {
  Award,
  BarChart3,
  Brain,
  Briefcase,
  Building2,
  Calendar,
  Dumbbell,
  Euro,
  FastForward,
  FileText,
  Globe,
  History,
  Landmark,
  LayoutDashboard,
  Newspaper,
  Search,
  Settings,
  ShoppingBag,
  Star,
  Target,
  Trophy,
  User,
  Users,
  Warehouse,
} from 'lucide-react';
import { Dialog, DialogContent } from '@/components/ui/Dialog';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { api } from '@/lib/api';
import { useCareerSession } from '@/lib/useCareer';
import { formatCurrency } from '@/lib/formatters';
import { cn } from '@/lib/utils';

const ROUTES = [
  { label: 'Overview Command Hub', href: '/', group: 'Club', icon: LayoutDashboard },
  { label: 'Squad', href: '/squad', group: 'Team', icon: Users },
  { label: 'Tactics', href: '/tactics', group: 'Team', icon: Target },
  { label: 'Training & Development', href: '/training', group: 'Team', icon: Dumbbell },
  { label: 'Matches & Live Hattrk', href: '/matches', group: 'Matchday', icon: Calendar },
  { label: 'Football Analytics', href: '/analytics', group: 'Matchday', icon: BarChart3 },
  { label: 'AI Intelligence Center', href: '/intelligence', group: 'Matchday', icon: Brain },
  { label: 'Transfers', href: '/transfers', group: 'Club', icon: ShoppingBag },
  { label: 'Global Transfer Market', href: '/world/transfers', group: 'World', icon: ShoppingBag },
  { label: 'Contracts', href: '/career/contract', group: 'Club', icon: FileText },
  { label: 'Staff', href: '/staff', group: 'Team', icon: Briefcase },
  { label: 'Facilities', href: '/facilities', group: 'Club', icon: Warehouse },
  { label: 'Finances', href: '/finances', group: 'Club', icon: Euro },
  { label: 'Board & Ownership', href: '/board', group: 'Club', icon: Landmark },
  { label: 'News & Press', href: '/news', group: 'Career', icon: Newspaper },
  { label: 'Manager Profile', href: '/career/profile', group: 'Career', icon: User },
  { label: 'Job Offers', href: '/career/offers', group: 'Career', icon: Briefcase },
  { label: 'Career History', href: '/career/history', group: 'History', icon: History },
  { label: 'Achievements', href: '/career/achievements', group: 'History', icon: Trophy },
  { label: 'World Leagues', href: '/world/leagues', group: 'World', icon: Trophy },
  { label: 'Competitions', href: '/world/competitions', group: 'World', icon: Award },
  { label: 'World Clubs', href: '/world/clubs', group: 'World', icon: Building2 },
  { label: 'Nations', href: '/world/nations', group: 'World', icon: Globe },
  { label: 'Hall of Fame', href: '/world/hall-of-fame', group: 'History', icon: Star },
  { label: 'Settings', href: '/settings/preferences', group: 'Settings', icon: Settings },
];

export function CommandPalette() {
  const router = useRouter();
  const { careerId } = useCareerSession();
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState('');
  const [players, setPlayers] = React.useState<any[]>([]);
  const [selectedIndex, setSelectedIndex] = React.useState(0);
  const [advancing, setAdvancing] = React.useState(false);

  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen((prev) => !prev);
      }
    };
    const onCustomOpen = () => setOpen(true);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('touchline:open-command-palette', onCustomOpen);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('touchline:open-command-palette', onCustomOpen);
    };
  }, []);

  React.useEffect(() => {
    if (!open) {
      setQuery('');
      setPlayers([]);
      setSelectedIndex(0);
    }
  }, [open]);

  React.useEffect(() => {
    let cancelled = false;
    if (!open || !careerId || query.trim().length < 2) {
      setPlayers([]);
      return;
    }
    const t = setTimeout(async () => {
      try {
        const res = await api.searchMarketPlayers(careerId, { q: query.trim(), pageSize: '5' });
        if (!cancelled) setPlayers(res.items || []);
      } catch {
        if (!cancelled) setPlayers([]);
      }
    }, 180);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [open, careerId, query]);

  const filteredRoutes = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return ROUTES.slice(0, 8);
    return ROUTES.filter(
      (r) => r.label.toLowerCase().includes(q) || r.group.toLowerCase().includes(q)
    ).slice(0, 8);
  }, [query]);

  const quickActions = React.useMemo(
    () =>
      careerId
        ? [
            { id: 'adv-1', label: 'Advance 1 Day', days: 1 },
            { id: 'adv-7', label: 'Advance 7 Days (1 Week)', days: 7 },
          ]
        : [],
    [careerId]
  );

  const totalItems = quickActions.length + filteredRoutes.length + players.length;

  const runAction = async (days: number) => {
    if (!careerId || advancing) return;
    setAdvancing(true);
    try {
      await api.advanceCareer(careerId, days);
      setOpen(false);
      router.refresh();
    } finally {
      setAdvancing(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (totalItems === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((i) => (i + 1) % totalItems);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((i) => (i - 1 + totalItems) % totalItems);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (selectedIndex < quickActions.length) {
        runAction(quickActions[selectedIndex].days);
      } else if (selectedIndex < quickActions.length + filteredRoutes.length) {
        const r = filteredRoutes[selectedIndex - quickActions.length];
        setOpen(false);
        router.push(r.href);
      } else {
        setOpen(false);
        router.push('/world/transfers');
      }
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-w-2xl p-0 overflow-hidden gap-0">
        <div className="flex items-center border-b border-white/10 px-5 pr-14">
          <Search className="h-4 w-4 mr-3 shrink-0" style={{ color: 'var(--club-primary)' }} />
          <Input
            autoFocus
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            onKeyDown={handleKeyDown}
            placeholder="Jump to page, search players, or advance simulation..."
            className="border-0 bg-transparent backdrop-blur-none focus-visible:ring-0 focus-visible:bg-transparent h-14 px-0 text-sm"
          />
          <Badge variant="outline" className="text-[10px] font-mono border-white/15 shrink-0">
            ESC
          </Badge>
        </div>

        <div className="max-h-[420px] overflow-y-auto custom-scrollbar-sm p-3 space-y-3">
          {quickActions.length > 0 && (
            <div>
              <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Quick Simulation
              </div>
              {quickActions.map((act, idx) => (
                <button
                  key={act.id}
                  type="button"
                  onClick={() => runAction(act.days)}
                  disabled={advancing}
                  className={cn(
                    'flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-sm transition-colors cursor-pointer',
                    selectedIndex === idx ? 'bg-white/10 text-foreground' : 'hover:bg-white/5 text-muted-foreground hover:text-foreground'
                  )}
                >
                  <span className="flex items-center gap-2.5">
                    <FastForward className="h-4 w-4" style={{ color: 'var(--club-primary)' }} />
                    {advancing ? 'Simulating...' : act.label}
                  </span>
                  <Badge variant="outline" className="text-[10px] border-white/15">Action</Badge>
                </button>
              ))}
            </div>
          )}

          {filteredRoutes.length > 0 && (
            <div>
              <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Navigation
              </div>
              {filteredRoutes.map((route, idx) => {
                const Icon = route.icon;
                const itemIdx = quickActions.length + idx;
                const isSelected = selectedIndex === itemIdx;
                return (
                  <button
                    key={route.href}
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      router.push(route.href);
                    }}
                    className={cn(
                      'flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-sm transition-colors cursor-pointer',
                      isSelected ? 'bg-white/10 text-foreground' : 'hover:bg-white/5 text-muted-foreground hover:text-foreground'
                    )}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="h-4 w-4" style={isSelected ? { color: 'var(--club-primary)' } : undefined} />
                      {route.label}
                    </span>
                    <span className="text-xs text-muted-foreground">{route.group}</span>
                  </button>
                );
              })}
            </div>
          )}

          {players.length > 0 && (
            <div>
              <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Players
              </div>
              {players.map((p, idx) => {
                const itemIdx = quickActions.length + filteredRoutes.length + idx;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      router.push('/world/transfers');
                    }}
                    className={cn(
                      'flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-sm transition-colors cursor-pointer',
                      selectedIndex === itemIdx ? 'bg-white/10 text-foreground' : 'hover:bg-white/5'
                    )}
                  >
                    <span className="flex items-center gap-2">
                      <span className="font-medium">{p.full_name}</span>
                      <Badge variant="outline" className="text-[10px] border-white/15">{p.position}</Badge>
                      <span className="text-xs text-muted-foreground">{p.club_name || 'Free Agent'}</span>
                    </span>
                    <span className="font-num text-xs font-semibold">
                      {p.overall} OVR · {formatCurrency(p.value || 0)}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
