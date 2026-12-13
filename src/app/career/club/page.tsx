'use client';

import * as React from 'react';
import { motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, Building2, MapPin, Trophy, Users, Star, Loader2, Search, Check } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useGameStore } from '@/store';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Separator } from '@/components/ui/Separator';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/Select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/Dialog';
import { Input } from '@/components/ui/Input';
import { Label } from '@/components/ui/Label';
import { cn } from '@/lib/utils';
import { NextButton } from '@/components/ui/NextButton';
import { ClubLogo } from '@/components/club/ClubLogo';

// Returns black or white text based on W3C perceived luminance of a hex background
function getContrastColor(hex: string): string {
  try {
    const h = hex.replace('#', '');
    const r = parseInt(h.slice(0, 2), 16);
    const g = parseInt(h.slice(2, 4), 16);
    const b = parseInt(h.slice(4, 6), 16);
    return 0.299 * r + 0.587 * g + 0.114 * b > 160 ? '#000000' : '#ffffff';
  } catch { return '#ffffff'; }
}

interface ClubData {
  id: string;
  name: string;
  shortName: string;
  city: string;
  nation: string;
  reputation: number;
  colors: { primary: string; secondary: string; tertiary: string };
  finances: { balance: number; transferBudget: number; wageBudget: number };
  stadium: { name: string; capacity: number };
  league?: string;
  uniqueId?: number | null;
}

export default function ClubSelectionPage() {
  const router = useRouter();
  const { clubs, selectedLeagues, club: storedClub, actions, managerProfile, isLoadingDatabase } = useGameStore();
  const [mounted, setMounted] = React.useState(false);
  const [selectedClub, setSelectedClub] = React.useState<ClubData | null>(null);
  const [searchQuery, setSearchQuery] = React.useState('');
  const [filterLeague, setFilterLeague] = React.useState<string>('all');
  const [searchCollapsed, setSearchCollapsed] = React.useState(false);
  const [filterOpen, setFilterOpen] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  // Scrolling past the search bar swaps it for a sticky trigger.
  // The bar keeps its height and simply scrolls away, so the list container never
  // resizes and the scrollbar doesn't jump while the bar hands over to the pill.
  const searchBarRef = React.useRef<HTMLDivElement | null>(null);
  const handleListScroll = (event: React.UIEvent<HTMLDivElement>) => {
    const barHeight = searchBarRef.current?.offsetHeight ?? 120;
    setSearchCollapsed(event.currentTarget.scrollTop >= barHeight - 8);
  };

  // Remember a club already picked on a previous visit
  React.useEffect(() => {
    if (selectedClub || !storedClub) return;
    const match = clubs.find(c => c.id === storedClub.id);
    if (match) setSelectedClub(match as unknown as ClubData);
  }, [storedClub, clubs, selectedClub]);

  // League names from the leagues step and club.league can differ in case/spacing
  const normalizeLeague = (value?: string) => (value || '').trim().toLowerCase();
  // Cached clubs from an older save may not carry league data at all - don't filter to nothing
  const hasLeagueData = clubs.some(club => !!club.league);
  const inSelectedLeagues = (clubLeague?: string) => {
    if (selectedLeagues.length === 0 || !hasLeagueData) return true;
    const league = normalizeLeague(clubLeague);
    return league.length > 0 && selectedLeagues.some(selected => normalizeLeague(selected) === league);
  };

  // Filter clubs by selected leagues
  const filteredClubs = clubs
    .filter(club => inSelectedLeagues(club.league))
    .filter(club =>
      club.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      club.city.toLowerCase().includes(searchQuery.toLowerCase()) ||
      club.nation.toLowerCase().includes(searchQuery.toLowerCase())
    )
    .filter(club => filterLeague === 'all' || normalizeLeague(club.league) === normalizeLeague(filterLeague))
    .sort((a, b) => b.reputation - a.reputation);

  const availableLeagues = Array.from(
    new Set(
      clubs
        .filter(c => inSelectedLeagues(c.league))
        .map(c => c.league)
        .filter(Boolean)
    )
  ) as string[];

  const handleBack = () => {
    actions.setOnboardingStep('manager-attributes');
    router.push('/career/manager');
  };

  const handleContinue = () => {
    if (!selectedClub) return;
    // Push the choice into the store so the confirm step reviews this club, not a stale one
    actions.selectClub(selectedClub as any);
    actions.setOnboardingStep('confirm');
    router.push('/career/confirm');
  };

  const formatCurrency = (value: number) => {
    if (value >= 1e9) {
      const billions = value / 1e9;
      return '€' + billions.toFixed(1).replace(/\.0$/, '') + 'B';
    }
    if (value >= 1e6) {
      const millions = value / 1e6;
      return '€' + millions.toFixed(1).replace(/\.0$/, '') + 'M';
    }
    if (value >= 1e3) {
      const thousands = value / 1e3;
      return '€' + thousands.toFixed(1).replace(/\.0$/, '') + 'K';
    }
    return '€' + value;
  };

  if (!mounted || isLoadingDatabase || clubs.length === 0) {
    return (
      <div className='flex h-screen items-center justify-center'>
        <Loader2 className='h-8 w-8 animate-spin text-primary' />
      </div>
    );
  }

  return (
    <div className='h-screen bg-background relative overflow-hidden'>
      {/* Animated background */}
      <div className='fixed inset-0 -z-10 pointer-events-none overflow-hidden'>
        <motion.div
          className='absolute -top-40 -right-40 h-80 w-80 rounded-full bg-primary/5 blur-3xl'
          animate={{ x: [0, 30, 0], y: [0, -30, 0] }}
          transition={{ duration: 15, repeat: Infinity, ease: 'easeInOut' }}
        />
        <motion.div
          className='absolute -bottom-40 -left-40 h-80 w-80 rounded-full bg-blue-400/5 blur-3xl'
          animate={{ x: [0, -25, 0], y: [0, 25, 0] }}
          transition={{ duration: 18, repeat: Infinity, ease: 'easeInOut', delay: 3 }}
        />
      </div>

      <main className='flex h-screen flex-col'>
        {/* Header */}
        <motion.header
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className='border-b border-border/50 bg-background/80 backdrop-blur-md sticky top-0 z-40'
        >
          <div className='flex h-16 items-center justify-between px-6'>
            <Button
              variant='ghost'
              size='icon'
              onClick={handleBack}
              className='h-10 w-10'
            >
              <ChevronLeft className='h-5 w-5' />
            </Button>
            <div className='flex-1 text-center'>
              <h1 className='font-display text-xl font-bold'>Select Your Club</h1>
              <p className='text-sm text-muted-foreground'>
                {filteredClubs.length} clubs available in selected leagues
              </p>
            </div>
            <div className='h-10 w-10' />
          </div>
        </motion.header>

        {/* Club List - the page's own scroll container */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.2 }}
          onScroll={handleListScroll}
          className='flex-1 min-h-0 overflow-y-auto custom-scrollbar'
        >
          {/* Search & Filter Bar - part of the scrolled content, so it slides away
              with the list while the scroll container keeps its height */}
          <div
            ref={searchBarRef}
            className='border-b border-border/50 bg-background/80 backdrop-blur-md'
          >
            <div className='p-4'>
              <div className='max-w-7xl mx-auto flex flex-col sm:flex-row gap-4'>
                <div className='relative flex-1'>
                  <Search className='absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground' />
                  <Input
                    placeholder='Search clubs, cities, nations...'
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                    className='pl-10'
                  />
                </div>
                <div className='flex items-center gap-2'>
                  <Label className='text-sm text-muted-foreground'>League:</Label>
                  <Select value={filterLeague} onValueChange={setFilterLeague}>
                    <SelectTrigger className='w-[220px] bg-muted'>
                      <SelectValue placeholder='All Leagues' />
                    </SelectTrigger>
                    <SelectContent className='max-h-72' viewportClassName='custom-scrollbar-sm'>
                      <SelectItem value='all'>All Leagues</SelectItem>
                      {availableLeagues.map(league => (
                        <SelectItem key={league} value={league}>
                          {league}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>
          </div>

          {/* Collapsed search: overlays the top of the list and opens the filter modal.
              Zero height, so the handover from the search bar never resizes the scroll area. */}
          <div
            className={cn(
              'sticky top-0 z-20 h-0 pointer-events-none transition-opacity duration-200',
              searchCollapsed ? 'opacity-100' : 'opacity-0'
            )}
            aria-hidden={!searchCollapsed}
          >
            <div className='bg-gradient-to-b from-background via-background/95 to-transparent px-4 pt-3 pb-3'>
              <button
                type='button'
                tabIndex={searchCollapsed ? 0 : -1}
                onClick={() => setFilterOpen(true)}
                className={cn(
                  'mx-auto flex w-full max-w-3xl items-center gap-3 rounded-xl border border-border/60 bg-card/95 px-4 py-2.5 text-left shadow-lg shadow-background/50 backdrop-blur-xl transition-colors hover:border-primary/40',
                  searchCollapsed && 'pointer-events-auto'
                )}
              >
                <Search className='h-4 w-4 shrink-0 text-muted-foreground' />
                <span
                  className={cn(
                    'flex-1 truncate text-sm',
                    searchQuery ? 'text-foreground' : 'text-muted-foreground'
                  )}
                >
                  {searchQuery || 'Search clubs, cities, nations...'}
                </span>
                <span className='shrink-0 rounded-full bg-muted px-2 py-0.5 text-[11px] text-muted-foreground'>
                  {filterLeague === 'all' ? 'All leagues' : filterLeague}
                </span>
              </button>
            </div>
          </div>

          <div className='p-6 pt-4'>
            <div className='grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4'>
              {filteredClubs.map((club, index) => {
                const isSelected = selectedClub?.id === club.id;
                return (
                  <motion.button
                    key={club.id}
                    initial={{ opacity: 0, scale: 0.95, y: 20 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    transition={{ duration: 0.3, delay: Math.min(index * 0.02, 0.3) }}
                    whileHover={{ y: -4, scale: 1.01 }}
                    whileTap={{ scale: 0.99 }}
                    onClick={() => setSelectedClub(club)}
                    className={cn(
                      'relative p-4 glass-card transition-all duration-300',
                      'hover:border-primary/30 hover:shadow-[0_0_30px_rgba(var(--primary),0.1)]',
                      isSelected && 'border-2'
                    )}
                    style={isSelected ? {
                      borderColor: club.colors?.primary || 'hsl(var(--primary))',
                      backgroundColor: `${club.colors?.primary || '#10b981'}12`,
                      boxShadow: `0 0 30px ${club.colors?.primary || '#10b981'}25`,
                    } : undefined}
                  >
                    <div className='absolute top-3 right-3'>
                      <motion.div
                        initial={{ scale: isSelected ? 1 : 0 }}
                        animate={{ scale: isSelected ? 1 : 0 }}
                        transition={{ type: 'spring', stiffness: 300, damping: 20 }}
                        className={cn(
                          'flex h-6 w-6 items-center justify-center rounded-full',
                          !isSelected && 'border-2 border-border/50'
                        )}
                        style={isSelected ? {
                          backgroundColor: club.colors?.primary || 'hsl(var(--primary))',
                          color: club.colors?.secondary || '#ffffff',
                        } : undefined}
                      >
                        <Check className='h-4 w-4' />
                      </motion.div>
                    </div>

                    {/* Club Badge/Colors */}
                    <div className='flex items-start gap-4'>
                      <ClubLogo
                        uniqueId={club.uniqueId}
                        shortName={club.shortName}
                        name={club.name}
                        colors={club.colors}
                        className='h-16 w-16 rounded-xl bg-white p-1'
                        textClassName='text-lg'
                      />
                      <div className='flex-1 min-w-0'>
                        <h3 className='font-display text-lg font-bold truncate text-center'>{club.name}</h3>
                        <div className='mt-1 flex items-center justify-center gap-1.5 text-xs text-muted-foreground'>
                          <MapPin className='h-3 w-3 shrink-0' />
                          <span className='truncate'>{club.city}</span>
                        </div>
                        {club.league && (
                          <Badge variant='outline' className='mt-2 text-xs'>
                            {club.league}
                          </Badge>
                        )}
                      </div>
                    </div>

                    {/* Stats */}
                    <div className='mt-4 grid grid-cols-3 gap-3 text-center'>
                      <div className='p-2 rounded-lg bg-muted/50'>
                        <div className='font-bold text-foreground'>
                          {club.reputation}
                        </div>
                        <div className='text-xs text-muted-foreground'>Reputation</div>
                      </div>
                      <div className='p-2 rounded-lg bg-muted/50'>
                        <div className='font-bold text-success'>{formatCurrency(club.finances.transferBudget)}</div>
                        <div className='text-xs text-muted-foreground'>Budget</div>
                      </div>
                      <div className='p-2 rounded-lg bg-muted/50'>
                        <div className='font-bold text-secondary-foreground'>{club.stadium.capacity.toLocaleString()}</div>
                        <div className='text-xs text-muted-foreground'>Capacity</div>
                      </div>
                    </div>

                  </motion.button>
                );
              })}
            </div>
          </div>

          {filteredClubs.length === 0 && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className='flex flex-col items-center justify-center py-20 text-center'
            >
              <Building2 className='h-16 w-16 text-muted-foreground/30 mb-4' />
              <h3 className='font-display text-xl font-bold mb-2'>No clubs found</h3>
              <p className='text-muted-foreground'>Try adjusting your search or league filter</p>
            </motion.div>
          )}

          {/* Floating continue dock */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.4 }}
            className='fixed bottom-4 right-4 z-40 flex items-center gap-3 rounded-xl border border-border/60 bg-background/80 px-3.5 py-2.5 shadow-2xl backdrop-blur-md transition-all duration-300'
            style={selectedClub?.colors?.primary ? {
              borderLeft: `4px solid ${selectedClub.colors.primary}`,
              boxShadow: `0 8px 30px ${selectedClub.colors.primary}20`,
            } : undefined}
          >
            <div className='hidden leading-tight sm:block'>
              <p className='text-xs font-semibold'>
                {selectedClub ? selectedClub.name : 'No club selected'}
              </p>
              <div className='flex items-center gap-1.5 text-[10px] text-muted-foreground mt-0.5'>
                {selectedClub ? (
                  <>
                    <ClubLogo
                      uniqueId={selectedClub.uniqueId}
                      shortName={selectedClub.shortName}
                      name={selectedClub.name}
                      colors={selectedClub.colors}
                      className='h-4 w-4 rounded-sm bg-white p-px'
                      textClassName='text-[6px]'
                    />
                    <span className='truncate'>{selectedClub.league}</span>
                  </>
                ) : (
                  'Pick a club to continue'
                )}
              </div>
            </div>
            <NextButton
              variant='continue'
              className='h-9 px-4 font-semibold'
              style={selectedClub?.colors?.primary ? {
                backgroundColor: selectedClub.colors.primary,
                borderColor: selectedClub.colors.primary,
                color: getContrastColor(selectedClub.colors.primary),
                boxShadow: `0 4px 15px ${selectedClub.colors.primary}40`,
              } : undefined}
              onClick={handleContinue}
              disabled={!selectedClub}
            >
              Continue
            </NextButton>
          </motion.div>
        </motion.div>

        {/* Search modal - opened from the collapsed sticky bar */}
        <Dialog open={filterOpen} onOpenChange={setFilterOpen}>
          <DialogContent className='max-w-lg'>
            <DialogHeader>
              <DialogTitle className='font-display'>Find a club</DialogTitle>
            </DialogHeader>
            <div className='space-y-4'>
              <div className='relative'>
                <Search className='absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground' />
                <Input
                  autoFocus
                  placeholder='Search clubs, cities, nations...'
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  className='pl-10'
                />
              </div>
              <div className='space-y-2'>
                <Label className='text-sm text-muted-foreground'>League</Label>
                <Select value={filterLeague} onValueChange={setFilterLeague}>
                  <SelectTrigger className='bg-muted'>
                    <SelectValue placeholder='All Leagues' />
                  </SelectTrigger>
                  <SelectContent className='max-h-72' viewportClassName='custom-scrollbar-sm'>
                    <SelectItem value='all'>All Leagues</SelectItem>
                    {availableLeagues.map(league => (
                      <SelectItem key={league} value={league}>
                        {league}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className='flex items-center justify-between pt-1'>
                <span className='text-sm text-muted-foreground'>
                  {filteredClubs.length} clubs
                </span>
                <Button
                  variant='ghost'
                  className='h-8 px-3 text-xs'
                  onClick={() => {
                    setSearchQuery('');
                    setFilterLeague('all');
                  }}
                >
                  Reset
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </main>
    </div>
  );
}
