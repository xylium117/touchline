'use client';

import * as React from 'react';
import { motion } from 'framer-motion';
import { Clock, Play, FolderOpen, Settings, Save, Download, Upload, Trash2, AlertTriangle } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useGameStore } from '@/store';
import { formatDate } from '@/lib/formatters';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from '@/components/ui/Card';
import { StartGameModal } from '@/components/onboarding/StartGameModal';
import { TouchlineLogo } from '@/components/ui/TouchlineLogo';
import { api } from '@/lib/api';
import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/Dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/Select';
import { ScrollArea } from '@/components/ui/ScrollArea';
import { Badge } from '@/components/ui/Badge';
import { Separator } from '@/components/ui/Separator';
import { cn } from '@/lib/utils';

const optionCards = [
  {
    id: 'recent',
    icon: Clock,
    title: 'Most Recent',
    description: 'Continue your last saved career',
    variant: 'primary' as const,
    shortcut: '⌘R',
  },
  {
    id: 'start',
    icon: Play,
    title: 'Start Game',
    description: 'Begin a new career or create a club',
    variant: 'success' as const,
    shortcut: '⌘N',
  },
  {
    id: 'load',
    icon: FolderOpen,
    title: 'Load Game',
    description: 'Select from save slots or import',
    variant: 'secondary' as const,
    shortcut: '⌘O',
  },
  {
    id: 'settings',
    icon: Settings,
    title: 'Settings',
    description: 'Configure your Touchline experience',
    variant: 'outline' as const,
    shortcut: '⌘,',
  },
];

export default function OnboardingPage() {
  const router = useRouter();
  const { saveSlots, actions, _hasHydrated, isLoadingDatabase, club } = useGameStore();
  const [mounted, setMounted] = React.useState(false);
  const [showStartModal, setShowStartModal] = React.useState(false);
  const [showLoadDialog, setShowLoadDialog] = React.useState(false);
  const [selectedSlot, setSelectedSlot] = React.useState<number | null>(null);
  const [backendCareers, setBackendCareers] = React.useState<any[]>([]);

  React.useEffect(() => {
    setMounted(true);
    api.listCareers()
      .then((res) => setBackendCareers(res.careers || []))
      .catch(() => {});
  }, []);

  if (!mounted || !_hasHydrated || isLoadingDatabase) {
    return (
      <div className="flex h-screen items-center justify-center">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="flex flex-col items-center gap-4"
        >
          <motion.div
            className="h-12 w-12 rounded-full border-4 border-primary border-t-transparent"
            animate={{ rotate: 360 }}
            transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
          />
          <p className="text-muted-foreground">Loading Touchline...</p>
        </motion.div>
      </div>
    );
  }

  // Find most recent save with data
  const recentSave = saveSlots
    .filter((s) => s.data)
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())[0];
  const recentBackend = backendCareers[0];

  const handleLoadBackendCareer = (careerId: string) => {
    actions.setCareerId(careerId);
    router.push('/');
    router.refresh();
    setShowLoadDialog(false);
  };

  const handleRecentClick = () => {
    if (recentSave) {
      actions.loadFromSlot(recentSave.index);
      router.push('/');
      router.refresh();
    } else if (recentBackend) {
      handleLoadBackendCareer(recentBackend.id);
    }
  };

  const handleLoadSlot = (index: number) => {
    actions.loadFromSlot(index);
    router.push('/');
    router.refresh();
    setShowLoadDialog(false);
  };

  const handleImportSave = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const data = JSON.parse(event.target?.result as string);
        actions.importSave(data);
        router.push('/');
        router.refresh();
        setShowLoadDialog(false);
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
    <div className="min-h-screen bg-background relative overflow-hidden">
      {/* Animated background blobs */}
      <div className="fixed inset-0 -z-10 pointer-events-none overflow-hidden">
        <motion.div
          className="absolute -top-40 -right-40 h-80 w-80 rounded-full bg-primary/5 blur-3xl"
          animate={{ x: [0, 30, 0], y: [0, -30, 0] }}
          transition={{ duration: 15, repeat: Infinity, ease: 'easeInOut' }}
        />
        <motion.div
          className="absolute -bottom-40 -left-40 h-80 w-80 rounded-full bg-blue-400/5 blur-3xl"
          animate={{ x: [0, -25, 0], y: [0, 25, 0] }}
          transition={{ duration: 18, repeat: Infinity, ease: 'easeInOut', delay: 3 }}
        />
        <motion.div
          className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-96 w-96 rounded-full bg-primary/3 blur-3xl"
          animate={{ scale: [1, 1.1, 1], opacity: [0.3, 0.5, 0.3] }}
          transition={{ duration: 20, repeat: Infinity, ease: 'easeInOut' }}
        />
      </div>

      <StartGameModal isOpen={showStartModal} onClose={() => setShowStartModal(false)} />

      <main className="flex min-h-screen items-center justify-center p-6">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: 'easeOut' }}
          className="w-full max-w-4xl"
        >
          {/* Header */}
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.1 }}
            className="text-center mb-12"
          >
            <motion.div
              initial={{ scale: 0, rotate: -180 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ duration: 0.7, delay: 0.2, type: 'spring', stiffness: 100 }}
              className="inline-flex items-center justify-center mb-6"
            >
              <TouchlineLogo size={80} />
            </motion.div>
            <motion.h1
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 }}
              className="font-display text-4xl sm:text-5xl font-bold tracking-tight"
            >
              Touchline
            </motion.h1>
            <motion.p
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.4 }}
              className="mt-3 text-lg text-muted-foreground max-w-xl mx-auto"
            >
              Football Manager Career Simulator — Built with hattrk spatial match engine
            </motion.p>
          </motion.div>

          {/* Main Options Grid */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.2 }}
            className="grid gap-4 sm:grid-cols-2"
          >
            {optionCards.map((option, index) => (
              <motion.button
                key={option.id}
                layout
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: 0.3 + index * 0.08 }}
                whileHover={{ y: -4, scale: 1.01 }}
                whileTap={{ scale: 0.99 }}
                onClick={() => {
                  switch (option.id) {
                    case 'recent':
                      handleRecentClick();
                      break;
                    case 'start':
                      setShowStartModal(true);
                      break;
                    case 'load':
                      setShowLoadDialog(true);
                      break;
                    case 'settings':
                      router.push('/settings');
                      break;
                  }
                }}
                disabled={option.id === 'recent' && !recentSave && !recentBackend}
                className={cn(
                  'relative p-6 group glass-card transition-all duration-300',
                  'hover:border-primary/30 hover:shadow-[0_0_30px_rgba(var(--primary),0.1)]',
                  option.id === 'recent' && !recentSave && !recentBackend && 'opacity-50 cursor-not-allowed'
                )}
              >
                <div className="flex items-start gap-4">
                  <div
                    className={cn(
                      'flex h-14 w-14 items-center justify-center rounded-xl shrink-0 transition-colors',
                      option.variant === 'primary' && 'bg-primary/20 text-primary',
                      option.variant === 'success' && 'bg-success/20 text-success',
                      option.variant === 'secondary' && 'bg-secondary/50 text-secondary-foreground',
                      option.variant === 'outline' && 'border border-border/50 text-muted-foreground',
                      'group-hover:scale-110'
                    )}
                  >
                    <option.icon className="h-7 w-7" />
                  </div>
                  <div className="flex-1 text-left min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-display text-xl font-bold truncate">
                        {option.title}
                      </h3>
                      <span className="text-xs text-muted-foreground/60 font-mono hidden sm:inline">
                        {option.shortcut}
                      </span>
                    </div>
                    <p className="text-sm text-muted-foreground mt-1">{option.description}</p>
                    {option.id === 'recent' && recentSave && (
                      <div className="mt-3 flex items-center gap-2 text-xs text-muted-foreground">
                        <Badge variant="outline" className="text-xs">
                          {recentSave.club}
                        </Badge>
                        <span>•</span>
                        <span>{formatDate(recentSave.date)}</span>
                        <span>•</span>
                        <span>Season {recentSave.season}</span>
                        {recentSave.isAutoSave && (
                          <>
                            <span>•</span>
                            <Badge variant="secondary" className="text-xs">Auto</Badge>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                  <div className="opacity-0 group-hover:opacity-100 transition-opacity">
                    <span className="text-primary font-medium">→</span>
                  </div>
                </div>
              </motion.button>
            ))}
          </motion.div>

          {/* Version info */}
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.5, delay: 0.8 }}
            className="mt-12 text-center text-xs text-muted-foreground/50 font-mono"
          >
            Touchline v0.1.0 — 444 clubs, 10,000+ players from hattrk
          </motion.p>
        </motion.div>

        {/* Load Game Dialog */}
        <Dialog open={showLoadDialog} onOpenChange={setShowLoadDialog}>
          <DialogContent className="max-w-2xl max-h-[80vh]">
            <DialogHeader>
              <DialogTitle>Load Game</DialogTitle>
              <DialogDescription>
                Select a save slot to continue your career, or import a save file.
              </DialogDescription>
            </DialogHeader>
            <ScrollArea className="mt-4 max-h-[50vh]">
              <div className="space-y-3">
                {backendCareers.length > 0 && (
                  <div className="space-y-2 pb-2">
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Backend Careers (SQLite)</p>
                    {backendCareers.map((c) => (
                      <button
                        key={c.id}
                        onClick={() => handleLoadBackendCareer(c.id)}
                        className="w-full p-4 text-left glass-card transition-all hover:border-primary/40 hover:bg-primary/5 flex items-center justify-between gap-4"
                      >
                        <div className="min-w-0">
                          <p className="font-medium truncate">{c.name}</p>
                          <p className="text-sm text-muted-foreground">
                            {c.current_season} • {formatDate(c.current_date)}
                          </p>
                        </div>
                        <Badge variant="outline">Resume</Badge>
                      </button>
                    ))}
                  </div>
                )}
                {saveSlots.map((slot) => (
                  <motion.button
                    key={slot.index}
                    layout
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.3, delay: slot.index * 0.05 }}
                    onClick={() => handleLoadSlot(slot.index)}
                    disabled={!slot.data}
                    className={cn(
                      'w-full p-4 text-left glass-card transition-all',
                      'hover:border-primary/30 hover:bg-primary/5',
                      !slot.data && 'opacity-50 cursor-not-allowed'
                    )}
                  >
                    <div className="flex items-center justify-between gap-4">
                      <div className="flex items-center gap-4 flex-1 min-w-0">
                        <div
                          className={cn(
                            'flex h-12 w-12 items-center justify-center rounded-lg text-lg font-bold shrink-0',
                            slot.data ? 'bg-primary/20 text-primary' : 'bg-muted/50 text-muted-foreground'
                          )}
                        >
                          {slot.index + 1}
                        </div>
                        <div className="min-w-0">
                          <p className="font-medium truncate">
                            {slot.name || `Slot ${slot.index + 1}`}
                          </p>
                          {slot.data ? (
                            <p className="text-sm text-muted-foreground">
                              {slot.club} • Season {slot.season} • {formatDate(slot.date)}
                              {slot.isAutoSave && (
                                <Badge variant="secondary" className="ml-2 text-xs">Auto-save</Badge>
                              )}
                            </p>
                          ) : (
                            <p className="text-sm text-muted-foreground">Empty slot</p>
                          )}
                        </div>
                      </div>
                      {slot.data && (
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={(e) => handleDeleteSlot(slot.index, e)}
                          className="text-destructive hover:bg-destructive/10 opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  </motion.button>
                ))}
              </div>
            </ScrollArea>
            <Separator className="my-4" />
            <div className="space-y-3">
              <div className="relative">
                <input
                  type="file"
                  accept=".json"
                  onChange={handleImportSave}
                  className="sr-only"
                  id="import-save-file"
                />
                <Button
                  variant="outline"
                  className="w-full"
                  onClick={() => document.getElementById('import-save-file')?.click()}
                >
                  <Upload className="h-4 w-4 mr-2" />
                  Import Save File
                </Button>
              </div>
              <p className="text-center text-xs text-muted-foreground">
                Exports include: club, squad, staff, fixtures, results, manager profile, and settings.
              </p>
            </div>
          </DialogContent>
        </Dialog>
      </main>
    </div>
  );
}