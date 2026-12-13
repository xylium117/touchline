'use client';

import * as React from 'react';
import {
  Bell, User, ChevronDown, Sun, Moon, Monitor, AlertCircle, Mail,
  Calendar, Trophy, Briefcase, Search, Brain, Activity, Sparkles
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/Button';
import {
  DropdownMenu, DropdownMenuTrigger, DropdownMenuContent,
  DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator
} from '@/components/ui/DropdownMenu';
import { ScrollArea } from '@/components/ui/ScrollArea';
import { Avatar, AvatarFallback } from '@/components/ui/Avatar';
import { useRouter } from 'next/navigation';
import { useGameStore } from '@/store';
import { api } from '@/lib/api';
import { ClubLogo } from '@/components/club/ClubLogo';
import { formatDate } from '@/lib/formatters';

const notificationIcons: Record<string, React.ReactNode> = {
  match: <Trophy className="h-4 w-4 text-emerald-400" />,
  transfer: <Mail className="h-4 w-4 text-sky-400" />,
  injury: <AlertCircle className="h-4 w-4 text-rose-400" />,
  contract: <Calendar className="h-4 w-4 text-amber-400" />,
  board: <Trophy className="h-4 w-4 text-violet-400" />,
  youth: <User className="h-4 w-4 text-orange-400" />,
  staff: <Briefcase className="h-4 w-4 text-indigo-400" />,
  general: <Bell className="h-4 w-4 text-muted-foreground" />,
};

interface HeaderProps {
  sidebarOpen: boolean;
}

export function Header({ sidebarOpen }: HeaderProps) {
  const router = useRouter();
  const {
    club,
    careerId: activeCareerId,
    currentDate,
    season,
    notifications,
    managerProfile,
    settings,
    actions: { markNotificationRead, markAllNotificationsRead },
  } = useGameStore();

  const [inboxItems, setInboxItems] = React.useState<any[]>([]);
  const [inboxUnread, setInboxUnread] = React.useState(0);
  const [theme, setTheme] = React.useState<'dark' | 'light' | 'system'>(settings?.theme || 'dark');

  React.useEffect(() => {
    if (!activeCareerId) {
      setInboxItems([]);
      setInboxUnread(0);
      return;
    }
    let cancelled = false;
    api.getInbox(activeCareerId)
      .then((res) => {
        if (!cancelled) {
          setInboxItems(res.messages || []);
          setInboxUnread(res.unreadCount ?? (res.messages || []).filter((m: any) => !m.is_read).length);
        }
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [activeCareerId, currentDate]);

  React.useEffect(() => {
    document.documentElement.classList.remove('light', 'dark');
    if (theme === 'system') {
      document.documentElement.classList.add(window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    } else {
      document.documentElement.classList.add(theme);
    }
  }, [theme]);

  const effectiveNotifications = React.useMemo(() => {
    if (activeCareerId && inboxItems.length > 0) {
      return inboxItems.map((m: any) => ({
        id: m.id,
        type: m.category || 'general',
        title: m.title,
        message: m.body,
        date: m.date,
        isRead: Boolean(m.is_read),
        actionHref: m.action_href,
      }));
    }
    return notifications;
  }, [activeCareerId, inboxItems, notifications]);

  const unreadCount = activeCareerId && inboxItems.length > 0
    ? inboxUnread
    : notifications.filter((n) => !n.isRead).length;

  const handleNotificationClick = async (n: any) => {
    if (activeCareerId && inboxItems.length > 0) {
      if (!n.isRead) {
        setInboxItems((prev) => prev.map((m) => (m.id === n.id ? { ...m, is_read: 1 } : m)));
        setInboxUnread((prev) => Math.max(0, prev - 1));
        api.markInboxRead(activeCareerId, n.id).catch(() => {});
      }
      if (n.actionHref) router.push(n.actionHref);
    } else {
      markNotificationRead(n.id);
    }
  };

  const toggleTheme = () => {
    const themes: Array<'dark' | 'light' | 'system'> = ['dark', 'light', 'system'];
    const nextTheme = themes[(themes.indexOf(theme) + 1) % themes.length];
    setTheme(nextTheme);
    useGameStore.getState().actions.updateSettings({ theme: nextTheme });
  };

  return (
    <header
      className={cn(
        'fixed top-3 right-3 z-30 h-16 rounded-2xl border border-white/10 bg-card/65 backdrop-blur-2xl shadow-xl transition-all duration-300',
        sidebarOpen ? 'left-[276px]' : 'left-[98px]'
      )}
      style={{
        boxShadow: '0 12px 32px -16px rgba(0,0,0,0.45), inset 0 1px 0 rgba(255,255,255,0.08)',
      }}
    >
      <div className="flex h-full items-center justify-between px-4 sm:px-5 gap-3">
        {/* Left: Club & Season Pill */}
        <div className="flex items-center gap-3 min-w-0">
          {club && (
            <div className="flex items-center gap-2.5 min-w-0">
              <ClubLogo
                uniqueId={club.uniqueId}
                shortName={club.shortName}
                name={club.name}
                colors={club.colors}
                className="h-8 w-8 rounded-xl bg-white p-0.5 shrink-0 shadow-sm"
                textClassName="text-xs"
              />
              <div className="hidden sm:block min-w-0">
                <p className="font-display font-bold text-sm truncate max-w-[160px]">{club.name}</p>
                <p className="text-[11px] text-muted-foreground truncate">{club.league || club.nation}</p>
              </div>
            </div>
          )}

          <div
            className="hidden md:flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-num"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--club-primary) 12%, transparent)',
              borderColor: 'color-mix(in srgb, var(--club-primary) 30%, transparent)',
            }}
          >
            <Calendar className="h-3.5 w-3.5" style={{ color: 'var(--club-primary)' }} />
            <span className="font-semibold">{season}</span>
            <span className="text-muted-foreground">·</span>
            <span className="text-muted-foreground">{formatDate(currentDate)}</span>
          </div>
        </div>

        {/* Right: Search, AI Center, Theme, Inbox, Profile */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => window.dispatchEvent(new Event('touchline:open-command-palette'))}
            className="hidden sm:inline-flex items-center gap-2 rounded-xl border-white/10 bg-white/[0.04] hover:bg-white/[0.08] h-9 px-3 text-xs text-muted-foreground hover:text-foreground"
          >
            <Search className="h-3.5 w-3.5" />
            <span>Jump...</span>
            <kbd className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-num">Ctrl K</kbd>
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={() => router.push('/intelligence')}
            className="hidden lg:inline-flex items-center gap-1.5 rounded-xl h-9 px-3 text-xs border-white/10 bg-white/[0.04] hover:bg-white/[0.09]"
          >
            <Sparkles className="h-3.5 w-3.5" style={{ color: 'var(--club-primary)' }} />
            <span>AI Center</span>
          </Button>

          <Button variant="ghost" size="icon" onClick={toggleTheme} className="h-9 w-9 rounded-xl" aria-label="Toggle theme">
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : theme === 'light' ? <Moon className="h-4 w-4" /> : <Monitor className="h-4 w-4" />}
          </Button>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="relative h-9 w-9 rounded-xl">
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span
                    className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 px-1 items-center justify-center rounded-full text-[10px] font-bold text-white"
                    style={{ backgroundColor: 'var(--club-primary)' }}
                  >
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-80 max-h-96 rounded-2xl">
              <DropdownMenuLabel className="flex items-center justify-between">
                <span>Inbox</span>
                {unreadCount > 0 && (
                  <Button variant="ghost" size="sm" onClick={markAllNotificationsRead}>
                    Mark all read
                  </Button>
                )}
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <ScrollArea className="max-h-72">
                {effectiveNotifications.length === 0 ? (
                  <div className="py-8 text-center text-sm text-muted-foreground">All caught up</div>
                ) : (
                  effectiveNotifications.slice(0, 20).map((n: any) => (
                    <DropdownMenuItem
                      key={n.id}
                      className={cn('flex flex-col items-start gap-1 p-3 cursor-pointer', !n.isRead && 'bg-accent/50')}
                      onClick={() => handleNotificationClick(n)}
                      inset
                    >
                      <div className="flex items-start gap-2 w-full">
                        <div className="shrink-0 mt-0.5">{notificationIcons[n.type] || <Bell className="h-4 w-4" />}</div>
                        <div className="flex-1 min-w-0">
                          <p className="font-medium text-xs">{n.title}</p>
                          <p className="text-[11px] text-muted-foreground line-clamp-1">{n.message}</p>
                          <p className="text-[10px] text-muted-foreground/70 mt-0.5 font-num">{formatDate(n.date)}</p>
                        </div>
                      </div>
                    </DropdownMenuItem>
                  ))
                )}
              </ScrollArea>
            </DropdownMenuContent>
          </DropdownMenu>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="flex items-center gap-2 h-9 rounded-xl px-2">
                <Avatar className="h-7 w-7">
                  <AvatarFallback
                    className="text-xs font-bold text-white"
                    style={{ backgroundColor: 'var(--club-primary)' }}
                  >
                    {managerProfile?.firstName?.[0] || 'M'}
                  </AvatarFallback>
                </Avatar>
                <span className="hidden sm:block text-xs font-semibold">{managerProfile?.firstName || 'Manager'}</span>
                <ChevronDown className="h-3.5 w-3.5 hidden sm:block text-muted-foreground" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56 rounded-2xl">
              <DropdownMenuLabel className="font-normal">
                <div className="flex flex-col">
                  <span className="font-semibold text-sm">{managerProfile?.firstName || 'Manager'}</span>
                  <span className="text-xs text-muted-foreground">{managerProfile?.nationality}</span>
                </div>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => router.push('/career/profile')}>
                <User className="h-4 w-4 mr-2" /> Manager Profile
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => router.push('/intelligence')}>
                <Brain className="h-4 w-4 mr-2" /> AI Intelligence
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => router.push('/world/health')}>
                <Activity className="h-4 w-4 mr-2" /> World Health &amp; Saves
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => router.push('/settings/preferences')}>
                Preferences
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="text-destructive" onClick={() => useGameStore.getState().actions.saveCareer()}>
                Save Career
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </header>
  );
}
