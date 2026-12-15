'use client';

import * as React from 'react';
import { motion } from 'framer-motion';
import {
  Clock,
  Play,
  FolderOpen,
  Settings,
  Upload,
  Trash2,
  ArrowRight,
  Sparkles,
  Cpu,
  Globe,
  Shield,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useGameStore } from '@/store';
import { formatDate } from '@/lib/formatters';
import { Button } from '@/components/ui/Button';
import { StartGameModal } from '@/components/onboarding/StartGameModal';
import { TouchlineLogo } from '@/components/ui/TouchlineLogo';
import { api } from '@/lib/api';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/Dialog';
import { ScrollArea } from '@/components/ui/ScrollArea';
import { Badge } from '@/components/ui/Badge';
import { Separator } from '@/components/ui/Separator';
import { cn } from '@/lib/utils';

const optionCards = [
  {
    id: 'start',
    icon: Play,
    title: 'New Career',
    description: 'Take over any of 444 clubs across the live football universe',
    accent: '#10b981',
    shortcut: '⌘N',
  },
  {
    id: 'recent',
    icon: Clock,
    title: 'Continue Career',
    description: 'Jump straight back into your most recent save',
    accent: '#3b82f6',
    shortcut: '⌘R',
  },
  {
    id: 'load',
    icon: FolderOpen,
    title: 'Load & Import',
    description: 'Browse SQLite backend careers, local slots, or JSON saves',
    accent: '#8b5cf6',
    shortcut: '⌘O',
  },
  {
    id: 'settings',
    icon: Settings,
    title: 'Preferences',
    description: 'Configure theme, audio, match speed, and simulation data',
    accent: '#f59e0b',
    shortcut: '⌘,',
  },
];

export default function OnboardingPage() {
  const router = useRouter();
  const { saveSlots, actions, _hasHydrated, isLoadingDatabase } = useGameStore();
  const [mounted, setMounted] = React.useState(false);
  const [showStartModal, setShowStartModal] = React.useState(false);
  const [showLoadDialog, setShowLoadDialog] = React.useState(false);
  const [backendCareers, setBackendCareers] = React.useState<any[]>([]);

  React.useEffect(() => {
    setMounted(true);
    api
      .listCareers()
      .then((res) => setBackendCareers(res.careers || []))
      .catch(() => {});
  }, []);

  if (!mounted || !_hasHydrated || isLoadingDatabase) {
    return (
      <div className="flex h-screen items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-4">
          <motion.div
            className="h-12 w-12 rounded-full border-4 border-emerald-500 border-t-transparent"
            animate={{ rotate: 360 }}
            transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
          />
          <p className="text-sm text-muted-foreground font-medium">Initializing Touchline Engine...</p>
        </div>
      </div>
    );
  }

  const recentSave = saveSlots
    .filter((s) => s.data)
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())[0];
  const recentBackend = backendCareers[0];

  const ensureBackendForCurrentClub = async (preferredCareerId?: string) => {
    const store = useGameStore.getState();
    const activeClub = store.club;
    if (preferredCareerId) {
      await handleLoadBackendCareer(preferredCareerId);
      return;
    }
    if (store.careerId) {
      await handleLoadBackendCareer(store.careerId);
      return;
    }
    try {
      const list = await api.listCareers();
      const careers = list.careers || [];
      const matched =
        (activeClub && careers.find((c: any) => String(c.name || '').toLowerCase().includes(activeClub.name.toLowerCase()))) ||
        careers[0];
      if (matched?.id) {
        await handleLoadBackendCareer(matched.id);
        return;
      }
      if (activeClub) {
        const mgr = store.managerProfile;
        const created = await api.createCareer({
          name: `${activeClub.name} Career`,
          clubName: activeClub.name,
          managerFirstName: mgr?.firstName || 'Manager',
          managerLastName: mgr?.lastName || 'One',
          managerNationality: mgr?.nationality || 'England',
          preferredFormation: mgr?.preferredFormation || '4-3-3',
          tacticalStyle: (mgr as any)?.tacticalStyle || 'Balanced',
          coachingLicense: mgr?.coachingLicense || 'Continental Pro',
        });
        if (created?.career_id) {
          actions.setCareerId(created.career_id);
        }
      }
    } catch {
      // Backend optional fallback
    }
    router.push('/');
    router.refresh();
    setShowLoadDialog(false);
  };

  const handleLoadBackendCareer = async (careerId: string) => {
    actions.setCareerId(careerId);
    try {
      const ov = await api.getCareerOverview(careerId);
      const store = useGameStore.getState();
      if (ov?.meta?.current_date) {
        actions.setCurrentDate(ov.meta.current_date);
      }
      if (ov?.club) {
        const matched =
          store.clubs.find((c) => c.id === ov.club.id || c.name.toLowerCase() === String(ov.club.name || '').toLowerCase()) ||
          {
            id: ov.club.id,
            uniqueId: ov.club.unique_id ?? null,
            name: ov.club.name,
            shortName: ov.club.short_name || String(ov.club.name || 'CLB').slice(0, 3).toUpperCase(),
            city: ov.club.city || '',
            nation: ov.club.nation || '',
            league: ov.club.league_name || '',
            reputation: ov.club.reputation || 75,
            colors: {
              primary: ov.club.primary_color || '#10b981',
              secondary: ov.club.secondary_color || '#3b82f6',
              tertiary: '#f59e0b',
            },
            finances: {
              balance: ov.club.balance ?? 0,
              transferBudget: ov.club.transfer_budget ?? 0,
              wageBudget: ov.club.wage_budget ?? 0,
            },
            stadium: {
              name: ov.club.stadium_name || 'Stadium',
              capacity: ov.club.stadium_capacity || 35000,
            },
          };
        actions.selectClub(matched as any);
        await actions.refreshSquad().catch(() => {});
      }
    } catch {
      // Fallback to local state if backend overview fails
    }
    router.push('/');
    router.refresh();
    setShowLoadDialog(false);
  };

  const handleRecentClick = async () => {
    if (recentBackend) {
      await handleLoadBackendCareer(recentBackend.id);
    } else if (recentSave) {
      actions.loadFromSlot(recentSave.index);
      await ensureBackendForCurrentClub();
    }
  };

  const handleLoadSlot = async (index: number) => {
    actions.loadFromSlot(index);
    const slotClub = useGameStore.getState().club;
    const matchedBackend = slotClub
      ? backendCareers.find((c: any) => String(c.name || '').toLowerCase().includes(slotClub.name.toLowerCase()))
      : recentBackend;
    await ensureBackendForCurrentClub(matchedBackend?.id);
  };

  const handleImportSave = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const data = JSON.parse(event.target?.result as string);
        actions.importSave(data);
        await ensureBackendForCurrentClub();
      } catch {
        alert('Invalid save file');
      }
    };
    reader.readAsText(file);
  };

  const handleDeleteSlot = (index: number, e: React.MouseEvent) => {
    e.stopPropagation();
    if (confirm('Delete this save slot? This cannot be undone.')) {
      actions.deleteSlot(index);
    }
  };

  return (
    <div className="min-h-screen bg-background relative overflow-hidden flex items-center justify-center p-6">
      {/* Cinematic Animated Glass Orbs */}
      <div className="fixed inset-0 -z-10 pointer-events-none overflow-hidden">
        <motion.div
          className="absolute -top-40 -right-32 h-[540px] w-[540px] rounded-full bg-emerald-500/15 blur-[130px]"
          animate={{ x: [0, 35, 0], y: [0, -30, 0], scale: [1, 1.08, 1] }}
          transition={{ duration: 15, repeat: Infinity, ease: 'easeInOut' }}
        />
        <motion.div
          className="absolute -bottom-44 -left-32 h-[520px] w-[520px] rounded-full bg-blue-500/15 blur-[130px]"
          animate={{ x: [0, -30, 0], y: [0, 28, 0], scale: [1, 1.06, 1] }}
          transition={{ duration: 18, repeat: Infinity, ease: 'easeInOut', delay: 2 }}
        />
        <div
          className="absolute inset-0 opacity-[0.03]"
          style={{
            backgroundImage:
              'linear-gradient(to right, currentColor 1px, transparent 1px), linear-gradient(to bottom, currentColor 1px, transparent 1px)',
            backgroundSize: '44px 44px',
          }}
        />
      </div>

      <StartGameModal isOpen={showStartModal} onClose={() => setShowStartModal(false)} />

      <div className="w-full max-w-5xl">
        {/* Hero Glass Monolith */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          className="relative overflow-hidden rounded-3xl border border-white/10 bg-card/60 backdrop-blur-2xl p-8 sm:p-10 shadow-2xl mb-6 text-center"
        >
          <div
            className="pointer-events-none absolute inset-x-0 top-0 h-[2px]"
            style={{
              background: 'linear-gradient(90deg, transparent, #10b981, #3b82f6, transparent)',
            }}
          />
          <motion.div
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.5, type: 'spring', stiffness: 180 }}
            className="inline-flex items-center justify-center mb-5"
          >
            <TouchlineLogo size={76} />
          </motion.div>
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-emerald-400 mb-3">
            <Sparkles className="h-3 w-3" />
            Hattrk Spatial Engine • AI Intelligence v2
          </div>
          <h1 className="font-display text-4xl sm:text-6xl font-bold tracking-tight">
            Touchline
          </h1>
          <p className="mt-3 text-sm sm:text-base text-muted-foreground max-w-xl mx-auto">
            Next-generation football management simulator with real-time spatial matches, autonomous AI clubs, and deep tactical analytics.
          </p>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-1">
              <Globe className="h-3.5 w-3.5 text-emerald-400" /> 444 Clubs & 10,000+ Players
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-1">
              <Cpu className="h-3.5 w-3.5 text-blue-400" /> 7 Autonomous AI Agents
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-1">
              <Shield className="h-3.5 w-3.5 text-violet-400" /> Dynamic Club-Color Glass UI
            </span>
          </div>
        </motion.div>

        {/* Action Cards */}
        <div className="grid gap-4 sm:grid-cols-2">
          {optionCards.map((option, index) => {
            const disabled = option.id === 'recent' && !recentSave && !recentBackend;
            return (
              <motion.button
                key={option.id}
                type="button"
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.38, delay: 0.1 + index * 0.06 }}
                whileHover={disabled ? undefined : { y: -3 }}
                whileTap={disabled ? undefined : { scale: 0.99 }}
                disabled={disabled}
                onClick={() => {
                  if (option.id === 'recent') handleRecentClick();
                  else if (option.id === 'start') setShowStartModal(true);
                  else if (option.id === 'load') setShowLoadDialog(true);
                  else if (option.id === 'settings') router.push('/settings');
                }}
                className={cn(
                  'group relative overflow-hidden rounded-2xl border border-white/10 bg-card/55 backdrop-blur-xl p-6 text-left transition-all shadow-lg',
                  !disabled && 'hover:border-white/25 cursor-pointer',
                  disabled && 'opacity-45 cursor-not-allowed'
                )}
              >
                <div
                  className="pointer-events-none absolute inset-x-0 top-0 h-[1.5px] opacity-70"
                  style={{
                    background: `linear-gradient(90deg, ${option.accent}, transparent 80%)`,
                  }}
                />
                <div className="flex items-start gap-4">
                  <div
                    className="flex h-12 w-12 items-center justify-center rounded-xl shrink-0 border border-white/10 transition-transform group-hover:scale-105"
                    style={{
                      backgroundColor: `${option.accent}22`,
                      color: option.accent,
                    }}
                  >
                    <option.icon className="h-6 w-6" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-display text-lg font-bold tracking-tight">
                        {option.title}
                      </h3>
                      <span className="text-[11px] text-muted-foreground/60 font-mono">
                        {option.shortcut}
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm text-muted-foreground mt-1">
                      {option.description}
                    </p>
                    {option.id === 'recent' && (recentSave || recentBackend) && (
                      <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs">
                        <Badge variant="outline" className="text-[11px]">
                          {recentSave ? recentSave.club : recentBackend?.name}
                        </Badge>
                        <span className="text-muted-foreground">
                          {recentSave
                            ? `Season ${recentSave.season}`
                            : recentBackend?.current_season}
                        </span>
                      </div>
                    )}
                  </div>
                  <ArrowRight className="h-4 w-4 text-muted-foreground opacity-0 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all self-center" />
                </div>
              </motion.button>
            );
          })}
        </div>
      </div>

      {/* Load Game Dialog */}
      <Dialog open={showLoadDialog} onOpenChange={setShowLoadDialog}>
        <DialogContent className="max-w-2xl max-h-[80vh] glass-modal border-white/15">
          <DialogHeader>
            <DialogTitle className="font-display text-xl">Load Career</DialogTitle>
            <DialogDescription>
              Resume a live SQLite backend career, select a local slot, or import a JSON save.
            </DialogDescription>
          </DialogHeader>
          <ScrollArea className="mt-4 max-h-[50vh]">
            <div className="space-y-3 pr-2">
              {backendCareers.length > 0 && (
                <div className="space-y-2 pb-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Live Backend Careers
                  </p>
                  {backendCareers.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => handleLoadBackendCareer(c.id)}
                      className="w-full p-4 text-left rounded-2xl border border-white/10 bg-white/5 hover:bg-white/10 transition-all flex items-center justify-between gap-4 cursor-pointer"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold truncate">{c.name}</p>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          {c.current_season} • {formatDate(c.current_date)}
                        </p>
                      </div>
                      <Badge variant="outline">Resume</Badge>
                    </button>
                  ))}
                </div>
              )}

              {saveSlots.map((slot) => (
                <button
                  key={slot.index}
                  type="button"
                  onClick={() => handleLoadSlot(slot.index)}
                  disabled={!slot.data}
                  className={cn(
                    'group w-full p-4 text-left rounded-2xl border border-white/10 bg-white/5 transition-all flex items-center justify-between gap-4',
                    slot.data ? 'hover:bg-white/10 cursor-pointer' : 'opacity-45 cursor-not-allowed'
                  )}
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/10 font-display font-bold text-sm shrink-0">
                      {slot.index + 1}
                    </div>
                    <div className="min-w-0">
                      <p className="font-semibold truncate">{slot.name || `Slot ${slot.index + 1}`}</p>
                      {slot.data ? (
                        <p className="text-xs text-muted-foreground">
                          {slot.club} • Season {slot.season} • {formatDate(slot.date)}
                        </p>
                      ) : (
                        <p className="text-xs text-muted-foreground">Empty slot</p>
                      )}
                    </div>
                  </div>
                  {slot.data && (
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={(e) => handleDeleteSlot(slot.index, e)}
                      className="text-destructive hover:bg-destructive/10"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </button>
              ))}
            </div>
          </ScrollArea>
          <Separator className="my-4 bg-white/10" />
          <div>
            <input
              type="file"
              accept=".json"
              onChange={handleImportSave}
              className="sr-only"
              id="import-save-file"
            />
            <Button
              variant="outline"
              className="w-full rounded-xl"
              onClick={() => document.getElementById('import-save-file')?.click()}
            >
              <Upload className="h-4 w-4 mr-2" />
              Import Save File (.json)
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
