'use client';

import * as React from 'react';
import { motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, Check, Star, Loader2, Globe, Users, Trophy } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useGameStore } from '@/store';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Separator } from '@/components/ui/Separator';
import { cn } from '@/lib/utils';
import { NextButton } from '@/components/ui/NextButton';

interface LeagueData {
  id: string;
  name: string;
  country: string;
  reputation: number;
  clubCount: number;
  logo?: string;
  flagCode?: string;
}

// ISO country codes for flagcdn - regional-indicator emoji don't render on Windows
const LEAGUE_FLAG_CODES: Record<string, string> = {
  'Premier League': 'gb-eng',
  'EFL Championship': 'gb-eng',
  'EFL League One': 'gb-eng',
  'EFL League Two': 'gb-eng',
  'LALIGA EA SPORTS': 'es',
  'LALIGA HYPERMOTION': 'es',
  'Bundesliga': 'de',
  'Bundesliga 2': 'de',
  '3. Liga': 'de',
  'Serie A Enilive': 'it',
  'Serie BKT': 'it',
  "Ligue 1 McDonald's": 'fr',
  'Ligue 2 BKT': 'fr',
  'Liga Portugal': 'pt',
  'Eredivisie': 'nl',
  '1A Pro League': 'be',
  'Scottish Premiership': 'gb-sct',
  'Trendyol Süper Lig': 'tr',
  'PKO Bank Polski Ekstraklasa': 'pl',
  'Credit Suisse Super League': 'ch',
  'Österreichische Fußball-Bundesliga': 'at',
  '3F Superliga': 'dk',
  'Allsvenskan': 'se',
  'Sverige Liga': 'se',
  'Eliteserien': 'no',
  'Hellas Liga': 'gr',
  'Liga Hrvatska': 'hr',
  'Ukrayina Liha': 'ua',
  'Česká Liga': 'cz',
  'SUPERLIGA': 'ro',
  "SSE Airtricity Men's Premier Division": 'ie',
  'Liga Cyprus': 'cy',
  'Liga Bulgaria': 'bg',
  'Liga Azerbaijan': 'az',
  'Magyar Liga': 'hu',
  'Finnliiga': 'fi',
  'Liga Profesional de Fútbol': 'ar',
  'Liga do Brasil': 'br',
  'Liga Colombia': 'co',
  'Major League Soccer': 'us',
  'Liga BBVA MX': 'mx',
  'ROSHN Saudi League': 'sa',
  'Isuzu UTE A League': 'au',
  'K League 1': 'kr',
  'Chinese Football Association Super League': 'cn',
  'Indian Super League': 'in',
  'United Emirates League': 'ae',
  'Thailand League': 'th',
};

// Long official league names get a readable label in the card grid
const LEAGUE_SHORT_NAMES: Record<string, string> = {
  'Chinese Football Association Super League': 'Chinese Super League',
  'Österreichische Fußball-Bundesliga': 'Austrian Bundesliga',
  'PKO Bank Polski Ekstraklasa': 'Ekstraklasa',
  'Credit Suisse Super League': 'Swiss Super League',
  "SSE Airtricity Men's Premier Division": 'SSE Airtricity Premier Division',
  'Liga Profesional de Fútbol': 'Liga Profesional',
  'United Emirates League': 'UAE Pro League',
  'Trendyol Süper Lig': 'Süper Lig',
  'LALIGA EA SPORTS': 'LaLiga EA Sports',
  'LALIGA HYPERMOTION': 'LaLiga Hypermotion',
};

const leagueLabel = (name: string) => LEAGUE_SHORT_NAMES[name] ?? name;

function getTimeEstimate(clubCount: number): { stars: number; label: string; description: string } {
  if (clubCount <= 20) return { stars: 1, label: 'Quick', description: '~10-15 clubs, 30-45 min/season' };
  if (clubCount <= 35) return { stars: 2, label: 'Standard', description: '~25-35 clubs, 45-60 min/season' };
  if (clubCount <= 50) return { stars: 3, label: 'Long', description: '~35-50 clubs, 60-90 min/season' };
  if (clubCount <= 65) return { stars: 4, label: 'Very Long', description: '~45-65 clubs, 90-120 min/season' };
  return { stars: 5, label: 'Marathon', description: '55+ clubs, 2+ hours/season' };
}

function StarRating({ stars }: { stars: number }) {
  return (
    <div className="flex items-center gap-1">
      {Array.from({ length: 5 }, (_, i) => (
        <Star
          key={i}
          className={cn(
            'h-4 w-4',
            i < stars ? 'fill-yellow-400 text-yellow-400' : 'text-muted-foreground/30'
          )}
        />
      ))}
    </div>
  );
}

export default function LeagueSelectionPage() {
  const router = useRouter();
  const { selectedLeagues, actions, isLoadingDatabase } = useGameStore();
  const [mounted, setMounted] = React.useState(false);
  const [leagues, setLeagues] = React.useState<LeagueData[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  React.useEffect(() => {
    if (!mounted || isLoadingDatabase) return;

    const loadLeagues = async () => {
      setIsLoading(true);
      try {
        // Fetch leagues through the Next proxy (port defined once in .env)
        const response = await fetch('/api/match-engine/leagues');
        const leagueNames = await response.json();

        // Map to LeagueData with estimated club counts and reputation
        const leagueArray: LeagueData[] = leagueNames.map((name: string, index: number) => {
          // Estimate club counts based on league tier
          let clubCount = 20;
          let reputation = 80;

          if (name.includes('Premier League') || name === 'LALIGA EA SPORTS' || name === 'Bundesliga' || name === 'Serie A Enilive' || name === "Ligue 1 McDonald's") {
            clubCount = 20;
            reputation = 90 + index;
          } else if (name.includes('Championship') || name === 'LALIGA HYPERMOTION' || name === 'Bundesliga 2' || name === 'Serie BKT' || name === 'Ligue 2 BKT') {
            clubCount = 24;
            reputation = 75;
          } else if (name.includes('Liga Portugal') || name === 'Eredivisie' || name === '1A Pro League' || name === 'Scottish Premiership') {
            clubCount = 16;
            reputation = 70;
          } else if (name.includes('CONMEBOL') || name.includes('Icons') || name.includes('Partners')) {
            clubCount = 10;
            reputation = 50;
          } else {
            clubCount = 16;
            reputation = 65;
          }

          return {
            id: name.toLowerCase().replace(/\s+/g, '-'),
            name,
            country: '', // Could be derived from flag
            reputation,
            clubCount,
            flagCode: LEAGUE_FLAG_CODES[name],
          };
        }).sort((a: LeagueData, b: LeagueData) => b.reputation - a.reputation);

        setLeagues(leagueArray);
      } catch (error) {
        console.error('Failed to load leagues:', error);
      } finally {
        setIsLoading(false);
      }
    };

    loadLeagues();
  }, [mounted, isLoadingDatabase]);

  const totalClubs = leagues
    .filter(l => selectedLeagues.includes(l.name))
    .reduce((sum, l) => sum + l.clubCount, 0);

  const timeEstimate = getTimeEstimate(totalClubs);

  const handleLeagueToggle = (leagueName: string) => {
    const newSelection = selectedLeagues.includes(leagueName)
      ? selectedLeagues.filter(l => l !== leagueName)
      : [...selectedLeagues, leagueName];
    actions.setSelectedLeagues(newSelection);
  };

  const handleContinue = () => {
    if (selectedLeagues.length === 0) return;
    actions.setOnboardingStep('manager-personal');
    router.push('/career/manager');
  };

  const handleBack = () => {
    actions.setOnboardingStep('landing');
    router.push('/onboarding');
  };

  if (!mounted || isLoadingDatabase) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <motion.div
            className="h-12 w-12 rounded-full border-4 border-primary border-t-transparent"
            animate={{ rotate: 360 }}
            transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
          />
          <p className="text-muted-foreground">Loading leagues...</p>
        </div>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background relative overflow-hidden">
      {/* Animated background */}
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
      </div>

      <main className="flex h-screen flex-col">
        {/* Header */}
        <motion.header
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="border-b border-border/50 bg-background/80 backdrop-blur-md sticky top-0 z-40"
        >
          <div className="flex h-16 items-center px-6">
            <Button
              variant="ghost"
              size="icon"
              onClick={handleBack}
              className="h-10 w-10"
            >
              <ChevronLeft className="h-5 w-5" />
            </Button>
            <div className="flex-1 text-center">
              <h1 className="font-display text-xl font-bold">Select Leagues</h1>
              <p className="text-sm text-muted-foreground">Choose which leagues to include in your career</p>
            </div>
            <div className="h-10 w-10 shrink-0" />
          </div>
        </motion.header>

        {/* Time Estimate Bar */}
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.1 }}
          className="border-b border-border/50 bg-background/80 backdrop-blur-md sticky top-16 z-30"
        >
          <div className="px-6 py-3 max-w-5xl mx-auto w-full">
            <div className="flex items-center justify-between gap-4 flex-wrap">
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1 text-primary">
                  <Globe className="h-4 w-4" />
                  <span className="font-medium">{selectedLeagues.length} league{selectedLeagues.length !== 1 ? 's' : ''} selected</span>
                </div>
                <Separator orientation="vertical" className="h-6" />
                <div className="flex items-center gap-1 text-success">
                  <Users className="h-4 w-4" />
                  <span className="font-medium">{totalClubs} clubs</span>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-sm text-muted-foreground">Season length:</span>
                <StarRating stars={timeEstimate.stars} />
                <Badge variant="outline" className="text-xs capitalize">
                  {timeEstimate.label.toLowerCase()}
                </Badge>
              </div>
            </div>
            <p className="mt-2 text-xs text-muted-foreground text-center">{timeEstimate.description}</p>
          </div>
        </motion.div>

        {/* League Grid - the page's own scroll container */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.2 }}
          className="flex-1 min-h-0 px-6 pt-6 pb-24"
        >
          <div className="h-full w-full max-w-5xl mx-auto overflow-y-auto custom-scrollbar [scrollbar-gutter:stable_both-edges]">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 pb-2">
                {leagues.map((league, index) => {
                  const isSelected = selectedLeagues.includes(league.name);
                  return (
                    <motion.button
                      key={league.name}
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ duration: 0.3, delay: index * 0.05 }}
                      whileHover={{ scale: isSelected ? 1 : 1.02 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={() => handleLeagueToggle(league.name)}
                      className={cn(
                        'relative p-4 glass-card transition-all duration-300',
                        'hover:border-primary/30 hover:shadow-[0_0_30px_rgba(var(--primary),0.1)]',
                        isSelected && 'border-2 border-primary bg-primary/5 shadow-[0_0_30px_rgba(var(--primary),0.1)]'
                      )}
                    >
                      <div className="absolute top-3 right-3">
                        <motion.div
                          initial={{ scale: isSelected ? 1 : 0 }}
                          animate={{ scale: isSelected ? 1 : 0 }}
                          transition={{ type: 'spring', stiffness: 300, damping: 20 }}
                          className={cn(
                            'flex h-6 w-6 items-center justify-center rounded-full',
                            isSelected ? 'bg-primary text-primary-foreground' : 'border-2 border-border/50'
                          )}
                        >
                          <Check className="h-4 w-4" />
                        </motion.div>
                      </div>

                      <div className="flex items-start gap-4">
                        <div className="relative flex h-12 w-12 items-center justify-center overflow-hidden rounded-xl bg-primary/20 text-primary shrink-0">
                          {league.flagCode ? (
                            <>
                              {/* Fallback shows if the flag image can't load */}
                              <span className="text-[10px] font-bold uppercase tracking-wide">
                                {league.flagCode.split('-').pop()?.slice(0, 3)}
                              </span>
                              <img
                                src={`https://flagcdn.com/w80/${league.flagCode}.png`}
                                alt={league.name}
                                loading="lazy"
                                className="absolute inset-0 h-full w-full rounded-xl object-cover"
                                onError={e => { e.currentTarget.style.display = 'none'; }}
                              />
                            </>
                          ) : (
                            <Globe className="h-6 w-6" />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <h3
                            className="truncate font-display text-base font-bold text-center"
                            title={league.name}
                          >
                            {leagueLabel(league.name)}
                          </h3>
                          <div className="mt-2 flex items-center justify-center gap-3 text-xs text-muted-foreground flex-wrap">
                            <span className="flex items-center gap-1">
                              <Trophy className="h-3 w-3" />
                              Rep: {league.reputation}
                            </span>
                            <span className="flex items-center gap-1">
                              <Users className="h-3 w-3" />
                              {league.clubCount} clubs
                            </span>
                          </div>
                        </div>
                      </div>
                    </motion.button>
                  );
                })}
              </div>
          </div>
        </motion.div>

        {/* Floating continue dock - glassmorphic, pinned bottom right */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.4 }}
          className="fixed bottom-4 right-4 z-40 flex items-center gap-3 rounded-xl border border-border/60 bg-background/60 px-3 py-2 shadow-2xl backdrop-blur-md"
        >
          <div className="hidden leading-tight sm:block">
            <p className="text-xs font-medium">
              {selectedLeagues.length === 0
                ? 'No leagues selected'
                : `${selectedLeagues.length} league${selectedLeagues.length !== 1 ? 's' : ''} · ${totalClubs} clubs`}
            </p>
            <p className="text-[10px] text-muted-foreground">
              {selectedLeagues.length === 0
                ? 'Pick at least one league to continue'
                : `${timeEstimate.label} season · next up, your profile`}
            </p>
          </div>
          <NextButton
            variant="continue"
            className="h-9 px-4"
            onClick={handleContinue}
            disabled={selectedLeagues.length === 0}
            icon={<ChevronRight className="h-4 w-4" />}
          >
            Continue
          </NextButton>
        </motion.div>
      </main>
    </div>
  );
}