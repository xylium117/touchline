'use client';

import * as React from 'react';
import { Swords } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/Dialog';
import { ClubButton } from '@/components/ui/TouchlineShell';

interface LiveTacticsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  liveSession: any;
  userClubId?: string;
  busy?: boolean;
  onApplyTactics: (patch: Record<string, string>) => Promise<void>;
  onMakeSub: (playerOut: string, playerIn: string) => Promise<void>;
}

export function LiveTacticsModal({
  open,
  onOpenChange,
  liveSession,
  busy = false,
}: LiveTacticsModalProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[95vw] w-[1400px] h-[90vh] flex flex-col p-0 overflow-hidden">
        <DialogHeader
          className="border-b border-white/10 px-6 py-4 pr-14 text-left shrink-0"
          style={{
            backgroundImage:
              'radial-gradient(ellipse 80% 120% at 90% 0%, color-mix(in srgb, var(--club-primary) 22%, transparent), transparent 70%)',
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <DialogTitle className="font-display text-xl font-bold flex items-center gap-2">
                <Swords className="h-5 w-5" style={{ color: 'var(--club-primary)' }} />
                Live Matchday Tactics &amp; Substitutions
              </DialogTitle>
              <DialogDescription className="mt-0.5 text-xs">
                Full tactical pitch, IP/OOP phases, player roles, and matchday substitutes (reserves excluded)
              </DialogDescription>
            </div>
            <ClubButton size="sm" disabled={busy || liveSession?.finished} onClick={() => onOpenChange(false)}>
              Return to Match
            </ClubButton>
          </div>
        </DialogHeader>

        <div className="flex-1 min-h-0 bg-background">
          {open && (
            <iframe
              src="/tactics?live=1"
              title="Live Matchday Tactics"
              className="w-full h-full border-0"
            />
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
