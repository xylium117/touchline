'use client';

import * as React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Check, Newspaper, Mic, Quote, Sparkles, Building2, Award, Target, Users, Shield, Zap, Brain, Heart, Settings, Star, ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Separator } from '@/components/ui/Separator';
import { cn } from '@/lib/utils';
import { ClubLogo } from '@/components/club/ClubLogo';

interface Club {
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

interface ManagerProfile {
  firstName: string;
  lastName: string;
  nationality: string;
  dateOfBirth: string;
  preferredFormation: string;
  coachingBadges: string[];
  reputation: number;
  gender?: 'male' | 'female';
  coachingLicense?: string;
  playingExperience?: string;
  attributes?: Record<string, number>;
  managementStyle?: string;
}

interface PressConferenceModalProps {
  club: Club;
  managerProfile: ManagerProfile;
  managementStyle: string;
  coachingLicense: string;
  playingExperience: string;
  onComplete: () => void;
}

const MANAGEMENT_STYLE_QUOTES: Record<string, string[]> = {
  tactician: [
    "We will build a team that controls games through intelligent positioning and tactical flexibility.",
    "Every player will understand their role in our system. Structure creates freedom.",
    "Football is a game of space and time. We will master both.",
  ],
  manManager: [
    "A happy dressing room wins football matches. I'm here to look after the players first.",
    "I want every player to feel valued, heard, and motivated to give their all for the badge.",
    "Management is about people. The tactics come second to the human element.",
  ],
  developer: [
    "This club has incredible potential in its academy. My job is to turn that potential into first-team stars.",
    "We'll give youth a genuine pathway. If they're good enough, they're old enough.",
    "Development isn't just about technical skills — it's about creating complete footballers and good people.",
  ],
  disciplinarian: [
    "Standards. Discipline. Accountability. These are non-negotiable at this football club.",
    "We will be the fittest, most organized team in the league. No shortcuts, no excuses.",
    "Every player who puts on this shirt will give 100% every single day. That's the minimum.",
  ],
  attacking: [
    "We're going to play football that excites the fans. Goals, creativity, entertainment — that's our identity.",
    "I want this team to be feared going forward. We'll take risks because that's how you win big.",
    "Defence wins titles, but attack wins hearts. We're going to score plenty of goals.",
  ],
  defensive: [
    "Clean sheets are the foundation of success. We'll be a nightmare to play against.",
    "Organization, resilience, collective defending — that's how we'll grind out results.",
    "If you don't concede, you can't lose. Simple philosophy, difficult execution.",
  ],
  balanced: [
    "Balance is the key to sustained success. We'll adapt our approach to every opponent.",
    "A complete team can win in different ways. That's what we're building here.",
    "No single philosophy defines us — we'll do whatever it takes to win football matches.",
  ],
};

// Returns black or white depending on which is more readable against the given hex background
function getContrastColor(hex: string): string {
  try {
    const h = hex.replace('#', '');
    const r = parseInt(h.slice(0, 2), 16);
    const g = parseInt(h.slice(2, 4), 16);
    const b = parseInt(h.slice(4, 6), 16);
    // W3C perceived luminance
    const luminance = 0.299 * r + 0.587 * g + 0.114 * b;
    return luminance > 160 ? '#000000' : '#ffffff';
  } catch {
    return '#ffffff';
  }
}

const getLicenseDisplayName = (license: string) => {
  const names: Record<string, string> = {
    'none': 'no formal coaching qualifications',
    'national-c': 'National C License',
    'national-b': 'National B License',
    'national-a': 'National A License',
    'continental-c': 'Continental C License',
    'continental-b': 'Continental B License',
    'continental-a': 'Continental A License',
    'pro': 'Continental Pro License (UEFA Pro)',
  };
  return names[license] || license;
};

const getExperienceDisplayName = (exp: string) => {
  const names: Record<string, string> = {
    'none': 'no professional playing experience',
    'sunday': 'Sunday League football',
    'semi-pro': 'semi-professional football',
    'pro-local': 'professional football at local level',
    'pro-regional': 'professional football at regional level',
    'pro-national': 'professional football at national level',
    'intl-continental': 'international football at continental level',
    'intl-global': 'international football at the highest global level',
  };
  return names[exp] || exp;
};

export function PressConferenceModal({
  club,
  managerProfile,
  managementStyle,
  coachingLicense,
  playingExperience,
  onComplete,
}: PressConferenceModalProps) {
  const [showContinue, setShowContinue] = React.useState(false);
  const [statementIndex, setStatementIndex] = React.useState(0);

  React.useEffect(() => {
    const timer = setTimeout(() => setShowContinue(true), 2000);
    return () => clearTimeout(timer);
  }, []);

  const formatCurrency = (value: number) => {
    if (value >= 1e9) return `€${(value / 1e9).toFixed(1)}B`;
    if (value >= 1e6) return `€${(value / 1e6).toFixed(1)}M`;
    if (value >= 1e3) return `€${(value / 1e3).toFixed(0)}K`;
    return `€${value}`;
  };

  const primaryColor = club.colors?.primary || '#10b981';
  const secondaryColor = club.colors?.secondary || primaryColor;
  // Compute contrast-safe text color for the club-colored header
  const headerTextColor = getContrastColor(primaryColor);
  const headerMutedColor = headerTextColor === '#000000' ? 'rgba(0,0,0,0.65)' : 'rgba(255,255,255,0.75)';

  // For the dark card body: pick the club palette color that pops most against a dark background.
  // Secondary often contrasts better when primary is too dark (e.g. Madrid gold vs navy).
  function luminance(hex: string): number {
    const h = hex.replace('#', '');
    const r = parseInt(h.slice(0, 2), 16) / 255;
    const g = parseInt(h.slice(2, 4), 16) / 255;
    const b = parseInt(h.slice(4, 6), 16) / 255;
    const toLinear = (c: number) => c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
  }
  // Dark card bg is roughly luminance ~0.015. Pick color with greatest contrast ratio against it.
  const BG_LUM = 0.015;
  const contrastRatio = (hex: string) => {
    const lum = luminance(hex);
    return (Math.max(lum, BG_LUM) + 0.05) / (Math.min(lum, BG_LUM) + 0.05);
  };
  const tertiaryColor = club.colors?.tertiary;
  const candidates = [primaryColor, secondaryColor, ...(tertiaryColor ? [tertiaryColor] : [])];
  // Pick whichever palette color contrasts most on the dark card AND is not too light to read
  const accentColor = candidates.reduce((best, c) => contrastRatio(c) > contrastRatio(best) ? c : best, primaryColor);

  const fullName = `${managerProfile.firstName} ${managerProfile.lastName}`;
  const age = new Date().getFullYear() - new Date(managerProfile.dateOfBirth).getFullYear();

  const styleLabel = managementStyle.charAt(0).toUpperCase() + managementStyle.slice(1);
  const licenseName = getLicenseDisplayName(coachingLicense);
  const experienceName = getExperienceDisplayName(playingExperience);
  const hasPlayingCareer = playingExperience !== 'none';
  const repTier = club.reputation >= 80 ? 'elite' : club.reputation >= 70 ? 'big' : 'rising';

  // Deterministic picks: the same manager at the same club always tells the same story
  const seed = `${fullName}|${club.name}|${managementStyle}|${coachingLicense}`;
  let seedHash = 0;
  for (let i = 0; i < seed.length; i += 1) seedHash = (seedHash * 31 + seed.charCodeAt(i)) % 100003;
  const pick = <T,>(list: T[], offset = 0): T => list[(seedHash + offset * 7919) % list.length];

  const styleQuotes = MANAGEMENT_STYLE_QUOTES[managementStyle] || MANAGEMENT_STYLE_QUOTES.balanced;

  const introLines: Record<string, string[]> = {
    elite: [
      `It's a privilege to be entrusted with a club of ${club.name}'s stature. I know exactly what is expected here, and I would not have signed otherwise.`,
      `${club.name} is built to win. My job is to make sure this group plays like it belongs at the very top, every week.`,
    ],
    big: [
      `This is a club with real history and a squad that can compete right now. We should be ambitious from the first day of pre-season.`,
      `I have watched ${club.name} closely for years. The base is strong and I believe we can push it further than people expect.`,
    ],
    rising: [
      `What excited me about ${club.name} was the room to build something. There is an identity here worth growing.`,
      `This is a project with ambition. We will be honest about where we are, then work relentlessly to close the gap.`,
    ],
  };

  const backgroundLine = hasPlayingCareer
    ? pick([
      `I spent my career in ${experienceName}, and that teaches you how a dressing room really works. I lean on that every day.`,
      `Coming through ${experienceName}, I learned early that talent alone does not win anything. Standards decide seasons.`,
    ], 2)
    : pick([
      `I never played professionally. What I bring is ${licenseName} and years of coaching at the sharp end, and I intend to earn respect on the training pitch.`,
      `I am not here because of a playing career. I am here because of ${licenseName} and the work I have done with players.`,
    ], 2);

  const supporterLines = [
    `To the supporters: give us your patience and your noise, and we will give you a team worth travelling for.`,
    `The fans here have waited long enough for something to believe in. We want to be a side you recognise as your own.`,
    `I can promise you effort, clarity and a team that fights for the badge. Everything else we build together.`,
  ];

  const openingStatements = [
    pick(introLines[repTier], 1),
    pick(styleQuotes, 3),
    backgroundLine,
    `We will start from a ${managerProfile.preferredFormation} shape, but the system will serve the players we have, not the other way round.`,
    pick(supporterLines, 4),
  ];

  const headlines = [
    `${club.name} appoint ${fullName} as head coach`,
    repTier === 'elite'
      ? `${managerProfile.lastName} inherits a squad built to win — and the pressure that comes with it`
      : repTier === 'big'
        ? `${managerProfile.lastName} handed the keys at ${club.name}: 'We can compete now'`
        : `${managerProfile.lastName} takes on the ${club.name} rebuild: 'Give me time and we will grow'`,
    hasPlayingCareer
      ? `From ${experienceName} to the dugout: ${managerProfile.lastName}'s route to ${club.name}`
      : `${licenseName} and a coaching-ground education: who is ${fullName}?`,
    `${styleLabel} football promised at ${club.stadium.name}`,
  ];

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
        onClick={onComplete}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.93, y: 24 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.93, y: 24 }}
          transition={{ type: 'spring', damping: 26, stiffness: 300 }}
          className="scrollbar-thin w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-3xl border border-white/15 bg-card/85 backdrop-blur-2xl shadow-2xl"
          onClick={e => e.stopPropagation()}
        >
          {/* Newspaper-style header with club colors */}
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="relative overflow-hidden rounded-t-2xl"
            style={{ background: club.colors.primary }}
          >
            {/* Club badge watermark */}
            <div className="absolute inset-0 flex items-center justify-center opacity-10">
              <ClubLogo
                uniqueId={club.uniqueId}
                shortName={club.shortName}
                name={club.name}
                colors={club.colors}
                className="h-56 w-56 bg-transparent"
                textClassName="text-8xl text-white select-none"
              />
            </div>

            {/* Club header */}
            <div className="relative p-6" style={{ color: headerTextColor }}>
              <div className="flex items-center gap-4 mb-4">
                <ClubLogo
                  uniqueId={club.uniqueId}
                  shortName={club.shortName}
                  name={club.name}
                  colors={club.colors}
                  className="h-16 w-16 rounded-xl bg-white p-1"
                  textClassName="text-2xl"
                />
                <div>
                  <p className="text-sm uppercase tracking-wider" style={{ color: headerMutedColor }}>OFFICIAL CLUB STATEMENT</p>
                  <h1 className="font-display text-3xl font-bold">{club.name}</h1>
                </div>
              </div>

              {/* Newspaper header style */}
              <div className="border-t border-b py-4" style={{ borderColor: `${headerTextColor}25` }}>
                <h2 className="font-display text-4xl font-bold text-center leading-tight">
                  NEW MANAGER APPOINTED
                </h2>
                <p className="text-center text-xl mt-2" style={{ color: headerMutedColor }}>
                  {fullName} joins {club.name}
                </p>
              </div>

              <div className="flex items-center justify-center gap-6 mt-4 text-sm" style={{ color: headerMutedColor }}>
                <span className="flex items-center gap-1">
                  <Building2 className="h-4 w-4" />
                  {club.city}, {club.nation}
                </span>
                <span className="flex items-center gap-1">
                  <Award className="h-4 w-4" />
                  {club.league || 'League'}
                </span>
                <span className="flex items-center gap-1">
                  <Star className="h-4 w-4 fill-current" style={{ color: headerTextColor === '#000000' ? '#d97706' : '#fde68a' }} />
                  Rep: {club.reputation}
                </span>
              </div>
            </div>
          </motion.div>

          {/* Content */}
          <div className="bg-card/60 backdrop-blur-xl p-6">
            {/* Press conference header */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
              className="mb-6"
            >
              <div className="flex items-center gap-3 mb-4">
                <div
                  className="flex h-12 w-12 items-center justify-center rounded-xl"
                  style={{ backgroundColor: `${accentColor}20`, color: accentColor }}
                >
                  <Mic className="h-6 w-6" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground uppercase tracking-wider">LIVE PRESS CONFERENCE</p>
                  <p className="font-medium">{club.name} Training Ground — Media Room</p>
                </div>
              </div>

              {/* Manager intro card */}
              <Card className="glass-card" style={{ borderColor: `${accentColor}30` }}>
                <CardContent className="p-6">
                  <div className="flex items-start gap-6">
                    <div
                      className="flex h-20 w-20 items-center justify-center rounded-2xl font-bold text-2xl shrink-0"
                      style={{ backgroundColor: `${accentColor}20`, color: accentColor }}
                    >
                      {managerProfile.firstName[0]}{managerProfile.lastName[0]}
                    </div>
                    <div className="flex-1">
                      <h3 className="font-display text-xl font-bold">{fullName}</h3>
                      <p className="text-sm text-muted-foreground mt-1">
                        Age {age} • {managerProfile.nationality} • {getLicenseDisplayName(coachingLicense)}
                      </p>
                      <div className="flex flex-wrap gap-2 mt-3">
                        <Badge variant="outline" className="text-xs">
                          <Brain className="h-3 w-3 mr-1" /> {getLicenseDisplayName(coachingLicense)}
                        </Badge>
                        <Badge variant="outline" className="text-xs">
                          <Target className="h-3 w-3 mr-1" /> {getExperienceDisplayName(playingExperience)}
                        </Badge>
                        <Badge
                          variant="outline"
                          className="text-xs"
                          style={{
                            backgroundColor: `${accentColor}20`,
                            color: accentColor,
                            borderColor: `${accentColor}40`,
                          }}
                        >
                          <Sparkles className="h-3 w-3 mr-1" /> {managementStyle.charAt(0).toUpperCase() + managementStyle.slice(1)}
                        </Badge>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>

            {/* Quote section */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 }}
              className="mb-6"
            >
              <Card className="glass-card" style={{ borderColor: `${accentColor}30` }}>
                <CardContent className="p-6">
                  <div className="flex items-center gap-3 mb-4">
                    <div
                      className="flex h-10 w-10 items-center justify-center rounded-full"
                      style={{ backgroundColor: `${accentColor}20`, color: accentColor }}
                    >
                      <Quote className="h-5 w-5" />
                    </div>
                    <h4 className="font-medium">Opening Statement</h4>
                  </div>

                  <div className="flex items-center gap-2">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => setStatementIndex(i => (i - 1 + openingStatements.length) % openingStatements.length)}
                      disabled={openingStatements.length < 2}
                      aria-label="Previous statement"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </Button>

                    <div className="min-h-[6rem] flex-1">
                      <AnimatePresence mode="wait">
                        <motion.blockquote
                          key={statementIndex}
                          initial={{ opacity: 0, x: 12 }}
                          animate={{ opacity: 1, x: 0 }}
                          exit={{ opacity: 0, x: -12 }}
                          transition={{ duration: 0.25 }}
                          className="border-l-2 pl-4 text-[15px] italic leading-relaxed text-foreground/90"
                          style={{ borderLeftColor: accentColor }}
                        >
                          &ldquo;{openingStatements[statementIndex]}&rdquo;
                        </motion.blockquote>
                      </AnimatePresence>
                    </div>

                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => setStatementIndex(i => (i + 1) % openingStatements.length)}
                      disabled={openingStatements.length < 2}
                      aria-label="Next statement"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  </div>

                  <div className="mt-3 text-center text-xs text-muted-foreground">
                    {statementIndex + 1} / {openingStatements.length}
                  </div>
                </CardContent>
              </Card>
            </motion.div>

            {/* Key facts grid */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.4 }}
              className="mb-6"
            >
              <h4 className="font-medium mb-4 flex items-center gap-2">
                <Sparkles className="h-5 w-5" style={{ color: accentColor }} />
                Key Appointment Details
              </h4>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="p-4 glass rounded-xl border" style={{ borderColor: `${accentColor}20` }}>
                  <div className="flex items-center gap-2 text-sm text-muted-foreground mb-1">
                    <Shield className="h-4 w-4" />
                    Club Reputation
                  </div>
                  <div className="font-display text-2xl font-bold" style={{ color: accentColor }}>{club.reputation}</div>
                </div>
                <div className="p-4 glass rounded-xl border" style={{ borderColor: `${secondaryColor}20` }}>
                  <div className="flex items-center gap-2 text-sm text-muted-foreground mb-1">
                    <Building2 className="h-4 w-4" />
                    Transfer Budget
                  </div>
                  <div className="font-display text-xl font-bold" style={{ color: secondaryColor }}>{formatCurrency(club.finances.transferBudget)}</div>
                </div>
                <div className="p-4 glass rounded-xl border border-border/40">
                  <div className="flex items-center gap-2 text-sm text-muted-foreground mb-1">
                    <Users className="h-4 w-4" />
                    Squad Size
                  </div>
                  <div className="font-display text-2xl font-bold">~25</div>
                </div>
                <div className="p-4 glass rounded-xl border" style={{ borderColor: `${accentColor}20` }}>
                  <div className="flex items-center gap-2 text-sm text-muted-foreground mb-1">
                    <Target className="h-4 w-4" />
                    Manager Style
                  </div>
                  <div className="font-medium capitalize" style={{ color: accentColor }}>{managementStyle}</div>
                </div>
              </div>
            </motion.div>

            {/* Media reaction preview */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.5 }}
            >
              <h4 className="font-medium mb-4 flex items-center gap-2">
                <Newspaper className="h-5 w-5" style={{ color: accentColor }} />
                Predicted Media Reaction
              </h4>
              <div className="space-y-3">
                {headlines.map((headline, i) => (
                  <motion.div
                    key={i}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.6 + i * 0.1 }}
                    className="p-4 glass rounded-xl border border-border/50 flex items-start gap-3"
                  >
                    <div
                      className="flex h-8 w-8 items-center justify-center rounded-lg shrink-0"
                      style={{ backgroundColor: `${accentColor}15`, color: accentColor }}
                    >
                      <Newspaper className="h-4 w-4" />
                    </div>
                    <p className="text-sm text-muted-foreground leading-relaxed">{headline}</p>
                  </motion.div>
                ))}
              </div>
            </motion.div>
          </div>

          {/* Continue button */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: showContinue ? 1 : 0, y: showContinue ? 0 : 20 }}
            transition={{ delay: 2.5, duration: 0.5 }}
            className="bg-card/85 backdrop-blur-2xl border-t border-white/10 p-6 sticky bottom-0"
          >
            <Button
              size="lg"
              className="w-full font-bold transition-all duration-300 hover:scale-[1.008] active:scale-[0.992] rounded-xl shadow-xl border-0"
              style={{
                background: `linear-gradient(135deg, ${primaryColor}, ${secondaryColor})`,
                boxShadow: `0 8px 30px ${primaryColor}40`,
                color: getContrastColor(primaryColor),
              }}
              onClick={onComplete}
            >
              <span className="flex items-center justify-center gap-2">
                <Check className="h-5 w-5" />
                Begin Journey
              </span>
            </Button>
            <p className="mt-3 text-center text-xs text-muted-foreground">
              Your career at {club.name} starts now. Good luck, Manager.
            </p>
          </motion.div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}