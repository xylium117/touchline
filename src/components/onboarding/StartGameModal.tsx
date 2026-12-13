'use client';

import * as React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Briefcase, PlusCircle, ArrowRight, Sparkles, Check } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { ClubButton } from '@/components/ui/TouchlineShell';

interface StartGameModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function StartGameModal({ isOpen, onClose }: StartGameModalProps) {
  const router = useRouter();

  const handleSelect = (mode: 'career' | 'create-club') => {
    onClose();
    if (mode === 'career') {
      router.push('/career/leagues');
    } else {
      router.push('/career/create-club');
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/70 backdrop-blur-md"
            onClick={onClose}
            aria-hidden="true"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 18 }}
            transition={{ type: 'spring', damping: 28, stiffness: 320 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-none"
          >
            <div className="relative w-full max-w-4xl pointer-events-auto rounded-3xl border border-white/15 bg-card/85 backdrop-blur-2xl p-6 sm:p-8 shadow-2xl overflow-hidden">
              {/* Top specular hairline */}
              <div
                className="pointer-events-none absolute inset-x-0 top-0 h-[2px]"
                style={{
                  background: 'linear-gradient(90deg, transparent, #10b981, #3b82f6, transparent)',
                }}
              />

              <button
                type="button"
                onClick={onClose}
                className="absolute right-5 top-5 z-10 flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-white/5 text-muted-foreground hover:bg-white/15 hover:text-foreground transition-colors cursor-pointer"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>

              <div className="mb-6 pr-10">
                <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-emerald-400 mb-2">
                  <Sparkles className="h-3 w-3" /> Choose Your Path
                </div>
                <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
                  Start New Game
                </h2>
                <p className="text-sm text-muted-foreground mt-1">
                  Enter the Touchline football universe as head coach of a real club or found your own dynasty.
                </p>
              </div>

              <div className="grid gap-5 md:grid-cols-2">
                {/* Career Mode */}
                <motion.div
                  whileHover={{ y: -3 }}
                  whileTap={{ scale: 0.99 }}
                  role="button"
                  tabIndex={0}
                  onClick={() => handleSelect('career')}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleSelect('career');
                    }
                  }}
                  className="group relative flex flex-col rounded-2xl border border-white/15 bg-white/[0.03] hover:bg-white/[0.06] hover:border-emerald-400/40 p-6 transition-all cursor-pointer overflow-hidden"
                >
                  <div
                    className="pointer-events-none absolute inset-x-0 top-0 h-[2px] opacity-80"
                    style={{ background: 'linear-gradient(90deg, #10b981, transparent 85%)' }}
                  />
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 mb-4">
                    <Briefcase className="h-6 w-6" />
                  </div>
                  <h3 className="font-display text-xl font-bold mb-2">Career Mode</h3>
                  <p className="text-xs sm:text-sm text-muted-foreground mb-5 flex-1">
                    Take charge of an existing club with authentic Hattrk squads, live AI rival clubs, transfers, and continental competitions.
                  </p>
                  <ul className="space-y-2 text-xs text-muted-foreground mb-6">
                    {['Select from 6 major football leagues', '444 authentic clubs & 10,000+ players', 'Full manager creation & tactical suite'].map(
                      (item) => (
                        <li key={item} className="flex items-center gap-2">
                          <Check className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                          <span>{item}</span>
                        </li>
                      )
                    )}
                  </ul>
                  <ClubButton className="w-full justify-between" size="lg">
                    <span>Launch Career Setup</span>
                    <ArrowRight className="h-4 w-4" />
                  </ClubButton>
                </motion.div>

                {/* Create a Club */}
                <motion.div
                  whileHover={{ y: -3 }}
                  whileTap={{ scale: 0.99 }}
                  role="button"
                  tabIndex={0}
                  onClick={() => handleSelect('create-club')}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleSelect('create-club');
                    }
                  }}
                  className="group relative flex flex-col rounded-2xl border border-white/15 bg-white/[0.03] hover:bg-white/[0.06] hover:border-blue-400/40 p-6 transition-all cursor-pointer overflow-hidden"
                >
                  <div
                    className="pointer-events-none absolute inset-x-0 top-0 h-[2px] opacity-80"
                    style={{ background: 'linear-gradient(90deg, #3b82f6, transparent 85%)' }}
                  />
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-500/15 border border-blue-500/30 text-blue-400 mb-4">
                    <PlusCircle className="h-6 w-6" />
                  </div>
                  <h3 className="font-display text-xl font-bold mb-2">Create a Club</h3>
                  <p className="text-xs sm:text-sm text-muted-foreground mb-5 flex-1">
                    Build your own football club from scratch. Design the crest, club palette, stadium, and starting budget.
                  </p>
                  <ul className="space-y-2 text-xs text-muted-foreground mb-6">
                    {['Custom crest & club color identity', 'Stadium & training facility designer', 'Custom starting reputation & budget'].map(
                      (item) => (
                        <li key={item} className="flex items-center gap-2">
                          <Check className="h-3.5 w-3.5 text-blue-400 shrink-0" />
                          <span>{item}</span>
                        </li>
                      )
                    )}
                  </ul>
                  <ClubButton variant="glass" className="w-full justify-between" size="lg">
                    <span>Create Custom Club</span>
                    <ArrowRight className="h-4 w-4" />
                  </ClubButton>
                </motion.div>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
