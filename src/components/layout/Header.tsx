'use client';

import * as React from 'react';
import { Bell, User, ChevronDown, Sun, Moon, Monitor, AlertCircle, Mail, Calendar, Trophy, Briefcase, Search, Brain, Activity } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/Button';
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator } from '@/components/ui/DropdownMenu';
import { Separator } from '@/components/ui/Separator';
import { ScrollArea } from '@/components/ui/ScrollArea';
import { Badge } from '@/components/ui/Badge';
import { Avatar, AvatarFallback } from '@/components/ui/Avatar';
import { useRouter } from 'next/navigation';
import { useGameStore } from '@/store';
import { api } from '@/lib/api';
import { ClubLogo } from '@/components/club/ClubLogo';
import { formatDate } from '@/lib/formatters';

const notificationIcons: Record<string, React.ReactNode> = {
  match: <Trophy className="h-4 w-4 text-green-400" />,
  transfer: <Mail className="h-4 w-4 text-blue-400" />,
  injury: <AlertCircle className="h-4 w-4 text-red-400" />,
  contract: <Calendar className="h-4 w-4 text-yellow-400" />,
  board: <Trophy className="h-4 w-4 text-purple-400" />,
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
    gameSpeed,
    _hasHydrated,
    actions: { markNotificationRead, markAllNotificationsRead }
  } = useGameStore();

  const [inboxItems, setInboxItems] = React.useState<any[]>([]);
  const [inboxUnread, setInboxUnread] = React.useState(0);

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
    : notifications.filter(n => !n.isRead).length;

  const handleNotificationClick = async (n: any) => {
    if (activeCareerId && inboxItems.length > 0) {
      if (!n.isRead) {
        setInboxItems(prev => prev.map(m => m.id === n.id ? { ...m, is_read: 1 } : m));
        setInboxUnread(prev => Math.max(0, prev - 1));
        api.markInboxRead(activeCareerId, n.id).catch(() => {});
      }
      if (n.actionHref) router.push(n.actionHref);
    } else {
      markNotificationRead(n.id);
    }
  };
  const [theme, setTheme] = React.useState<'dark' | 'light' | 'system'>(settings?.theme || 'dark');
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  React.useEffect(() => {
    document.documentElement.classList.remove('light', 'dark');
    if (theme === 'system') {
      document.documentElement.classList.add(window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    } else {
      document.documentElement.classList.add(theme);
    }
  }, [theme]);

  const toggleTheme = () => {
    const themes: Array<'dark' | 'light' | 'system'> = ['dark', 'light', 'system'];
    const currentIndex = themes.indexOf(theme);
    const nextTheme = themes[(currentIndex + 1) % themes.length];
    setTheme(nextTheme);
    useGameStore.getState().actions.updateSettings({ theme: nextTheme });
  };

  return (
    <header
      className={cn(
        'fixed top-0 right-0 z-30 h-16 border-b glass-floating transition-all duration-300',
        sidebarOpen ? 'left-64' : 'left-20'
      )}
      style={club?.colors?.primary ? {
        borderBottom: `2px solid ${club.colors.primary}30`,
      } : undefined}
    >
      <div className="flex h-full items-center justify-between px-6">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-3">
            <div className="text-right">
              <p className="font-display font-bold text-lg font-num">{season}</p>
              <p className="text-xs text-muted-foreground font-num">{formatDate(currentDate)}</p>
            </div>
            <Separator orientation="vertical" className="h-8" />
            {club && (
              <div className="flex items-center gap-3">
                <ClubLogo
                  uniqueId={club.uniqueId}
                  shortName={club.shortName}
                  name={club.name}
                  colors={club.colors}
                  className="h-8 w-8 rounded-lg bg-white p-0.5"
                  textClassName="text-xs"
                />
                <div className="hidden sm:block">
                  <p className="font-medium truncate max-w-[150px]">{club.name}</p>
                  <p className="text-xs text-muted-foreground">{club.city}, {club.nation}</p>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => window.dispatchEvent(new Event('touchline:open-command-palette'))}
            className="hidden sm:inline-flex items-center gap-2 glass-subtle h-9 px-3 text-xs text-muted-foreground hover:text-foreground"
          >
            <Search className="h-3.5 w-3.5" />
            <span>Search or jump...</span>
            <kbd className="rounded bg-muted/70 px-1.5 py-0.5 text-[10px] font-num">Ctrl K</kbd>
          </Button>
          <div className="hidden md:flex items-center gap-2 text-sm text-muted-foreground">
            {mounted && _hasHydrated && (
              <span>Speed: {['⏸', '▶', '▶▶', '▶▶▶'][Math.min(3, gameSpeed)]}</span>
            )}
          </div>

          <Button
            variant="ghost"
            size="sm"
            onClick={() => router.push('/intelligence')}
            className="hidden lg:inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground"
          >
            <Brain className="h-4 w-4 text-primary" />
            <span>AI Center</span>
          </Button>
          <Button variant="ghost" size="icon" onClick={toggleTheme} aria-label="Toggle theme">
            {theme === 'dark' ? <Sun className="h-5 w-5" /> : theme === 'light' ? <Moon className="h-5 w-5" /> : <Monitor className="h-5 w-5" />}
          </Button>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="relative h-10 w-10 rounded-full">
                <Bell className="h-5 w-5" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-destructive text-[10px] font-bold text-destructive-foreground">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-80 max-h-96">
              <DropdownMenuLabel className="flex items-center justify-between">
                <span>Notifications</span>
                {unreadCount > 0 && (
                  <Button variant="ghost" size="sm" onClick={markAllNotificationsRead}>
                    Mark all read
                  </Button>
                )}
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <ScrollArea>
                {effectiveNotifications.length === 0 ? (
                  <div className="py-8 text-center text-muted-foreground">No notifications</div>
                ) : (
                  effectiveNotifications.slice(0, 20).map((notification: any) => (
                    <DropdownMenuItem
                      key={notification.id}
                      className={cn(
                        'flex flex-col items-start gap-1 p-3 cursor-pointer',
                        !notification.isRead && 'bg-accent/50'
                      )}
                      onClick={() => handleNotificationClick(notification)}
                      inset
                    >
                      <div className="flex items-start gap-2 w-full">
                        <div className="flex-shrink-0 mt-0.5 text-muted-foreground">
                          {notificationIcons[notification.type] || <Bell className="h-4 w-4" />}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-medium text-sm">{notification.title}</p>
                          <p className="text-xs text-muted-foreground line-clamp-1">{notification.message}</p>
                          <p className="text-[10px] text-muted-foreground/70 mt-1">
                            {formatDate(notification.date)}
                          </p>
                        </div>
                        {!notification.isRead && (
                          <div className="h-2 w-2 rounded-full bg-primary flex-shrink-0 mt-2" />
                        )}
                      </div>
                    </DropdownMenuItem>
                  ))
                )}
              </ScrollArea>
              {notifications.length > 20 && (
                <DropdownMenuSeparator />
              )}
              <DropdownMenuItem className="text-center text-sm text-muted-foreground">
                View all notifications
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="flex items-center gap-2 h-10 rounded-full">
                <Avatar className="h-8 w-8">
                  <AvatarFallback className="bg-primary/20 text-primary font-medium">
                    {managerProfile?.firstName?.[0] || 'M'}
                  </AvatarFallback>
                </Avatar>
                <span className="hidden sm:block font-medium">{managerProfile?.firstName || 'Manager'}</span>
                <ChevronDown className="h-4 w-4 hidden sm:block" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel className="font-normal">
                <div className="flex flex-col">
                  <span className="font-medium">{managerProfile?.firstName || 'Manager'}</span>
                  <span className="text-xs text-muted-foreground">{managerProfile?.nationality}</span>
                </div>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => router.push('/career/profile')}>
                <User className="h-4 w-4 mr-2" />
                Manager Profile
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => router.push('/world/health')}>
                <Activity className="h-4 w-4 mr-2" />
                World Health &amp; Saves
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