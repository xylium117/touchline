'use client';

import * as React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Briefcase, PlusCircle, ArrowRight } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import { Card, CardContent } from '@/components/ui/Card';
import { cn } from '@/lib/utils';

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
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm"
            onClick={onClose}
            aria-hidden="true"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            transition={{ type: 'spring', damping: 25, stiffness: 300 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
          >
            <div className="w-full max-w-4xl">
              <div className="relative">
                <button
                  onClick={onClose}
                  className="absolute right-4 top-4 z-10 p-2 rounded-full bg-card/80 backdrop-blur-sm hover:bg-accent transition-colors"
                  aria-label="Close modal"
                >
                  <X className="h-5 w-5" />
                </button>

                <div className="grid gap-6 md:grid-cols-2">
                  {/* Career Mode Card */}
                  <motion.div
                    layout
                    role="button"
                    tabIndex={0}
                    whileHover={{ y: -4, scale: 1.01 }}
                    whileTap={{ scale: 0.99 }}
                    onClick={() => handleSelect('career')}
                    onKeyDown={event => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        handleSelect('career');
                      }
                    }}
                    className={cn(
                      'relative h-full min-h-[320px] p-8 flex flex-col cursor-pointer text-left',
                      'glass-card border-2 transition-all duration-300',
                      'hover:border-primary/50 hover:shadow-[0_0_40px_rgba(var(--primary),0.15)]'
                    )}
                  >
                    <div className="flex items-start justify-between mb-6">
                      <div className="flex items-center gap-3 p-3 rounded-xl bg-primary/20 text-primary">
                        <Briefcase className="h-8 w-8" />
                      </div>
                    </div>
                    <h3 className="font-display text-2xl font-bold mb-3">Career Mode</h3>
                    <p className="text-muted-foreground mb-6 flex-1">
                      Take charge of an existing club. Choose your leagues, create your manager,
                      and lead a real team to glory with authentic squad data from hattrk.
                    </p>
                    <div className="space-y-3 text-sm">
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <span className="w-5 h-5 rounded-full border border-primary/50 flex items-center justify-center">
                          <span className="w-2.5 h-2.5 rounded-full bg-primary" />
                        </span>
                        Select from 6 major leagues
                      </div>
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <span className="w-5 h-5 rounded-full border border-primary/50 flex items-center justify-center">
                          <span className="w-2.5 h-2.5 rounded-full bg-primary" />
                        </span>
                        444 real clubs available
                      </div>
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <span className="w-5 h-5 rounded-full border border-primary/50 flex items-center justify-center">
                          <span className="w-2.5 h-2.5 rounded-full bg-primary" />
                        </span>
                        Full manager creation suite
                      </div>
                    </div>
                    <div className="mt-auto pt-6 border-t border-border/50">
                      <Button className="w-full justify-between" variant="default" size="lg">
                        <span>Start Career</span>
                        <ArrowRight className="h-5 w-5" />
                      </Button>
                    </div>
                  </motion.div>

                  {/* Create a Club Card */}
                  <motion.div
                    layout
                    role="button"
                    tabIndex={0}
                    whileHover={{ y: -4, scale: 1.01 }}
                    whileTap={{ scale: 0.99 }}
                    onClick={() => handleSelect('create-club')}
                    onKeyDown={event => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        handleSelect('create-club');
                      }
                    }}
                    className={cn(
                      'relative h-full min-h-[320px] p-8 flex flex-col cursor-pointer text-left',
                      'glass-card border-2 transition-all duration-300',
                      'hover:border-success/50 hover:shadow-[0_0_40px_rgba(var(--success),0.15)]'
                    )}
                  >
                    <div className="flex items-start justify-between mb-6">
                      <div className="flex items-center gap-3 p-3 rounded-xl bg-success/20 text-success">
                        <PlusCircle className="h-8 w-8" />
                      </div>
                    </div>
                    <h3 className="font-display text-2xl font-bold mb-3">Create a Club</h3>
                    <p className="text-muted-foreground mb-6 flex-1">
                      Build your own club from the ground up. Design the badge, choose colors,
                      pick a stadium, set finances, and write your own history.
                    </p>
                    <div className="space-y-3 text-sm">
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <span className="w-5 h-5 rounded-full border border-success/50 flex items-center justify-center">
                          <span className="w-2.5 h-2.5 rounded-full bg-success" />
                        </span>
                        Custom badge & colors
                      </div>
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <span className="w-5 h-5 rounded-full border border-success/50 flex items-center justify-center">
                          <span className="w-2.5 h-2.5 rounded-full bg-success" />
                        </span>
                        Stadium & facilities designer
                      </div>
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <span className="w-5 h-5 rounded-full border border-success/50 flex items-center justify-center">
                          <span className="w-2.5 h-2.5 rounded-full bg-success" />
                        </span>
                        Set starting reputation & budget
                      </div>
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <span className="w-5 h-5 rounded-full border border-success/50 flex items-center justify-center">
                          <span className="w-2.5 h-2.5 rounded-full bg-success" />
                        </span>
                        Join any league system
                      </div>
                    </div>
                    <div className="mt-auto pt-6 border-t border-border/50">
                      <Button className="w-full justify-between" variant="success" size="lg">
                        <span>Create Club</span>
                        <ArrowRight className="h-5 w-5" />
                      </Button>
                    </div>
                  </motion.div>
                </div>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}