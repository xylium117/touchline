'use client';

import * as React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ChevronLeft,
  User,
  Award,
  Target,
  Building2,
  Shield,
  Star,
  Loader2,
  Sparkles,
  MapPin,
  Users,
  Brain,
  Coins,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useGameStore } from '@/store';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Separator } from '@/components/ui/Separator';
import { cn } from '@/lib/utils';
import { NextButton } from '@/components/ui/NextButton';
import { PressConferenceModal } from '@/components/career/PressConferenceModal';
import { SPECIALIZATION_PERKS, type Specialization } from '@/components/career/AttributeAllocator';
import { ClubLogo } from '@/components/club/ClubLogo';

const COACHING_ATTRIBUTES = [
  'attacking', 'defending', 'fitness', 'gkDistribution',
  'gkHandling', 'gkShotStopping', 'tactical', 'mental',
  'technical', 'setPieces', 'workingWithYoungsters'
];

const MENTAL_ATTRIBUTES = [
  'adaptability', 'determination', 'playerKnowledge',
  'youngsterKnowledge', 'peopleManagement', 'levelOfDiscipline', 'motivating'
];

const SPECIALIST_ATTRIBUTES = [
  'leadership', 'vision', 'creativity', 'decisionMaking',
  'communication', 'mediaHandling', 'negotiation'
];

const SPECIALIST_BIAS: Record<string, Record<string, number>> = {
  attacking: { creativity: 3, decisionMaking: 2, vision: 1 },
  defending: { leadership: 3, communication: 2, decisionMaking: 1 },
  possession: { vision: 3, creativity: 2, decisionMaking: 1 },
  transition: { decisionMaking: 3, communication: 2, creativity: 1 },
  setpieces: { decisionMaking: 2, communication: 2, leadership: 1 },
  youth: { leadership: 3, communication: 2, negotiation: 1 },
  balanced: {},
};

const LICENSE_TIERS: Record<string, number> = {
  none: 1, 'national-c': 2, 'national-b': 3, 'national-a': 4,
  'continental-c': 5, 'continental-b': 6, 'continental-a': 7, pro: 8,
};

const EXPERIENCE_TIERS: Record<string, number> = {
  none: 1, sunday: 2, 'semi-pro': 3, 'pro-local': 4,
  'pro-regional': 5, 'pro-national': 6, 'intl-continental': 7, 'intl-global': 8,
};

const SPECIALIST_BANDS: Record<number, [number, number]> = {
  0: [3, 9],
  1: [6, 12],
  2: [11, 16],
  3: [15, 20],
};

const SPECIALIZATION_NAMES: Record<string, string> = {
  attacking: 'Attacking',
  defending: 'Defending',
  possession: 'Possession',
  transition: 'Transition',
  setpieces: 'Set Pieces',
  youth: 'Youth',
  balanced: 'Balanced',
};

const ATTRIBUTE_LABELS: Record<string, string> = {
  adaptability: 'Adaptability',
  attacking: 'Attacking',
  defending: 'Defending',
  fitness: 'Fitness',
  gkDistribution: 'GK Distribution',
  gkHandling: 'GK Handling',
  gkShotStopping: 'GK Shot Stopping',
  tactical: 'Tactical',
  mental: 'Mental',
  technical: 'Technical',
  setPieces: 'Set Pieces',
  workingWithYoungsters: 'Working with Youngsters',
  leadership: 'Leadership',
  vision: 'Vision',
  creativity: 'Creativity',
  decisionMaking: 'Decision Making',
  communication: 'Communication',
  mediaHandling: 'Media Handling',
  negotiation: 'Negotiation',
  determination: 'Determination',
  playerKnowledge: 'Player Knowledge',
  youngsterKnowledge: 'Youngster Knowledge',
  peopleManagement: 'People Management',
  levelOfDiscipline: 'Level of Discipline',
  motivating: 'Motivating',
};

const ATTRIBUTE_COLORS: Record<string, string> = {
  adaptability: 'text-sky-300',
  attacking: 'text-red-400',
  defending: 'text-blue-400',
  fitness: 'text-green-400',
  gkDistribution: 'text-orange-400',
  gkHandling: 'text-orange-300',
  gkShotStopping: 'text-amber-400',
  tactical: 'text-purple-400',
  mental: 'text-pink-400',
  technical: 'text-cyan-400',
  setPieces: 'text-indigo-400',
  workingWithYoungsters: 'text-emerald-400',
  leadership: 'text-yellow-400',
  vision: 'text-violet-400',
  determination: 'text-orange-400',
  playerKnowledge: 'text-violet-400',
  youngsterKnowledge: 'text-emerald-400',
  peopleManagement: 'text-rose-400',
  levelOfDiscipline: 'text-slate-400',
  motivating: 'text-yellow-400',
  creativity: 'text-fuchsia-400',
  decisionMaking: 'text-sky-400',
  communication: 'text-lime-400',
  mediaHandling: 'text-stone-400',
  negotiation: 'text-amber-400',
};

export default function ConfirmPage() {
  const router = useRouter();
  const {
    club,
    managerProfile,
    managerAttributes,
    managementStyle,
    selectedLeagues,
    actions,
    isLoadingDatabase,
  } = useGameStore();

  const [mounted, setMounted] = React.useState(false);
  const [showPressConference, setShowPressConference] = React.useState(false);
  const [careerStarted, setCareerStarted] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  const specialization = (managerProfile.tacticalSpecialization || 'balanced') as Specialization;
  const specializationPerks = SPECIALIZATION_PERKS[specialization] ?? SPECIALIZATION_PERKS.balanced;

  // Stats the allocator doesn't cover: seeded by the philosophy, stable across renders
  const specialistAttributes = React.useMemo(() => {
    const bias = SPECIALIST_BIAS[specialization] || {};
    const licenseTier = LICENSE_TIERS[managerProfile.coachingLicense || 'none'] ?? 1;
    const experienceTier = EXPERIENCE_TIERS[managerProfile.playingExperience || 'none'] ?? 1;
    const tierBoost = Math.round(((licenseTier + experienceTier) / 16) * 8);
    const values: Record<string, number> = {};
    for (const id of SPECIALIST_ATTRIBUTES) {
      const seed = `${specialization}:${id}`;
      let hash = 0;
      for (let i = 0; i < seed.length; i++) {
        hash = (hash * 31 + seed.charCodeAt(i)) % 100003;
      }
      const roll = (hash % 1000) / 1000;
      const band = SPECIALIST_BANDS[Math.min(3, Math.max(0, bias[id] || 0))];
      values[id] = Math.min(20, band[0] + Math.round((band[1] - band[0]) * roll) + tierBoost);
    }
    return values;
  }, [specialization, managerProfile.coachingLicense, managerProfile.playingExperience]);

  // Persist the full attribute set on the manager
  React.useEffect(() => {
    actions.setManagerProfileField('attributes', { ...managerAttributes, ...specialistAttributes });
  }, [managerAttributes, specialistAttributes, actions]);

  const formatCurrency = (value: number) => {
    if (value >= 1e9) return `€${(value / 1e9).toFixed(1)}B`;
    if (value >= 1e6) return `€${(value / 1e6).toFixed(1)}M`;
    if (value >= 1e3) return `€${(value / 1e3).toFixed(0)}K`;
    return `€${value}`;
  };

  const getLicenseName = (id: string) => {
    const licenses: Record<string, string> = {
      'none': 'None',
      'national-c': 'National C License',
      'national-b': 'National B License',
      'national-a': 'National A License',
      'continental-c': 'Continental C License',
      'continental-b': 'Continental B License',
      'continental-a': 'Continental A License',
      'pro': 'Continental Pro License',
    };
    return licenses[id] || id;
  };

  const getExperienceName = (id: string) => {
    const exp: Record<string, string> = {
      'none': 'None',
      'sunday': 'Sunday League',
      'semi-pro': 'Semi-Pro',
      'pro-local': 'Pro (Local)',
      'pro-regional': 'Pro (Regional)',
      'pro-national': 'Pro (National)',
      'intl-continental': 'International (Continental)',
      'intl-global': 'International (Global)',
    };
    return exp[id] || id;
  };

  const getStyleName = (id: string) => {
    const styles: Record<string, string> = {
      'tactician': 'Tactician',
      'manManager': 'Man Manager',
      'developer': 'Developer',
      'disciplinarian': 'Disciplinarian',
      'attacking': 'Attacking',
      'defensive': 'Defensive',
      'balanced': 'Balanced',
    };
    return styles[id] || id;
  };

  const handleBack = () => {
    actions.setOnboardingStep('club');
    router.push('/career/club');
  };

  const handleStartCareer = async () => {
    if (!club) return;
    setCareerStarted(true);

    try {
      await actions.startCareerWithClub(club.id, managerProfile);
      setShowPressConference(true);
    } catch (error) {
      console.error('Failed to start career:', error);
      setCareerStarted(false);
    }
  };

  const handlePressConferenceComplete = () => {
    router.push('/');
    router.refresh();
  };

  if (!mounted || isLoadingDatabase) {
    return (
      <div className="flex h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!club) {
    return (
      <div className="flex h-screen items-center justify-center">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center max-w-xl px-6"
        >
          <Building2 className="h-16 w-16 text-muted-foreground/30 mx-auto mb-4" />
          <h2 className="font-display text-2xl font-bold mb-2">No club selected</h2>
          <p className="text-muted-foreground mb-6">Please go back and select a club to continue.</p>
          <NextButton variant="secondary" onClick={handleBack}>
            <ChevronLeft className="h-4 w-4 mr-2" />
            Back to Club Selection
          </NextButton>
        </motion.div>
      </div>
    );
  }

  // Club colors with sensible fallbacks
  const primaryColor = club.colors?.primary || '#10b981';
  const secondaryColor = club.colors?.secondary || primaryColor;
  const tertiaryColor = club.colors?.tertiary;

  const coachingTotal = COACHING_ATTRIBUTES.reduce((sum, a) => sum + (managerAttributes[a] || 0), 0);
  const mentalTotal = MENTAL_ATTRIBUTES.reduce((sum, a) => sum + (managerAttributes[a] || 0), 0);
  const totalPoints = coachingTotal + mentalTotal;

  return (
    <div className="min-h-screen bg-background relative overflow-hidden">
      {/* Animated club-color themed background glow */}
      <div className="fixed inset-0 -z-10 pointer-events-none overflow-hidden">
        <motion.div
          className="absolute -top-40 -right-40 h-96 w-96 rounded-full blur-3xl opacity-20"
          style={{ backgroundColor: primaryColor }}
          animate={{ x: [0, 30, 0], y: [0, -30, 0] }}
          transition={{ duration: 15, repeat: Infinity, ease: 'easeInOut' }}
        />
        <motion.div
          className="absolute -bottom-40 -left-40 h-96 w-96 rounded-full blur-3xl opacity-15"
          style={{ backgroundColor: secondaryColor }}
          animate={{ x: [0, -25, 0], y: [0, 25, 0] }}
          transition={{ duration: 18, repeat: Infinity, ease: 'easeInOut', delay: 3 }}
        />
      </div>

      <main className="flex min-h-screen flex-col">
        {/* Header */}
        <motion.header
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="border-b border-border/50 bg-background/80 backdrop-blur-md sticky top-0 z-40"
        >
          <div className="flex h-16 items-center justify-between px-6">
            <Button
              variant="ghost"
              size="icon"
              onClick={handleBack}
              className="h-10 w-10"
              disabled={careerStarted}
            >
              <ChevronLeft className="h-5 w-5" />
            </Button>
            <div className="flex-1 text-center">
              <h1 className="font-display text-xl font-bold">Confirm & Start Career</h1>
              <p className="text-sm text-muted-foreground">Review your manager profile and club appointment</p>
            </div>
            <div className="h-10 w-10" />
          </div>
        </motion.header>

        {/* Content */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="flex-1 overflow-y-auto p-6"
        >
          <div className="max-w-4xl mx-auto space-y-6">

            {/* Club Appointment Card (Themed with club colors) */}
            <Card
              className="glass-card relative overflow-hidden transition-all duration-300"
              style={{
                borderLeft: `5px solid ${primaryColor}`,
                background: `linear-gradient(135deg, ${primaryColor}14 0%, ${secondaryColor}08 40%, hsl(var(--card) / 0.6) 100%)`,
                boxShadow: `0 8px 32px 0 ${primaryColor}15`,
              }}
            >
              {/* Subtle club color top accent bar */}
              <div
                className="absolute top-0 left-0 right-0 h-1 opacity-70"
                style={{
                  background: `linear-gradient(90deg, ${primaryColor}, ${secondaryColor}${tertiaryColor ? `, ${tertiaryColor}` : ''})`,
                }}
              />

              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="flex items-center gap-2">
                    <Building2 className="h-5 w-5" style={{ color: primaryColor }} />
                    <span>Club Appointment</span>
                  </CardTitle>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground">Club Colors</span>
                    <div className="flex items-center gap-1.5 p-1 rounded-full bg-background/50 border border-border/40">
                      <div
                        className="h-3.5 w-3.5 rounded-full shadow-sm"
                        style={{ backgroundColor: primaryColor }}
                        title={`Primary: ${primaryColor}`}
                      />
                      <div
                        className="h-3.5 w-3.5 rounded-full shadow-sm"
                        style={{ backgroundColor: secondaryColor }}
                        title={`Secondary: ${secondaryColor}`}
                      />
                      {tertiaryColor && (
                        <div
                          className="h-3.5 w-3.5 rounded-full shadow-sm"
                          style={{ backgroundColor: tertiaryColor }}
                          title={`Tertiary: ${tertiaryColor}`}
                        />
                      )}
                    </div>
                  </div>
                </div>
              </CardHeader>

              <CardContent>
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
                  <div className="flex items-center gap-5">
                    <div className="relative">
                      <ClubLogo
                        uniqueId={club.uniqueId}
                        shortName={club.shortName}
                        name={club.name}
                        colors={club.colors}
                        className="h-24 w-24 rounded-2xl bg-white p-2 shadow-lg"
                        textClassName="text-2xl"
                      />
                      {/* Club color badge tag */}
                      <div
                        className="absolute -bottom-1 -right-1 flex h-5 w-5 rounded-full border-2 border-background overflow-hidden shadow-sm"
                        title="Club Colors"
                      >
                        <div className="w-1/2 h-full" style={{ backgroundColor: primaryColor }} />
                        <div className="w-1/2 h-full" style={{ backgroundColor: secondaryColor }} />
                      </div>
                    </div>

                    <div>
                      <h3 className="font-display text-2xl font-bold tracking-tight">{club.name}</h3>
                      <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground mt-2">
                        <span className="flex items-center gap-1.5">
                          <MapPin className="h-3.5 w-3.5 text-muted-foreground" />
                          {club.city}, {club.nation}
                        </span>
                        <span className="flex items-center gap-1.5">
                          <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                          Reputation: <strong className="text-foreground">{club.reputation}</strong>
                        </span>
                        <span className="flex items-center gap-1.5">
                          <Users className="h-3.5 w-3.5" />
                          {club.stadium.capacity.toLocaleString()} capacity
                        </span>
                      </div>

                      {club.league && (
                        <Badge
                          className="mt-3 text-xs font-semibold px-2.5 py-0.5 rounded-md"
                          style={{
                            backgroundColor: `${primaryColor}20`,
                            color: primaryColor,
                            borderColor: `${primaryColor}40`,
                          }}
                        >
                          {club.league}
                        </Badge>
                      )}
                    </div>
                  </div>

                  <div className="text-left sm:text-right shrink-0 w-full sm:w-auto p-4 sm:p-0 rounded-xl bg-card/40 sm:bg-transparent border border-border/40 sm:border-0">
                    <div
                      className="font-display text-2xl font-bold"
                      style={{ color: primaryColor }}
                    >
                      {formatCurrency(club.finances.transferBudget)}
                    </div>
                    <div className="text-xs text-muted-foreground flex items-center sm:justify-end gap-1 mt-0.5">
                      <Coins className="h-3 w-3" />
                      <span>Transfer Budget</span>
                    </div>
                    <div className="mt-2 text-xs text-muted-foreground">
                      Wage: <span className="font-semibold text-foreground">{formatCurrency(club.finances.wageBudget)}/wk</span>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Manager Profile Card */}
            <Card className="glass-card">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <User className="h-5 w-5" style={{ color: primaryColor }} />
                  <span>Manager Profile</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="text-center p-4 glass rounded-xl">
                    <div className="font-display text-2xl font-bold">
                      {managerProfile.firstName} {managerProfile.lastName}
                    </div>
                    <div className="text-xs text-muted-foreground mt-1">Manager Name</div>
                  </div>
                  <div className="text-center p-4 glass rounded-xl">
                    <div className="font-display text-2xl font-bold" style={{ color: primaryColor }}>{managerProfile.nationality}</div>
                    <div className="text-xs text-muted-foreground mt-1">Nationality</div>
                  </div>
                  <div className="text-center p-4 glass rounded-xl">
                    <div className="font-display text-2xl font-bold">
                      {new Date(managerProfile.dateOfBirth).getFullYear()}
                    </div>
                    <div className="text-xs text-muted-foreground mt-1">Birth Year</div>
                  </div>
                  <div className="text-center p-4 glass rounded-xl">
                    <div className="font-display text-2xl font-bold" style={{ color: primaryColor }}>
                      {managerProfile.gender === 'female' ? '♀' : '♂'}
                    </div>
                    <div className="text-xs text-muted-foreground mt-1">Gender</div>
                  </div>
                </div>

                <Separator className="my-4" />

                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="p-4 glass rounded-xl">
                    <div className="flex items-center gap-2 text-sm text-muted-foreground mb-1.5">
                      <Award className="h-4 w-4" />
                      <span>Coaching License</span>
                    </div>
                    <div className="font-semibold text-sm">{getLicenseName(managerProfile.coachingLicense || 'pro')}</div>
                  </div>
                  <div className="p-4 glass rounded-xl">
                    <div className="flex items-center gap-2 text-sm text-muted-foreground mb-1.5">
                      <Target className="h-4 w-4" />
                      <span>Playing Experience</span>
                    </div>
                    <div className="font-semibold text-sm">{getExperienceName(managerProfile.playingExperience || 'pro-national')}</div>
                  </div>
                  <div className="p-4 glass rounded-xl">
                    <div className="flex items-center gap-2 text-sm text-muted-foreground mb-1.5">
                      <Sparkles className="h-4 w-4" />
                      <span>Management Style</span>
                    </div>
                    <div className="font-semibold text-sm" style={{ color: primaryColor }}>{getStyleName(managementStyle || 'balanced')}</div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Attributes Summary */}
            <Card className="glass-card">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Target className="h-5 w-5" style={{ color: primaryColor }} />
                  <span>Attribute Allocation Summary</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid gap-6 sm:grid-cols-2">
                  <div>
                    <h4 className="font-semibold mb-3 flex items-center gap-2 text-sm text-foreground">
                      <Brain className="h-4 w-4" style={{ color: primaryColor }} />
                      <span>Coaching Attributes ({coachingTotal} pts)</span>
                    </h4>
                    <div className="space-y-2">
                      {COACHING_ATTRIBUTES.map(attr => (
                        <div key={attr} className="flex items-center justify-between text-sm py-1 border-b border-border/20 last:border-0">
                          <span className={cn('font-medium', ATTRIBUTE_COLORS[attr])}>
                            {ATTRIBUTE_LABELS[attr]}
                          </span>
                          <span className="font-mono font-bold">{managerAttributes[attr] || 0}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div>
                    <h4 className="font-semibold text-secondary-foreground mb-3 flex items-center gap-2 text-sm">
                      <Users className="h-4 w-4" />
                      <span>Mental & Specialist ({mentalTotal} pts)</span>
                    </h4>
                    <div className="space-y-2">
                      {[...MENTAL_ATTRIBUTES, ...SPECIALIST_ATTRIBUTES].map(attr => (
                        <div key={attr} className="flex items-center justify-between text-sm py-1 border-b border-border/20 last:border-0">
                          <span className={cn('font-medium', ATTRIBUTE_COLORS[attr])}>
                            {ATTRIBUTE_LABELS[attr]}
                          </span>
                          <span className="font-mono font-bold">
                            {managerAttributes[attr] ?? specialistAttributes[attr] ?? 0}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <Separator className="my-5" />

                {/* Specialization Perks */}
                <div>
                  <h4 className="mb-1 flex items-center gap-2 font-semibold text-sm text-amber-400">
                    <Sparkles className="h-4 w-4" />
                    <span>{SPECIALIZATION_NAMES[specialization] ?? specialization} Specialization Bonuses</span>
                  </h4>
                  <p className="mb-3 text-xs text-muted-foreground">
                    Applied to your manager stats only.
                  </p>
                  <ul className="space-y-1.5">
                    {specializationPerks.map(perk => (
                      <li key={perk.name} className="text-xs text-muted-foreground flex items-center gap-2">
                        <span className="h-1.5 w-1.5 rounded-full bg-amber-400 shrink-0" />
                        <span className="font-medium text-amber-300">{perk.name}</span> — {perk.description}
                      </li>
                    ))}
                  </ul>
                </div>

                <Separator className="my-5" />

                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-6">
                    <div className="text-center">
                      <div className="font-display text-2xl sm:text-3xl font-bold" style={{ color: primaryColor }}>{totalPoints}</div>
                      <div className="text-xs text-muted-foreground">Total Points</div>
                    </div>
                    <div className="h-8 w-px bg-border/60" />
                    <div className="text-center">
                      <div className="font-display text-2xl sm:text-3xl font-bold" style={{ color: primaryColor }}>{selectedLeagues.length}</div>
                      <div className="text-xs text-muted-foreground">Leagues</div>
                    </div>
                    <div className="h-8 w-px bg-border/60" />
                    <div className="text-center">
                      <div
                        className="font-display text-2xl sm:text-3xl font-bold"
                        style={{ color: primaryColor }}
                      >
                        {club.reputation}
                      </div>
                      <div className="text-xs text-muted-foreground">Club Rep</div>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Selected Leagues */}
            <Card className="glass-card">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2">
                  <Shield className="h-5 w-5" style={{ color: primaryColor }} />
                  <span>Selected Leagues ({selectedLeagues.length})</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap gap-2">
                  {selectedLeagues.map(league => {
                    const isClubLeague = club.league && league.trim().toLowerCase() === club.league.trim().toLowerCase();
                    return (
                      <Badge
                        key={league}
                        variant="outline"
                        className="text-xs py-1 px-2.5 transition-colors"
                        style={isClubLeague ? {
                          backgroundColor: `${primaryColor}20`,
                          color: primaryColor,
                          borderColor: `${primaryColor}60`,
                        } : undefined}
                      >
                        {league}
                        {isClubLeague && ' (Current)'}
                      </Badge>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Start Career Button Styled with Club Colors */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.3 }}
            className="sticky bottom-0 bg-gradient-to-t from-background via-background/95 to-transparent pb-6 pt-5 border-t border-border/50 mt-8"
          >
            <div className="max-w-4xl mx-auto">
              <Button
                className="w-full h-12 text-base font-bold shadow-xl transition-all duration-300 hover:scale-[1.008] active:scale-[0.992] rounded-xl text-white flex items-center justify-center gap-2.5 border-0"
                style={{
                  background: `linear-gradient(135deg, ${primaryColor}, ${secondaryColor})`,
                  boxShadow: `0 8px 30px ${primaryColor}40`,
                }}
                onClick={handleStartCareer}
                disabled={careerStarted}
              >
                {careerStarted ? (
                  <>
                    <Loader2 className="h-5 w-5 animate-spin" />
                    <span>Preparing Your Appointment...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="h-5 w-5" />
                    <span>Start Career with {club.name}</span>
                  </>
                )}
              </Button>
              <p className="mt-2 text-center text-xs text-muted-foreground">
                This will initialize your career and generate your official press conference announcement
              </p>
            </div>
          </motion.div>
        </motion.div>
      </main>

      {/* Press Conference Modal */}
      <AnimatePresence>
        {showPressConference && (
          <PressConferenceModal
            club={club}
            managerProfile={managerProfile}
            managementStyle={managementStyle || 'balanced'}
            coachingLicense={managerProfile.coachingLicense || 'pro'}
            playingExperience={managerProfile.playingExperience || 'pro-national'}
            onComplete={handlePressConferenceComplete}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
